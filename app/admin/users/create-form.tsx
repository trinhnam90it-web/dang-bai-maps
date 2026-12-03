"use client";

import { useActionState } from "react";
import { createUserAction } from "../../actions";

export default function CreateUserForm({ locations }: { locations: { id: number; title: string }[] }) {
  const [state, action, pending] = useActionState(createUserAction, undefined);
  const v = state?.values ?? {};
  const locs = (v.locs ?? "").split(",");
  return (
    <form action={action} key={JSON.stringify(v)}>
      {state?.error && <div className="alert err">{state.error}</div>}
      {state?.message && <div className="alert ok">{state.message}</div>}
      <div className="grid2">
        <div><label>Họ tên</label><input type="text" name="name" required defaultValue={v.name} /></div>
        <div><label>Email đăng nhập</label><input type="email" name="email" required defaultValue={v.email} /></div>
        <div><label>Mật khẩu (tối thiểu 8 ký tự)</label><input type="text" name="password" required minLength={8} defaultValue={v.password} /></div>
        <div>
          <label>Vai trò</label>
          <select name="role" defaultValue={v.role ?? "staff"}>
            <option value="staff">Nhân viên (chỉ đăng lên địa điểm được giao)</option>
            <option value="admin">Quản trị (toàn quyền)</option>
          </select>
        </div>
      </div>
      <label>Được đăng lên các địa điểm</label>
      {locations.map((l) => (
        <label key={l.id} className="check"><input type="checkbox" name="location_ids" value={l.id} defaultChecked={locs.includes(String(l.id))} /> {l.title}</label>
      ))}
      <div style={{ marginTop: 12 }}><button className="btn" disabled={pending}>Tạo tài khoản</button></div>
    </form>
  );
}
