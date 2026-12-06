-- =====================================================================================
-- V102 — CHUẨN HOÁ `exercises.equipment` VỀ MÃ DỤNG CỤ CHUẨN
--
-- Bối cảnh: cột `exercises.equipment` trước đây lưu text tự do ("Bodyweight",
-- "Pull-up bar", "Parallel bars", "Wall", "Bench", "Gymnastic rings",
-- "Parallettes", "Low bar"), nên không lọc được theo dụng cụ một cách nhất quán.
--
-- Migration này đưa cột này về bộ MÃ CHUẨN dùng chung với câu hỏi khảo sát
-- `AVAILABLE_EQUIPMENT` và hồ sơ member (`member_profiles.available_equipment`):
--
--   BODYWEIGHT_ONLY | PULL_UP_BAR | DIP_BARS | PULLUP_BARS
--   RINGS | RESISTANCE_BAND | DUMBBELLS | BENCH
--
-- Quy tắc chuẩn hoá:
--   * "Wall", "Parallettes", "Low bar", "Floor" -> BODYWEIGHT_ONLY
--     (bài chỉ dùng tay chạm nền / tường, không cần dụng cụ mua).
--   * "Bodyweight", NULL, rỗng -> BODYWEIGHT_ONLY.
--   * "Parallel bars" / "Dip bars" -> DIP_BARS.
--   * "Pull-up bar" -> PULL_UP_BAR.
--   * "Gymnastic rings" -> RINGS.
--   * "Bench" / "Chair" / "Table" -> BENCH.
--   * Mọi giá trị lạ khác -> BODYWEIGHT_ONLY (bài calisthenics mặc định không
--     cần dụng cụ).
--
-- Cột vẫn kiểu VARCHAR(60) — đủ chứa mã dài nhất ("RESISTANCE_BAND").
-- =====================================================================================

UPDATE exercises SET equipment = 'BODYWEIGHT_ONLY'
WHERE equipment IS NULL OR TRIM(equipment) = '';

UPDATE exercises SET equipment = 'BODYWEIGHT_ONLY'
WHERE UPPER(TRIM(equipment)) IN ('BODYWEIGHT', 'NONE', 'NO EQUIPMENT', 'WALL', 'FLOOR', 'PARALLETTES', 'LOW BAR');

UPDATE exercises SET equipment = 'PULL_UP_BAR'
WHERE UPPER(TRIM(equipment)) IN ('PULL-UP BAR', 'PULL UP BAR', 'PULLUP BAR', 'PULL-UP BARS');

UPDATE exercises SET equipment = 'DIP_BARS'
WHERE UPPER(TRIM(equipment)) IN ('PARALLEL BARS', 'DIP BARS', 'DIP BAR');

UPDATE exercises SET equipment = 'RINGS'
WHERE UPPER(TRIM(equipment)) IN ('GYMNASTIC RINGS', 'RING');

UPDATE exercises SET equipment = 'RESISTANCE_BAND'
WHERE UPPER(TRIM(equipment)) IN ('RESISTANCE BAND', 'BANDS', 'BAND');

UPDATE exercises SET equipment = 'DUMBBELLS'
WHERE UPPER(TRIM(equipment)) IN ('DUMBBELL', 'DUMBBELLS');

UPDATE exercises SET equipment = 'BENCH'
WHERE UPPER(TRIM(equipment)) IN ('BENCH', 'BENCH / CHAIR DIP', 'CHAIR', 'TABLE');

-- Bất kỳ giá trị nào còn lại (chưa nằm trong danh sách trên) coi như không cần
-- dụng cụ — an toàn hơn là để lọc theo dụng cụ bị sót.
UPDATE exercises SET equipment = 'BODYWEIGHT_ONLY'
WHERE equipment IS NULL OR TRIM(equipment) = ''
   OR UPPER(TRIM(equipment)) NOT IN (
        'BODYWEIGHT_ONLY', 'PULL_UP_BAR', 'DIP_BARS', 'PULLUP_BARS',
        'RINGS', 'RESISTANCE_BAND', 'DUMBBELLS', 'BENCH');
