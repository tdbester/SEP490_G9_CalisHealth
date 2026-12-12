# Kế hoạch dịch tay EN→VI theo quota dụng cụ

> Trạng thái: **BÁO TRƯỚC — chưa sửa code, chưa sửa dữ liệu.**
> Hướng đã chốt: **không dùng Google Translate**, không thêm Redis.
> Content Manager / Admin nhập bản tiếng Việt bằng tay; kỹ thuật chỉ đưa vào DB qua Flyway.

## 1. Nguyên tắc

1. Tiếng Anh trong DB giữ nguyên là bản gốc. Chỉ điền các cột `*_vi`.
2. Nhãn ngắn theo mã chuẩn (`HEALTH/SKILL`, `LOW/NONE`, level, nhóm cơ, dụng cụ) vẫn dịch bằng từ điển client — không nhập tay.
3. Chỉ nội dung dài do CM viết mới nhập tay: tên bài, hướng dẫn, các bước thực hiện,
   nhịp thở (`breathing_cue_vi`), ghi chú sinh lý (`physiology_note_vi`).
4. Bài chưa có bản VI thì member xem tiếng Việt vẫn rơi về tiếng Anh (fallback hiện tại, giữ nguyên).
5. Thứ tự ưu tiên theo dụng cụ (`exercises.equipment`):

   | Dụng cụ | Quota |
   |---|---|
   | `BODYWEIGHT_ONLY` (không dụng cụ) | 5–7 bài |
   | `PULL_UP_BAR` | 3 bài |
   | `DIP_BARS` | 3 bài |
   | `BENCH` | 3 bài |
   | `RESISTANCE_BAND` | 3 bài, nhưng DB chỉ có 1 bài SYSTEM → lấy đủ 1 |

## 2. Hiện trạng DB (khảo sát 11/12/2026)

| Dụng cụ | Bài SYSTEM active | Đã có `name_vi`+`instructions_vi`+`execution_steps_vi` | `physiology_note_vi` | `breathing_cue_vi` |
|---|---:|---:|---:|---:|
| BODYWEIGHT_ONLY | 54 | 3 | 0/37 hồ sơ | 3/37 |
| PULL_UP_BAR | 10 | 0 | 0/10 | 0/10 |
| DIP_BARS | 7 | 0 | 0/7 | 0/7 |
| BENCH | 3 | 1 | 0/3 | 1/3 |
| RESISTANCE_BAND | 1 | 0 | 0/1 | 0/1 |

Workout: 245 bản ghi, `name_vi`/`description_vi` đều 0 — **ngoài phạm vi đợt này** (xử lý sau khi quota bài tập xong).

4 bài đã dịch sẵn (không làm lại, chỉ bổ sung phần sinh lý còn thiếu):

- `EX_239` Wall Push-up, `EX_241` Knee Push-up, `EX_242` Standard Push-up (BODYWEIGHT_ONLY)
- `EX_240` Incline Push-up (BENCH)

## 3. Danh sách bài chọn cho quota (17 bài)

Tiêu chí chọn: bài nền tảng/thường dùng demo, đa dạng nhóm cơ trong cùng dụng cụ,
đã có hồ sơ sinh lý (`exercise_physiology_profiles`) để dịch trọn panel.

### BODYWEIGHT_ONLY — mục tiêu 7 bài (đã có 3, thêm 4)

| Code | Bài | Nguồn |
|---|---|---|
| EX_239 | Wall Push-up | Đã dịch tên/hướng dẫn/bước — bổ sung `physiology_note_vi` |
| EX_241 | Knee Push-up | Đã dịch — bổ sung `physiology_note_vi` |
| EX_242 | Standard Push-up | Đã dịch — bổ sung `physiology_note_vi` |
| EX_254 | Bodyweight Squat | Dịch mới toàn bộ |
| EX_260 | Forearm Plank | Dịch mới toàn bộ |
| EX_258 | Glute Bridge | Dịch mới toàn bộ |
| EX_257 | Reverse Lunge | Dịch mới toàn bộ |

### PULL_UP_BAR — 3 bài

| Code | Bài |
|---|---|
| EX_247 | Dead Hang |
| EX_249 | Australian Pull-up / Inverted Row |
| EX_275 | Strict Pull-up |

### DIP_BARS — 3 bài

| Code | Bài |
|---|---|
| EX_282 | Parallel Bar Support Hold |
| EX_283 | Parallel Bar Dip |
| EX_290 | L-Sit Hold |

### BENCH — đủ 3 bài (đã có 1, thêm 2)

| Code | Bài | Nguồn |
|---|---|---|
| EX_240 | Incline Push-up | Đã dịch — bổ sung `physiology_note_vi` |
| EX_245 | Bench / Chair Dip | Dịch mới toàn bộ |
| EX_269 | Decline Push-up | Dịch mới toàn bộ |

### RESISTANCE_BAND — 1 bài duy nhất hiện có

| Code | Bài |
|---|---|
| EX_250 | Band-Assisted Pull-up |

Tổng khối lượng nhập tay: **13 bài dịch mới + 4 bài bổ sung ghi chú sinh lý**.
Mỗi bài gồm tối đa 5 trường VI: `name_vi`, `instructions_vi`, `execution_steps_vi`,
`breathing_cue_vi`, `physiology_note_vi` (chỉ điền khi bản EN tương ứng có dữ liệu).

