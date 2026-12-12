# Kế hoạch sửa lỗi i18n và bố cục màn member

> Trạng thái: **KHẢO SÁT XONG — chưa sửa code.**
> Phạm vi: 20 vấn đề trong danh sách của user, thuộc 6 nhóm màn hình:
> `/schedule`, `/plan`, `/exercises/:code`, `/session/*`, `/tracking*`, `/survey/*`, Preview plan.

## 1. Nguyên nhân chung (khảo sát)

Cùng một mẫu lỗi lặp lại ở nhiều màn:

| # | Mẫu lỗi | Ví dụ đã xác nhận |
|---|---|---|
| A | Render thẳng `.name` / `.level` / nhóm cơ từ state, không qua helper | `ExerciseDetailPreview.jsx:172` (`{exercise.name}`), `PoseTrackingPage.jsx:1370` (`{muscle}`), `RestCountdownPage.jsx:83` (`state?.exerciseName`), `ExerciseResultPage.jsx:462`, `WorkoutHistory.jsx:212` |
| B | Chuỗi tiếng Anh từ **backend** (`statusHeadline`, `workout.name`) hiển thị trực tiếp; bản dịch đã có nhưng bị bản EN từ server che mất | `HealthTracking.jsx:224` — `healthScore.statusHeadline` ưu tiên hơn `t(...)`, nên bản dịch không bao giờ hiện |
| C | Định dạng ngày/giờ bằng `dayjs().format(...)` không theo locale | `HealthTracking.jsx:205` (`dddd, DD MMMM YYYY` → "Friday, 11 December 2026"), `:120` (`MMM` → "Oct"), `:314` |
| D | Không dùng `contentText(name, nameVi)` cho dữ liệu có cột song ngữ | `SurveyResult.jsx:141,163,205,238,243`, `TrainingPlanPreviewModal.jsx:119,134,139`, `WorkoutHistory.jsx:212` |
| E | Điều hướng sai sau khi xong bài | `PoseTrackingPage.jsx:945-953` — `goToResult` thấy còn bài thì gọi thẳng `goToNextExercise()`, bỏ qua màn chi tiết |
| F | Bố cục: topbar survey rộng 560px trong khi cột nội dung 420px (Result 760px) | `SurveyTopBar.css:4` vs `Survey.css:32` |

Helper đã có sẵn: `contentText`, `muscleGroupLabel`, `levelLabel`, `riskLabel`,
`contraindicationLabel` (`client/src/utils/exerciseLabels.js`), `localizeSeed`
(`client/src/utils/seedText.js`), `weekdayInitials`/`buildMonthCalendar` (`planCalendar.js`).

## 2. Kế hoạch theo từng vấn đề

### Nhóm 1 — `/schedule` (MemberSchedulePage + lịch)

| Vấn đề | Cách sửa |
|---|---|
| Card bài tập bị xô lệch khi kéo vào ngày | CSS: `workout-chipcard` trong cột ngày cần `min-width: 0`, `overflow-wrap: anywhere`, tên bài `-webkit-line-clamp` 2 dòng; kiểm tra `.schedule-day-cell` có `overflow: hidden`. Không đổi JSX logic. |
| "Kế hoạch tập của bạn" còn tiếng Anh | Rà các chuỗi trong panel bên phải: phần lớn đã `t(...)`, phần còn sót là **tên workout** (`workout.name`) và **level** → dùng `contentText(workout.name, workout.nameVi)` và `levelLabel(...)`. |
| Tên tháng, thứ, tên bài trong lịch | `planCalendar.js` đã theo locale cho tháng/thứ; tên bài trong từng ngày lấy từ `entry.workoutName` (dữ liệu API) → cần trả kèm `workoutNameVi` hoặc tra `nameVi` từ danh sách workout đã tải; nếu thiếu bản VI thì fallback EN. |

### Nhóm 2 — `/plan` (DailyWorkoutPlan)

- Tên buổi, level, tên bài: dùng `contentText(name, nameVi)` + `levelLabel`.
- Popup "thiếu dụng cụ": tên bài trong popup lấy từ item bài tập → cùng helper; nhãn dụng cụ đã có `equipmentLabel`.

### Nhóm 3 — `/exercises/:code` (ExerciseDetailPreview) và các màn tương tự

- `exercise.name` → `contentText(exercise.name, exercise.nameVi)`.
- `exercise.description` → `contentText(exercise.description, exercise.descriptionVi)`.
- `muscles.map(...)` → `muscleGroupLabel(muscle)`.
- Hướng dẫn (guide steps): nếu màn này có hiển thị → chọn bản `guideStepsVi` theo ngôn ngữ như `ExerciseDetailPage` đã làm.
- **Rà cùng lỗi ở các màn khác**: `ExerciseDetailPage.jsx:1102` đã đúng nhờ `localizeSeed(muscle)`; `FormCorrectionPage.jsx:801,850`; `RestCountdownPage`; `PoseTrackingPage`; `ExerciseResultPage:462`; `WorkoutHistory`.

