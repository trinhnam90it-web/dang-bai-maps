import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { CTA_LABEL, fmtTime, STATUS_LABEL } from "@/lib/format";
import {
  approvePostAction, deletePostAction, rejectPostAction, retryPostAction,
} from "./actions";
import ConfirmButton from "./confirm-button";
import Nav from "./nav";

export const dynamic = "force-dynamic";

interface Row {
  id: number;
  summary: string;
  photo_url: string | null;
  cta_type: string | null;
  status: string;
  error: string | null;
  scheduled_at: Date;
  published_at: Date | null;
  google_search_url: string | null;
  author_id: number | null;
  author: string | null;
  location: string;
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string; err?: string; status?: string; code?: string; state?: string; error?: string }>;
}) {
  const sp = await searchParams;
  // Google quay về trang gốc (bản cài trên máy) -> chuyển sang xử lý kết nối
  if (sp.state && (sp.code || sp.error)) {
    const q = new URLSearchParams();
    for (const k of ["code", "state", "error"] as const) if (sp[k]) q.set(k, sp[k]!);
    redirect(`/api/google/callback?${q}`);
  }
  const user = await requireUser();
  const status = sp.status && STATUS_LABEL[sp.status] ? sp.status : null;
  const mineOnly = user.role !== "admin";

  const rows = await sql<Row[]>`
    select p.id, p.summary, p.photo_url, p.cta_type, p.status, p.error, p.scheduled_at,
           p.published_at, p.google_search_url, p.author_id, u.name as author, l.title as location
    from posts p
    join locations l on l.id = p.location_id
    left join users u on u.id = p.author_id
    where (${status}::text is null or p.status = ${status})
      and (${!mineOnly} or p.author_id = ${user.id})
    order by p.created_at desc
    limit 200`;

  const [{ pending }] = await sql<{ pending: number }[]>`
    select count(*)::int as pending from posts where status = 'pending_approval'`;
  const [{ conn }] = await sql<{ conn: number }[]>`select count(*)::int as conn from google_connection`;

  return (
    <>
      <Nav user={user} />
      <main>
        {sp.msg && <div className="alert ok">{sp.msg}</div>}
        {sp.err && <div className="alert err">{sp.err}</div>}
        {user.role === "admin" && conn === 0 && (
          <div className="alert info">
            Chưa kết nối Google. <Link href="/admin/google">Kết nối ngay</Link> để bắt đầu đăng bài.
          </div>
        )}
        {user.role === "admin" && pending > 0 && (
          <div className="alert info">
            Có {pending} bài đang chờ duyệt. <Link href="/?status=pending_approval">Xem</Link>
          </div>
        )}

        <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
          <h1 style={{ margin: 0 }}>{mineOnly ? "Bài đăng của tôi" : "Tất cả bài đăng"}</h1>
          <Link href="/posts/new" className="btn">+ Tạo bài mới</Link>
        </div>

        <div className="row" style={{ marginBottom: 12, fontSize: 14 }}>
          <Link href="/">Tất cả</Link>
          {Object.entries(STATUS_LABEL).map(([k, v]) => (
            <Link key={k} href={`/?status=${k}`} style={status === k ? { fontWeight: 700 } : undefined}>{v}</Link>
          ))}
        </div>

        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th>Địa điểm</th>
                <th style={{ width: "42%" }}>Nội dung</th>
                <th>Thời gian</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={5} className="muted" style={{ padding: 24, textAlign: "center" }}>Chưa có bài đăng nào.</td></tr>
              )}
              {rows.map((r) => {
                const canDelete = user.role === "admin" || (r.author_id === user.id && r.status !== "published");
                return (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.location}</strong>
                      {r.author && <div className="muted">bởi {r.author}</div>}
                    </td>
                    <td>
                      <div className="summary">{r.summary}</div>
                      <div className="muted">
                        {r.photo_url && "🖼 Có ảnh · "}
                        {r.cta_type && `Nút: ${CTA_LABEL[r.cta_type] ?? r.cta_type}`}
                      </div>
                      {r.error && <div className="alert err" style={{ margin: "6px 0 0" }}>{r.error}</div>}
                    </td>
                    <td className="muted">
                      {r.published_at ? <>Đăng: {fmtTime(r.published_at)}</> : <>Hẹn: {fmtTime(r.scheduled_at)}</>}
                    </td>
                    <td>
                      <span className={`badge b-${r.status}`}>{STATUS_LABEL[r.status] ?? r.status}</span>
                      {r.google_search_url && (
                        <div><a href={r.google_search_url} target="_blank" rel="noreferrer" className="muted">Xem trên Google ↗</a></div>
                      )}
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        {user.role === "admin" && r.status === "pending_approval" && (
                          <>
                            <form action={approvePostAction}><input type="hidden" name="id" value={r.id} /><button className="btn small">Duyệt</button></form>
                            <form action={rejectPostAction}><input type="hidden" name="id" value={r.id} /><button className="btn secondary small">Từ chối</button></form>
                          </>
                        )}
                        {r.status === "failed" && (user.role === "admin" || r.author_id === user.id) && (
                          <form action={retryPostAction}><input type="hidden" name="id" value={r.id} /><button className="btn small">Thử lại</button></form>
                        )}
                        {canDelete && (
                          <form action={deletePostAction}>
                            <input type="hidden" name="id" value={r.id} />
                            <ConfirmButton className="btn secondary small"
                              message={r.status === "published" ? "Xoá bài này cả trên Google Maps?" : "Xoá bài này?"}>Xoá</ConfirmButton>
                          </form>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
