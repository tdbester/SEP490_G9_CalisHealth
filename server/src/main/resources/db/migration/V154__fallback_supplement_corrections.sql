-- V154 — Fallback data corrections (repair pass)
-- =====================================================================================
-- Nguon: CalisHealth_Fallback_Supplement_2026-12-21.docx
-- Pham vi thanh cong (khong can CSV):
--   1. Sua 9 tag DUMBBELLS dang bi gan BODYWEIGHT_ONLY (8 trong DOCX + EX_SYS_174
--      duoc xac nhan tu V125 la Dumbbell Farmer Carry Hold).
--   2. Chot SURFACE_REQUIRED -> BENCH cho EX_298 Table Row, EX_SYS_177 Bench Step-up
--      va EX_SYS_179 Bench Hip Thrust Hold (deu can mat ban/ghe vung chac).
--   3. Tao ban -DB / -BW cho moi workout goc dang duoc dung boi daily plan template.
--      Moi variant PUBLISHED/ACTIVE de schedulableWorkouts() co the thay the.
-- Khong the tu dong thuc hien (can CSV/du lieu khac):
--   - 64 dong substitution link 7 field: schema hien tai CHUA co cac cot
--     equipment_fallback, movement_pattern, goal, minutes_supported.
--   - 384 dong workout variant theo 8 templateSlot: DOCX chi co 20 dong mau.
--   - Doi template sang variant moi: can bang mapping templateSlot -> workoutCode.
-- =====================================================================================

START TRANSACTION;

-- ---------------------------------------------------------------- 1) Tag DUMBBELLS
-- EX_SYS_174 duoc them vi V125 xac nhan ten la Dumbbell Farmer Carry Hold
-- nhung dang co equipment = 'BODYWEIGHT_ONLY'.
UPDATE exercises
SET equipment = 'DUMBBELLS', updated_at = NOW(6)
WHERE code IN ('EX_SYS_083', 'EX_SYS_092', 'EX_SYS_093', 'EX_SYS_111',
               'EX_SYS_171', 'EX_SYS_173', 'EX_SYS_174', 'EX_SYS_175', 'EX_SYS_176')
  AND UPPER(TRIM(COALESCE(equipment, ''))) IN ('BODYWEIGHT_ONLY', 'BODYWEIGHT', 'NONE');

-- ---------------------------------------------------------------- 2) SURFACE_REQUIRED -> BENCH
-- EX_298 Table Row, EX_SYS_177 Bench Step-up, EX_SYS_179 Bench Hip Thrust Hold
-- deu can mat ban/ghe vung chac; khong duoc coi la bodyweight-only.
UPDATE exercises
SET equipment = 'BENCH', updated_at = NOW(6)
WHERE code IN ('EX_298', 'EX_SYS_177', 'EX_SYS_179')
  AND UPPER(TRIM(COALESCE(equipment, ''))) IN ('BODYWEIGHT_ONLY', 'BODYWEIGHT', 'NONE', 'SURFACE_REQUIRED');

-- ---------------------------------------------------------------- 3) Workout variant boilerplate
-- Lay moi workout goc (khong phai variant) dang duoc daily plan template su dung.
DROP TEMPORARY TABLE IF EXISTS tmp_variant_sources;
CREATE TEMPORARY TABLE tmp_variant_sources (
    workout_id BIGINT NOT NULL PRIMARY KEY,
    code VARCHAR(40) NOT NULL,
    level VARCHAR(30) NOT NULL,
    goal VARCHAR(20) NOT NULL,
    minutes INT NOT NULL,
    slot VARCHAR(40) NOT NULL
) ENGINE=InnoDB;

INSERT INTO tmp_variant_sources (workout_id, code, level, goal, minutes, slot)
SELECT w.id, w.code,
       CASE
           WHEN w.code LIKE '%-BEG-%' THEN 'Beginner'
           WHEN w.code LIKE '%-INT-%' THEN 'Intermediate'
           WHEN w.code LIKE '%-ADV-%' THEN 'Advanced'
           ELSE 'Beginner'
       END AS level,
       CASE WHEN w.code LIKE '%-SKL' THEN 'SKILLS' ELSE 'HEALTH' END AS goal,
       CAST(SUBSTRING_INDEX(SUBSTRING_INDEX(w.code, '-', 3), '-', -1) AS UNSIGNED) AS minutes,
       SUBSTRING_INDEX(SUBSTRING_INDEX(w.code, '-', 4), '-', -1) AS slot
FROM workout_entries w
WHERE w.source = 'SYSTEM'
  AND w.template_status = 'PUBLISHED'
  AND w.code LIKE 'WO-MIN-%'
  AND w.code NOT REGEXP '-(BW|DB|BAR|DIP)$';

-- Tao header -DB va -BW.
INSERT INTO workout_entries
    (code, name, name_vi, description, description_vi, type, source, level,
     moderation_status, template_status, days_per_week, day_sequence, total_sets,
     estimated_duration, created_by, created_at, updated_at, is_shared_with_community)
