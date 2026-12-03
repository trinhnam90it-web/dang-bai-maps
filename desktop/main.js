// Phần mềm desktop "Đăng bài Maps": cửa sổ mở web app trên máy chủ chung,
// tự cập nhật qua GitHub Releases.
const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require("electron");
const { autoUpdater } = require("electron-updater");
const fs = require("node:fs");
const path = require("node:path");

const APP_NAME = "Đăng bài Maps";
const UPDATE_EVERY_MS = 4 * 60 * 60 * 1000; // 4 giờ

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

/* ---------- Cấu hình địa chỉ máy chủ ---------- */

const userConfigPath = () => path.join(app.getPath("userData"), "settings.json");

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

/** Ưu tiên địa chỉ người dùng tự đặt, sau đó tới địa chỉ cài sẵn khi build. */
function getServerUrl() {
  const user = readJson(userConfigPath()).serverUrl;
  const bundled = readJson(path.join(__dirname, "app-config.json")).serverUrl;
  return normalizeUrl(user || bundled || "");
}

function normalizeUrl(raw) {
  const s = String(raw || "").trim().replace(/\/+$/, "");
  if (!s) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return u.origin;
  } catch {
    return "";
  }
}

function saveServerUrl(url) {
  fs.mkdirSync(app.getPath("userData"), { recursive: true });
  fs.writeFileSync(userConfigPath(), JSON.stringify({ serverUrl: url }, null, 2));
}

/* ---------- Cửa sổ chính ---------- */

let win = null;

function loadApp() {
  const server = getServerUrl();
  if (!server) {
    win.loadFile(path.join(__dirname, "setup.html"));
    return;
  }
  win.loadURL(server);
}

function isSameServer(url) {
  const server = getServerUrl();
  try {
    return server && new URL(url).origin === server;
  } catch {
    return false;
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 800,
    minHeight: 600,
    title: APP_NAME,
    icon: path.join(__dirname, "build", "icon.png"),
    backgroundColor: "#f6f7f9",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Link ra ngoài (Xem trên Google...) mở bằng trình duyệt mặc định
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  win.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("file:")) return;
    // Google không cho đăng nhập trong cửa sổ nhúng: làm bước này trên trình duyệt
    if (isSameServer(url) && new URL(url).pathname.startsWith("/api/google/connect")) {
      event.preventDefault();
      dialog
        .showMessageBox(win, {
          type: "info",
          title: "Kết nối Google",
          message: "Bước kết nối Google cần làm trên trình duyệt (Chrome, Edge...).",
          detail:
            "Phần mềm sẽ mở trang Kết nối Google trên trình duyệt. Đăng nhập bằng tài khoản quản trị của app, " +
            "bấm \"Kết nối Google\" rồi quay lại đây bấm Tải lại (Ctrl+R). Việc này chỉ cần làm 1 lần.",
          buttons: ["Mở trình duyệt", "Huỷ"],
        })
        .then(({ response }) => {
          if (response === 0) shell.openExternal(`${getServerUrl()}/admin/google`);
        });
      return;
    }
    if (!isSameServer(url)) {
      event.preventDefault();
      if (/^https?:/i.test(url)) shell.openExternal(url);
    }
  });

  win.webContents.on("did-fail-load", (_e, code, desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3 /* bị huỷ */) return;
    win.loadFile(path.join(__dirname, "offline.html"), {
      query: { server: getServerUrl(), error: `${desc} (${code})` },
    });
  });

  win.on("page-title-updated", (e) => {
    e.preventDefault();
    win.setTitle(APP_NAME);
  });

  loadApp();
}

/* ---------- Menu ---------- */

async function changeServer() {
  win.loadFile(path.join(__dirname, "setup.html"), { query: { current: getServerUrl() } });
}

function buildMenu() {
  const template = [
    {
      label: "Tệp",
      submenu: [
        { label: "Trang chủ", accelerator: "CmdOrCtrl+H", click: () => loadApp() },
        { label: "Tải lại", accelerator: "CmdOrCtrl+R", click: () => win.webContents.reload() },
        { label: "Mở trên trình duyệt", click: () => getServerUrl() && shell.openExternal(getServerUrl()) },
        { type: "separator" },
        { label: "Đổi địa chỉ máy chủ...", click: changeServer },
        { type: "separator" },
        { label: "Thoát", role: "quit" },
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
        { label: "Kiểm tra cập nhật", click: () => checkForUpdates(true) },
        {
          label: "Thông tin phiên bản",
          click: () =>
            dialog.showMessageBox(win, {
              title: APP_NAME,
              message: `${APP_NAME} – phiên bản ${app.getVersion()}`,
              detail: `Máy chủ: ${getServerUrl() || "(chưa đặt)"}`,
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
    if (manualCheck) {
      dialog.showMessageBox(win, { message: `Bạn đang dùng phiên bản mới nhất (${app.getVersion()}).` });
    }
    manualCheck = false;
  });
  autoUpdater.on("update-available", (info) => {
    if (manualCheck) {
      dialog.showMessageBox(win, { message: `Đang tải bản cập nhật ${info.version}... Sẽ báo khi tải xong.` });
    }
    manualCheck = false;
  });
  autoUpdater.on("error", (err) => {
    if (manualCheck) {
      dialog.showMessageBox(win, { type: "warning", message: "Không kiểm tra được cập nhật.", detail: String(err?.message ?? err) });
    }
    manualCheck = false;
  });
  autoUpdater.on("update-downloaded", async (info) => {
    if (updateReadyShown) return;
    updateReadyShown = true;
    const { response } = await dialog.showMessageBox(win, {
      type: "info",
      title: "Có bản cập nhật",
      message: `Đã tải xong phiên bản ${info.version}.`,
      detail: "Khởi động lại phần mềm để cập nhật ngay? Nếu chọn Để sau, bản mới sẽ được cài khi bạn tắt phần mềm.",
      buttons: ["Cập nhật ngay", "Để sau"],
      defaultId: 0,
    });
    if (response === 0) autoUpdater.quitAndInstall();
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

/* ---------- IPC từ trang setup/offline ---------- */

ipcMain.handle("desktop:save-server", (_e, raw) => {
  const url = normalizeUrl(raw);
  if (!url) return { ok: false, error: "Địa chỉ không hợp lệ." };
  saveServerUrl(url);
  loadApp();
  return { ok: true };
});
ipcMain.handle("desktop:retry", () => loadApp());

/* ---------- Khởi động ---------- */

app.on("second-instance", () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.whenReady().then(() => {
  app.setAppUserModelId("vn.namhong.dangbaimaps");
  buildMenu();
  createWindow();
  setupAutoUpdate();
});

app.on("window-all-closed", () => app.quit());
