import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { LoginForm } from "../auth-forms";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const [{ count }] = await sql<{ count: number }[]>`select count(*)::int as count from users`;
  if (count === 0) redirect("/setup");
  if (await getCurrentUser()) redirect("/");
  return (
    <div className="auth card">
      <h1>📍 Đăng bài Google Maps</h1>
      <LoginForm />
    </div>
  );
}
