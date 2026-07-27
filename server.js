import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as pancake from "./src/pancake.js";
import { normalizeAll } from "./src/normalize.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable("x-powered-by");

// --- Static frontend (dashboard) ---
app.use(express.static(path.join(__dirname, "public")));

// Chuyển "YYYY-MM-DD" -> mốc đầu/cuối ngày dạng ISO cho Pancake.
function dayBound(s, end) {
  if (!s) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s + (end ? "T23:59:59" : "T00:00:00");
  return s;
}

// --- Trạng thái cấu hình để frontend biết bật/tắt nút đồng bộ ---
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    configured: pancake.isConfigured(),
    shop: process.env.PANCAKE_SHOP_ID || null,
    base: pancake.baseUrl(),
  });
});

// --- Kéo đơn từ Pancake POS, trả về ĐÃ CHUẨN HOÁ cho dashboard ---
app.get("/api/orders", async (req, res) => {
  try {
    if (!pancake.isConfigured()) {
      return res.status(400).json({
        error:
          "Server chưa cấu hình Pancake POS. Đặt PANCAKE_API_KEY và PANCAKE_SHOP_ID (xem .env.example), rồi khởi động lại.",
      });
    }
    const raw = await pancake.fetchOrdersRaw({
      from: dayBound(req.query.from, false),
      to: dayBound(req.query.to, true),
    });
    const rows = normalizeAll(raw);
    res.json({ count: rows.length, shop: process.env.PANCAKE_SHOP_ID || null, rows });
  } catch (e) {
    res.status(e.status || 502).json({ error: e.message });
  }
});

// --- Soi cấu trúc 1 đơn thô để hiệu chỉnh mapping/status ---
app.get("/api/debug/raw", async (_req, res) => {
  try {
    if (!pancake.isConfigured())
      return res.status(400).json({ error: "Chưa cấu hình Pancake POS." });
    const sample = await pancake.fetchSampleRaw();
    res.json({ sample });
  } catch (e) {
    res.status(e.status || 502).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`BICA-web đang chạy tại http://localhost:${PORT}`);
  console.log(`Pancake POS: ${pancake.isConfigured() ? "ĐÃ cấu hình" : "CHƯA cấu hình (chỉ chạy được upload file / dữ liệu mẫu)"}`);
});
