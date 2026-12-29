-- =====================================================================================
-- V166 — Bo sung duong thay the BODYWEIGHT_ONLY con thieu cho cac buoi
--         WO-TREE-* (PULL va PUSH/DIP) sau khi V165 chuan hoa tag BENCH.
-- =====================================================================================
-- Lien quan V165:
--   * V165 chuan hoa 6 bai co "Bench / Table" (gom EX_305) -> BENCH.
--     Test cu BodyweightOnlyWorkoutAdaptationIntegrationTest van ky vong
--     BODYWEIGHT_ONLY -> cap nhat ky vong test.
--   * Cac buoi WO-TREE-* co 6-7 bai can dung cu nhung pool thay the
--     BODYWEIGHT_ONLY qua ngan (EX_251 thieu PULL; EX_282/EX_283 thieu PUSH
--     trong WO-TREE-PLAN-BEG-HLT). Do usedReplacements loai trung,
--     EquipmentAdapterService con bai gan equipmentMissing cho member chi co
--     bodyweight.
--
-- Giai phap: bo sung cac bai thay the that BODYWEIGHT_ONLY da co video demo +
-- reference (EX_SYS_086, EX_SYS_110, EX_SYS_165 cho PULL; EX_SYS_057,
-- EX_SYS_062, EX_SYS_063, EX_SYS_129 cho PUSH/DIP) vao
-- equipment_substitutions voi priority cao hon ung vien cu. Idempotent.
-- =====================================================================================

START TRANSACTION;

INSERT INTO equipment_substitutions
    (exercise_code, replacement_code, required_equipment, relation_type, priority, note, status)
SELECT n.exercise_code, n.replacement_code, n.required_equipment,
       'EQUIPMENT_VARIANT', n.priority, n.descr, 'ACTIVE'
FROM (
    SELECT 'EX_250' AS exercise_code, 'EX_SYS_110' AS replacement_code,
           'RESISTANCE_BAND' AS required_equipment, 30 AS priority,
           'Band-Assisted Pull-up -> Band Pull-Apart Isometric Hold (BODYWEIGHT_ONLY)' AS descr
    UNION ALL SELECT 'EX_250', 'EX_SYS_165', 'RESISTANCE_BAND', 40,
           'Band-Assisted Pull-up -> Ring Face Pull Isometric Hold (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_250', 'EX_SYS_086', 'RESISTANCE_BAND', 50,
           'Band-Assisted Pull-up -> Sitting Band Row (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_251', 'EX_SYS_110', 'PULL_UP_BAR', 40,
           'Chin-up -> Band Pull-Apart Isometric Hold (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_251', 'EX_SYS_165', 'PULL_UP_BAR', 50,
           'Chin-up -> Ring Face Pull Isometric Hold (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_251', 'EX_SYS_086', 'PULL_UP_BAR', 60,
           'Chin-up -> Sitting Band Row (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_276', 'EX_SYS_110', 'PULL_UP_BAR', 40,
           'Archer Pull-up -> Band Pull-Apart Isometric Hold (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_276', 'EX_SYS_086', 'PULL_UP_BAR', 50,
           'Archer Pull-up -> Sitting Band Row (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_277', 'EX_SYS_165', 'PULL_UP_BAR', 40,
           'One-arm Pull-up -> Ring Face Pull Isometric Hold (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_277', 'EX_SYS_086', 'PULL_UP_BAR', 50,
           'One-arm Pull-up -> Sitting Band Row (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_282', 'EX_SYS_057', 'DIP_BARS', 50,
           'Parallel Bar Support Hold -> Scapular Wall Slide (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_282', 'EX_SYS_129', 'DIP_BARS', 60,
           'Parallel Bar Support Hold -> Tempo Push-up (3-1-3) (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_283', 'EX_SYS_057', 'DIP_BARS', 40,
           'Parallel Bar Dip -> Scapular Wall Slide (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_283', 'EX_SYS_129', 'DIP_BARS', 50,
           'Parallel Bar Dip -> Tempo Push-up (3-1-3) (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_284', 'EX_SYS_057', 'DIP_BARS', 40,
           'Parallel Bar Dip Negative -> Scapular Wall Slide (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_284', 'EX_SYS_129', 'DIP_BARS', 50,
           'Parallel Bar Dip Negative -> Tempo Push-up (3-1-3) (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_285', 'EX_SYS_062', 'DIP_BARS', 40,
           'Russian Dip -> Doorway Chest Stretch Hold (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_285', 'EX_SYS_129', 'DIP_BARS', 50,
           'Russian Dip -> Tempo Push-up (3-1-3) (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_286', 'EX_SYS_063', 'DIP_BARS', 40,
           'Korean Dip -> Overhead Triceps Stretch Hold (BODYWEIGHT_ONLY)'
    UNION ALL SELECT 'EX_286', 'EX_SYS_129', 'DIP_BARS', 50,
           'Korean Dip -> Tempo Push-up (3-1-3) (BODYWEIGHT_ONLY)'
) n
WHERE NOT EXISTS (
    SELECT 1 FROM equipment_substitutions existing
    WHERE existing.exercise_code = n.exercise_code
      AND existing.replacement_code = n.replacement_code
);

COMMIT;
