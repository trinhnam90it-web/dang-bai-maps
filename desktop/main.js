// Phần mềm "Đăng bài Maps" – bản cài độc lập trên 1 máy Windows.
// Bên trong: cơ sở dữ liệu PGlite (Postgres nhúng) + máy chủ Next.js chạy ở 127.0.0.1,
// cửa sổ Electron hiển thị giao diện. Tự đăng bài hẹn giờ khi phần mềm đang chạy
// (kể cả khi thu nhỏ xuống khay hệ thống). Tự cập nhật qua GitHub Releases.
const { app, BrowserWindow, Menu, Tray, dialog, shell, utilityProcess, nativeImage, Notification } = require("electron");
const { autoUpdater } = require("electron-updater");
const crypto = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");

const APP_NAME = "Đăng bài Maps";
const PREFERRED_PORT = 47821;
const UPDATE_EVERY_MS = 4 * 60 * 60 * 1000; // kiểm tra cập nhật mỗi 4 giờ
const PUBLISH_EVERY_MS = 60 * 1000; // kiểm tra bài hẹn giờ mỗi phút

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

const dataDir = () => app.getPath("userData");
const logFile = () => path.join(dataDir(), "logs", "server.log");
const ICON = path.join(__dirname, "build", "icon.png");

let win = null;
let tray = null;
let db = null;
let dbServer = null;
let server = null;
let appUrl = "";
let secrets = null;
let quitting = false;
let publishTimer = null;

function log(...args) {
  try {
    fs.mkdirSync(path.dirname(logFile()), { recursive: true });
    fs.appendFileSync(logFile(), `[${new Date().toISOString()}] ${args.join(" ")}\n`);
  } catch {
    /* bỏ qua */
  }
}

/* ---------- Khoá bí mật riêng của máy (tạo 1 lần) ---------- */

function loadSecrets() {
  const file = path.join(dataDir(), "secrets.json");
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    const s = {
      sessionSecret: crypto.randomBytes(32).toString("hex"),
      cronSecret: crypto.randomBytes(24).toString("hex"),
    };
    fs.mkdirSync(dataDir(), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(s, null, 2));
    return s;
  }
}

function readPrefs() {
  try {
    return JSON.parse(fs.readFileSync(path.join(dataDir(), "prefs.json"), "utf8"));
  } catch {
    return {};
  }
}
function writePrefs(p) {
  fs.writeFileSync(path.join(dataDir(), "prefs.json"), JSON.stringify({ ...readPrefs(), ...p }, null, 2));
}

/* ---------- Cổng mạng ---------- */

function portFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.listen(port, "127.0.0.1", () => s.close(() => resolve(true)));
  });
}
function randomPort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

/* ---------- Cơ sở dữ liệu ---------- */

function resourcePath(...p) {
  return app.isPackaged ? path.join(process.resourcesPath, ...p) : path.join(__dirname, ...p);
}

async function startDatabase() {
  const { PGlite } = await import("@electric-sql/pglite");
  const { PGLiteSocketServer } = await import("@electric-sql/pglite-socket");
  db = await PGlite.create(path.join(dataDir(), "database"));
  await db.exec(fs.readFileSync(resourcePath("schema.sql"), "utf8"));
  const port = await randomPort();
  dbServer = new PGLiteSocketServer({ db, port, host: "127.0.0.1" });
  await dbServer.start();
  log("database ready on port", port);
  return `postgres://postgres:postgres@127.0.0.1:${port}/postgres`;
}

/* ---------- Máy chủ giao diện (Next.js) ---------- */

