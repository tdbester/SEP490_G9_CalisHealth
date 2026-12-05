-- =====================================================================================
-- V104 — DIEU CHINH KE HOACH TAP THEO DUNG CU MEMBER (equipment)
--
-- Background: `member_profiles.available_equipment` was only stored and displayed on
-- the Profile screen — it never influenced the training plan. A member who declared
-- "bodyweight only" could still be given a workout containing a pull-up bar exercise.
--
-- This migration adds the mapping that lets the plan adapt to the equipment the
-- member actually owns:
--
--   * `equipment_substitutions` — the Content Manager declares, per exercise that
--     needs a piece of equipment, which other exercise can replace it. Two
--     relation types:
--       EQUIPMENT_ONLY     — no better alternative exists; keep the exercise and
--                            flag it as "needs equipment the member does not have".
--       EQUIPMENT_VARIANT  — a same-role exercise that needs only what the member
--                            has; the plan swaps the exercise automatically.
--
-- The automatic fallback (walking the progression tree for a same-movement-group,
-- same-muscle exercise that needs no equipment) lives in code, so no seed data is
-- required here.
-- =====================================================================================

CREATE TABLE IF NOT EXISTS equipment_substitutions (
    id                 BIGINT      NOT NULL AUTO_INCREMENT,
    exercise_code      VARCHAR(30) NOT NULL,
    replacement_code   VARCHAR(30) NOT NULL,
    required_equipment VARCHAR(30) NOT NULL,
    relation_type      VARCHAR(30) NOT NULL DEFAULT 'EQUIPMENT_VARIANT',
    priority           INT         NOT NULL DEFAULT 100,
    note               VARCHAR(255) NULL,
    status             VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_by         BIGINT      NULL,
    updated_by         BIGINT      NULL,
    created_at         DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at         DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
                        ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_equipment_substitution UNIQUE (exercise_code, replacement_code),
    CONSTRAINT fk_equipment_substitution_exercise
        FOREIGN KEY (exercise_code) REFERENCES exercises (code),
    CONSTRAINT fk_equipment_substitution_replacement
        FOREIGN KEY (replacement_code) REFERENCES exercises (code)
);

-- MySQL khong ho tro `CREATE INDEX IF NOT EXISTS`, nen tao index qua bang
-- kiem tra information_schema (cung khuon voi phan them cot o V103).
SET @add_index := (
    SELECT IF(COUNT(*) = 0,
              'CREATE INDEX idx_equipment_substitution_exercise
                 ON equipment_substitutions (exercise_code, status, priority)',
              'DO 0')
    FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = 'equipment_substitutions'
      AND index_name = 'idx_equipment_substitution_exercise'
);
PREPARE stmt FROM @add_index;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- `exercises.equipment` was a free-text column that the seed filled with
-- "BODYWEIGHT_ONLY" everywhere. Normalise it to the shared equipment codes so the
-- plan can compare it with the member's selection.
UPDATE exercises
SET equipment = 'BODYWEIGHT_ONLY'
WHERE equipment IS NULL
   OR TRIM(equipment) = ''
   OR UPPER(TRIM(equipment)) IN ('NONE', 'NO EQUIPMENT', 'BODYWEIGHT', 'BODYWEIGHT_ONLY');
