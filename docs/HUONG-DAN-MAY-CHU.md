> Tài liệu này dành cho cách chạy trên máy chủ (Vercel + Supabase). Bản cài trên máy Windows xem [HUONG-DAN.md](../HUONG-DAN.md).

# Hướng dẫn cài đặt app "Đăng bài Google Maps"

App giúp nhân viên đăng bài lên các địa điểm Google Business Profile (Google Maps) **mà không cần biết tài khoản Google của chủ doanh nghiệp**. Chủ doanh nghiệp kết nối Google 1 lần, tạo tài khoản cho nhân viên, giao địa điểm cho từng người.

**Tính năng**
- Đăng bài lên 1 hoặc nhiều địa điểm cùng lúc, kèm ảnh và nút bấm (Gọi ngay, Tìm hiểu thêm, Đặt hàng...)
- AI viết bài: mỗi địa điểm một bài khác nhau, có nhắc khu vực (tốt cho SEO local)
- Hẹn giờ đăng, tự đăng đúng giờ
- Phân quyền nhân viên theo địa điểm, tuỳ chọn bắt buộc duyệt bài
- Xem lỗi, thử lại, xoá bài (xoá cả trên Google)

**Chi phí dự kiến:** Vercel và Supabase gói miễn phí đủ dùng cho 5 địa điểm. AI viết bài tính theo lượt dùng, mỗi lần viết 5 bài chỉ khoảng vài trăm đến 1–2 nghìn đồng.

---

## Bước 1. Xin quyền Google Business Profile API (làm NGAY vì phải chờ duyệt)

1. Vào https://console.cloud.google.com, đăng nhập bằng tài khoản Google **đang quản lý 5 địa điểm**, tạo một Project mới (VD: `dang-bai-maps`).
2. Ghi lại **Project number** (trang chủ Project).
3. Vào trang đăng ký quyền truy cập: https://developers.google.com/my-business/content/prereqs → bấm vào form **"GBP API contact form"**, chọn *Application for Basic API Access*. Điền:
   - Email: email của tài khoản trên
   - Project number: số ở bước 2
   - Mô tả: "Công cụ nội bộ để đăng bài cho 5 địa điểm doanh nghiệp của tôi"
4. Chờ Google duyệt (thường vài ngày đến 2 tuần, có email báo). **Khi chưa được duyệt, app sẽ báo lỗi quota/permission khi kết nối — đó là bình thường.**

Trong lúc chờ, làm tiếp các bước dưới.

## Bước 2. Bật API và tạo OAuth client

Trong Google Cloud Console (đúng Project ở trên):

1. **APIs & Services → Library**, tìm và bấm **Enable** cho cả 3:
   - My Business Account Management API
   - My Business Business Information API
   - Google My Business API
2. **APIs & Services → OAuth consent screen**:
   - User type: **External**
   - App name: Đăng bài Maps; điền email hỗ trợ
   - Scopes: thêm `https://www.googleapis.com/auth/business.manage`
   - Sau khi tạo xong, bấm **Publish app** (chuyển sang *In production*). Nếu để *Testing*, kết nối Google sẽ tự hết hạn sau 7 ngày. Khi đăng nhập Google sẽ cảnh báo "ứng dụng chưa được xác minh" → bấm *Nâng cao → Tiếp tục*, vì đây là app của chính bạn.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**
   - Authorized redirect URIs: `https://TEN-APP.vercel.app/api/google/callback` (điền sau Bước 4 khi đã có địa chỉ web thật)
   - Lưu lại **Client ID** và **Client secret**.

## Bước 3. Tạo cơ sở dữ liệu Supabase

1. Đăng ký https://supabase.com → **New project** (Region: Singapore).
2. **SQL Editor** → dán toàn bộ nội dung file `db/schema.sql` → **Run**.
3. **Connect** (nút trên cùng) → mục **Transaction pooler** → copy chuỗi kết nối (cổng 6543), thay `[YOUR-PASSWORD]` bằng mật khẩu database. Đây là `DATABASE_URL`.
4. (Tuỳ chọn, để tải ảnh trực tiếp) **Storage → New bucket** tên `post-images`, bật **Public bucket**. Vào **Project Settings → API** lấy `Project URL` (= `SUPABASE_URL`) và `service_role` key (= `SUPABASE_SERVICE_ROLE_KEY`). Không có bước này thì vẫn đăng ảnh được bằng cách dán link ảnh.

## Bước 4. Đưa app lên Vercel

1. Tạo repo trên https://github.com (để **Private**) và đưa thư mục code này lên.
2. Vào https://vercel.com → **Add New → Project** → chọn repo vừa tạo.
3. Mục **Environment Variables**, thêm các biến trong file `.env.example`:

| Biến | Giá trị |
|---|---|
| `DATABASE_URL` | chuỗi kết nối ở Bước 3 |
| `SESSION_SECRET` | chuỗi ngẫu nhiên dài ≥ 32 ký tự (gõ bừa chữ + số, giữ bí mật) |
| `APP_URL` | địa chỉ web của app, VD `https://dang-bai-maps.vercel.app` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | ở Bước 2 |
| `CRON_SECRET` | một chuỗi ngẫu nhiên khác |
| `ANTHROPIC_API_KEY` | (tuỳ chọn) key AI lấy tại https://console.anthropic.com |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | (tuỳ chọn) ở Bước 3 |

4. Bấm **Deploy**. Xong, lấy địa chỉ web thật, cập nhật lại `APP_URL` (nếu khác) và **Redirect URI** ở Bước 2, rồi **Redeploy**.

