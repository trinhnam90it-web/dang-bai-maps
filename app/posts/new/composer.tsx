"use client";

import { useActionState, useMemo, useState } from "react";
import { createPostsAction } from "../../actions";

interface Loc {
  id: number;
  title: string;
  address: string | null;
}

const CTAS: [string, string][] = [
  ["", "Không có nút"],
  ["CALL", "Gọi ngay (dùng số điện thoại của địa điểm)"],
  ["LEARN_MORE", "Tìm hiểu thêm"],
  ["ORDER", "Đặt hàng"],
  ["SHOP", "Mua sắm"],
  ["BOOK", "Đặt lịch"],
  ["SIGN_UP", "Đăng ký"],
];

export default function Composer(props: {
  locations: Loc[];
  defaultCtaUrl: string;
  canUpload: boolean;
  aiEnabled: boolean;
  needApproval: boolean;
}) {
  const [state, formAction, submitting] = useActionState(createPostsAction, undefined);
  const [selected, setSelected] = useState<number[]>(props.locations.length === 1 ? [props.locations[0].id] : []);
  const [sameContent, setSameContent] = useState(true);
  const [shared, setShared] = useState("");
  const [perLoc, setPerLoc] = useState<Record<number, string>>({});
  const [ctaType, setCtaType] = useState("CALL");
  const [ctaUrl, setCtaUrl] = useState(props.defaultCtaUrl);
  const [photoUrl, setPhotoUrl] = useState("");
  const [mode, setMode] = useState<"now" | "later">("now");
  const [when, setWhen] = useState("");

  const [topic, setTopic] = useState("");
  const [keywords, setKeywords] = useState("");
  const [notes, setNotes] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");

  const chosen = props.locations.filter((l) => selected.includes(l.id));

  const postsJson = useMemo(
    () =>
      JSON.stringify(
        chosen.map((l) => ({ location_id: l.id, summary: sameContent ? shared : perLoc[l.id] ?? "" })),
      ),
    [chosen, sameContent, shared, perLoc],
  );

  function toggle(id: number) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  async function runAi() {
    setAiError("");
    if (!topic.trim()) return setAiError("Nhập chủ đề / sản phẩm muốn viết.");
    if (chosen.length === 0) return setAiError("Chọn ít nhất 1 địa điểm trước.");
    setAiBusy(true);
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location_ids: selected, topic, keywords, notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lỗi AI");
      const next: Record<number, string> = { ...perLoc };
      for (const p of data.posts as { location_id: number; summary: string }[]) next[p.location_id] = p.summary;
      setPerLoc(next);
      setSameContent(false);
    } catch (e) {
      setAiError((e as Error).message);
    } finally {
      setAiBusy(false);
    }
  }

  const isoWhen = when ? new Date(when).toISOString() : "";

  return (
    <form action={formAction}>
      {state?.error && <div className="alert err">{state.error}</div>}

      <div className="card">
        <h2>1. Chọn địa điểm</h2>
        <label className="check">
          <input
            type="checkbox"
            checked={selected.length === props.locations.length}
            onChange={(e) => setSelected(e.target.checked ? props.locations.map((l) => l.id) : [])}
          />
          <strong>Chọn tất cả ({props.locations.length})</strong>
        </label>
        {props.locations.map((l) => (
          <label key={l.id} className="check">
            <input type="checkbox" checked={selected.includes(l.id)} onChange={() => toggle(l.id)} />
            <span>
              {l.title}
              {l.address && <span className="muted"> — {l.address}</span>}
            </span>
          </label>
        ))}
      </div>

      {props.aiEnabled && (
        <div className="card">
          <h2>✨ AI viết bài (tuỳ chọn)</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            AI sẽ viết mỗi địa điểm một bài khác nhau, có nhắc khu vực để tốt cho SEO. Bạn vẫn sửa được trước khi đăng.
          </p>
          <label>Chủ đề / sản phẩm</label>
          <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)}
            placeholder="VD: Nón bảo hiểm in logo làm quà tặng doanh nghiệp, giá tại xưởng" />
          <div className="grid2">
            <div>
              <label>Từ khoá SEO</label>
              <input type="text" value={keywords} onChange={(e) => setKeywords(e.target.value)}
                placeholder="VD: nón bảo hiểm in logo, mũ bảo hiểm quà tặng" />
            </div>
            <div>
              <label>Thông tin thêm (giá, khuyến mãi, SĐT...)</label>
              <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)}
                placeholder="VD: Đặt từ 50 nón, giao 3–5 ngày, Zalo 09xx..." />
            </div>
          </div>
          {aiError && <div className="alert err" style={{ marginTop: 12 }}>{aiError}</div>}
          <div style={{ marginTop: 12 }}>
            <button type="button" className="btn" onClick={runAi} disabled={aiBusy}>
              {aiBusy ? "AI đang viết..." : `AI viết ${chosen.length || ""} bài`}
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <h2>2. Nội dung</h2>
        <label className="check">
          <input type="checkbox" checked={!sameContent} onChange={(e) => setSameContent(!e.target.checked)} />
          <span>Viết riêng cho từng địa điểm <span className="muted">(khuyên dùng: tránh nội dung trùng lặp)</span></span>
        </label>
        {sameContent ? (
          <>
            <textarea value={shared} onChange={(e) => setShared(e.target.value)} maxLength={1500}
              placeholder="Nội dung bài đăng..." />
            <div className="counter">{shared.length}/1500</div>
            {chosen.length > 1 && (
              <div className="hint">⚠️ Cùng 1 nội dung cho {chosen.length} địa điểm. Nên viết riêng hoặc dùng AI.</div>
            )}
          </>
        ) : chosen.length === 0 ? (
          <p className="muted">Chọn địa điểm ở bước 1.</p>
        ) : (
          chosen.map((l) => (
            <div key={l.id} className="locpost">
              <strong>{l.title}</strong>
              <textarea value={perLoc[l.id] ?? ""} maxLength={1500} style={{ marginTop: 8 }}
                onChange={(e) => setPerLoc({ ...perLoc, [l.id]: e.target.value })} />
              <div className="counter">{(perLoc[l.id] ?? "").length}/1500</div>
            </div>
          ))
        )}
      </div>

      <div className="card">
        <h2>3. Ảnh và nút bấm</h2>
        <div className="grid2">
          <div>
            <label>Link ảnh (https, JPG/PNG)</label>
            <input type="url" name="photo_url" placeholder="https://..." value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} />
            {props.canUpload && (
              <>
                <label>Hoặc tải ảnh lên</label>
                <input type="file" name="photo_file" accept="image/jpeg,image/png" />
              </>
            )}
            <div className="hint">Ảnh tối thiểu 250×250 px và 10 KB. Ảnh thật của xưởng/sản phẩm giúp SEO tốt hơn.</div>
          </div>
          <div>
            <label>Nút bấm</label>
            <select name="cta_type" value={ctaType} onChange={(e) => setCtaType(e.target.value)}>
              {CTAS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
            {ctaType && ctaType !== "CALL" && (
              <>
                <label>Link của nút</label>
                <input type="url" name="cta_url" value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} placeholder="https://website-cua-ban.vn/..." required />
              </>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <h2>4. Thời gian đăng</h2>
        <div className="row">
          <label className="check"><input type="radio" checked={mode === "now"} onChange={() => setMode("now")} /> Đăng ngay</label>
          <label className="check"><input type="radio" checked={mode === "later"} onChange={() => setMode("later")} /> Hẹn giờ</label>
          {mode === "later" && (
            <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} style={{ width: "auto" }} required />
          )}
        </div>
        <input type="hidden" name="schedule_mode" value={mode} />
        <input type="hidden" name="scheduled_at" value={isoWhen} />
        <input type="hidden" name="posts" value={postsJson} />
        {props.needApproval && <p className="hint">Bài của bạn cần quản trị viên duyệt trước khi đăng.</p>}
        <div style={{ marginTop: 14 }}>
          <button className="btn" disabled={submitting || chosen.length === 0}>
            {submitting ? "Đang xử lý..." : props.needApproval ? `Gửi duyệt ${chosen.length} bài` : mode === "now" ? `Đăng ${chosen.length} bài` : `Hẹn đăng ${chosen.length} bài`}
          </button>
        </div>
      </div>
    </form>
  );
}
