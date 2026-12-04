"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  allowedLocationIds, createSession, destroySession, requireAdmin, requireUser,
} from "@/lib/auth";
import { CONFIG_KEYS, isFromEnv, setConfig } from "@/lib/config";
import { getSetting, setSetting, sql } from "@/lib/db";
import { CTA_TYPES, deleteLocalPost, disconnectGoogle, syncLocations } from "@/lib/google";
import { publishNow } from "@/lib/publish";
import { uploadEnabled, uploadImage } from "@/lib/storage";

export type FormState = { error?: string; message?: string; values?: Record<string, string> } | undefined;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/* ---------- Đăng nhập ---------- */

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  const rows = await sql<{ id: number; password_hash: string }[]>`
    select id, password_hash from users where email = ${email}`;
  if (!rows[0] || !(await bcrypt.compare(password, rows[0].password_hash))) {
    return { error: "Sai email hoặc mật khẩu.", values: { email } };
  }
  await createSession(rows[0].id);
  redirect("/");
}

/** Tạo tài khoản quản trị đầu tiên (chỉ chạy được khi chưa có người dùng nào). */
export async function setupAction(_: FormState, fd: FormData): Promise<FormState> {
  const [{ count }] = await sql<{ count: number }[]>`select count(*)::int as count from users`;
  if (count > 0) return { error: "Đã có tài khoản quản trị. Hãy đăng nhập." };
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  const values = { name, email };
  if (!name || !email.includes("@")) return { error: "Nhập tên và email hợp lệ.", values };
  if (password.length < 8) return { error: "Mật khẩu tối thiểu 8 ký tự.", values };
  const [u] = await sql<{ id: number }[]>`
    insert into users (email, name, password_hash, role)
    values (${email}, ${name}, ${await bcrypt.hash(password, 10)}, 'admin') returning id`;
  await createSession(u.id);
  redirect("/admin/google");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

/* ---------- Bài đăng ---------- */

interface DraftPost {
  location_id: number;
  summary: string;
}

export async function createPostsAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();

  let drafts: DraftPost[];
  try {
    drafts = JSON.parse(str(fd, "posts"));
  } catch {
    return { error: "Dữ liệu bài viết không hợp lệ." };
  }
  drafts = drafts
    .map((d) => ({ location_id: Number(d.location_id), summary: String(d.summary ?? "").trim() }))
    .filter((d) => d.summary);
  if (drafts.length === 0) return { error: "Chọn ít nhất 1 địa điểm và nhập nội dung." };
  if (drafts.some((d) => d.summary.length > 1500)) {
    return { error: "Mỗi bài tối đa 1500 ký tự." };
  }

  const allowed = new Set(await allowedLocationIds(user));
  if (drafts.some((d) => !allowed.has(d.location_id))) {
    return { error: "Bạn không có quyền đăng lên một trong các địa điểm đã chọn." };
  }

  // Ảnh: tải file lên, hoặc dùng link có sẵn
  let photoUrl: string | null = str(fd, "photo_url") || null;
  const file = fd.get("photo_file");
  if (file instanceof File && file.size > 0) {
    if (!uploadEnabled()) return { error: "Chưa cấu hình nơi lưu ảnh. Hãy dán link ảnh." };
    try {
      photoUrl = await uploadImage(file);
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  if (photoUrl && !/^https:\/\//.test(photoUrl)) return { error: "Link ảnh phải bắt đầu bằng https://" };

  const ctaType = str(fd, "cta_type") || null;
  const ctaUrl = str(fd, "cta_url") || null;
  if (ctaType && !(CTA_TYPES as readonly string[]).includes(ctaType)) return { error: "Nút bấm không hợp lệ." };
  if (ctaType && ctaType !== "CALL" && !ctaUrl) return { error: "Nút bấm này cần đường link." };

  let scheduledAt = new Date();
  if (str(fd, "schedule_mode") === "later") {
    scheduledAt = new Date(str(fd, "scheduled_at"));
    if (isNaN(scheduledAt.getTime())) return { error: "Thời gian hẹn đăng không hợp lệ." };
  }

  const needApproval = user.role !== "admin" && (await getSetting("require_approval", "0")) === "1";
  const status = needApproval ? "pending_approval" : "scheduled";

  const ids: number[] = [];
  for (const d of drafts) {
    const [row] = await sql<{ id: number }[]>`
      insert into posts (location_id, author_id, summary, photo_url, cta_type, cta_url, scheduled_at, status)
      values (${d.location_id}, ${user.id}, ${d.summary}, ${photoUrl}, ${ctaType},
              ${ctaType === "CALL" ? null : ctaUrl}, ${scheduledAt}, ${status})
      returning id`;
    ids.push(row.id);
  }

  let msg = `Đã tạo ${ids.length} bài.`;
  if (status === "scheduled" && scheduledAt <= new Date()) {
    const r = await publishNow(ids);
    msg = `Đã đăng ${r.published}/${r.attempted} bài.`;
    if (r.published < r.attempted) msg += " Có bài bị lỗi, xem chi tiết trong danh sách.";
  } else if (needApproval) {
    msg += " Bài đang chờ quản trị viên duyệt.";
  } else {
    msg += " Bài sẽ tự đăng đúng giờ đã hẹn.";
  }
  revalidatePath("/");
  redirect(`/?msg=${encodeURIComponent(msg)}`);
}

async function loadPost(id: number) {
  const rows = await sql<{ id: number; author_id: number | null; status: string; google_post_name: string | null; scheduled_at: Date }[]>`
    select id, author_id, status, google_post_name, scheduled_at from posts where id = ${id}`;
  return rows[0] ?? null;
}

export async function approvePostAction(fd: FormData) {
  const admin = await requireAdmin();
  const id = Number(fd.get("id"));
  await sql`update posts set status = 'scheduled', approved_by = ${admin.id}
            where id = ${id} and status = 'pending_approval'`;
  await publishNow([id]); // chỉ đăng nếu đã tới giờ hẹn
  revalidatePath("/");
}

export async function rejectPostAction(fd: FormData) {
  const admin = await requireAdmin();
  await sql`update posts set status = 'rejected', approved_by = ${admin.id}
            where id = ${Number(fd.get("id"))} and status = 'pending_approval'`;
  revalidatePath("/");
}

export async function retryPostAction(fd: FormData) {
  const user = await requireUser();
  const post = await loadPost(Number(fd.get("id")));
  if (!post || post.status !== "failed") return;
  if (user.role !== "admin" && post.author_id !== user.id) return;
  await sql`update posts set status = 'scheduled', scheduled_at = now(), error = null where id = ${post.id}`;
  await publishNow([post.id]);
  revalidatePath("/");
}

export async function deletePostAction(fd: FormData) {
  const user = await requireUser();
  const post = await loadPost(Number(fd.get("id")));
  if (!post) return;
  const isOwner = post.author_id === user.id;
  if (user.role !== "admin" && !(isOwner && post.status !== "published")) return;
  if (post.status === "published" && post.google_post_name) {
    try {
      await deleteLocalPost(post.google_post_name);
    } catch (e) {
      redirect(`/?err=${encodeURIComponent("Không xoá được trên Google: " + (e as Error).message)}`);
    }
  }
  await sql`delete from posts where id = ${post.id}`;
  revalidatePath("/");
}

/* ---------- Quản trị: Google & địa điểm ---------- */

export async function syncLocationsAction() {
  await requireAdmin();
  let target: string;
  try {
    const n = await syncLocations();
    target = `/admin/google?msg=${encodeURIComponent(`Đã đồng bộ ${n} địa điểm.`)}`;
  } catch (e) {
    target = `/admin/google?err=${encodeURIComponent((e as Error).message)}`;
  }
  redirect(target);
}

export async function toggleLocationAction(fd: FormData) {
  await requireAdmin();
  await sql`update locations set active = not active where id = ${Number(fd.get("id"))}`;
  revalidatePath("/admin/google");
}

export async function disconnectGoogleAction() {
  await requireAdmin();
  await disconnectGoogle();
  revalidatePath("/admin/google");
}

/* ---------- Quản trị: nhân viên ---------- */

export async function createUserAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  const role = str(fd, "role") === "admin" ? "admin" : "staff";
  const values = { name, email, password, role, locs: fd.getAll("location_ids").join(",") };
  if (!name || !email.includes("@")) return { error: "Nhập tên và email hợp lệ.", values };
  if (password.length < 8) return { error: "Mật khẩu tối thiểu 8 ký tự.", values };
  const exists = await sql`select 1 from users where email = ${email}`;
  if (exists.length) return { error: "Email này đã có tài khoản.", values };
  const [u] = await sql<{ id: number }[]>`
    insert into users (email, name, password_hash, role)
    values (${email}, ${name}, ${await bcrypt.hash(password, 10)}, ${role}) returning id`;
  const locIds = fd.getAll("location_ids").map(Number);
  for (const lid of locIds) {
    await sql`insert into user_locations (user_id, location_id) values (${u.id}, ${lid}) on conflict do nothing`;
  }
  revalidatePath("/admin/users");
  return { message: `Đã tạo tài khoản cho ${name}. Gửi email và mật khẩu cho nhân viên để đăng nhập.` };
}

export async function updateUserLocationsAction(fd: FormData) {
  await requireAdmin();
  const userId = Number(fd.get("user_id"));
  const locIds = fd.getAll("location_ids").map(Number);
  await sql.begin(async (tx) => {
    await tx`delete from user_locations where user_id = ${userId}`;
    for (const lid of locIds) {
      await tx`insert into user_locations (user_id, location_id) values (${userId}, ${lid})`;
    }
  });
  revalidatePath("/admin/users");
}

export async function resetPasswordAction(fd: FormData) {
  await requireAdmin();
  const password = str(fd, "password");
  if (password.length < 8) redirect(`/admin/users?err=${encodeURIComponent("Mật khẩu tối thiểu 8 ký tự.")}`);
  await sql`update users set password_hash = ${await bcrypt.hash(password, 10)} where id = ${Number(fd.get("user_id"))}`;
  redirect(`/admin/users?msg=${encodeURIComponent("Đã đổi mật khẩu.")}`);
}

export async function deleteUserAction(fd: FormData) {
  const admin = await requireAdmin();
  const id = Number(fd.get("user_id"));
  if (id === admin.id) return;
  await sql`delete from users where id = ${id}`;
  revalidatePath("/admin/users");
}

/* ---------- Quản trị: cài đặt ---------- */

export async function saveSettingsAction(fd: FormData) {
  await requireAdmin();
  await setSetting("require_approval", fd.get("require_approval") ? "1" : "0");
  await setSetting("default_cta_url", str(fd, "default_cta_url"));
  redirect(`/admin/settings?msg=${encodeURIComponent("Đã lưu cài đặt.")}`);
}

/** Lưu khoá Google / AI. Ô để trống thì giữ nguyên khoá cũ; tick "xoá" để xoá. */
export async function saveKeysAction(fd: FormData) {
  await requireAdmin();
  for (const key of CONFIG_KEYS) {
    if (isFromEnv(key)) continue;
    const v = str(fd, key);
    if (fd.get(`clear_${key}`)) await setConfig(key, "");
    else if (v) await setConfig(key, v);
  }
  redirect(`/admin/settings?msg=${encodeURIComponent("Đã lưu khoá.")}`);
}
