import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { buildAuthUrl, newOAuthState } from "@/lib/google";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return NextResponse.redirect(new URL("/login", req.url));
  try {
    return NextResponse.redirect(await buildAuthUrl(await newOAuthState()));
  } catch (e) {
    return NextResponse.redirect(new URL(`/admin/google?err=${encodeURIComponent((e as Error).message)}`, req.url));
  }
}
