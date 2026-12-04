import { requireAdmin } from "@/lib/auth";
import { getConfig, isFromEnv, type ConfigKey } from "@/lib/config";
import { getSetting } from "@/lib/db";
import { redirectUri } from "@/lib/google";
import { saveKeysAction, saveSettingsAction } from "../../actions";
import Nav from "../../nav";

export const dynamic = "force-dynamic";

const KEY_FIELDS: { key: ConfigKey; label: string; hint: string; secret: boolean }[] = [
  { key: "GOOGLE_CLIENT_ID", label: "Google Client ID", hint: "Dạng 1234...apps.googleusercontent.com", secret: false },
  { key: "GOOGLE_CLIENT_SECRET", label: "Google Client Secret", hint: "Dạng GOCSPX-...", secret: true },
  { key: "ANTHROPIC_API_KEY", label: "Khoá AI (Anthropic API key) – không bắt buộc", hint: "Dạng sk-ant-... Dùng cho nút \"AI viết bài\".", secret: true },
];

function mask(v: string) {
  return v.length <= 10 ? "••••" : `${v.slice(0, 6)}••••${v.slice(-4)}`;
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const user = await requireAdmin();
  const sp = await searchParams;
  const requireApproval = (await getSetting("require_approval", "0")) === "1";
  const defaultCtaUrl = await getSetting("default_cta_url", "");
  const values = Object.fromEntries(
    await Promise.all(KEY_FIELDS.map(async (f) => [f.key, await getConfig(f.key)] as const)),
  );
  let callback = "";
  try {
    // Bản cài trên máy (kiểu "Desktop app") không cần khai báo Redirect URI
    if (process.env.OAUTH_LOOPBACK !== "1") callback = redirectUri();
  } catch {
    /* chưa có APP_URL */
  }

  return (
    <>
      <Nav user={user} />
      <main>
        <h1>Cài đặt</h1>
        {sp.msg && <div className="alert ok">{sp.msg}</div>}

        <form action={saveKeysAction} className="card">
          <h2>Khoá kết nối</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            Khoá được mã hoá và chỉ lưu trên máy này. Để trống ô nào thì giữ nguyên khoá cũ.
          </p>
          {callback && (
            <p className="hint">
              Địa chỉ chuyển hướng (Redirect URI) của phần mềm: <code>{callback}</code>
            </p>
          )}
          {KEY_FIELDS.map((f) => {
            const v = values[f.key] as string;
            return (
              <div key={f.key}>
                <label>{f.label}</label>
                {isFromEnv(f.key) ? (
                  <div className="muted">Đã cấu hình trên máy chủ.</div>
                ) : (
                  <>
                    <input
                      type={f.secret ? "password" : "text"}
                      name={f.key}
                      autoComplete="off"
                      placeholder={v ? `Đã lưu: ${f.secret ? mask(v) : v}` : "Chưa nhập"}
                    />
                    <div className="hint">
                      {f.hint}
                      {v && (
                        <label className="check" style={{ display: "inline-flex", margin: "0 0 0 12px" }}>
                          <input type="checkbox" name={`clear_${f.key}`} /> Xoá khoá này
                        </label>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
          <div style={{ marginTop: 14 }}><button className="btn">Lưu khoá</button></div>
        </form>

        <form action={saveSettingsAction} className="card">
          <h2>Đăng bài</h2>
          <label className="check">
            <input type="checkbox" name="require_approval" defaultChecked={requireApproval} />
            <span><strong>Bài của nhân viên phải được duyệt</strong> trước khi đăng lên Google</span>
          </label>
          <label>Link mặc định cho nút bấm (website của bạn)</label>
          <input type="url" name="default_cta_url" defaultValue={defaultCtaUrl} placeholder="https://..." />
          <div style={{ marginTop: 14 }}><button className="btn">Lưu</button></div>
        </form>
      </main>
    </>
  );
}