async function startServer(databaseUrl) {
  const port = (await portFree(PREFERRED_PORT)) ? PREFERRED_PORT : await randomPort();
  appUrl = `http://127.0.0.1:${port}`;
  const dir = resourcePath("server");
  server = utilityProcess.fork(path.join(dir, "boot.js"), [], {
    cwd: dir,
    stdio: "pipe",
    serviceName: "dang-bai-maps-server",
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      APP_URL: appUrl,
      OAUTH_LOOPBACK: "1",
      DATABASE_URL: databaseUrl,
      DB_MAX_CONNECTIONS: "1",
      SESSION_SECRET: secrets.sessionSecret,
      CRON_SECRET: secrets.cronSecret,
    },
  });
  server.stdout?.on("data", (d) => log("[server]", String(d).trim()));
  server.stderr?.on("data", (d) => log("[server:err]", String(d).trim()));
  server.on("exit", (code) => {
    log("server exited", code);
    if (!quitting) {
      dialog.showErrorBox(APP_NAME, `Máy chủ bên trong phần mềm đã dừng (mã ${code}). Hãy mở lại phần mềm.\nNhật ký: ${logFile()}`);
      app.exit(1);
    }
  });

  // Chờ máy chủ sẵn sàng (tối đa 60 giây)
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${appUrl}/login`, { redirect: "manual" });
      if (r.status < 500) return;
    } catch {
      /* chưa sẵn sàng */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("Máy chủ khởi động quá lâu.");
}

/* ---------- Tự đăng bài hẹn giờ ---------- */

async function publishDue() {
  try {
    const r = await fetch(`${appUrl}/api/cron/publish`, {
      method: "POST",
      headers: { Authorization: `Bearer ${secrets.cronSecret}` },
    });
    const j = await r.json();
    if (j.attempted > 0) {
      log("scheduled publish", JSON.stringify(j));
      if (Notification.isSupported()) {
        new Notification({
          title: APP_NAME,
          body: `Đã tự đăng ${j.published}/${j.attempted} bài hẹn giờ lên Google Maps.`,
          icon: ICON,
        }).show();
      }
    }
  } catch (e) {
    log("publish error", e?.message ?? e);
  }
}

/* ---------- Cửa sổ ---------- */

function isAppUrl(url) {
  try {
    return new URL(url).origin === appUrl;
  } catch {
    return false;
  }
}

/** Kết nối Google phải làm trên trình duyệt (Google chặn đăng nhập trong phần mềm). */
let watchingGoogle = null;
async function openGoogleSignIn(url) {
  shell.openExternal(url);
  dialog.showMessageBox(win, {
    type: "info",
    title: "Kết nối Google",
    message: "Đã mở trình duyệt để đăng nhập Google.",
    detail:
      "Đăng nhập bằng tài khoản Google đang quản lý các địa điểm Maps và bấm Cho phép. " +
      "Xong việc, phần mềm sẽ tự cập nhật.",
  });
  // Theo dõi DB: khi kết nối xong thì tự chuyển về trang Kết nối Google
  clearInterval(watchingGoogle);
  const before = await googleUpdatedAt();
  const until = Date.now() + 15 * 60 * 1000;
  watchingGoogle = setInterval(async () => {
    if (Date.now() > until) return clearInterval(watchingGoogle);
    const now = await googleUpdatedAt();
    if (now && now !== before) {
      clearInterval(watchingGoogle);
      win.loadURL(`${appUrl}/admin/google?msg=${encodeURIComponent("Kết nối Google thành công!")}`);
      showWindow();
    }
  }, 3000);
}
async function googleUpdatedAt() {
  try {
    const r = await db.query("select updated_at from google_connection where id = 1");
    return r.rows[0] ? String(r.rows[0].updated_at) : "";
  } catch {
    return "";
  }
}

function handleLeavingApp(event, url) {
  if (isAppUrl(url) || url.startsWith("file:")) return;
  event.preventDefault();
  if (!/^https?:/i.test(url)) return;
  const host = new URL(url).hostname;
  if (host === "accounts.google.com" || url.includes("/accounts.google.com/")) openGoogleSignIn(url);
  else shell.openExternal(url);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 800,
    minHeight: 600,
    show: false,
    title: `${APP_NAME} ${app.getVersion()}`,
    icon: ICON,
    backgroundColor: "#f6f7f9",
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.once("ready-to-show", () => {
    if (!process.argv.includes("--hidden")) win.show();
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", handleLeavingApp);
  win.webContents.on("will-redirect", handleLeavingApp);

  win.on("page-title-updated", (e) => {
    e.preventDefault();
    win.setTitle(`${APP_NAME} ${app.getVersion()}`);
  });

  // Đóng cửa sổ = thu nhỏ xuống khay để vẫn tự đăng bài hẹn giờ
  win.on("close", (e) => {
    if (quitting) return;
    e.preventDefault();
    win.hide();
    if (!readPrefs().trayHintShown && Notification.isSupported()) {
      new Notification({
        title: APP_NAME,
        body: "Phần mềm vẫn chạy ở khay hệ thống (góc phải dưới) để tự đăng bài hẹn giờ. Muốn tắt hẳn: chuột phải biểu tượng → Thoát.",
        icon: ICON,
      }).show();
      writePrefs({ trayHintShown: true });
    }
  });

  win.loadURL(appUrl);
}

function showWindow() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

/* ---------- Tài liệu hướng dẫn ---------- */

function openDocs(page = "index.html") {
  const file = resourcePath("huong-dan", page);
  if (!fs.existsSync(file)) {
    dialog.showMessageBox(win, { type: "warning", message: "Không tìm thấy tài liệu hướng dẫn." });
    return;
  }
  shell.openPath(file); // mở bằng trình duyệt mặc định
}

/* ---------- Khay hệ thống & menu ---------- */

function autoStartEnabled() {
  return app.getLoginItemSettings({ args: ["--hidden"] }).openAtLogin;
}
function setAutoStart(on) {
  app.setLoginItemSettings({ openAtLogin: on, args: ["--hidden"] });
  buildTray();
}

function buildTray() {
  if (!tray) {
    tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
    tray.setToolTip(`${APP_NAME} ${app.getVersion()}`);
    tray.on("click", showWindow);
  }
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Mở Đăng bài Maps", click: showWindow },
      { label: "Hướng dẫn sử dụng", click: () => openDocs() },
      { type: "separator" },
      {
        label: "Khởi động cùng Windows",
        type: "checkbox",
        checked: autoStartEnabled(),
        click: (item) => setAutoStart(item.checked),
      },
      { label: "Kiểm tra cập nhật", click: () => checkForUpdates(true) },
      { type: "separator" },
      { label: "Thoát", click: () => quitApp() },
    ]),
  );
}

async function backupData() {
  const stamp = new Date().toISOString().slice(0, 10);
  const { filePath, canceled } = await dialog.showSaveDialog(win, {
    title: "Sao lưu dữ liệu",
    defaultPath: path.join(app.getPath("documents"), `DangBaiMaps-saoluu-${stamp}.tar.gz`),
    filters: [{ name: "Bản sao lưu", extensions: ["gz"] }],
  });
  if (canceled || !filePath) return;
  const file = await db.dumpDataDir("gzip");
  fs.writeFileSync(filePath, Buffer.from(await file.arrayBuffer()));
  dialog.showMessageBox(win, { message: "Đã sao lưu dữ liệu.", detail: filePath });
}

function buildMenu() {
  const template = [
    {
      label: "Tệp",
      submenu: [
        { label: "Trang chủ", accelerator: "CmdOrCtrl+H", click: () => win.loadURL(appUrl) },
        { label: "Tải lại", accelerator: "CmdOrCtrl+R", click: () => win.webContents.reload() },
        { type: "separator" },
        { label: "Sao lưu dữ liệu...", click: backupData },
        { label: "Mở thư mục dữ liệu", click: () => shell.openPath(dataDir()) },
        { type: "separator" },
        { label: "Thoát hẳn", accelerator: "CmdOrCtrl+Q", click: () => quitApp() },
      ],
    },
    {
      label: "Chỉnh sửa",
      submenu: [
        { label: "Hoàn tác", role: "undo" },
        { label: "Làm lại", role: "redo" },
        { type: "separator" },
        { label: "Cắt", role: "cut" },
        { label: "Sao chép", role: "copy" },
        { label: "Dán", role: "paste" },
        { label: "Chọn tất cả", role: "selectAll" },
      ],
    },
    {
      label: "Xem",
      submenu: [
        { label: "Phóng to", role: "zoomIn" },
        { label: "Thu nhỏ", role: "zoomOut" },
        { label: "Cỡ chữ mặc định", role: "resetZoom" },
        { label: "Toàn màn hình", role: "togglefullscreen" },
      ],
    },
    {
      label: "Trợ giúp",
      submenu: [
        { label: "Hướng dẫn sử dụng", accelerator: "F1", click: () => openDocs("index.html") },
        { label: "Lịch sử phiên bản", click: () => openDocs("lich-su-phien-ban.html") },
        { type: "separator" },
        { label: "Kiểm tra cập nhật", click: () => checkForUpdates(true) },
        {
          label: "Thông tin phiên bản",
          click: () =>
            dialog.showMessageBox(win, {
              title: APP_NAME,
              message: `${APP_NAME} – phiên bản ${app.getVersion()}`,
              detail: `Dữ liệu lưu tại: ${dataDir()}`,
            }),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------- Tự cập nhật ---------- */

let manualCheck = false;
let updateReadyShown = false;

function setupAutoUpdate() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("update-not-available", () => {
    if (manualCheck) dialog.showMessageBox(win, { message: `Bạn đang dùng phiên bản mới nhất (${app.getVersion()}).` });
    manualCheck = false;
  });
  autoUpdater.on("update-available", (info) => {
    if (manualCheck) dialog.showMessageBox(win, { message: `Có phiên bản mới ${info.version}. Đang tải về, sẽ báo khi xong.` });
    manualCheck = false;
  });
  autoUpdater.on("error", (err) => {
    log("update error", err?.message ?? err);
    if (manualCheck) {
      dialog.showMessageBox(win, { type: "warning", message: "Không kiểm tra được cập nhật.", detail: String(err?.message ?? err) });
    }
    manualCheck = false;
  });
  autoUpdater.on("update-downloaded", async (info) => {
    if (updateReadyShown) return;
    updateReadyShown = true;
    showWindow();
    const { response } = await dialog.showMessageBox(win, {
      type: "info",
      title: "Có bản cập nhật",
      message: `Đã tải xong phiên bản ${info.version} (đang dùng ${app.getVersion()}).`,
      detail: "Cập nhật ngay? Phần mềm sẽ tự khởi động lại, dữ liệu được giữ nguyên. Chọn Để sau thì bản mới được cài khi bạn thoát phần mềm.",
      buttons: ["Cập nhật ngay", "Để sau"],
      defaultId: 0,
    });
    if (response === 0) {
      await shutdown();
      autoUpdater.quitAndInstall();
    }
  });
  checkForUpdates(false);
  setInterval(() => checkForUpdates(false), UPDATE_EVERY_MS);
}

function checkForUpdates(manual) {
  if (!app.isPackaged) {
    if (manual) dialog.showMessageBox(win, { message: "Bản chạy thử không tự cập nhật." });
    return;
  }
  manualCheck = manual;
  autoUpdater.checkForUpdates().catch(() => {});
}

/* ---------- Khởi động / tắt ---------- */

let shutDown = false;
async function shutdown() {
  if (shutDown) return;
  shutDown = true;
  quitting = true;
  clearInterval(publishTimer);
  try {
    server?.kill();
  } catch {}
  try {
    await dbServer?.stop();
  } catch {}
  try {
    await db?.close(); // ghi dữ liệu xuống đĩa an toàn
  } catch {}
}

async function quitApp() {
  await shutdown();
  app.quit();
}

app.on("before-quit", (e) => {
  if (!shutDown) {
    e.preventDefault();
    quitApp();
  }
});

app.on("second-instance", showWindow);
app.on("window-all-closed", () => {
  /* giữ chạy ở khay */
});

app.whenReady().then(async () => {
  app.setAppUserModelId("vn.namhong.dangbaimaps");
  try {
    secrets = loadSecrets();
    const databaseUrl = await startDatabase();
    await startServer(databaseUrl);
  } catch (e) {
    log("startup failed", e?.stack ?? e);
    dialog.showErrorBox(APP_NAME, `Không khởi động được phần mềm: ${e?.message ?? e}\nNhật ký: ${logFile()}`);
    await shutdown();
    app.exit(1);
    return;
  }
  buildMenu();
  buildTray();
  createWindow();
  publishDue();
  publishTimer = setInterval(publishDue, PUBLISH_EVERY_MS);
  setupAutoUpdate();
});
