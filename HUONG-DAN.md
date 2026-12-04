# Hướng dẫn sử dụng phần mềm "Đăng bài Maps" (dành cho người mới)

Phần mềm giúp bạn đăng bài lên các địa điểm doanh nghiệp trên **Google Maps** (Google Business Profile) ngay trên máy tính Windows: tự viết hoặc nhờ AI viết, đăng nhiều địa điểm cùng lúc, hẹn giờ đăng.

> Đọc lần lượt từ trên xuống. Phần 1–4 làm **một lần duy nhất**. Hằng ngày bạn chỉ cần Phần 5.
>
> Trong phần mềm, bấm **F1** (hoặc menu **Trợ giúp → Hướng dẫn sử dụng**) để mở lại tài liệu này bằng trình duyệt.

**Mục lục**
1. [Tải và cài đặt phần mềm](#1-tải-và-cài-đặt-phần-mềm)
2. [Mở lần đầu – tạo tài khoản quản trị](#2-mở-lần-đầu--tạo-tài-khoản-quản-trị)
3. [Lấy khoá Google (làm 1 lần)](#3-lấy-khoá-google-làm-1-lần)
4. [Kết nối Google Maps](#4-kết-nối-google-maps)
5. [Đăng bài hằng ngày](#5-đăng-bài-hằng-ngày)
6. [Khoá AI viết bài (không bắt buộc)](#6-khoá-ai-viết-bài-không-bắt-buộc)
7. [Thêm nhân viên](#7-thêm-nhân-viên)
8. [Phiên bản và cập nhật](#8-phiên-bản-và-cập-nhật)
9. [Sao lưu dữ liệu](#9-sao-lưu-dữ-liệu)
10. [Lỗi thường gặp](#10-lỗi-thường-gặp)

---

## 1. Tải và cài đặt phần mềm

1. Bấm vào link sau, file cài đặt sẽ được tải về ngay:

   **[⬇ Tải phần mềm Đăng bài Maps (bản mới nhất)](https://github.com/TEN-TAI-KHOAN/TEN-REPO/releases/latest/download/DangBaiMaps-Setup.exe)**

   Muốn xem tất cả các phiên bản: [trang phát hành](https://github.com/TEN-TAI-KHOAN/TEN-REPO/releases).
2. Chờ tải xong file **`DangBaiMaps-Setup.exe`** (khoảng 100 MB). File nằm trong thư mục **Downloads (Tải xuống)**.
3. Mở file vừa tải.
   - Nếu Windows hiện **"Windows đã bảo vệ PC của bạn"**, bấm **Thông tin thêm** → **Vẫn chạy**.
     Thông báo này xuất hiện vì phần mềm chưa mua chữ ký số, không phải virus.
4. Phần mềm tự cài trong vài giây, sau đó có biểu tượng **Đăng bài Maps** trên màn hình (Desktop).

**Yêu cầu:** Windows 10 hoặc 11 (64-bit), có Internet.

---

## 2. Mở lần đầu – tạo tài khoản quản trị

1. Bấm đúp biểu tượng **Đăng bài Maps**.
2. Màn hình **Thiết lập lần đầu** hiện ra. Nhập tên, email và mật khẩu (tối thiểu 8 ký tự).
   Đây là tài khoản của **phần mềm**, không phải tài khoản Google. Hãy ghi lại mật khẩu.
3. Bấm **Tạo tài khoản quản trị**.

---

## 3. Lấy khoá Google (làm 1 lần)

Google bắt buộc mỗi phần mềm phải có "khoá" riêng mới được đăng bài lên Maps. Bạn tự tạo khoá này **miễn phí**.

> **Quan trọng:** dùng đúng tài khoản Google **đang quản lý các địa điểm** trên Google Maps cho mọi bước dưới đây.

### 3.1. Tạo dự án
1. Vào https://console.cloud.google.com và đăng nhập.
2. Bấm ô chọn dự án ở góc trên bên trái → **Dự án mới (New Project)**.
3. Đặt tên, ví dụ `dang-bai-maps` → **Tạo (Create)**. Chờ vài giây rồi chọn dự án vừa tạo.

### 3.2. Xin quyền dùng Google Business Profile API (phải chờ Google duyệt)
1. Ở trang chủ dự án, ghi lại **Project number** (một dãy số).
2. Vào https://developers.google.com/my-business/content/prereqs, tìm và bấm vào **form liên hệ GBP API (GBP API contact form)**.
3. Chọn **Application for Basic API Access** và điền:
   - Email: email Google của bạn
   - Project number: dãy số ở bước 1
   - Mô tả mục đích: *"Phần mềm nội bộ để đăng bài cho các địa điểm doanh nghiệp của tôi"*
4. Gửi đi. Google sẽ trả lời qua email, thường sau **vài ngày đến 2 tuần**.
   **Trước khi được duyệt, phần mềm sẽ báo lỗi khi kết nối. Điều này là bình thường.** Bạn cứ làm tiếp các bước sau.

### 3.3. Bật 3 API
1. Trên thanh tìm kiếm của Google Cloud, gõ lần lượt từng tên dưới đây, bấm vào kết quả rồi bấm **Bật (Enable)**:
   - **My Business Account Management API**
   - **My Business Business Information API**
   - **Google My Business API**

### 3.4. Khai báo màn hình đồng ý
1. Tìm **Google Auth Platform** (hoặc **OAuth consent screen**) → **Bắt đầu (Get started)**.
2. Tên ứng dụng: `Đăng bài Maps`; email hỗ trợ: email của bạn.
3. Đối tượng (Audience): chọn **Bên ngoài (External)**.
4. Thông tin liên hệ: email của bạn → đồng ý điều khoản → **Tạo**.
5. Vào mục **Đối tượng (Audience)** → bấm **Xuất bản ứng dụng (Publish app)** → **Xác nhận**.
   Nếu bỏ qua bước này, kết nối Google sẽ tự mất sau 7 ngày.

### 3.5. Tạo khoá (Client ID và Client Secret)
1. Vào mục **Ứng dụng khách (Clients)** → **Tạo ứng dụng khách (Create client)**.
2. Loại ứng dụng (Application type): chọn **Ứng dụng dành cho máy tính (Desktop app)**.
3. Tên: `Đăng bài Maps` → **Tạo**.
4. Màn hình hiện **Client ID** và **Client secret**. Bấm **Tải JSON xuống** để lưu lại, hoặc sao chép từng mã.

### 3.6. Nhập khoá vào phần mềm
1. Trong phần mềm, bấm **Cài đặt** trên thanh menu.
2. Dán **Client ID** vào ô *Google Client ID*, dán **Client secret** vào ô *Google Client Secret*.
3. Bấm **Lưu khoá**.

---

## 4. Kết nối Google Maps

> Chỉ làm được sau khi Google đã duyệt quyền API (mục 3.2).

1. Bấm **Kết nối Google** trên thanh menu → bấm nút **Kết nối Google**.
2. Trình duyệt (Chrome/Edge) tự mở. Đăng nhập tài khoản Google đang quản lý các địa điểm.
3. Nếu Google báo **"Google chưa xác minh ứng dụng này"**, bấm **Nâng cao** → **Đi tới Đăng bài Maps**. Đây là ứng dụng của chính bạn.
4. Tick chọn quyền rồi bấm **Tiếp tục / Cho phép**.
5. Trình duyệt hiện **"✅ Kết nối Google thành công"**. Quay lại phần mềm: danh sách địa điểm tự hiện ra.

---

## 5. Đăng bài hằng ngày

1. Bấm **+ Tạo bài**.
2. **Chọn địa điểm:** tick từng địa điểm, hoặc **Chọn tất cả**.
3. **Nội dung**, có 2 cách:
   - **Tự viết:** gõ vào ô nội dung. Nếu đăng nhiều địa điểm, nên tick **Viết riêng cho từng địa điểm**.
   - **Nhờ AI viết:** nhập chủ đề, từ khoá, thông tin thêm → bấm **AI viết bài**. AI viết mỗi địa điểm một bài khác nhau, bạn đọc và sửa lại nếu cần.
4. **Ảnh:** dán link ảnh bắt đầu bằng `https://` (ví dụ ảnh trên website của bạn). Ảnh phải là JPG/PNG, tối thiểu 250×250 điểm ảnh.
5. **Nút bấm:** *Gọi ngay* (dùng số điện thoại của địa điểm), hoặc *Tìm hiểu thêm*, *Đặt hàng*… kèm link website.
6. **Thời gian:** *Đăng ngay*, hoặc *Hẹn giờ* rồi chọn ngày giờ.
7. Bấm **Đăng**. Kết quả hiện ở trang **Bài đăng**:
   - **Đã đăng**: bấm *Xem trên Google* để kiểm tra.
   - **Lỗi**: đọc dòng báo lỗi màu đỏ, sửa rồi bấm *Thử lại*.

**Về bài hẹn giờ:**
- Bài chỉ tự đăng khi **máy tính đang bật và phần mềm đang chạy**.
- Bấm dấu ✕ đóng cửa sổ thì phần mềm **vẫn chạy ngầm** ở khay hệ thống (góc phải dưới, cạnh đồng hồ) và vẫn tự đăng. Muốn tắt hẳn: chuột phải biểu tượng ở khay → **Thoát**.
- Nên bật **Khởi động cùng Windows**: chuột phải biểu tượng ở khay → tick **Khởi động cùng Windows**.
- Nếu đã quá giờ hẹn mà máy đang tắt, bài sẽ được đăng ngay khi bạn mở lại phần mềm.

**Mẹo SEO:**
- Mỗi địa điểm nên đăng 2–3 bài/tuần, đều đặn.
- Không đăng y hệt một nội dung cho nhiều địa điểm.
- Dùng ảnh thật của xưởng và sản phẩm.
- Không ghi số điện thoại hay link trong nội dung, vì Google hay từ chối. Hãy dùng nút bấm.

---

## 6. Khoá AI viết bài (không bắt buộc)

1. Vào https://console.anthropic.com, đăng ký tài khoản và nạp tiền (tối thiểu khoảng 5 USD, dùng được rất lâu: mỗi lần viết 5 bài chỉ tốn vài trăm đến 1–2 nghìn đồng).
2. Vào **API Keys** → **Create Key** → sao chép khoá (bắt đầu bằng `sk-ant-`).
3. Trong phần mềm: **Cài đặt** → dán vào ô *Khoá AI* → **Lưu khoá**.
4. Từ giờ trang **+ Tạo bài** sẽ có ô **✨ AI viết bài**.

---

## 7. Thêm nhân viên

Nhân viên dùng chung máy này nhưng đăng nhập bằng tài khoản riêng, không cần biết tài khoản Google của bạn.

1. Bấm **Nhân viên** → nhập họ tên, email, mật khẩu → tick các địa điểm họ được đăng → **Tạo tài khoản**.
2. Muốn kiểm duyệt bài của nhân viên: **Cài đặt** → tick **Bài của nhân viên phải được duyệt**.
   Bài chờ duyệt hiện ở trang **Bài đăng**, bạn bấm **Duyệt** hoặc **Từ chối**.
3. Đổi người dùng: bấm **Đăng xuất** ở góc phải trên.

> Phần mềm chạy trên **một máy**. Nhân viên ở nơi khác (ví dụ Hà Nội) không dùng chung được dữ liệu với máy này.

---

## 8. Phiên bản và cập nhật

**Xem phiên bản đang dùng:** trên thanh tiêu đề cửa sổ (ví dụ *Đăng bài Maps 1.0.0*), hoặc menu **Trợ giúp → Thông tin phiên bản**.

**Cách đánh số phiên bản `A.B.C`:**

| Ví dụ | Ý nghĩa |
|---|---|
| **1.0.0** | Bản phát hành **đầu tiên** |
| 1.0.**1** | Sửa lỗi nhỏ |
| 1.**1**.0 | Thêm tính năng mới |
| **2**.0.0 | Thay đổi lớn |

Danh sách thay đổi của từng bản nằm trong file `CHANGELOG.md`.

**Cập nhật tự động:**
- Phần mềm tự kiểm tra bản mới khi mở và mỗi 4 giờ.
- Khi có bản mới, phần mềm tự tải về rồi hỏi **Cập nhật ngay / Để sau**.
  - *Cập nhật ngay*: phần mềm khởi động lại với bản mới.
  - *Để sau*: bản mới được cài khi bạn thoát phần mềm.
- Muốn kiểm tra ngay: menu **Trợ giúp → Kiểm tra cập nhật**.
- **Dữ liệu (bài đăng, tài khoản, khoá) được giữ nguyên khi cập nhật.**

### Dành cho người phát hành bản mới
1. Vào repo GitHub → tab **Actions** → **Phát hành phần mềm Windows** → **Run workflow**.
2. Nhập số phiên bản. Lần đầu là `1.0.0`; các lần sau phải **lớn hơn** bản trước (`1.0.1`, `1.1.0`…).
3. Bấm **Run workflow**, chờ khoảng 10 phút. Bản mới xuất hiện ở tab **Releases**, và mọi máy đang cài sẽ tự nhận cập nhật.

---

## 9. Sao lưu dữ liệu

- Menu **Tệp → Sao lưu dữ liệu...** → chọn nơi lưu (nên lưu vào USB hoặc Google Drive). Mỗi tuần nên sao lưu 1 lần.
- Dữ liệu nằm trong thư mục mở bằng **Tệp → Mở thư mục dữ liệu**. Gỡ cài đặt phần mềm **không xoá** thư mục này.
- Muốn khôi phục từ bản sao lưu: liên hệ người hỗ trợ kỹ thuật.

---

## 10. Lỗi thường gặp

| Thông báo / tình huống | Cách xử lý |
|---|---|
| "Windows đã bảo vệ PC của bạn" khi cài | Bấm **Thông tin thêm → Vẫn chạy**. |
| Lỗi có chữ `quota`, `PERMISSION_DENIED`, `has not been used` | Google chưa duyệt quyền API (mục 3.2), hoặc chưa bật đủ 3 API (mục 3.3). |
| "Chưa nhập Google Client ID" | Làm lại mục 3.6. |
| Kết nối Google tự mất sau 7 ngày | Chưa bấm **Xuất bản ứng dụng** ở mục 3.4. |
| "Google không trả refresh token" | Vào https://myaccount.google.com/permissions, gỡ quyền *Đăng bài Maps*, rồi kết nối lại. |
| Bài báo lỗi "invalid argument" | Link ảnh không mở được công khai, hoặc nội dung có số điện thoại/link. |
| Bài hẹn giờ không đăng | Máy tắt hoặc phần mềm đã bị thoát hẳn. Mở phần mềm lên, bài quá hạn sẽ được đăng ngay. |
| Quên mật khẩu nhân viên | Tài khoản quản trị vào **Nhân viên** → *Đổi mật khẩu*. |
| Phần mềm báo không khởi động được | Gửi file nhật ký `logs/server.log` trong thư mục dữ liệu cho người hỗ trợ. |
