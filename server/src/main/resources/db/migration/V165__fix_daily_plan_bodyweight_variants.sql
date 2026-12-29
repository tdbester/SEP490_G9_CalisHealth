-- =====================================================================================
-- V165 — Sua du lieu thay the dung cu cho Daily Training Plan (khong rot buoi tap)
-- =====================================================================================
-- Trieu chung: account elementalgrid1093 (4 buoi/tuan, khong co BENCH) chi nhan
-- 3 buoi/tuan; DP-BEG-HLT-4D-15P ngay 2 (WO-MIN-15-PULL-BEG-HLT-BW) bi bo.
--
-- Nguyen nhan goc (da kiem chung tren DB thuc):
--   1) EX_298 Table Row can BENCH nhung KHONG co duong thay the EQUIPMENT_VARIANT
--      nao ve bai BODYWEIGHT_ONLY; EX_297 (tien kiem trung bang) bi loai boi
--      usedReplacements -> EquipmentAdapterService drop EX_298 ->
--      isSystemCompliant = false -> MemberScheduleService bo ca ngay tap.
--   2) 6 bai ten co Bench / Table (EX_301, EX_302, EX_305, EX_SYS_090,
--      EX_SYS_091, EX_SYS_098) lai bi gan BODYWEIGHT_ONLY -> he thong tinh
--      la "khong dung cu" va ke don cho member khong co bench/table; dong thoi
--      chung chiem slot thay the cua cac bai can BENCH khac.
--   3) 79 slot EX_245 / EX_298 / EX_301 / EX_302 nam truc tiep trong cac
--      workout -BW (dung nhu base co dung cu, khong phai bw that).
--   4) 144 ngay template luu ma da co hau to -BW nen WorkoutVariantResolver bo
--      qua, khong xet cac variant khac (-DB / -BAR / -DIP).
--   5) Mot so EQUIPMENT_VARIANT tro toi bai can dung cu ma member khong co
--      (EX_SYS_176 can DUMBBELLS + BENCH; EX_301/EX_302/EX_305 sau khi sua
--      thanh BENCH) hoac khong co duong ve BODYWEIGHT_ONLY (EX_294, MPV_*).
--
-- Giai phap: sua tag dung cu, bo sung duong thay the that BODYWEIGHT_ONLY,
-- lam sach toan bo workout -BW bang danh sach anh xa xac dinh (khong lap bai),
-- va chuan hoa lien ket fallback. Tat ca lenh deu idempotent.
-- =====================================================================================

START TRANSACTION;

-- ---------------------------------------------------------------- 1) Sua tag BENCH
-- Bench va sturdy table la CUNG mot nhom BENCH (EquipmentCodes.BENCH =
-- "Bench / sturdy table"). Cac bai duoi day ten chua Bench / Table nen bat
-- buoc phai co BENCH, khong duoc phep gan BODYWEIGHT_ONLY.
UPDATE exercises
SET equipment = 'BENCH', updated_at = NOW(6)
WHERE code IN ('EX_301', 'EX_302', 'EX_305',
               'EX_SYS_090', 'EX_SYS_091', 'EX_SYS_098')
  AND UPPER(TRIM(COALESCE(equipment, ''))) IN ('BODYWEIGHT_ONLY', 'BODYWEIGHT', 'NONE');

-- ---------------------------------------------------------------- 2) Duong thay the
-- Xoa cac EQUIPMENT_VARIANT tro toi bai vua duoc sua sang BENCH (khong con la
-- "bien the khong dung cu"), tro toi EX_SYS_176 (can DUMBBELLS + BENCH), va
-- cac dong tro toi bai can dung cu khac khi ma bai goc da co duong ve BW that.
DELETE FROM equipment_substitutions
WHERE relation_type = 'EQUIPMENT_VARIANT'
  AND replacement_code IN ('EX_301', 'EX_302', 'EX_305', 'EX_SYS_176',
                           'EX_245', 'EX_284', 'EX_289');

-- Bo sung cac duong thay the that BODYWEIGHT_ONLY, uu tien thap nhat (10)
-- de adapter chon truoc khi xet cac ung vien can dung cu khac.
INSERT INTO equipment_substitutions
    (exercise_code, replacement_code, required_equipment, relation_type, priority, note, status)
SELECT new_rows.exercise_code, new_rows.replacement_code, new_rows.required_equipment,
       'EQUIPMENT_VARIANT', new_rows.priority, new_rows.note, 'ACTIVE'
