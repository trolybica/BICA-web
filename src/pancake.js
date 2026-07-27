// ============================================================
//  Pancake POS API client
//  Docs: https://pos.pages.fm  (API key sinh trong POS > Cấu hình > API)
//
//  API key & shop id được đọc TỪ BIẾN MÔI TRƯỜNG (server-side),
//  KHÔNG BAO GIỜ gửi xuống trình duyệt.
//
//  Tên endpoint / tham số ngày / bao đóng response của Pancake có thể
//  khác nhau theo phiên bản. Tất cả được để ở đầu file + cho phép
//  override bằng ENV để anh/chị chỉnh nhanh mà không sửa code lõi.
// ============================================================

const BASE = (process.env.PANCAKE_BASE_URL || "https://pos.pages.fm/api/v1").replace(/\/+$/, "");
const API_KEY = process.env.PANCAKE_API_KEY || "";
const SHOP_ID = process.env.PANCAKE_SHOP_ID || "";
const PAGE_SIZE = Number(process.env.PANCAKE_PAGE_SIZE || 100);
const MAX_PAGES = Number(process.env.PANCAKE_MAX_PAGES || 100);

// Tên tham số ngày trên query (đổi được qua ENV nếu shop dùng tên khác)
const PARAM_FROM = process.env.PANCAKE_PARAM_FROM || "startDateTime";
const PARAM_TO = process.env.PANCAKE_PARAM_TO || "endDateTime";
const PARAM_PAGE = process.env.PANCAKE_PARAM_PAGE || "page_number";
const PARAM_SIZE = process.env.PANCAKE_PARAM_SIZE || "page_size";

export function isConfigured() {
  return !!(API_KEY && SHOP_ID);
}
export function baseUrl() {
  return BASE;
}

// Lấy 1 mảng đơn "thô" (raw) từ Pancake, tự phân trang cho tới khi hết.
export async function fetchOrdersRaw({ from, to, maxPages = MAX_PAGES } = {}) {
  if (!isConfigured()) {
    const err = new Error("Server chưa cấu hình PANCAKE_API_KEY / PANCAKE_SHOP_ID.");
    err.status = 400;
    throw err;
  }
  const all = [];
  for (let page = 1; page <= maxPages; page++) {
    const u = new URL(`${BASE}/shops/${encodeURIComponent(SHOP_ID)}/orders`);
    u.searchParams.set("api_key", API_KEY);
    u.searchParams.set(PARAM_SIZE, String(PAGE_SIZE));
    u.searchParams.set(PARAM_PAGE, String(page));
    if (from) u.searchParams.set(PARAM_FROM, from);
    if (to) u.searchParams.set(PARAM_TO, to);

    let res;
    try {
      res = await fetch(u, { headers: { "Content-Type": "application/json" } });
    } catch (e) {
      const err = new Error("Không kết nối được tới Pancake POS: " + e.message);
      err.status = 502;
      throw err;
    }
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      const err = new Error(`Pancake API trả về HTTP ${res.status}. ${body.slice(0, 300)}`);
      err.status = res.status === 401 || res.status === 403 ? 401 : 502;
      throw err;
    }
    const json = await res.json();
    // Pancake có thể bọc trong {data:[...]}, {orders:[...]} hoặc trả mảng trực tiếp
    const batch = Array.isArray(json)
      ? json
      : json.data || json.orders || json.result || [];
    all.push(...batch);
    if (batch.length < PAGE_SIZE) break; // hết trang
  }
  return all;
}

// Lấy 1 đơn thô để soi cấu trúc (dùng cho /api/debug/raw)
export async function fetchSampleRaw() {
  const list = await fetchOrdersRaw({ maxPages: 1 });
  return list[0] || null;
}