### Nhóm 4 — `/session/tracking`, `/session/rest`, `/session/result`, `/session/correction`

- Tracking: nhóm cơ `{muscle}` → `muscleGroupLabel`; tên bài `config.exerciseName` → thêm `exerciseNameVi` vào session config (lấy khi tạo config từ dữ liệu bài) hoặc lưu sẵn tên đã localize lúc vào phiên.
  - *Quyết định thiết kế*: session config đi qua `sessionStorage`; lưu cả `exerciseNameVi` lúc tạo config là cách ít xâm lấn nhất, F5 vẫn còn.
- Rest: `exerciseName`, `nextExerciseName` — cùng cơ chế trên.
- Result "Bài tập đã hoàn thành": `item.exerciseName` → cùng cơ chế.
- Correction (màn tập lại): `item.exerciseName` → cùng cơ chế.

### Nhóm 5 — điều hướng sau "Xong bài này"

`goToResult` (PoseTrackingPage:945): khi còn bài tiếp theo, chuyển tới `/exercises/{code}` của bài kế tiếp (kèm state cần thiết để màn chi tiết có nút "Bắt đầu" đi tới `/session/tracking`), thay vì nhảy thẳng tracking. Cần kiểm tra luồng state hiện tại để không làm mất dữ liệu phiên.

### Nhóm 6 — `/tracking`, `/tracking/workout-history`

- Ngày header: `dayjs().format("dddd, DD MMMM YYYY")` → dùng locale theo `i18n.language` (`dayjs.locale`).
- `statusHeadline`/`statusDescription`: ưu tiên bản dịch `t(...)`; chỉ dùng chuỗi server khi không có key.
- "Healthy range": đã có key dịch (2 chỗ) → rà chỗ render đang dùng chuỗi thô.
- Tháng "Oct": `dayjs(record.month).format("MMM")` → locale.
- Workout-history + popup chi tiết: `workout.name` → `contentText(...)`; ngày tháng → locale.

### Nhóm 7 — `/schedule/suggestion`

Rà toàn màn: `plan.name`, `plan.description`, `templatePlan.templateName`, `day.workoutName`, `templatePlan.level` (dòng 147, 155, 179, 180) → `contentText` / `levelLabel`; các nhãn `t(...)` đã có.

### Nhóm 8 — `/survey/*`

- **Bố cục topbar**: cho `SurveyTopBar` dùng cùng bề rộng với cột nội dung từng màn (đặt `max-width` theo biến chung, hoặc render topbar bên trong `.survey-column` / khung Result). Đơn giản nhất: bọc topbar trong cùng container với cột nội dung.
- **Title/sub-title**: `stepCopy` dùng `i18n.t` trực tiếp (không phải hook) nên **không re-render khi đổi ngôn ngữ**. Sửa: truyền `t` từ component (đang re-render theo ngôn ngữ) hoặc thêm `i18n.language` vào dependency.
- **Result**: `level?.name` → `levelLabel`; `item.name`, `plan.name`, `slot.name`, `exercise.name` → `contentText(...)`.
- Preview training plan modal: `exercise.name`, `slot.name`, `plan.name` → `contentText`; ngày tháng trong caption → locale qua `planCalendar` (đã theo locale cho tháng, cần kiểm tra chuỗi ngày).

## 3. Thứ tự thực hiện đề xuất

1. **Helper + lỗi gốc dùng chung**: locale cho dayjs, `contentText` cho màn survey/result + preview modal, `stepCopy` re-render theo ngôn ngữ.
2. **Session flow**: thêm `exerciseNameVi` vào config + sửa điều hướng `goToResult` (nhóm 4, 5).
3. **Các màn còn lại**: schedule, plan, tracking, workout-history, suggestion, exercise preview.
4. **CSS**: card schedule + topbar survey.
5. Kiểm chứng: build client, mở từng màn EN↔VI, chạy test backend liên quan nếu có thay đổi API.

## 4. Rủi ro / cần quyết định

- `workoutNameVi` trong lịch: API schedule hiện có trả tên VI chưa? Nếu chưa, phải bổ sung DTO (backend) hoặc tra cứu client-side.
- `exerciseNameVi` trong session config: thay đổi shape `sessionStorage` — cần chịu được config cũ (fallback EN), không bắt member đang tập dở phải vào lại.
- Điều hướng qua màn chi tiết: phải giữ state của phiên (sets đã xong, bài tiếp theo) để "Bắt đầu" ở màn chi tiết vào đúng bài.
