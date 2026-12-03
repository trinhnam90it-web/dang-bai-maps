import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { SetupForm } from "../auth-forms";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const [{ count }] = await sql<{ count: number }[]>`select count(*)::int as count from users`;
  if (count > 0) redirect("/login");
  return (
    <div className="auth card">
      <h1>Thiết lập lần đầu</h1>
      <p className="muted">Tạo tài khoản quản trị (chủ doanh nghiệp). Sau đó bạn sẽ kết nối Google và tạo tài khoản cho nhân viên.</p>
      <SetupForm />
    </div>
  );
}
