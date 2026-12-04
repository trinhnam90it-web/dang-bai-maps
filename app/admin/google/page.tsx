import { requireAdmin } from "@/lib/auth";
import { sql, type LocationRow } from "@/lib/db";
import { fmtTime } from "@/lib/format";
import { getConnection, googleConfigured } from "@/lib/google";
import { disconnectGoogleAction, syncLocationsAction, toggleLocationAction } from "../../actions";
import ConfirmButton from "../../confirm-button";
import Nav from "../../nav";

export const dynamic = "force-dynamic";

export default async function GooglePage({
  searchParams,
}: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const user = await requireAdmin();
  const sp = await searchParams;
  const conn = await getConnection();
  const locations = await sql<LocationRow[]>`select * from locations order by title`;
  const configured = await googleConfigured();

  return (
    <>
      <Nav user={user} />
      <main>
        <h1>Kết nối Google Business Profile</h1>
        {sp.msg && <div className="alert ok">{sp.msg}</div>}
        {sp.err && <div className="alert err">{sp.err}</div>}

        <div className="card">
          {!configured ? (
            <div className="alert err">Chưa nhập Google Client ID / Client Secret. Vào <a href="/admin/settings">Cài đặt</a> để nhập (xem file hướng dẫn).</div>
          ) : conn ? (
            <>
              <p>✅ Đã kết nối với <strong>{conn.google_email ?? "tài khoản Google"}</strong> (lúc {fmtTime(conn.updated_at)}).</p>
              <p className="muted">Nhân viên đăng bài qua kết nối này, không cần biết mật khẩu Google của bạn.</p>
              <div className="row">
                <form action={syncLocationsAction}><button className="btn">Đồng bộ lại địa điểm</button></form>
                <a className="btn secondary" href="/api/google/connect">Kết nối lại</a>
                <form action={disconnectGoogleAction}>
                  <ConfirmButton className="btn danger" message="Ngắt kết nối Google? Bài hẹn giờ sẽ không đăng được cho tới khi kết nối lại.">Ngắt kết nối</ConfirmButton>
                </form>
              </div>
            </>
          ) : (
            <>
              <p>Đăng nhập bằng tài khoản Google <strong>đang quản lý các địa điểm</strong> trên Google Maps và bấm Cho phép.</p>
              <a className="btn" href="/api/google/connect">Kết nối Google</a>
            </>
          )}
        </div>

        <div className="card" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr><th>Địa điểm</th><th>Địa chỉ</th><th>Điện thoại</th><th>Trạng thái</th><th></th></tr>
            </thead>
            <tbody>
              {locations.length === 0 && (
                <tr><td colSpan={5} className="muted" style={{ padding: 20, textAlign: "center" }}>Chưa có địa điểm.</td></tr>
              )}
              {locations.map((l) => (
                <tr key={l.id}>
                  <td><strong>{l.title}</strong><div className="muted">{l.location_name}</div></td>
                  <td>{l.address}</td>
                  <td>{l.phone}</td>
                  <td>{l.active ? <span className="badge b-published">Đang dùng</span> : <span className="badge b-rejected">Ẩn</span>}</td>
                  <td>
                    <form action={toggleLocationAction}>
                      <input type="hidden" name="id" value={l.id} />
                      <button className="btn secondary small">{l.active ? "Ẩn" : "Bật lại"}</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