## 4. Thay đổi sẽ thực hiện (báo trước)

### 4.1 Thay đổi dữ liệu — 1 migration mới `V119__seed_priority_vi_content.sql`

- Chỉ `UPDATE` các cột `*_vi` của 17 bài trên. Không đụng bản tiếng Anh, không thêm/xoá bài.
- Nội dung VI do CM/Admin nhập (bảng nhập liệu ở mục 5), không sinh bằng máy dịch.
- Rollback: chạy lại `UPDATE ... SET *_vi = NULL` cho 17 code — không mất dữ liệu gốc.

### 4.2 Thay đổi code — phải làm trước/trong đợt dịch, nếu không dịch xong vẫn còn lỗi hiển thị

1. **`PhysiologyPanel`: dịch mã rủi ro.** `RiskBadge` hiện render thẳng `LOW`/`NONE`.
   Thêm `riskLabel()` vào `client/src/utils/exerciseLabels.js` (map
   `LOW/NONE/MODERATE/HIGH/NEUTRAL/...` → key i18n), thêm key ở `en/vi member.js`,
   dùng cho cả `valsalvaRisk`, `giRisk`, `bloodPressureEffect`.
2. **Chống chỉ định: lưu mã chuẩn thay vì chữ tự do.**
   - Form CM: khi chọn từ danh sách gợi ý thì lưu mã (`hypertension`, `wrist_pain`...);
     chữ gõ tự do vẫn lưu nguyên văn.
   - `PhysiologyPanel` đã dịch được dạng mã — giữ nguyên, bổ sung các mã còn thiếu
     (`elbow_pain` đã có; kiểm tra đủ danh sách trong `contraindicationsList`).
   - Dữ liệu cũ dạng chữ ("High blood pressure"...) được chuẩn hoá trong đúng migration V119
     bằng bảng ánh xạ cụm từ đã biết; cụm không khớp giữ nguyên.
3. **Hiển thị thiếu bản dịch (tuỳ chọn, khuyến nghị làm):** ở trang chi tiết bài của CM,
   thêm badge "Thiếu bản dịch VI: Ghi chú sinh lý" cạnh các trường còn trống,
   dựa trên dữ liệu `*_vi` rỗng — CM nhìn phát biết phải nhập tiếp trường nào.
   Không chặn lưu/publish ở đợt này (tránh vỡ luồng soạn nháp).

### 4.3 Không thay đổi

- Không thêm dependency (không Redis, không Google Cloud API).
- Không đổi cấu trúc DTO/API: các trường `*_vi` đã được trả về từ các đợt trước.
- Không ép buộc nhập VI khi tạo bài mới (chỉ ưu tiên danh sách demo ở mục 3).

## 5. Quy trình nhập liệu (vai trò con người)

1. Kỹ thuật xuất bảng nhập liệu cho 17 bài: mỗi bài 1 hàng, các cột gồm nội dung EN hiện tại
   (để đối chiếu) và 5 cột VI để trống.
2. CM nhập `name_vi`, `instructions_vi`, `execution_steps_vi`, `breathing_cue_vi`,
   `physiology_note_vi` cho bài tập; Admin nhập tên level nếu còn thiếu (ở màn
   Level & Benchmark — hiện chưa có ô nhập `name_vi`, sẽ bổ sung khi làm mục 4.2 nếu cần).
3. Thuật ngữ thống nhất dùng chung (ghi vào bảng nhập liệu):
   push-up = chống đẩy, pull-up = kéo xà lên, squat = squat/gồng gối (chọn 1),
   plank = plank/giữ thẳng thân (chọn 1), dip = chống đẩy ghế/xà kép theo dụng cụ.
4. Kỹ thuật chuyển bảng đã nhập thành `V119`, chạy migration, kiểm chứng ở mục 6.
   Người nhập tay chịu trách nhiệm nội dung; kỹ thuật không tự ý sửa câu chữ của CM.

## 6. Kiểm chứng sau khi làm

1. Query đếm lại theo từng `equipment`: BODYWEIGHT_ONLY ≥ 7 bài đủ 3 trường VI chính,
   mỗi dụng cụ còn lại đủ quota; `physiology_note_vi` > 0 cho đúng các bài đã chọn.
2. Mở thủ công từng trang `/library/exercise/{id}` của 17 bài, chuyển EN ↔ VI:
   tên, mô tả, các bước, panel sinh lý (gồm `LOW/NONE` và chống chỉ định) đổi đúng ngôn ngữ.
3. `npm run build` (client) và `./mvnw test -Dtest=...` cho các test exercise/physiology liên quan.
4. Không còn văn bản tiếng Anh lọt ở các trường đã nhập VI của 17 bài này.

## 7. Thứ tự thực hiện đề xuất

1. Làm mục 4.2 (code hiển thị mã rủi ro + chống chỉ định) — nhỏ, độc lập với dữ liệu.
2. Xuất bảng nhập liệu 17 bài → CM/Admin nhập tay.
3. Chuyển thành V119 → chạy migration → kiểm chứng mục 6.
4. Đợt sau (ngoài kế hoạch này): workout demo, mở rộng quota nếu demo cần thêm bài.