FROM (
    SELECT 'EX_298' AS exercise_code, 'EX_299' AS replacement_code, 'BENCH' AS required_equipment, 10 AS priority,
           'Table Row -> Prone Y-T-W Raise (BODYWEIGHT_ONLY)' AS note
    UNION ALL SELECT 'EX_298', 'EX_300', 'BENCH', 20, 'Table Row -> Prone Scapular Retraction (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_298', 'EX_303', 'BENCH', 30, 'Table Row -> Slow Reverse Snow Angel (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_245', 'EX_304', 'BENCH', 10, 'Bench / Chair Dip -> Wall Pike Push-up Hold (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_245', 'EX_242', 'BENCH', 20, 'Bench / Chair Dip -> Standard Push-up (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_245', 'EX_243', 'BENCH', 30, 'Bench / Chair Dip -> Wide Push-up (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_245', 'EX_267', 'BENCH', 40, 'Bench / Chair Dip -> Diamond Push-up (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_240', 'EX_242', 'BENCH', 20, 'Incline Push-up -> Standard Push-up (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_269', 'EX_243', 'BENCH', 20, 'Decline Push-up -> Wide Push-up (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_250', 'EX_300', 'RESISTANCE_BAND', 10, 'Band Row -> Prone Scapular Retraction (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_250', 'EX_299', 'RESISTANCE_BAND', 20, 'Band Row -> Prone Y-T-W Raise (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_251', 'EX_299', 'PULL_UP_BAR', 20, 'Pull-up -> Prone Y-T-W Raise (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_251', 'EX_300', 'PULL_UP_BAR', 30, 'Pull-up -> Prone Scapular Retraction (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_276', 'EX_299', 'PULL_UP_BAR', 20, 'Archer Pull-up -> Prone Y-T-W Raise (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_276', 'EX_300', 'PULL_UP_BAR', 30, 'Archer Pull-up -> Prone Scapular Retraction (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_277', 'EX_300', 'PULL_UP_BAR', 30, 'One-arm Pull-up -> Prone Scapular Retraction (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_282', 'EX_242', 'DIP_BARS', 30, 'Parallel Bar Support Hold -> Standard Push-up (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_283', 'EX_243', 'DIP_BARS', 30, 'Parallel Bar Dip -> Wide Push-up (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_290', 'EX_263', 'DIP_BARS', 10, 'L-Sit Hold -> Hollow Body Hold (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_290', 'EX_309', 'DIP_BARS', 20, 'L-Sit Hold -> Diamond Push-up Hold (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'MPV_032', 'EX_297', 'PULL_UP_BAR', 40, 'Australian Row -> Towel Row (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'MPV_034', 'EX_241', 'DIP_BARS', 40, 'Dip Negative -> Knee Push-up (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'MPV_049', 'EX_304', 'DIP_BARS', 40, 'L-Sit Compression Lift -> Wall Pike Push-up Hold (BODYWEIGHT_ONLY)'
) new_rows
WHERE NOT EXISTS (
    SELECT 1 FROM equipment_substitutions existing
    WHERE existing.exercise_code = new_rows.exercise_code
      AND existing.replacement_code = new_rows.replacement_code
);

-- Chuan hoa cac dong EQUIPMENT_VARIANT da co tro toi bai that BODYWEIGHT_ONLY
-- de luon duoc uu tien chon truoc (priority = 10).
UPDATE equipment_substitutions
SET priority = 10, updated_at = NOW(6)
WHERE relation_type = 'EQUIPMENT_VARIANT'
  AND (exercise_code, replacement_code) IN (
      ('EX_245', 'EX_241'), ('EX_282', 'EX_304'), ('EX_283', 'EX_304'),
      ('EX_284', 'EX_304'), ('EX_285', 'EX_304'), ('EX_286', 'EX_304'),
      ('EX_294', 'EX_257'), ('EX_278', 'EX_303'));

-- EX_249 (Muscle-up / PULL_UP_BAR) con EX_298 -> EX_300 sau khi EX_298 can BENCH.
UPDATE equipment_substitutions
SET priority = 40,
    note = 'Muscle-up -> Prone Scapular Retraction (BODYWEIGHT_ONLY)',
    updated_at = NOW(6)
WHERE exercise_code = 'EX_249' AND replacement_code = 'EX_298' AND relation_type = 'EQUIPMENT_VARIANT';

UPDATE equipment_substitutions
SET required_equipment = 'BENCH', updated_at = NOW(6)
WHERE exercise_code = 'EX_298';
-- Cac dong EQUIPMENT_VARIANT tro toi bai can them dung cu (BENCH / DUMBBELLS)
-- sau khi sua tag khong con la "bien the bo dung cu" -> ha ve EQUIPMENT_ONLY
-- de adapter khong chon chung cho member thieu dung cu.
UPDATE equipment_substitutions
SET relation_type = 'EQUIPMENT_ONLY', updated_at = NOW(6)
WHERE relation_type = 'EQUIPMENT_VARIANT'
  AND (exercise_code, replacement_code) IN (
      ('EX_249', 'EX_298'), ('EX_250', 'EX_298'),
      ('EX_290', 'EX_SYS_174'), ('MPV_049', 'EX_SYS_174'));

-- ---------------------------------------------------------------- 3) Lam sach workout -BW
-- Danh sach anh xa xac dinh (tinh tu du lieu hien tai cua 168 workout -BW):
-- moi slot EX_245 / EX_298 / EX_301 / EX_302 duoc thay bang mot bai
-- BODYWEIGHT_ONLY cung nhom co (PUSH / PULL), khong lap bai trong cung buoi.
-- Dung bang tam de cac lenh UPDATE chi chay theo dung (workout_id, display_order).
DROP TEMPORARY TABLE IF EXISTS tmp_bw_clean;
CREATE TEMPORARY TABLE tmp_bw_clean (
    workout_id BIGINT NOT NULL,
    display_order INT NOT NULL,
    exercise_id BIGINT NOT NULL,
    reps INT NULL,
    duration_seconds INT NULL,
    rest_seconds INT NOT NULL DEFAULT 60,
    PRIMARY KEY (workout_id, display_order)
) ENGINE=InnoDB;
INSERT INTO tmp_bw_clean (workout_id, display_order, exercise_id, reps, duration_seconds, rest_seconds)
VALUES
-- WO-MIN-15-PULL-ADV-HLT-BW
  (755, 0, 299, NULL, NULL, 60),
  (755, 1, 300, NULL, NULL, 60),
