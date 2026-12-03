import { sql, type LocationRow, type PostRow } from "./db";
import { createLocalPost } from "./google";

type ClaimedPost = PostRow & Pick<LocationRow, "account_name" | "location_name">;

async function publishClaimed(post: ClaimedPost) {
  try {
    const result = await createLocalPost({
      accountName: post.account_name,
      locationName: post.location_name,
      summary: post.summary,
      photoUrl: post.photo_url,
      ctaType: post.cta_type,
      ctaUrl: post.cta_url,
    });
    await sql`
      update posts set status = 'published', published_at = now(), error = null,
        google_post_name = ${result.name}, google_search_url = ${result.searchUrl}
      where id = ${post.id}`;
    return true;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await sql`update posts set status = 'failed', error = ${msg.slice(0, 1000)} where id = ${post.id}`;
    return false;
  }
}

/**
 * Nhận (khoá) các bài đến hạn rồi đăng. "for update skip locked" để 2 lần chạy
 * cron cùng lúc không đăng trùng 1 bài.
 */
async function claim(where: "due" | number[]): Promise<ClaimedPost[]> {
  const ids =
    where === "due"
      ? sql`select id from posts where status = 'scheduled' and scheduled_at <= now()
            order by scheduled_at limit 25 for update skip locked`
      : sql`select id from posts where status = 'scheduled' and scheduled_at <= now()
            and id in ${sql(where)} for update skip locked`;
  return sql<ClaimedPost[]>`
    with c as (${ids})
    update posts p set status = 'publishing'
    from c, locations l
    where p.id = c.id and l.id = p.location_id
    returning p.*, l.account_name, l.location_name`;
}

export async function publishDue() {
  const posts = await claim("due");
  let ok = 0;
  for (const p of posts) if (await publishClaimed(p)) ok++;
  return { attempted: posts.length, published: ok };
}

/** Đăng ngay các bài vừa tạo với lựa chọn "Đăng ngay". */
export async function publishNow(ids: number[]) {
  if (ids.length === 0) return { attempted: 0, published: 0 };
  const posts = await claim(ids);
  let ok = 0;
  for (const p of posts) if (await publishClaimed(p)) ok++;
  return { attempted: posts.length, published: ok };
}
