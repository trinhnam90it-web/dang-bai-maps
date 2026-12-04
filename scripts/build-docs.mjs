// Chuyển các file hướng dẫn .md thành trang HTML mở được bằng trình duyệt.
// Chạy: npm run docs  → kết quả trong thư mục huong-dan/
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "huong-dan");

const PAGES = [
  { src: "HUONG-DAN.md", out: "index.html", nav: "Hướng dẫn sử dụng" },
  { src: "CHANGELOG.md", out: "lich-su-phien-ban.html", nav: "Lịch sử phiên bản" },
  { src: "docs/HUONG-DAN-MAY-CHU.md", out: "chay-tren-may-chu.html", nav: "Chạy trên máy chủ (nâng cao)" },
];

// Đổi link giữa các file .md sang file .html tương ứng
const LINK_MAP = {
  "HUONG-DAN.md": "index.html",
  "../HUONG-DAN.md": "index.html",
  "CHANGELOG.md": "lich-su-phien-ban.html",
  "docs/HUONG-DAN-MAY-CHU.md": "chay-tren-may-chu.html",
};

/**
 * Tên repo GitHub (chủ/tên) để tạo link tải phần mềm. Lấy theo thứ tự:
 * biến GITHUB_REPOSITORY (khi build trên GitHub), git remote "origin", trường "repository" trong package.json.
 */
function detectRepo() {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY;
  const fromUrl = (u) => u?.match(/github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?\/?$/)?.[1];
  try {
    const r = fromUrl(execSync("git remote get-url origin", { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().trim());
    if (r) return r;
  } catch {
    /* chưa có remote */
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  return fromUrl(typeof pkg.repository === "string" ? pkg.repository : pkg.repository?.url) ?? null;
}
const REPO = detectRepo();
const PLACEHOLDER = "TEN-TAI-KHOAN/TEN-REPO";

/** Cùng cách tạo mã neo như GitHub, để mục lục chạy được ở cả 2 nơi. */
export function slug(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s/g, "-");
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function render(md) {
  const toc = [];
  const used = new Map();
  const marked = new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth, text }) {
        const html = this.parser.parseInline(tokens);
        let id = slug(text);
        const n = used.get(id) ?? 0;
        used.set(id, n + 1);
        if (n) id = `${id}-${n}`;
        if (depth === 2) toc.push({ id, text: html.replace(/<[^>]+>/g, "") });
        return `<h${depth} id="${id}"><a class="anchor" href="#${id}">#</a>${html}</h${depth}>\n`;
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        const mapped = LINK_MAP[href] ?? href;
        if (mapped.includes(PLACEHOLDER)) {
          // Chưa biết repo: không tạo link hỏng, hiện ghi chú thay thế
          return `<span class="todo">${text} <small>(link sẽ có khi phần mềm được phát hành trên GitHub)</small></span>`;
        }
        const external = /^https?:/i.test(mapped);
        const isDownload = /\/releases\/latest\/download\//.test(mapped);
        return `<a href="${esc(mapped)}"${isDownload ? ' class="dl"' : ""}${title ? ` title="${esc(title)}"` : ""}${external && !isDownload ? ' target="_blank" rel="noreferrer"' : ""}>${text}</a>`;
      },
    },
  });
  return { body: marked.parse(md), toc };
}

