-- An MPV_070 (Standing Big Toe Extension) va go khoi cac workout dang dung no.
--
-- LY DO: video demo quay can ban chan/ngon chan -> MediaPipe Pose khong phat hien
-- duoc nguoi (NO_PERSON_DETECTED) -> bai khong co du lieu tham chieu
-- (has_reference = 0) nen khong the cham diem theo demo.
--
-- Xoa MEM (soft): giu dong `exercises` de lich su tap cua member con join duoc,
-- chi an khoi thu vien (moderation_status = DELETED, active = 0).

START TRANSACTION;

-- 1) An bai khoi he thong.
UPDATE exercises
SET moderation_status = 'DELETED',
    active = 0,
    has_reference = 0,
    updated_at = NOW(6)
WHERE code = 'MPV_070';

-- 2) Go bai khoi workout (workout_exercises la bang noi nhieu-nhieu).
DELETE we
FROM workout_exercises we
JOIN exercises e ON e.id = we.exercise_id
WHERE e.code = 'MPV_070';

-- 3) Danh lai display_order 0-based lien tuc cho cac workout bi anh huong.
--    Hibernate map cot nay bang @OrderColumn: khoang trong se lam collection
--    chua phan tu null -> NullPointerException khi load workout.
--    PRIMARY KEY la (workout_id, display_order) nen phai di qua gia tri AM
--    trung gian de khong trung khoa trong luc cap nhat (xem V127).
CREATE TEMPORARY TABLE tmp_reorder_v134 AS
SELECT we.id,
       ROW_NUMBER() OVER (PARTITION BY we.workout_id ORDER BY we.display_order) - 1 AS new_order
FROM workout_exercises we
JOIN workout_entries w ON w.id = we.workout_id
WHERE w.code IN ('MPW_019', 'MPW_041');

-- Buoc 3a: dua ve so am (khong the trung voi bat ky gia tri duong nao dang co).
UPDATE workout_exercises we
JOIN tmp_reorder_v134 t ON t.id = we.id
SET we.display_order = -(t.new_order + 1);

-- Buoc 3b: doi ve vi tri 0-based.
UPDATE workout_exercises we
JOIN tmp_reorder_v134 t ON t.id = we.id
SET we.display_order = -we.display_order - 1;

DROP TEMPORARY TABLE tmp_reorder_v134;

-- 4) Tinh lai total_sets va estimated_duration cho 2 workout (cung cong thuc voi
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
WHERE w.code IN ('MPW_019', 'MPW_041');

COMMIT;
