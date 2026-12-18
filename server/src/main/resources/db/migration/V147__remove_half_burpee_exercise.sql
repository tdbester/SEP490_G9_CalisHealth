-- V147: Xoa bai tap "Half Burpee" (EX_266) khoi he thong.
--
-- LY DO (yeu cau nghiep vu): huong dan cua bai bi loi - video demo khong khop
-- voi mo ta dong tac, nen member tap theo se sai tu the. Bai cung khong con
-- duoc dung o bat ky workout he thong nao sau khi don.
--
-- GIU LAI dong `exercises` (soft delete) de lich su tap cua member con join
-- duoc - FK tu `session_exercise_results` la RESTRICT nen khong the xoa cung.
-- 1) An bai khoi thu vien: moderation_status = 'DELETED', active = 0.

START TRANSACTION;

UPDATE exercises
SET moderation_status = 'DELETED',
    active = 0,
    has_reference = 0,
    share_with_community = 0,
    updated_at = NOW(6)
WHERE code = 'EX_266';

-- 2) Lay danh sach workout bi anh huong TRUOC khi go bai.
CREATE TEMPORARY TABLE tmp_affected_workouts_v147 AS
SELECT DISTINCT we.workout_id
FROM workout_exercises we
JOIN exercises e ON e.id = we.exercise_id
WHERE e.code = 'EX_266';

-- 3) Go bai khoi moi workout.
DELETE we
FROM workout_exercises we
JOIN exercises e ON e.id = we.exercise_id
WHERE e.code = 'EX_266';

-- 4) Danh lai display_order 0-based lien tuc: Hibernate map bang @OrderColumn
--    nen khoang trong se tao phan tu null -> NullPointerException khi load.
--    PRIMARY KEY la (workout_id, display_order) nen phai di qua gia tri AM
--    trung gian de khong trung khoa trong luc cap nhat.
CREATE TEMPORARY TABLE tmp_reorder_v147 AS
SELECT we.id,
       ROW_NUMBER() OVER (PARTITION BY we.workout_id ORDER BY we.display_order) - 1 AS new_order
FROM workout_exercises we
WHERE we.workout_id IN (SELECT workout_id FROM tmp_affected_workouts_v147);

UPDATE workout_exercises we
JOIN tmp_reorder_v147 t ON t.id = we.id
SET we.display_order = -(t.new_order + 1);

UPDATE workout_exercises we
JOIN tmp_reorder_v147 t ON t.id = we.id
SET we.display_order = -we.display_order - 1;

DROP TEMPORARY TABLE tmp_reorder_v147;

-- 5) Tinh lai total_sets va estimated_duration (cung cong thuc voi
--    LibraryWorkoutService: effort = duration neu bai dem giay, nguoc lai reps * 3).
UPDATE workout_entries w
JOIN (
    SELECT workout_id,
           SUM(sets) AS total_sets,
           CEIL(SUM(effort * sets + rest_seconds * GREATEST(0, sets - 1)) / 60) AS estimated_minutes
    FROM (
        SELECT workout_id, sets, rest_seconds,
               CASE WHEN duration_seconds IS NOT NULL THEN duration_seconds
                    ELSE COALESCE(reps, 0) * 3 END AS effort
        FROM workout_exercises
    ) per_item
    GROUP BY workout_id
) agg ON agg.workout_id = w.id
SET w.total_sets = agg.total_sets,
    w.estimated_duration = agg.estimated_minutes,
    w.updated_at = NOW(6)
WHERE w.id IN (SELECT workout_id FROM tmp_affected_workouts_v147);

-- 6) Workout khong con bai nao -> an khoi thu vien (khong de workout rong).
UPDATE workout_entries w
SET w.moderation_status = 'DELETED',
    w.template_status = 'ARCHIVED',
    w.total_sets = 0,
    w.estimated_duration = 0,
    w.updated_at = NOW(6)
WHERE w.id IN (SELECT workout_id FROM tmp_affected_workouts_v147)
  AND NOT EXISTS (SELECT 1 FROM workout_exercises we WHERE we.workout_id = w.id);

DROP TEMPORARY TABLE tmp_affected_workouts_v147;

-- 7) Don du lieu phu thuoc cua bai.
DELETE FROM progression_rules
WHERE exercise_id IN (SELECT id FROM exercises WHERE code = 'EX_266')
   OR prerequisite_exercise_id IN (SELECT id FROM exercises WHERE code = 'EX_266');

DELETE FROM benchmark_criteria
WHERE exercise_id IN (SELECT id FROM exercises WHERE code = 'EX_266');

DELETE FROM exercise_physiology_profiles
WHERE exercise_id IN (SELECT id FROM exercises WHERE code = 'EX_266');

DELETE FROM exercise_muscle_groups
WHERE exercise_id IN (SELECT id FROM exercises WHERE code = 'EX_266');

DELETE FROM form_rules
WHERE exercise_id IN (SELECT id FROM exercises WHERE code = 'EX_266');

DELETE FROM workout_plan_items
WHERE exercise_id IN (SELECT id FROM exercises WHERE code = 'EX_266');

COMMIT;
