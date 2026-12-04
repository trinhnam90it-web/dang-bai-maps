import { randomBytes } from "node:crypto";
import { getConfig } from "./config";
import { decrypt, encrypt } from "./crypto";
import { getSetting, setSetting, sql } from "./db";

export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/business.manage",
  "openid",
  "email",
];

/**
 * Mọi request tới Google đi qua hàm này. Khi chạy thử nghiệm, đặt
 * GOOGLE_API_MOCK_URL để chuyển hết sang một server giả lập.
 */
function gurl(host: string, path: string): string {
  const mock = process.env.GOOGLE_API_MOCK_URL;
  return mock ? `${mock.replace(/\/$/, "")}/${host}${path}` : `https://${host}${path}`;
}

async function clientId() {
  const v = await getConfig("GOOGLE_CLIENT_ID");
  if (!v) throw new Error("Chưa nhập Google Client ID (Cài đặt).");
  return v;
}
async function clientSecret() {
  const v = await getConfig("GOOGLE_CLIENT_SECRET");
  if (!v) throw new Error("Chưa nhập Google Client Secret (Cài đặt).");
  return v;
}

export async function googleConfigured() {
  return Boolean((await getConfig("GOOGLE_CLIENT_ID")) && (await getConfig("GOOGLE_CLIENT_SECRET")));
}

/** Tạo mã state lưu phía máy chủ (hết hạn sau 15 phút) để chống giả mạo callback. */
export async function newOAuthState(): Promise<string> {
  const state = randomBytes(16).toString("hex");
  await setSetting("oauth_state", JSON.stringify({ state, exp: Date.now() + 15 * 60 * 1000 }));
  return state;
}

export async function consumeOAuthState(state: string | null): Promise<boolean> {
  const raw = await getSetting("oauth_state", "");
  await setSetting("oauth_state", "");
  if (!raw || !state) return false;
  try {
    const v = JSON.parse(raw);
    return v.state === state && v.exp > Date.now();
  } catch {
    return false;
  }
}
export function redirectUri() {
  const app = process.env.APP_URL;
  if (!app) throw new Error("Thiếu APP_URL");
  // Bản cài trên máy dùng kiểu "Desktop app" của Google: chuyển hướng về trang gốc
  if (process.env.OAUTH_LOOPBACK === "1") return `${app.replace(/\/$/, "")}/`;
  return `${app.replace(/\/$/, "")}/api/google/callback`;
}

export class GoogleApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function readError(res: Response): Promise<GoogleApiError> {
  let msg = `${res.status} ${res.statusText}`;
  try {
    const body = await res.json();
    msg = body?.error?.message ?? body?.error_description ?? JSON.stringify(body);
  } catch {
    /* ignore */
  }
  return new GoogleApiError(res.status, msg);
}

export async function buildAuthUrl(state: string): Promise<string> {
  const params = new URLSearchParams({
    client_id: await clientId(),
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `${gurl("accounts.google.com", "/o/oauth2/v2/auth")}?${params}`;
}

interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
}

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(gurl("oauth2.googleapis.com", "/token"), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: await clientId(), client_secret: await clientSecret(), ...body }),
    cache: "no-store",
  });
  if (!res.ok) throw await readError(res);
  return res.json();
}

/** Đổi code lấy token, lưu refresh token (đã mã hoá) vào DB. */
export async function completeOAuth(code: string): Promise<string | null> {
  const tok = await tokenRequest({
    code,
    grant_type: "authorization_code",
    redirect_uri: redirectUri(),
  });
  if (!tok.refresh_token) {
    throw new Error(
      "Google không trả refresh token. Vào myaccount.google.com/permissions gỡ quyền của app rồi kết nối lại.",
    );
  }
  let email: string | null = null;
  try {
    const res = await fetch(gurl("openidconnect.googleapis.com", "/v1/userinfo"), {
      headers: { Authorization: `Bearer ${tok.access_token}` },
      cache: "no-store",
    });
    if (res.ok) email = (await res.json()).email ?? null;
  } catch {
    /* không bắt buộc */
  }
  await sql`
    insert into google_connection (id, google_email, refresh_token_enc, updated_at)
    values (1, ${email}, ${encrypt(tok.refresh_token)}, now())
    on conflict (id) do update set google_email = excluded.google_email,
      refresh_token_enc = excluded.refresh_token_enc, updated_at = now()`;
  cachedToken = { token: tok.access_token, expiresAt: Date.now() + (tok.expires_in - 60) * 1000 };
  return email;
}

let cachedToken: { token: string; expiresAt: number } | null = null;

export async function getConnection() {
  const rows = await sql<{ google_email: string | null; updated_at: Date }[]>`
    select google_email, updated_at from google_connection where id = 1`;
  return rows[0] ?? null;
}

