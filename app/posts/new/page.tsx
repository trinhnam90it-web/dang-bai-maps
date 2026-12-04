import { allowedLocationIds, requireUser } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { getSetting, sql, type LocationRow } from "@/lib/db";
import { uploadEnabled } from "@/lib/storage";
import Nav from "../../nav";
import Composer from "./composer";

export const dynamic = "force-dynamic";

export default async function NewPostPage() {
  const user = await requireUser();
  const ids = await allowedLocationIds(user);
  const locations = ids.length
    ? await sql<LocationRow[]>`select * from locations where id in ${sql(ids)} order by title`
    : [];
  const defaultCtaUrl = await getSetting("default_cta_url", "");
  const needApproval = user.role !== "admin" && (await getSetting("require_approval", "0")) === "1";

  return (
    <>
      <Nav user={user} />
      <main>
        <h1>Tạo bài đăng mới</h1>
        {locations.length === 0 ? (
          <div className="alert info">
            {user.role === "admin"
              ? "Chưa có địa điểm nào. Vào \"Kết nối Google\" để kết nối và đồng bộ địa điểm."
              : "Bạn chưa được giao địa điểm nào. Hãy nhờ quản trị viên phân quyền."}
          </div>
        ) : (
          <Composer
            locations={locations.map((l) => ({ id: l.id, title: l.title, address: l.address }))}
            defaultCtaUrl={defaultCtaUrl}
            canUpload={uploadEnabled()}
            aiEnabled={Boolean(await getConfig("ANTHROPIC_API_KEY"))}
            needApproval={needApproval}
          />
        )}
      </main>
    </>
  );
}
