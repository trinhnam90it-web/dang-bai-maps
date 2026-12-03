import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { allowedLocationIds, getCurrentUser } from "@/lib/auth";
import { generatePosts } from "@/lib/ai";
import { sql, type LocationRow } from "@/lib/db";

export const maxDuration = 60;

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const topic = String(body.topic ?? "").trim();
  if (!topic) return NextResponse.json({ error: "Thiếu chủ đề" }, { status: 400 });

  const allowed = new Set(await allowedLocationIds(user));
  const ids = (Array.isArray(body.location_ids) ? body.location_ids : [])
    .map(Number)
    .filter((id: number) => allowed.has(id))
    .slice(0, 20);
  if (ids.length === 0) return NextResponse.json({ error: "Chưa chọn địa điểm" }, { status: 400 });

  const locs = await sql<LocationRow[]>`select * from locations where id in ${sql(ids)}`;
  try {
    const posts = await generatePosts({
      topic: topic.slice(0, 500),
      keywords: String(body.keywords ?? "").slice(0, 300),
      notes: String(body.notes ?? "").slice(0, 1000),
      locations: locs.map((l) => ({ id: l.id, title: l.title, address: l.address })),
    });
    return NextResponse.json({ posts });
  } catch (e) {
    let msg = (e as Error).message;
    if (e instanceof Anthropic.RateLimitError) msg = "AI đang quá tải, thử lại sau ít phút.";
    else if (e instanceof Anthropic.AuthenticationError) msg = "ANTHROPIC_API_KEY không hợp lệ.";
    else if (e instanceof Anthropic.APIError) msg = `Lỗi AI (${e.status}): ${e.message}`;
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
