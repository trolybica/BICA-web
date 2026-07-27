// ============================================================
//  Chuẩn hoá đơn Pancake POS -> đúng schema cột mà dashboard cần.
//  Dashboard (public/app logic) đọc các cột tiếng Việt dưới đây.
// ============================================================

export const COL = {
  oid: "Mã đơn hàng",
  tag: "Thẻ",
  date: "Ngày tạo đơn",
  status: "Trạng thái",
  qty: "Số lượng",
  prod: "Mã sản phẩm",
  rev: "Doanh thu đơn hàng",
};

// ------------------------------------------------------------
//  BẢNG TRẠNG THÁI Pancake POS (mã số -> nhãn tiếng Việt)
//  ⚠️ HÃY KIỂM CHỨNG với shop của anh/chị: mở /api/debug/raw để xem
//  mã "status" (và "status_name" nếu có) thực tế rồi chỉnh bảng này.
//  Nhãn phải khớp cách dashboard nhận diện:
//   - Hủy   : chứa "đã huỷ" / "đã hủy"
//   - Chờ   : chứa "mới" hoặc "chờ xác nhận"
//   - Gửi   : "đã gửi hàng" / "đang giao"
//   - Nhận  : "đã nhận" / "đã giao"
//   - Hoàn  : "đang hoàn" / "đã hoàn"
// ------------------------------------------------------------
export const STATUS_MAP = {
  0: "Mới",
  1: "Đã xác nhận",
  2: "Đã gửi hàng",
  3: "Đã nhận",
  4: "Đang hoàn",
  5: "Đã hoàn",
  6: "Đã hủy",
  7: "Đã xóa",
  8: "Đang giao",
  9: "Chờ xác nhận",
  11: "Đã giao",
  13: "Đã hủy",
  15: "Đang hoàn",
  16: "Đã hoàn",
  17: "Đã hủy",
};

function flattenTags(o) {
  const out = [];
  const push = (t) => {
    if (t == null) return;
    if (typeof t === "string") out.push(t);
    else if (t.name) out.push(t.name);
    else if (t.tag_name) out.push(t.tag_name);
  };
  for (const key of ["tags", "partner_tags", "order_tags", "tag_names"]) {
    const v = o[key];
    if (Array.isArray(v)) v.forEach(push);
    else if (typeof v === "string" && v.trim()) out.push(v);
  }
  return [...new Set(out.map((x) => String(x).trim()).filter(Boolean))].join(", ");
}

function statusLabel(o) {
  const txt = o.status_name || o.status_text || o.sub_status_name || o.status_label;
  if (txt && String(txt).trim()) return String(txt).trim();
  const code = o.status ?? o.status_id;
  if (code != null && STATUS_MAP[code]) return STATUS_MAP[code];
  return code != null ? "Trạng thái " + code : "Không rõ";
}

function itemsOf(o) {
  return o.items || o.order_items || o.products || o.line_items || [];
}
function qtyOf(o) {
  const it = itemsOf(o);
  const s = it.reduce((a, x) => a + (Number(x.quantity ?? x.qty ?? 1) || 0), 0);
  return s > 0 ? s : 1;
}
function prodOf(o) {
  const it = itemsOf(o);
  if (!it.length) return "(Không rõ)";
  const x = it[0];
  const name =
    x.product_name ||
    (x.variation_info && (x.variation_info.name || x.variation_info.display_id)) ||
    x.name ||
    x.product_display_id ||
    x.product_id ||
    x.variation_id ||
    "(Không rõ)";
  return String(name).trim();
}
function revOf(o) {
  for (const k of [
    "cod",
    "total_price_after_sub_discount",
    "total_price",
    "money_to_collect",
    "total",
    "order_value",
    "bill_full",
  ]) {
    const v = o[k];
    if (v != null && !isNaN(parseFloat(v))) return parseFloat(v);
  }
  // fallback: cộng tiền từng item
  const it = itemsOf(o);
  const s = it.reduce(
    (a, x) => a + (Number(x.total_price ?? (x.price || 0) * (x.quantity || 1)) || 0),
    0
  );
  return s;
}
function dateISO(v) {
  if (v == null || v === "") return "";
  if (typeof v === "number") {
    const ms = v < 1e12 ? v * 1000 : v; // epoch giây -> ms
    return new Date(ms).toISOString();
  }
  const d = new Date(v);
  return isNaN(d) ? String(v) : d.toISOString();
}

export function normalizeOrder(o) {
  return {
    [COL.oid]: String(o.system_id ?? o.id ?? o.order_id ?? o.code ?? o.display_id ?? ""),
    [COL.tag]: flattenTags(o),
    [COL.date]: dateISO(o.inserted_at ?? o.created_at ?? o.time ?? o.order_time ?? o.insert_at),
    [COL.status]: statusLabel(o),
    [COL.qty]: qtyOf(o),
    [COL.prod]: prodOf(o),
    [COL.rev]: revOf(o),
  };
}

export function normalizeAll(list) {
  return (list || []).map(normalizeOrder).filter((r) => r[COL.oid]);
}
