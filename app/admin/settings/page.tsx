import { requireAdmin } from "@/lib/auth";
import { getSetting } from "@/lib/db";
import { saveSettingsAction } from "../../actions";
import Nav from "../../nav";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const user = await requireAdmin();
  const sp = await searchParams;
  const requireApproval = (await getSetting("require_approval", "0")) === "1";
  const defaultCtaUrl = await getSetting("default_cta_url", "");

  return (
    <>
      <Nav user={user} />
      <main>
        <h1>Cài đặt</h1>
        {sp.msg && <div className="alert ok">{sp.msg}</div>}
        <form action={saveSettingsAction} className="card">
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
