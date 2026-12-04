# Phần mềm Windows "Đăng bài Maps" (bản cài độc lập)

Electron chạy cùng lúc:
- **PGlite** (Postgres nhúng) lưu dữ liệu trong thư mục người dùng (`%APPDATA%/Đăng bài Maps/database`)
- **Máy chủ Next.js** (bản standalone) ở `http://127.0.0.1:47821`
- Bộ hẹn giờ gọi `/api/cron/publish` mỗi phút; tự cập nhật qua GitHub Releases

Build thử trên máy:
```bash
# ở thư mục gốc
NEXT_OUTPUT=standalone npx next build
cd desktop && npm install && node prepare-server.js && npm start
```
Phát hành: GitHub > Actions > "Phát hành phần mềm Windows" > Run workflow.