SELECT CONCAT(s.code, '-DB'), CONCAT(s.code, ' (Dumbbells)'), NULL,
       CONCAT(s.code, ' dumbbell variant'), NULL, 'FLEX', 'SYSTEM', s.level,
       'ACTIVE', 'PUBLISHED', 3, 1, 3, s.minutes, NULL, NOW(6), NOW(6), 0
FROM tmp_variant_sources s
WHERE NOT EXISTS (SELECT 1 FROM workout_entries x WHERE x.code = CONCAT(s.code, '-DB'));

INSERT INTO workout_entries
    (code, name, name_vi, description, description_vi, type, source, level,
     moderation_status, template_status, days_per_week, day_sequence, total_sets,
     estimated_duration, created_by, created_at, updated_at, is_shared_with_community)
SELECT CONCAT(s.code, '-BW'), CONCAT(s.code, ' (Bodyweight)'), NULL,
       CONCAT(s.code, ' bodyweight variant'), NULL, 'FLEX', 'SYSTEM', s.level,
       'ACTIVE', 'PUBLISHED', 3, 1, 3, s.minutes, NULL, NOW(6), NOW(6), 0
FROM tmp_variant_sources s
WHERE NOT EXISTS (SELECT 1 FROM workout_entries x WHERE x.code = CONCAT(s.code, '-BW'));

-- Copy exercises vao -DB: giu bai DUMBBELLS/BODYWEIGHT_ONLY, thay bai can dung cu
-- khac bang fallback co priority nho nhat. Bo qua bai khong co fallback de dam bao
-- variant khong chua bai member khong the thuc hien.
INSERT INTO workout_exercises
    (workout_id, exercise_id, display_order, sets, reps, duration_seconds, rest_seconds)
SELECT v.id, fb.id, we.display_order,
       we.sets, we.reps, we.duration_seconds, we.rest_seconds
FROM tmp_variant_sources s
JOIN workout_entries v ON v.code = CONCAT(s.code, '-DB')
JOIN workout_exercises we ON we.workout_id = s.workout_id
JOIN exercises e ON e.id = we.exercise_id
LEFT JOIN (
    SELECT sub.exercise_code, sub.replacement_code,
           ROW_NUMBER() OVER (
               PARTITION BY sub.exercise_code
               ORDER BY sub.priority ASC, sub.id ASC
           ) AS rn
    FROM equipment_substitutions sub
    WHERE sub.status = 'ACTIVE'
      AND sub.relation_type = 'EQUIPMENT_VARIANT'
) pick ON pick.exercise_code = e.code AND pick.rn = 1
LEFT JOIN exercises fb ON fb.code = COALESCE(pick.replacement_code, e.code)
WHERE fb.id IS NOT NULL
  AND fb.equipment IN ('DUMBBELLS', 'BODYWEIGHT_ONLY')
  AND NOT EXISTS (
      SELECT 1 FROM workout_exercises existing
      WHERE existing.workout_id = v.id AND existing.display_order = we.display_order
  );

-- Copy exercises vao -BW: chi giu lai bai BODYWEIGHT_ONLY hoac thay bang fallback BW.
INSERT INTO workout_exercises
    (workout_id, exercise_id, display_order, sets, reps, duration_seconds, rest_seconds)
SELECT v.id, fb.id, we.display_order,
       we.sets, we.reps, we.duration_seconds, we.rest_seconds
FROM tmp_variant_sources s
JOIN workout_entries v ON v.code = CONCAT(s.code, '-BW')
JOIN workout_exercises we ON we.workout_id = s.workout_id
JOIN exercises e ON e.id = we.exercise_id
LEFT JOIN (
    SELECT sub.exercise_code, sub.replacement_code,
           ROW_NUMBER() OVER (
               PARTITION BY sub.exercise_code
               ORDER BY sub.priority ASC, sub.id ASC
           ) AS rn
    FROM equipment_substitutions sub
    WHERE sub.status = 'ACTIVE'
      AND sub.relation_type = 'EQUIPMENT_VARIANT'
) pick ON pick.exercise_code = e.code AND pick.rn = 1
LEFT JOIN exercises fb ON fb.code = COALESCE(pick.replacement_code, e.code)
WHERE fb.id IS NOT NULL
  AND fb.equipment IN ('BODYWEIGHT_ONLY', 'BENCH')
  AND NOT EXISTS (
      SELECT 1 FROM workout_exercises existing
      WHERE existing.workout_id = v.id AND existing.display_order = we.display_order
  );

-- Chuan hoa cac variant PULL-BW da co tu V152 (dang ARCHIVED) sang PUBLISHED.
UPDATE workout_entries
SET template_status = 'PUBLISHED', moderation_status = 'ACTIVE', updated_at = NOW(6)
WHERE code LIKE 'WO-MIN-%-PULL-%-BW' AND template_status = 'ARCHIVED';

DROP TEMPORARY TABLE IF EXISTS tmp_variant_sources;

COMMIT;

-- Kiem tra nhanh sau migration:
--   SELECT code, equipment, name FROM exercises WHERE code IN ('EX_SYS_083',...);
--   SELECT code, template_status FROM workout_entries
--     WHERE code LIKE 'WO-MIN-%-DB' OR code LIKE 'WO-MIN-%-BW';
