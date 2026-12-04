import { decrypt, encrypt } from "./crypto";
import { getSetting, setSetting } from "./db";

/**
 * Các khoá cấu hình: ưu tiên biến môi trường (bản chạy trên máy chủ),
 * nếu không có thì lấy từ màn hình Cài đặt (bản cài trên máy, lưu mã hoá trong DB).
 */
export const CONFIG_KEYS = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "ANTHROPIC_API_KEY"] as const;
export type ConfigKey = (typeof CONFIG_KEYS)[number];

export async function getConfig(key: ConfigKey): Promise<string> {
  const env = process.env[key];
  if (env) return env;
  const stored = await getSetting(`cfg:${key}`, "");
  if (!stored) return "";
  try {
    return decrypt(stored);
  } catch {
    return "";
  }
}

export function isFromEnv(key: ConfigKey) {
  return Boolean(process.env[key]);
}

export async function setConfig(key: ConfigKey, value: string) {
  await setSetting(`cfg:${key}`, value ? encrypt(value) : "");
}
