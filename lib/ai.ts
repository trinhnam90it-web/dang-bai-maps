import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { getConfig } from "./config";

export interface AiLocation {
  id: number;
  title: string;
  address: string | null;
}

export interface AiRequest {
  topic: string; // chủ đề / sản phẩm muốn đẩy
  notes?: string; // thông tin thêm: giá, khuyến mãi, số điện thoại...
  keywords?: string; // từ khoá SEO muốn nhắc tới
  tone?: string;
  locations: AiLocation[];
}

const ResultSchema = z.object({
  posts: z.array(
    z.object({
      location_id: z.number(),
      summary: z.string(),
    }),
  ),
});

const SYSTEM = `Bạn là chuyên gia viết bài đăng Google Business Profile (bài "Có gì mới" trên Google Maps) cho doanh nghiệp Việt Nam, tối ưu SEO địa phương.

Quy tắc cho mỗi bài:
- Viết tiếng Việt có dấu, tự nhiên, thân thiện, đúng chính tả.
- Dài 600–1200 ký tự (tối đa 1500). 1–2 câu đầu phải hấp dẫn vì Google chỉ hiện phần đầu.
- Nhắc tự nhiên tên khu vực (quận/huyện, tỉnh/thành) của đúng địa điểm đó và từ khoá chính 1–2 lần. Không nhồi từ khoá.
- Mỗi địa điểm một bài KHÁC NHAU rõ rệt (góc nhìn, mở bài, ví dụ khác nhau) để Google không coi là nội dung trùng lặp.
- Có lời kêu gọi hành động ở cuối (gọi điện, nhắn Zalo, ghé xưởng...).
- Không bịa giá, khuyến mãi, số điện thoại, giải thưởng hay cam kết không có trong thông tin được cung cấp.
- Không chèn đường link (Google có thể từ chối bài có link trong nội dung; link đặt ở nút bấm riêng).
- Không dùng hashtag quá 3 cái; có thể dùng vài emoji vừa phải.`;

let client: { key: string; c: Anthropic } | null = null;

export async function generatePosts(req: AiRequest): Promise<{ location_id: number; summary: string }[]> {
  const apiKey = await getConfig("ANTHROPIC_API_KEY");
  if (!apiKey) throw new Error("Chưa nhập khoá AI (Cài đặt) nên chưa dùng được AI viết bài.");
  if (client?.key !== apiKey) client = { key: apiKey, c: new Anthropic({ apiKey }) };

  const locList = req.locations
    .map((l) => `- location_id ${l.id}: "${l.title}"${l.address ? `, địa chỉ: ${l.address}` : ""}`)
    .join("\n");

  const prompt = `Viết ${req.locations.length} bài đăng, mỗi địa điểm dưới đây một bài.

Chủ đề / sản phẩm: ${req.topic}
${req.keywords ? `Từ khoá SEO: ${req.keywords}\n` : ""}${req.notes ? `Thông tin thêm (chỉ dùng thông tin này, không bịa): ${req.notes}\n` : ""}${req.tone ? `Giọng văn: ${req.tone}\n` : ""}
Các địa điểm:
${locList}

Trả về đúng một bài cho mỗi location_id ở trên.`;

  // fallbacks: nếu model chính từ chối, API tự chạy lại bằng model dự phòng
  const response = await client.c.beta.messages.parse({
    model: process.env.CLAUDE_MODEL || "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM,
    output_config: { effort: "low", format: betaZodOutputFormat(ResultSchema) },
    messages: [{ role: "user", content: prompt }],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("AI từ chối viết nội dung này. Hãy đổi chủ đề hoặc tự viết.");
  }
  const out = response.parsed_output;
  if (!out) throw new Error("AI trả về kết quả không đọc được, hãy thử lại.");

  const wanted = new Set(req.locations.map((l) => l.id));
  return out.posts
    .filter((p) => wanted.has(p.location_id))
    .map((p) => ({ location_id: p.location_id, summary: p.summary.trim().slice(0, 1500) }));
}
