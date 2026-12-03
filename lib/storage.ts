import { randomUUID } from "node:crypto";

/** Có cấu hình Supabase Storage để tải ảnh lên không. */
export function uploadEnabled() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Tải ảnh lên bucket công khai của Supabase và trả về URL công khai.
 * Google cần tự tải ảnh từ URL này nên bucket phải để Public.
 */
export async function uploadImage(file: File): Promise<string> {
  const base = process.env.SUPABASE_URL!.replace(/\/$/, "");
  const bucket = process.env.SUPABASE_BUCKET || "post-images";
  if (!["image/jpeg", "image/png"].includes(file.type)) {
    throw new Error("Ảnh phải là JPG hoặc PNG.");
  }
  if (file.size < 10 * 1024) throw new Error("Ảnh quá nhỏ (Google yêu cầu tối thiểu 10 KB).");
  if (file.size > 5 * 1024 * 1024) throw new Error("Ảnh quá lớn (tối đa 5 MB).");

  const ext = file.type === "image/png" ? "png" : "jpg";
  const path = `${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;
  const res = await fetch(`${base}/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": file.type,
    },
    body: Buffer.from(await file.arrayBuffer()),
  });
  if (!res.ok) throw new Error(`Tải ảnh thất bại: ${res.status} ${await res.text()}`);
  return `${base}/storage/v1/object/public/${bucket}/${path}`;
}