const CSS = `
:root{--brand:#1a73e8;--text:#1f2328;--muted:#5f6368;--line:#e3e6ea;--bg:#f6f7f9;--code:#f1f3f4}
*{box-sizing:border-box}
html{scroll-behavior:smooth;scroll-padding-top:76px}
body{margin:0;font:16px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--text);background:var(--bg)}
header{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid var(--line);display:flex;align-items:center;gap:8px 18px;padding:10px 24px;min-height:60px;flex-wrap:wrap}
header .brand{font-weight:700;font-size:17px;margin-right:12px;color:var(--text);text-decoration:none}
header a{color:var(--brand);text-decoration:none;font-size:15px}
header a.active{font-weight:700;color:var(--text)}
header .spacer{flex:1}
header button{border:1px solid var(--line);background:#fff;border-radius:8px;padding:6px 12px;font:inherit;font-size:14px;cursor:pointer}
.wrap{display:grid;grid-template-columns:260px minmax(0,1fr);gap:28px;max-width:1180px;margin:0 auto;padding:24px}
nav.toc{position:sticky;top:84px;align-self:start;max-height:calc(100vh - 100px);overflow:auto;background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px 10px}
nav.toc .t{font-size:13px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;padding:0 10px 6px}
nav.toc a{display:block;padding:6px 10px;border-radius:8px;color:var(--text);text-decoration:none;font-size:14px;line-height:1.4}
nav.toc a:hover{background:#eef3fd}
nav.toc a.on{background:#e8f0fe;color:var(--brand);font-weight:600}
article{background:#fff;border:1px solid var(--line);border-radius:12px;padding:28px 40px 40px;min-width:0}
h1{font-size:30px;line-height:1.25;margin:0 0 16px}
h2{font-size:23px;margin:40px 0 12px;padding-top:12px;border-top:1px solid var(--line)}
h3{font-size:18px;margin:26px 0 8px}
h1 .anchor,h2 .anchor,h3 .anchor{display:none}
h2:hover .anchor,h3:hover .anchor{display:inline;margin-left:-1em;padding-right:.25em;color:#c0c4c9;text-decoration:none;position:absolute;transform:translateX(-4px)}
a{color:var(--brand)}
code{background:var(--code);padding:.12em .4em;border-radius:5px;font-size:.92em;font-family:Consolas,"SFMono-Regular",monospace;word-break:break-word}
pre{background:#1f2328;color:#e6edf3;padding:14px 16px;border-radius:10px;overflow:auto}
pre code{background:none;padding:0;color:inherit}
blockquote{margin:16px 0;padding:10px 16px;background:#fef7e0;border-left:4px solid #f9ab00;border-radius:8px}
blockquote p{margin:4px 0}
table{border-collapse:collapse;width:100%;margin:14px 0;font-size:15px;display:block;overflow-x:auto}
th,td{border:1px solid var(--line);padding:8px 12px;text-align:left;vertical-align:top}
th{background:#f8f9fa}
li{margin:4px 0}
hr{display:none}
a.dl{display:inline-block;background:var(--brand);color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:17px;margin:6px 0;box-shadow:0 2px 6px rgba(26,115,232,.3)}
a.dl:hover{background:#1557b0}
a.dl strong,a.dl{font-weight:700}
.todo{display:inline-block;background:#fef7e0;border:1px dashed #f9ab00;border-radius:8px;padding:6px 12px}
.todo small{color:var(--muted);font-weight:400}
footer{text-align:center;color:var(--muted);font-size:13px;padding:10px 0 30px}
@media (max-width:900px){header{position:static;padding:10px 14px}header .spacer{display:none}html{scroll-padding-top:10px}nav.toc{top:0}.wrap{grid-template-columns:1fr;padding:12px}nav.toc{position:static;max-height:none}article{padding:20px}}
@media print{header,nav.toc,a.dl{display:inline-block;background:var(--brand);color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:17px;margin:6px 0;box-shadow:0 2px 6px rgba(26,115,232,.3)}
a.dl:hover{background:#1557b0}
a.dl strong,a.dl{font-weight:700}
.todo{display:inline-block;background:#fef7e0;border:1px dashed #f9ab00;border-radius:8px;padding:6px 12px}
.todo small{color:var(--muted);font-weight:400}
footer{display:none}.wrap{display:block;padding:0}article{border:0;padding:0}a{color:inherit}h2{break-after:avoid}}
`;

const JS = `
const links=[...document.querySelectorAll("nav.toc a")];
const idOf=a=>(a.getAttribute("href")||"").slice(1);
const heads=links.map(a=>document.getElementById(idOf(a))).filter(Boolean);
function spy(){let cur=null;for(const h of heads){if(h.getBoundingClientRect().top<120)cur=h}
links.forEach(a=>a.classList.toggle("on",!!cur&&idOf(a)===cur.id))}
addEventListener("scroll",spy,{passive:true});spy();
`;

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const version = JSON.parse(fs.readFileSync(path.join(root, "desktop", "package.json"), "utf8")).version;

for (const page of PAGES) {
  let md = fs.readFileSync(path.join(root, page.src), "utf8");
  if (REPO) md = md.replaceAll(PLACEHOLDER, REPO);
  const { body, toc } = render(md);
  const title = (md.match(/^#\s+(.+)$/m)?.[1] ?? page.nav).replace(/[*`"]/g, "");
  const nav = PAGES.map(
    (p) => `<a href="${p.out}"${p === page ? ' class="active"' : ""}>${p.nav}</a>`,
  ).join("");
  const tocHtml = toc.length
    ? `<nav class="toc"><div class="t">Nội dung</div>${toc.map((t) => `<a href="#${t.id}">${esc(t.text)}</a>`).join("")}</nav>`
    : `<nav class="toc"><div class="t">Nội dung</div><a href="#">Đầu trang</a></nav>`;
  const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} – Đăng bài Maps</title>
<style>${CSS}</style>
</head>
<body>
<header>
  <a class="brand" href="index.html">📍 Đăng bài Maps</a>
  ${nav}
  <span class="spacer"></span>
  <button onclick="print()">🖨 In / Lưu PDF</button>
</header>
<div class="wrap">
${tocHtml}
<article>
${body}
</article>
</div>
<footer>Đăng bài Maps – tài liệu kèm phiên bản ${version}</footer>
<script>${JS}</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(outDir, page.out), html);
  console.log("✔", page.out, `(${toc.length} mục)`);
}

console.log(REPO ? `Link tải phần mềm: https://github.com/${REPO}/releases/latest/download/DangBaiMaps-Setup.exe` : "⚠ Chưa biết repo GitHub: link tải phần mềm chưa được chèn.");
