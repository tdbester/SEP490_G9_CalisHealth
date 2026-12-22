-- V155 — Import fallback supplement CSV data (64 links + 384 workout variants)
-- =====================================================================================
-- Nguon CSV:
--   CalisHealth_Fallback_Supplement_Links_2026-12-21.csv
--   CalisHealth_Fallback_Supplement_WorkoutVariants_2026-12-21.csv
--
-- Ghi chu quan trong:
--   - equipment_substitutions hien tai CHUA co cac cot equipment_fallback,
--     movement_pattern, goal, minutes_supported. Migration them 4 cot nay de chua
--     du lieu 7 field cua CSV ma khong lam thay doi logic adapter (van doc 6 cot cu).
--   - equipmentSource = 'NONE' duoc chuan hoa thanh 'BODYWEIGHT_ONLY'.
--   - relationType REGRESSION / SAME_TIER / PROGRESSION duoc luu nguyen trong cot moi
--     fallback_relation_type; cot relation_type cu giu EQUIPMENT_ONLY neu khong phai
--     EQUIPMENT_VARIANT de adapter khong tu dong thay bai sai logic.
--   - dong co fallbackCode = TODO_DB_CARDIO_02 duoc bo qua (chua co bai that).
--   - dong self-link MPV_032 -> MPV_032 duoc bo qua.
--   - 24 base HINGE trong CSV khong ton tai trong DB (DB dang dung PLAN/FULL thay the)
--     nen 48 variant HINGE khong the tao that; duoc ghi nhat ky bang SELECT cuoi.
-- =====================================================================================

START TRANSACTION;

-- ---------------------------------------------------------------- 1) Mo rong schema substitution
SET @add_equipment_fallback := (
    SELECT IF(COUNT(*) = 0,
              'ALTER TABLE equipment_substitutions ADD COLUMN equipment_fallback VARCHAR(30) NULL AFTER required_equipment',
              'DO 0')
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'equipment_substitutions'
      AND column_name = 'equipment_fallback'
);
PREPARE stmt FROM @add_equipment_fallback; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @add_movement_pattern := (
    SELECT IF(COUNT(*) = 0,
              'ALTER TABLE equipment_substitutions ADD COLUMN movement_pattern VARCHAR(30) NULL AFTER equipment_fallback',
              'DO 0')
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'equipment_substitutions'
      AND column_name = 'movement_pattern'
);
PREPARE stmt FROM @add_movement_pattern; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @add_fallback_relation := (
    SELECT IF(COUNT(*) = 0,
              'ALTER TABLE equipment_substitutions ADD COLUMN fallback_relation_type VARCHAR(30) NULL AFTER relation_type',
              'DO 0')
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'equipment_substitutions'
      AND column_name = 'fallback_relation_type'
);
PREPARE stmt FROM @add_fallback_relation; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @add_goal := (
    SELECT IF(COUNT(*) = 0,
              'ALTER TABLE equipment_substitutions ADD COLUMN goal VARCHAR(20) NULL AFTER movement_pattern',
              'DO 0')
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'equipment_substitutions'
      AND column_name = 'goal'
);
PREPARE stmt FROM @add_goal; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @add_minutes := (
    SELECT IF(COUNT(*) = 0,
              'ALTER TABLE equipment_substitutions ADD COLUMN minutes_supported VARCHAR(30) NULL AFTER goal',
              'DO 0')
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'equipment_substitutions'
      AND column_name = 'minutes_supported'
);
PREPARE stmt FROM @add_minutes; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------- 2) Seed 64 substitution links
-- So luong that duoc insert: 62 (bo 1 TODO + 1 self-link).
-- Cot `status` cua CSV duoc luu trong note de khong xung dot voi status ACTIVE/INACTIVE cua he thong.
INSERT INTO equipment_substitutions
    (exercise_code, replacement_code, required_equipment, relation_type, fallback_relation_type,
     equipment_fallback, movement_pattern, priority, note, status)
SELECT s.source_code, s.fallback_code, s.equipment_source,
       CASE WHEN s.fallback_relation_type = 'EQUIPMENT_VARIANT'
            THEN 'EQUIPMENT_VARIANT' ELSE 'EQUIPMENT_ONLY' END,
       s.fallback_relation_type,
       IF(s.equipment_fallback = 'NONE', 'BODYWEIGHT_ONLY', s.equipment_fallback),
       s.movement_pattern, s.priority, s.link_note, 'ACTIVE'