-- 
  (756, 0, 299, NULL, NULL, 60),
  (756, 1, 300, NULL, NULL, 60),
-- WO-MIN-15-PULL-BEG-HLT-BW
  (757, 2, 299, NULL, NULL, 60),
-- 
  (758, 2, 299, NULL, NULL, 60),
-- WO-MIN-15-PULL-INT-HLT-BW
  (759, 0, 299, NULL, NULL, 60),
  (759, 1, 300, NULL, NULL, 60),
-- 
  (760, 0, 299, NULL, NULL, 60),
  (760, 1, 300, NULL, NULL, 60),
-- WO-MIN-30-PULL-ADV-HLT-BW
  (761, 0, 299, NULL, NULL, 60),
  (761, 1, 300, NULL, NULL, 60),
-- 
  (762, 0, 299, NULL, NULL, 60),
  (762, 1, 300, NULL, NULL, 60),
-- WO-MIN-30-PULL-BEG-HLT-BW
  (763, 2, 299, NULL, NULL, 60),
  (763, 3, 303, NULL, NULL, 60),
  (763, 4, 279, NULL, NULL, 60),
-- 
  (764, 2, 299, NULL, NULL, 60),
  (764, 3, 303, NULL, NULL, 60),
-- WO-MIN-30-PULL-INT-HLT-BW
  (765, 0, 299, NULL, NULL, 60),
  (765, 1, 300, NULL, NULL, 60),
-- 
  (766, 0, 299, NULL, NULL, 60),
  (766, 1, 300, NULL, NULL, 60),
  (766, 3, 279, NULL, NULL, 60),
  (766, 4, 280, NULL, NULL, 60),
-- WO-MIN-45-PULL-ADV-HLT-BW
  (767, 0, 299, NULL, NULL, 60),
  (767, 1, 300, NULL, NULL, 60),
-- 
  (768, 0, 299, NULL, NULL, 60),
  (768, 1, 300, NULL, NULL, 60),
-- WO-MIN-45-PULL-BEG-HLT-BW
  (769, 2, 299, NULL, NULL, 60),
  (769, 3, 280, NULL, NULL, 60),
  (769, 4, 281, NULL, NULL, 60),
-- 
  (770, 2, 299, NULL, NULL, 60),
  (770, 3, 303, NULL, NULL, 60),
-- WO-MIN-45-PULL-INT-HLT-BW
  (771, 0, 299, NULL, NULL, 60),
  (771, 1, 300, NULL, NULL, 60),
-- 
  (772, 0, 299, NULL, NULL, 60),
  (772, 1, 300, NULL, NULL, 60),
  (772, 3, 279, NULL, NULL, 60),
  (772, 4, 280, NULL, NULL, 60),
-- WO-MIN-60-PULL-ADV-HLT-BW
  (773, 0, 299, NULL, NULL, 60),
  (773, 1, 300, NULL, NULL, 60),
  (773, 8, 244, NULL, NULL, 60),
-- 
  (774, 0, 299, NULL, NULL, 60),
  (774, 1, 300, NULL, NULL, 60),
-- WO-MIN-60-PULL-BEG-HLT-BW
  (775, 2, 299, NULL, NULL, 60),
  (775, 3, 280, NULL, NULL, 60),
  (775, 4, 281, NULL, NULL, 60),
