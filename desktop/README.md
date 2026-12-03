# Phần mềm Windows "Đăng bài Maps"

Vỏ phần mềm (Electron) mở web app trên máy chủ chung và tự cập nhật qua GitHub Releases.

- `main.js`: cửa sổ chính, menu, tự cập nhật
- `setup.html`: màn hình nhập địa chỉ máy chủ (khi chưa cài sẵn)
- `offline.html`: màn hình khi mất kết nối
- `app-config.json`: địa chỉ máy chủ cài sẵn; khi phát hành, GitHub Actions ghi đè bằng biến `APP_URL` của repo

Chạy thử: `npm install` rồi `npm start`.
Phát hành: GitHub > Actions > "Phát hành phần mềm Windows" > Run workflow.
