import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { deleteUserAction, resetPasswordAction, updateUserLocationsAction } from "../../actions";
import ConfirmButton from "../../confirm-button";
import Nav from "../../nav";
import CreateUserForm from "./create-form";

export const dynamic = "force-dynamic";

export default async function UsersPage({
  searchParams,
}: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const users = await sql<{ id: number; name: string; email: string; role: string; locs: number[] }[]>`
    select u.id, u.name, u.email, u.role,
      coalesce(array_agg(ul.location_id) filter (where ul.location_id is not null), '{}') as locs
    from users u left join user_locations ul on ul.user_id = u.id
    group by u.id order by u.role, u.name`;
  const locations = await sql<{ id: number; title: string }[]>`
    select id, title from locations where active order by title`;

  return (
    <>
      <Nav user={me} />
      <main>
        <h1>Nhân viên</h1>
        {sp.msg && <div className="alert ok">{sp.msg}</div>}
        {sp.err && <div className="alert err">{sp.err}</div>}

        <div className="card">
          <h2>Thêm tài khoản</h2>
          <CreateUserForm locations={locations} />
        </div>

        {users.map((u) => (
          <div className="card" key={u.id}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <strong>{u.name}</strong> <span className="muted">{u.email}</span>{" "}
                <span className="badge b-scheduled">{u.role === "admin" ? "Quản trị" : "Nhân viên"}</span>
              </div>
              {u.id !== me.id && (
                <form action={deleteUserAction}>
                  <input type="hidden" name="user_id" value={u.id} />
                  <ConfirmButton className="btn secondary small" message={`Xoá tài khoản ${u.name}?`}>Xoá tài khoản</ConfirmButton>
                </form>
              )}
            </div>

            {u.role === "staff" && (
              <form action={updateUserLocationsAction} style={{ marginTop: 8 }}>
                <input type="hidden" name="user_id" value={u.id} />
                <div className="muted">Được đăng lên:</div>
                <div className="row">
                  {locations.map((l) => (
                    <label key={l.id} className="check">
                      <input type="checkbox" name="location_ids" value={l.id} defaultChecked={u.locs.includes(l.id)} /> {l.title}
                    </label>
                  ))}
                </div>
                <button className="btn secondary small">Lưu phân quyền</button>
              </form>
            )}

            <form action={resetPasswordAction} className="row" style={{ marginTop: 10 }}>
              <input type="hidden" name="user_id" value={u.id} />
              <input type="text" name="password" placeholder="Mật khẩu mới" minLength={8} required style={{ width: 220 }} />
              <button className="btn secondary small">Đổi mật khẩu</button>
            </form>
          </div>
        ))}
      </main>
    </>
  );
}