## Bước 5. Bật lịch tự đăng bài hẹn giờ

Trong Supabase → **SQL Editor**, chạy (thay địa chỉ app và CRON_SECRET):

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('dang-bai-hen-gio', '*/5 * * * *', $$
  select net.http_get(
    url := 'https://TEN-APP.vercel.app/api/cron/publish',
    headers := jsonb_build_object('Authorization', 'Bearer CRON_SECRET_CUA_BAN')
  );
$$);
```

Cứ 5 phút, app kiểm tra và đăng các bài đến giờ hẹn.

## Bước 6. Sử dụng

1. Mở địa chỉ app → tạo **tài khoản quản trị** (chỉ hiện lần đầu).
2. **Kết nối Google** → đăng nhập tài khoản quản lý địa điểm → Cho phép. App tự lấy danh sách địa điểm.
3. **Nhân viên** → tạo tài khoản và tick các địa điểm họ được đăng. Gửi email + mật khẩu cho nhân viên.
4. **Cài đặt** → bật "phải duyệt" nếu muốn kiểm soát bài trước khi lên Google; điền link website mặc định.
5. **+ Tạo bài** → chọn địa điểm → tự viết hoặc bấm *AI viết bài* → ảnh, nút bấm → Đăng ngay / Hẹn giờ.

## Bước 7. Phần mềm cài trên máy Windows (tự cập nhật)

Sau khi app đã chạy trên Vercel (Bước 4), bạn có thể phát file cài `.exe` cho mình và nhân viên.
Phần mềm mở đúng app trên máy chủ chung, nên mọi người dùng chung dữ liệu và kết nối Google.

**Làm 1 lần:**
1. Repo GitHub (Bước 4) để chế độ **Public**, để phần mềm tải được bản cập nhật mà không cần mật khẩu. Code không chứa mật khẩu nào, vì mọi khoá bí mật đều nằm trong Vercel.
2. Trên GitHub, vào repo → **Settings → Secrets and variables → Actions → tab Variables → New repository variable**:
   - Name: `APP_URL`
   - Value: địa chỉ app, VD `https://dang-bai-maps.vercel.app`

**Tạo file cài đặt / phát hành bản mới:**
1. Repo → tab **Actions** → **Phát hành phần mềm Windows** → **Run workflow**.
2. Nhập số phiên bản: lần đầu `1.0.0`, lần sau tăng dần (`1.0.1`, `1.0.2`...) → **Run workflow**.
3. Khoảng 5–10 phút sau, vào tab **Releases** sẽ có file `DangBaiMaps-Setup-x.y.z.exe`.

**Cài cho mỗi máy:**
1. Tải file `.exe` ở trang Releases: `https://github.com/TEN-BAN/TEN-REPO/releases/latest`
2. Mở file. Lần đầu Windows có thể báo *"Windows đã bảo vệ PC của bạn"* vì phần mềm chưa mua chữ ký số. Bấm **Thông tin thêm → Vẫn chạy**.
3. Phần mềm tự cài và tạo biểu tượng **Đăng bài Maps** trên màn hình. Đăng nhập bằng tài khoản app (không phải tài khoản Google).

**Cập nhật:**
- **Tính năng, giao diện, sửa lỗi:** chỉ cần cập nhật code trên Vercel. Mọi máy nhận bản mới **ngay lập tức**, không phải cài lại.
- **Bản thân phần mềm** (ít khi cần): phát hành bản mới như trên. Phần mềm tự kiểm tra mỗi 4 giờ, tự tải và hỏi "Cập nhật ngay / Để sau". Cũng có thể bấm menu **Trợ giúp → Kiểm tra cập nhật**.

**Lưu ý:** bước **Kết nối Google** (chỉ làm 1 lần) phải làm trên trình duyệt Chrome/Edge, vì Google không cho đăng nhập bên trong phần mềm. Bấm nút này trong phần mềm sẽ tự mở trình duyệt.

## Lưu ý để không bị Google khoá hồ sơ

- Không đăng y hệt một nội dung cho nhiều địa điểm; dùng *Viết riêng cho từng địa điểm* hoặc AI.
- Dùng ảnh thật của xưởng, sản phẩm. Ảnh JPG/PNG, tối thiểu 250×250 px, 10 KB.
- Không chèn số điện thoại hay đường link vào nội dung bài, Google hay từ chối. Dùng nút bấm thay thế.
- Đều đặn 2–3 bài/tuần mỗi địa điểm tốt hơn đăng dồn nhiều bài một lúc.
- Tên doanh nghiệp trên Google nên đúng tên trên biển hiệu, không nhồi từ khoá.

## Lỗi thường gặp

| Thông báo | Cách xử lý |
|---|---|
| `quota`, `PERMISSION_DENIED`, `has not been used in project` | Chưa được duyệt API (Bước 1) hoặc chưa bật đủ 3 API (Bước 2). |
| `redirect_uri_mismatch` | Redirect URI ở Bước 2 phải đúng y `APP_URL` + `/api/google/callback`. |
| "Google không trả refresh token" | Vào https://myaccount.google.com/permissions gỡ quyền app rồi kết nối lại. |
| Kết nối tự mất sau 7 ngày | OAuth consent screen còn ở chế độ *Testing*: bấm *Publish app*. |
| Bài lỗi "invalid argument" | Thường do ảnh không tải được (link không công khai) hoặc nội dung chứa link/số điện thoại. |

## Chạy thử trên máy (cho lập trình viên)

```bash
npm install
cp .env.example .env.local   # điền giá trị
npm run dev
```
