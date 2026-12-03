import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql, type UserRow } from "./db";

const COOKIE = "gbp_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 ngày

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET phải dài ít nhất 32 ký tự");
  return new TextEncoder().encode(s);
}

export type SessionUser = Pick<UserRow, "id" | "email" | "name" | "role">;

export async function createSession(userId: number) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const uid = Number(payload.uid);
    const rows = await sql<SessionUser[]>`
      select id, email, name, role from users where id = ${uid}`;
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}

/** Danh sách id địa điểm mà người dùng được phép đăng (admin: tất cả). */
export async function allowedLocationIds(user: SessionUser): Promise<number[]> {
  const rows =
    user.role === "admin"
      ? await sql<{ id: number }[]>`select id from locations where active`
      : await sql<{ id: number }[]>`
          select l.id from locations l
          join user_locations ul on ul.location_id = l.id
          where ul.user_id = ${user.id} and l.active`;
  return rows.map((r) => r.id);
}
