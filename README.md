# BICA Web — Dashboard báo cáo đơn hàng COD

Bộ công cụ báo cáo đơn hàng COD (tỷ lệ **chốt / hủy / hoàn**, lý do hủy & hoàn, xếp
hạng sản phẩm, so sánh nhân sự, cảnh báo rủi ro). Có **2 cách dùng**, chọn cái tiện:

| # | Công cụ | File | Dùng khi |
|---|---------|------|----------|
| **A** | **Dashboard 1 file (khuyên dùng)** | [`BICA_Dashboard_ChotDon_HoanHang.html`](BICA_Dashboard_ChotDon_HoanHang.html) | Chỉ cần **mở trực tiếp** trên trình duyệt, **kéo–thả 2 file** export (chốt + hoàn). Không cần cài gì, chạy offline. |
| A′ | Bản dev (tách vendor) | [`public/report.html`](public/report.html) | Y hệt bản A nhưng nạp `vendor/*.js` rời — dễ chỉnh sửa. |
| **B** | App server + Pancake POS | `server.js` + `public/index.html` | Muốn **tự kéo đơn** từ Pancake POS qua API, không export thủ công. |

> Bản A/A′ là kết quả của yêu cầu “dashboard chốt đơn & hoàn hàng, upload 2 file”.
> Toàn bộ tính toán chạy **cục bộ trên trình duyệt** — dữ liệu không rời máy bạn.

---

## A. Dashboard 1 file — Chốt đơn & Hoàn hàng

**Cách dùng:** mở `BICA_Dashboard_ChotDon_HoanHang.html` → kéo–thả (hoặc chọn) 1–2
file export Pancake (`.xlsx`/`.csv`) → bấm **“Phân tích dữ liệu”**. Hệ thống tự nhận
diện đâu là file chốt / file hoàn theo trạng thái, gộp lại và tính toàn bộ chỉ số.

**Thư viện:** [SheetJS](https://sheetjs.com) đọc Excel/CSV, [Chart.js](https://www.chartjs.org)
vẽ biểu đồ — đều **nhúng sẵn** trong file (offline).

### Luồng xử lý dữ liệu (6 bước)

```
[1] Nạp file .xlsx/.csv (SheetJS)   →  đọc sheet đầu, trim tên cột
        │                              (CSV đọc UTF-8, xlsx đọc nhị phân)
        ▼
[2] Kiểm tra cột bắt buộc            →  thiếu "Mã đơn hàng"/"Trạng thái" ⇒ CẢNH BÁO, dừng
        ▼
[3] Gộp đơn theo "Mã đơn hàng"       →  dòng trống mã = SP phụ ⇒ cộng số lượng, KHÔNG đếm theo dòng
        ▼
[4] Chuẩn hoá                        →  ngày dd/mm/yyyy, số lượng, trạng thái;
        │                              tách lý do (Thẻ: "Cancel -"→hủy, "RTS-"→hoàn), hình thức xác nhận
        ▼
[5] Phân loại                        →  đơn lên sai (loại) · hủy thật · đã chốt · chưa chốt ·
        │                              giao thành công · đang hoàn · đã hoàn
        ▼
[6] Tính & hiển thị                  →  KPI, biểu đồ, xếp hạng SP, so sánh nhân sự,
                                       nhận định + cảnh báo ngưỡng màu
```

### Định nghĩa & công thức chỉ số

| Chỉ số | Công thức |
|--------|-----------|
| **Đơn lên sai** (loại khỏi mọi tỷ lệ) | `Đã huỷ` **và** lý do ∈ {Đặt trùng đơn, Bấm nhầm} |
| **Tổng đơn thực** | `Tổng đơn gốc − Đơn lên sai` |
| **Đơn hủy thật** | `Đơn Đã huỷ − Đơn lên sai` |
| **Đơn đã chốt** | trạng thái ∈ {Chờ hàng, Đã in, Đã gửi hàng, Đang giao, Đã nhận, Đã giao, Đang hoàn, Đã hoàn, Đã xác nhận} |
| **Đơn chưa chốt** | trạng thái ∈ {Mới, Chờ xác nhận} |
| **Tỷ lệ chốt** | `Đơn đã chốt / Tổng đơn thực × 100` |
| **Tỷ lệ hủy** | `Đơn hủy thật / Tổng đơn thực × 100` |
| **Đã giao thành công** | trạng thái ∈ {Đã nhận, Đã giao} |
| **Đơn đã gửi đi** | trạng thái ∈ {Đã gửi hàng, Đang giao, Đã nhận, Đã giao, Đang hoàn, Đã hoàn} |
| **Tỷ lệ hoàn đã chốt** | `Đã hoàn / Đơn đã chốt × 100` |
| **Tỷ lệ hoàn tiềm năng** | `(Đã hoàn + Đang hoàn) / Đơn đã chốt × 100` |
| **Tỷ lệ hoàn theo SP** | `(Đã hoàn + Đang hoàn của SP) / Đơn chốt của SP × 100` |

Ngưỡng cảnh báo màu (chỉnh trong khối `THRESHOLDS` của file): hủy ≥15%/≥25%,
hoàn đã chốt ≥10%/≥20%, hoàn tiềm năng ≥12%/≥22%, hoàn theo SP ≥15%/≥25%.

### Mapping cột (đổi tên cột? sửa `COL` trong `<script>`)

| Vai trò | Cột | Bắt buộc |
|---|---|:---:|
| Khóa gộp đơn | `Mã đơn hàng` | ✅ |
| Trạng thái | `Trạng thái` | ✅ |
| Ngày tạo đơn | `Ngày tạo đơn` | nên có |
| Thẻ (lý do hủy/hoàn, xác nhận) | `Thẻ` | nên có |
| Mã sản phẩm / Sản phẩm | `Mã sản phẩm` · `Sản phẩm` | nên có |
| Số lượng · Marketer · Người xử lý · Mã vận đơn · COD | các cột cùng tên | ◻ |

> Hai file có thể khác kỳ / khác giai đoạn (một file đang chốt, một file đã giao/hoàn).
> Dashboard gắn **nhãn nguồn** để lọc riêng bằng bộ lọc “Nguồn file”. Khóa đối chiếu
> giữa 2 file (nếu cần) là `Mã vận đơn`.

> Chỉnh bản A′ (`public/report.html`) rồi chạy lại lệnh gộp để cập nhật bản 1 file A:
> `python3 -c "..."` — hoặc đơn giản là thay 2 thẻ `<script src="vendor/...">` bằng
> nội dung 2 file trong `public/vendor/`.

---

## B. App server + Pancake POS

Dashboard phân tích đơn hàng COD **kết nối trực tiếp Pancake POS** để tự kéo đơn về —
không cần export file thủ công. Vẫn giữ đường kéo–thả file `.xlsx/.csv` làm dự phòng.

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
