import postgres from "postgres";

declare global {
  // eslint-disable-next-line no-var
  var __sql: ReturnType<typeof postgres> | undefined;
}

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu biến môi trường DATABASE_URL");
  // prepare: false để chạy được qua Supabase pooler (transaction mode)
  return postgres(url, { prepare: false, max: Number(process.env.DB_MAX_CONNECTIONS) || 5 });
}

type Sql = ReturnType<typeof postgres>;
const getSql = (): Sql => globalThis.__sql ?? (globalThis.__sql = createClient());

/** Kết nối DB được tạo khi dùng lần đầu (để build không cần DATABASE_URL). */
export const sql = new Proxy((() => {}) as unknown as Sql, {
  apply: (_t, _this, args) => (getSql() as unknown as (...a: unknown[]) => unknown)(...args),
  get: (_t, prop) => {
    const s = getSql() as unknown as Record<string | symbol, unknown>;
    const v = s[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(s) : v;
  },
}) as Sql;

export type Role = "admin" | "staff";

export interface UserRow {
  id: number;
  email: string;
  name: string;
  password_hash: string;
  role: Role;
  created_at: Date;
}

export interface LocationRow {
  id: number;
  account_name: string;
  location_name: string;
  title: string;
  address: string | null;
  phone: string | null;
  website: string | null;
  active: boolean;
}

export type PostStatus =
  | "pending_approval"
  | "scheduled"
  | "publishing"
  | "published"
  | "failed"
  | "rejected";

export interface PostRow {
  id: number;
  location_id: number;
  author_id: number | null;
  summary: string;
  photo_url: string | null;
  cta_type: string | null;
  cta_url: string | null;
  scheduled_at: Date;
  status: PostStatus;
  google_post_name: string | null;
  google_search_url: string | null;
  error: string | null;
  created_at: Date;
  published_at: Date | null;
}

export async function getSetting(key: string, fallback: string): Promise<string> {
  const rows = await sql<{ value: string }[]>`select value from settings where key = ${key}`;
  return rows[0]?.value ?? fallback;
}

export async function setSetting(key: string, value: string) {
  await sql`
    insert into settings (key, value) values (${key}, ${value})
    on conflict (key) do update set value = excluded.value`;
}