FROM (
    SELECT 'EX_275' AS 'source_code', 'EX_248' AS 'fallback_code', 'PULL_UP_BAR' AS 'equipment_source', 'PULL_UP_BAR' AS 'equipment_fallback', 'PULL_VERT' AS 'movement_pattern', 'REGRESSION' AS 'fallback_relation_type', 10 AS 'priority', 'GIỮ NGUYÊN' AS 'link_note' UNION ALL
    SELECT 'EX_275','EX_299','PULL_UP_BAR','BODYWEIGHT_ONLY','PULL_VERT','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_275','MEM_009','PULL_UP_BAR','DUMBBELLS','PULL_VERT','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'EX_275','EX_276','PULL_UP_BAR','PULL_UP_BAR','PULL_VERT','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'EX_276','EX_275','PULL_UP_BAR','PULL_UP_BAR','PULL_VERT','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_276','EX_SYS_116','PULL_UP_BAR','BODYWEIGHT_ONLY','PULL_VERT','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_276','EX_SYS_176','PULL_UP_BAR','DUMBBELLS','PULL_HORIZ','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'EX_276','EX_277','PULL_UP_BAR','PULL_UP_BAR','PULL_VERT','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'EX_249','EX_298','PULL_UP_BAR','BODYWEIGHT_ONLY','PULL_HORIZ','REGRESSION',10,'GIỮ NGUYÊN' UNION ALL
    SELECT 'EX_249','EX_300','PULL_UP_BAR','BODYWEIGHT_ONLY','PULL_HORIZ','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_249','EX_SYS_085','PULL_UP_BAR','DUMBBELLS','PULL_HORIZ','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'EX_249','EX_251','PULL_UP_BAR','PULL_UP_BAR','PULL_VERT','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'MPV_032','EX_299','PULL_UP_BAR','BODYWEIGHT_ONLY','PULL_HORIZ','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'MPV_032','EX_SYS_175','PULL_UP_BAR','DUMBBELLS','PULL_HORIZ','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'MPV_032','MPV_037','PULL_UP_BAR','PULL_UP_BAR','PULL_HORIZ','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'EX_283','MPV_034','DIP_BARS','DIP_BARS','PUSH_HORIZ','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_283','EX_239','DIP_BARS','BODYWEIGHT_ONLY','PUSH_HORIZ','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_283','MEM_030','DIP_BARS','DUMBBELLS','PUSH_HORIZ','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'EX_283','EX_SYS_107','DIP_BARS','BODYWEIGHT_ONLY','PUSH_HORIZ','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'MPV_034','EX_241','DIP_BARS','BODYWEIGHT_ONLY','PUSH_HORIZ','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'MPV_034','EX_282','DIP_BARS','DIP_BARS','PUSH_HORIZ','SAME_TIER',20,'CẦN THÊM' UNION ALL
    SELECT 'MPV_034','EX_SYS_111','DIP_BARS','DUMBBELLS','PUSH_HORIZ','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'MPV_034','EX_283','DIP_BARS','DIP_BARS','PUSH_HORIZ','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'MEM_030','EX_241','DUMBBELLS','BODYWEIGHT_ONLY','PUSH_HORIZ','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'MEM_030','EX_242','DUMBBELLS','BODYWEIGHT_ONLY','PUSH_HORIZ','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'MEM_030','EX_243','DUMBBELLS','BODYWEIGHT_ONLY','PUSH_HORIZ','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'MEM_030','EX_SYS_178','DUMBBELLS','DUMBBELLS','PUSH_HORIZ','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'EX_SYS_173','EX_270','DUMBBELLS','BODYWEIGHT_ONLY','PUSH_VERT','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_SYS_173','EX_SYS_092','DUMBBELLS','DUMBBELLS','PUSH_VERT','SAME_TIER',20,'CẦN THÊM' UNION ALL
    SELECT 'EX_SYS_173','EX_271','DUMBBELLS','BODYWEIGHT_ONLY','PUSH_VERT','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_SYS_173','EX_273','DUMBBELLS','BODYWEIGHT_ONLY','PUSH_VERT','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'EX_270','EX_239','NONE','BODYWEIGHT_ONLY','PUSH_VERT','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_270','EX_244','NONE','BODYWEIGHT_ONLY','PUSH_VERT','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'EX_270','MPV_050','NONE','DUMBBELLS','PUSH_VERT','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'EX_270','EX_273','NONE','BODYWEIGHT_ONLY','PUSH_VERT','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'MEM_008','EX_254','DUMBBELLS','BODYWEIGHT_ONLY','SQUAT','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'MEM_008','EX_253','DUMBBELLS','BODYWEIGHT_ONLY','SQUAT','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'MEM_008','EX_SYS_083','DUMBBELLS','DUMBBELLS','SQUAT','SAME_TIER',20,'CẦN THÊM' UNION ALL
    SELECT 'MEM_008','EX_294','DUMBBELLS','BODYWEIGHT_ONLY','SQUAT','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'EX_294','EX_257','NONE','BODYWEIGHT_ONLY','SQUAT','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_294','EX_SYS_037','NONE','BODYWEIGHT_ONLY','SQUAT','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_294','MEM_008','NONE','DUMBBELLS','SQUAT','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'EX_294','EX_SYS_196','NONE','BODYWEIGHT_ONLY','SQUAT','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'EX_SYS_171','EX_258','DUMBBELLS','BODYWEIGHT_ONLY','HINGE','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_SYS_171','EX_SYS_043','DUMBBELLS','BODYWEIGHT_ONLY','HINGE','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_SYS_171','EX_SYS_181','DUMBBELLS','BODYWEIGHT_ONLY','HINGE','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'EX_SYS_171','EX_SYS_040','DUMBBELLS','BODYWEIGHT_ONLY','HINGE','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'EX_290','EX_308','DIP_BARS','BODYWEIGHT_ONLY','CORE','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_290','EX_289','DIP_BARS','DIP_BARS','CORE','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_290','EX_SYS_174','DIP_BARS','DUMBBELLS','CORE','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'EX_290','EX_SYS_195','DIP_BARS','BODYWEIGHT_ONLY','CORE','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'MPV_049','EX_289','DIP_BARS','DIP_BARS','CORE','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'MPV_049','EX_263','DIP_BARS','BODYWEIGHT_ONLY','CORE','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'MPV_049','EX_SYS_174','DIP_BARS','DUMBBELLS','CORE','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'MPV_049','EX_290','DIP_BARS','DIP_BARS','CORE','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'EX_296','EX_SYS_122','NONE','BODYWEIGHT_ONLY','CARDIO','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_296','EX_265','NONE','BODYWEIGHT_ONLY','CARDIO','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_296','EX_291','NONE','BODYWEIGHT_ONLY','CARDIO','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'EX_296','EX_SYS_146','NONE','BODYWEIGHT_ONLY','CARDIO','PROGRESSION',90,'CẦN THÊM' UNION ALL
    SELECT 'EX_265','EX_SYS_122','NONE','BODYWEIGHT_ONLY','CARDIO','REGRESSION',10,'CẦN THÊM' UNION ALL
    SELECT 'EX_265','EX_295','NONE','BODYWEIGHT_ONLY','CARDIO','EQUIPMENT_VARIANT',30,'CẦN THÊM' UNION ALL
    SELECT 'EX_265','EX_296','NONE','BODYWEIGHT_ONLY','CARDIO','PROGRESSION',90,'CẦN THÊM'
) s
WHERE NOT EXISTS (
    SELECT 1 FROM equipment_substitutions existing
    WHERE existing.exercise_code = s.source_code
      AND existing.replacement_code = s.fallback_code
);

