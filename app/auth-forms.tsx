"use client";

import { useActionState } from "react";
import { loginAction, setupAction } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action}>
      {state?.error && <div className="alert err">{state.error}</div>}
      <label>Email</label>
      <input type="email" name="email" required autoFocus defaultValue={state?.values?.email} key={state?.values?.email} />
      <label>Mật khẩu</label>
      <input type="password" name="password" required />
      <div style={{ marginTop: 16 }}>
        <button className="btn" disabled={pending}>{pending ? "Đang đăng nhập..." : "Đăng nhập"}</button>
      </div>
    </form>
  );
}

export function SetupForm() {
  const [state, action, pending] = useActionState(setupAction, undefined);
  return (
    <form action={action}>
      {state?.error && <div className="alert err">{state.error}</div>}
      <label>Tên của bạn</label>
      <input type="text" name="name" required defaultValue={state?.values?.name} key={"n" + state?.values?.name} />
      <label>Email đăng nhập</label>
      <input type="email" name="email" required defaultValue={state?.values?.email} key={"e" + state?.values?.email} />
      <label>Mật khẩu (tối thiểu 8 ký tự)</label>
      <input type="password" name="password" required minLength={8} />
      <div style={{ marginTop: 16 }}>
        <button className="btn" disabled={pending}>Tạo tài khoản quản trị</button>
      </div>
    </form>
  );
}
