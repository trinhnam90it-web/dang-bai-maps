import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { completeOAuth, consumeOAuthState, syncLocations } from "@/lib/google";

/**
 * Google quay về đây sau khi người dùng cho phép. Với bản cài trên máy, bước này
 * chạy trên trình duyệt ngoài (không có phiên đăng nhập của app), nên chỉ kiểm tra
 * mã state do quản trị viên tạo ra.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const hasSession = Boolean(await getCurrentUser());

  const finish = (ok: boolean, message: string) => {
    if (hasSession) {
      return NextResponse.redirect(
        new URL(`/admin/google?${ok ? "msg" : "err"}=${encodeURIComponent(message)}`, req.url),
      );
    }
    const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Đăng bài Maps</title>
<style>body{font-family:system-ui,"Segoe UI",sans-serif;background:#f6f7f9;margin:0}
.c{max-width:480px;margin:100px auto;background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:28px;text-align:center}
h1{font-size:22px}p{color:#4b5563;line-height:1.5}</style></head><body><div class="c">
<h1>${ok ? "✅ Kết nối Google thành công" : "❌ Kết nối chưa thành công"}</h1>
<p>${message.replace(/[<>&]/g, "")}</p>
<p>Bạn có thể đóng trang này và quay lại phần mềm <b>Đăng bài Maps</b>.</p></div></body></html>`;
    return new NextResponse(html, { headers: { "content-type": "text/html; charset=utf-8" } });
  };

  if (url.searchParams.get("error")) return finish(false, "Bạn đã huỷ cấp quyền Google.");
  if (!(await consumeOAuthState(url.searchParams.get("state")))) {
    return finish(false, "Phiên kết nối hết hạn. Hãy bấm Kết nối Google lại trong phần mềm.");
  }
  try {
    await completeOAuth(url.searchParams.get("code") ?? "");
  } catch (e) {
    return finish(false, (e as Error).message);
  }
  try {
    const n = await syncLocations();
    return finish(true, `Đã kết nối và đồng bộ ${n} địa điểm.`);
  } catch (e) {
    return finish(false, "Đã kết nối nhưng chưa lấy được địa điểm: " + (e as Error).message);
  }
}