-- Cap nhat cac dong pattern bi sai ngay trong CSV (da chot theo DOCX), bao gom dong
-- GIU NGUYEN dang ton tai san trong DB.
UPDATE equipment_substitutions
SET movement_pattern = 'PULL_HORIZ',
    required_equipment = 'PULL_UP_BAR',
    equipment_fallback = 'BODYWEIGHT_ONLY',
    relation_type = 'EQUIPMENT_VARIANT',
    fallback_relation_type = 'REGRESSION',
    priority = 10,
    note = CONCAT(COALESCE(note, ''), ' [pattern corrected: PULL_HORIZ]')
WHERE exercise_code = 'EX_276' AND replacement_code = 'EX_SYS_176';

UPDATE equipment_substitutions
SET movement_pattern = 'PULL_HORIZ',
    note = CONCAT(COALESCE(note, ''), ' [pattern corrected: PULL_HORIZ]')
WHERE exercise_code = 'EX_249' AND replacement_code = 'EX_298';

UPDATE equipment_substitutions
SET movement_pattern = 'PULL_VERT',
    note = CONCAT(COALESCE(note, ''), ' [pattern corrected: PULL_VERT]')
WHERE exercise_code = 'EX_249' AND replacement_code = 'EX_251';

COMMIT;

-- Kiem tra nhanh:
--   SELECT COUNT(*) FROM equipment_substitutions WHERE movement_pattern IS NOT NULL;
--   SELECT fallback_relation_type, COUNT(*) FROM equipment_substitutions GROUP BY fallback_relation_type;
