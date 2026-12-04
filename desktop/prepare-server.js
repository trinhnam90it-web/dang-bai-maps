// Chép bản build Next.js (standalone) vào desktop/server để đóng gói cùng phần mềm.
// Chạy sau: (ở thư mục gốc) NEXT_OUTPUT=standalone npx next build
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const out = path.join(__dirname, "server");
const standalone = path.join(root, ".next", "standalone");

if (!fs.existsSync(path.join(standalone, "server.js"))) {
  console.error("Chưa có .next/standalone. Hãy chạy: NEXT_OUTPUT=standalone npx next build");
  process.exit(1);
}
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(standalone, out, { recursive: true });
fs.cpSync(path.join(root, ".next", "static"), path.join(out, ".next", "static"), { recursive: true });
if (fs.existsSync(path.join(root, "public"))) fs.cpSync(path.join(root, "public"), path.join(out, "public"), { recursive: true });
// electron-builder bỏ qua thư mục tên "node_modules" trong extraResources,
// nên đổi tên thành "deps"; khi chạy, NODE_PATH trỏ vào đây.
fs.renameSync(path.join(out, "node_modules"), path.join(out, "deps"));
fs.writeFileSync(
  path.join(out, "boot.js"),
  `// Cho Node tìm thư viện trong ./deps rồi chạy server Next.js
const path = require("node:path");
process.env.NODE_PATH = path.join(__dirname, "deps");
require("node:module").Module._initPaths();
require("./server.js");
`,
);
// Không mang file cấu hình máy phát triển vào bản cài
for (const f of [".env", ".env.local"]) fs.rmSync(path.join(out, f), { force: true });
fs.copyFileSync(path.join(root, "db", "schema.sql"), path.join(__dirname, "schema.sql"));
// Tài liệu hướng dẫn (HTML) đi kèm phần mềm
const docs = path.join(__dirname, "huong-dan");
fs.rmSync(docs, { recursive: true, force: true });
fs.cpSync(path.join(root, "huong-dan"), docs, { recursive: true });
console.log("Đã chuẩn bị server tại", out);
