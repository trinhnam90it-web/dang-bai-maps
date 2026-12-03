import { NextResponse } from "next/server";
import { publishDue } from "@/lib/publish";

export const dynamic = "force-dynamic";

/**
 * Được gọi định kỳ (mỗi 5 phút) để đăng các bài đã hẹn giờ.
 * Yêu cầu header: Authorization: Bearer <CRON_SECRET>
 */
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = await publishDue();
  return NextResponse.json(result);
}

export const GET = handle;
export const POST = handle;
