import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { completeOAuth, syncLocations } from "@/lib/google";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (q: string) => NextResponse.redirect(new URL(`/admin/google?${q}`, process.env.APP_URL || req.url));

  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return NextResponse.redirect(new URL("/login", req.url));

  const jar = await cookies();
  const expected = jar.get("g_oauth_state")?.value;
  jar.delete("g_oauth_state");
  if (url.searchParams.get("error")) return back(`err=${encodeURIComponent("Bạn đã huỷ cấp quyền Google.")}`);
  if (!expected || expected !== url.searchParams.get("state")) {
    return back(`err=${encodeURIComponent("Phiên kết nối hết hạn, hãy thử lại.")}`);
  }

  try {
    await completeOAuth(url.searchParams.get("code") ?? "");
  } catch (e) {
    return back(`err=${encodeURIComponent((e as Error).message)}`);
  }
  try {
    const n = await syncLocations();
    return back(`msg=${encodeURIComponent(`Kết nối thành công! Đã đồng bộ ${n} địa điểm.`)}`);
  } catch (e) {
    return back(
      `err=${encodeURIComponent("Đã kết nối nhưng chưa lấy được địa điểm: " + (e as Error).message)}`,
    );
  }
}
