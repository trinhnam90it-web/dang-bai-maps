import Link from "next/link";
import type { SessionUser } from "@/lib/auth";
import { logoutAction } from "./actions";

export default function Nav({ user }: { user: SessionUser }) {
  return (
    <nav className="nav">
      <Link href="/" className="brand">📍 Đăng bài Maps</Link>
      <Link href="/">Bài đăng</Link>
      <Link href="/posts/new">+ Tạo bài</Link>
      {user.role === "admin" && (
        <>
          <Link href="/admin/google">Kết nối Google</Link>
          <Link href="/admin/users">Nhân viên</Link>
          <Link href="/admin/settings">Cài đặt</Link>
        </>
      )}
      <span className="spacer" />
      <span className="who">{user.name} ({user.role === "admin" ? "Quản trị" : "Nhân viên"})</span>
      <form action={logoutAction}>
        <button className="btn secondary small">Đăng xuất</button>
      </form>
    </nav>
  );
}
