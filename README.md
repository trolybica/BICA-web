# BICA Web — Dashboard báo cáo đơn hàng COD

Dashboard phân tích đơn hàng COD (tỷ lệ chốt / hủy / hoàn, top sản phẩm, sản lượng
theo ngày, **dự báo & mô phỏng cải thiện**), **kết nối trực tiếp Pancake POS** để tự
kéo đơn về — không cần export file thủ công. Vẫn giữ đường kéo–thả file
`.xlsx/.csv` (export Pancake) làm phương án dự phòng.

## Kiến trúc

```
Trình duyệt (public/index.html)  ──fetch /api/orders──►  server.js (Express)
        ▲  dashboard + biểu đồ                                  │
        │                                                       ▼
        └────────── JSON đơn đã chuẩn hoá ◄──── src/pancake.js  (gọi Pancake POS)
                                                 src/normalize.js (map field → cột)
```

- **API key nằm ở server** (biến môi trường), không lộ ra trình duyệt.
- Frontend và API **cùng origin** ⇒ không vướng CORS/CSP.

## Chạy local

```bash
npm install
cp .env.example .env      # điền PANCAKE_API_KEY và PANCAKE_SHOP_ID
npm start                 # http://localhost:3000
```

Chưa điền key vẫn chạy được: dashboard hiện **dữ liệu mẫu** và cho **upload file**.
Điền key + khởi động lại ⇒ nút **🔄 Đồng bộ POS** kéo đơn trực tiếp theo khoảng ngày.

## Biến môi trường

| Biến | Bắt buộc | Ý nghĩa |
|------|:---:|---------|
| `PANCAKE_API_KEY` | ✅ | API key sinh trong Pancake POS → *Cấu hình > API* |
| `PANCAKE_SHOP_ID` | ✅ | ID shop trong Pancake POS |
| `PANCAKE_BASE_URL` | | Mặc định `https://pos.pages.fm/api/v1` |
| `PANCAKE_PAGE_SIZE` / `PANCAKE_MAX_PAGES` | | Tinh chỉnh phân trang |
| `PANCAKE_PARAM_FROM` / `PANCAKE_PARAM_TO` | | Đổi tên tham số ngày nếu API version khác |
| `PORT` | | Cổng web (mặc định 3000) |

## API nội bộ

- `GET /api/health` — cho biết đã cấu hình Pancake chưa.
- `GET /api/orders?from=YYYY-MM-DD&to=YYYY-MM-DD` — kéo đơn, trả về **đã chuẩn hoá**
  `{ count, shop, rows[] }`.
- `GET /api/debug/raw` — trả về **1 đơn thô** từ Pancake để soi cấu trúc.

## ⚠️ Cần kiểm chứng 1 lần với key thật

Tên field và **mã trạng thái** của Pancake POS thay đổi theo phiên bản tài khoản.
Đã map theo giá trị phổ biến trong `src/normalize.js`, nhưng nên xác minh 1 lần:

1. Điền key, chạy `npm start`.
2. Mở `http://localhost:3000/api/debug/raw` xem 1 đơn thật.
3. Đối chiếu `status` / `status_name`, `tags`, `items`, `cod`… rồi chỉnh
   **`STATUS_MAP`** và các hàm map trong `src/normalize.js` cho khớp.

Dashboard nhận diện trạng thái theo chữ tiếng Việt, nên `STATUS_MAP` phải trả đúng:
Hủy → chứa "đã hủy" · Chờ → "mới"/"chờ xác nhận" · Gửi → "đã gửi hàng"/"đang giao" ·
Nhận → "đã nhận"/"đã giao" · Hoàn → "đang hoàn"/"đã hoàn".

## Triển khai

App là Node ≥18 + Express, không cần build. Deploy lên Render / Railway / Fly / VPS:
đặt các biến môi trường ở trên, lệnh chạy `npm start`. Nhớ **không commit `.env`**.