export async function disconnectGoogle() {
  await sql`delete from google_connection where id = 1`;
  cachedToken = null;
}

async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.token;
  const rows = await sql<{ refresh_token_enc: string }[]>`
    select refresh_token_enc from google_connection where id = 1`;
  if (!rows[0]) throw new Error("Chưa kết nối tài khoản Google (Admin > Kết nối Google).");
  const tok = await tokenRequest({
    refresh_token: decrypt(rows[0].refresh_token_enc),
    grant_type: "refresh_token",
  });
  cachedToken = { token: tok.access_token, expiresAt: Date.now() + (tok.expires_in - 60) * 1000 };
  return tok.access_token;
}

async function gfetch(host: string, path: string, init: RequestInit = {}): Promise<Response> {
  const token = await accessToken();
  const res = await fetch(gurl(host, path), {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });
  if (!res.ok) throw await readError(res);
  return res;
}

interface GAccount {
  name: string;
  accountName?: string;
}
interface GLocation {
  name: string;
  title?: string;
  storefrontAddress?: {
    addressLines?: string[];
    locality?: string;
    administrativeArea?: string;
  };
  phoneNumbers?: { primaryPhone?: string };
  websiteUri?: string;
}

/** Lấy toàn bộ địa điểm từ Google và lưu/cập nhật vào DB. Trả về số địa điểm. */
export async function syncLocations(): Promise<number> {
  const accounts: GAccount[] = [];
  let pageToken = "";
  do {
    const q = new URLSearchParams({ pageSize: "20" });
    if (pageToken) q.set("pageToken", pageToken);
    const res = await gfetch("mybusinessaccountmanagement.googleapis.com", `/v1/accounts?${q}`);
    const body = await res.json();
    accounts.push(...(body.accounts ?? []));
    pageToken = body.nextPageToken ?? "";
  } while (pageToken);

  let count = 0;
  for (const acc of accounts) {
    pageToken = "";
    do {
      const q = new URLSearchParams({
        pageSize: "100",
        readMask: "name,title,storefrontAddress,phoneNumbers,websiteUri",
      });
      if (pageToken) q.set("pageToken", pageToken);
      const res = await gfetch(
        "mybusinessbusinessinformation.googleapis.com",
        `/v1/${acc.name}/locations?${q}`,
      );
      const body = await res.json();
      for (const loc of (body.locations ?? []) as GLocation[]) {
        const a = loc.storefrontAddress;
        const address = a
          ? [...(a.addressLines ?? []), a.locality, a.administrativeArea].filter(Boolean).join(", ")
          : null;
        await sql`
          insert into locations (account_name, location_name, title, address, phone, website, synced_at)
          values (${acc.name}, ${loc.name}, ${loc.title ?? loc.name}, ${address},
                  ${loc.phoneNumbers?.primaryPhone ?? null}, ${loc.websiteUri ?? null}, now())
          on conflict (location_name) do update set
            account_name = excluded.account_name, title = excluded.title,
            address = excluded.address, phone = excluded.phone,
            website = excluded.website, synced_at = now()`;
        count++;
      }
      pageToken = body.nextPageToken ?? "";
    } while (pageToken);
  }
  return count;
}

export const CTA_TYPES = ["CALL", "LEARN_MORE", "ORDER", "SHOP", "BOOK", "SIGN_UP"] as const;
export type CtaType = (typeof CTA_TYPES)[number];

export interface LocalPostInput {
  accountName: string; // accounts/123
  locationName: string; // locations/456
  summary: string;
  photoUrl?: string | null;
  ctaType?: string | null;
  ctaUrl?: string | null;
}

/** Đăng 1 bài "Có gì mới" lên 1 địa điểm. */
export async function createLocalPost(input: LocalPostInput) {
  const body: Record<string, unknown> = {
    languageCode: "vi",
    summary: input.summary,
    topicType: "STANDARD",
  };
  if (input.ctaType) {
    body.callToAction =
      input.ctaType === "CALL"
        ? { actionType: "CALL" }
        : { actionType: input.ctaType, url: input.ctaUrl };
  }
  if (input.photoUrl) body.media = [{ mediaFormat: "PHOTO", sourceUrl: input.photoUrl }];

  const res = await gfetch(
    "mybusiness.googleapis.com",
    `/v4/${input.accountName}/${input.locationName}/localPosts`,
    { method: "POST", body: JSON.stringify(body) },
  );
  const post = await res.json();
  return { name: post.name as string, searchUrl: (post.searchUrl as string) ?? null };
}

export async function deleteLocalPost(postName: string) {
  await gfetch("mybusiness.googleapis.com", `/v4/${postName}`, { method: "DELETE" });
}