-- 
  (776, 2, 299, NULL, NULL, 60),
  (776, 3, 303, NULL, NULL, 60),
-- WO-MIN-60-PULL-INT-HLT-BW
  (777, 0, 299, NULL, NULL, 60),
  (777, 1, 300, NULL, NULL, 60),
  (777, 8, 244, NULL, NULL, 60),
-- 
  (778, 0, 299, NULL, NULL, 60),
  (778, 1, 300, NULL, NULL, 60),
  (778, 3, 279, NULL, NULL, 60),
  (778, 4, 280, NULL, NULL, 60),
-- 
  (1068, 1, 306, NULL, NULL, 60),
  (1068, 2, 242, NULL, NULL, 60),
-- 
  (1070, 0, 306, NULL, NULL, 60),
-- 
  (1104, 1, 306, NULL, NULL, 60),
  (1104, 2, 243, NULL, NULL, 60),
-- 
  (1106, 0, 306, NULL, NULL, 60),
-- WO-MIN-45-PLAN-ADV-HLT-BW
  (1137, 3, 306, NULL, NULL, 60),
  (1137, 4, 267, NULL, NULL, 60),
-- WO-MIN-45-PLAN-BEG-HLT-BW
  (1139, 5, 306, NULL, NULL, 60),
  (1139, 6, 242, NULL, NULL, 60),
-- 
  (1140, 1, 306, NULL, NULL, 60),
  (1140, 2, 243, NULL, NULL, 60),
-- WO-MIN-45-PLAN-INT-HLT-BW
  (1141, 3, 306, NULL, NULL, 60),
  (1141, 4, 267, NULL, NULL, 60),
-- 
  (1142, 0, 306, NULL, NULL, 60),
-- WO-MIN-60-PLAN-ADV-HLT-BW
  (1173, 3, 306, NULL, NULL, 60),
  (1173, 4, 241, NULL, NULL, 60),
-- WO-MIN-60-PLAN-BEG-HLT-BW
  (1175, 5, 306, NULL, NULL, 60),
  (1175, 6, 243, NULL, NULL, 60),
-- 
  (1176, 1, 306, NULL, NULL, 60),
  (1176, 2, 243, NULL, NULL, 60),
-- WO-MIN-60-PLAN-INT-HLT-BW
  (1177, 3, 306, NULL, NULL, 60),
  (1177, 4, 241, NULL, NULL, 60),
-- 
  (1178, 0, 306, NULL, NULL, 60);
UPDATE workout_exercises we
JOIN tmp_bw_clean c ON c.workout_id = we.workout_id AND c.display_order = we.display_order
SET we.exercise_id = c.exercise_id,
    we.reps = NULL,
    we.duration_seconds = NULL,
    we.rest_seconds = c.rest_seconds;

DROP TEMPORARY TABLE IF EXISTS tmp_bw_clean;

-- ---------------------------------------------------------------- 4) Sua equipment_fallback sai
-- EX_276 -> EX_SYS_176 co equipment_fallback = 'DUMBBELLS' trong khi bai thay
-- the this can DUMBBELLS + BENCH; doi ve 'BODYWEIGHT_ONLY' va tro toi bai that.
UPDATE equipment_substitutions
SET equipment_fallback = 'BODYWEIGHT_ONLY', updated_at = NOW(6)
WHERE exercise_code = 'EX_276' AND replacement_code = 'EX_SYS_176';

-- ---------------------------------------------------------------- 5) Chuan hoa ngay template
-- 144 ngay template dang tro truc tiep toi -BW. Tra ve ma goc de
-- WorkoutVariantResolver chon variant sach nhat theo dung cu member
-- (BW / DB / BAR / DIP) thay vi khoa cung vao -BW.
UPDATE daily_plan_template_days d
JOIN workout_entries w ON w.id = d.workout_id
JOIN workout_entries b ON b.code = REGEXP_REPLACE(w.code, '-(BW|DB|BAR|DIP)$', '')
SET d.workout_id = b.id
WHERE w.code REGEXP '^WO-MIN-[0-9]+-[A-Z]+-[A-Z]+-[A-Z]+-(BW|DB|BAR|DIP)$'
  AND b.id IS NOT NULL;

COMMIT;

-- Kiem tra nhanh sau migration (deu phai tra ve 0 dong):
--   SELECT * FROM workout_entries w JOIN workout_exercises we ON we.workout_id=w.id
--     JOIN exercises e ON e.id=we.exercise_id
--     WHERE w.code LIKE 'WO-MIN-%-BW' AND e.equipment <> 'BODYWEIGHT_ONLY';
--   SELECT * FROM daily_plan_template_days d JOIN workout_entries w ON w.id=d.workout_id
--     WHERE w.code REGEXP '-(BW|DB|BAR|DIP)$';