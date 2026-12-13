-- Chuan hoa display_order cua cac library workout ve 0-based.
--
-- WorkoutEntry.exercises duoc map bang @OrderColumn(name = "display_order").
-- Hibernate coi gia tri nay la CHI SO MANG (0-based): neu du lieu bat dau tu 1
-- thi phan tu dau tien cua List se la null, va bat ky doan code nao duyet
-- workout.getExercises() deu nem NullPointerException
-- ("Cannot invoke WorkoutExerciseItem.getExercise() because item is null").
--
-- V126 seed du lieu voi display_order 1..7 nen can day lui 1 don vi.
-- Chi anh huong workout bat dau tu 1 (workout cu da 0-based thi bo qua),
-- ngoai ra PRIMARY KEY la (workout_id, display_order) nen phai di qua gia tri
-- am trung gian de khong trung khoa trong luc cap nhat.

CREATE TEMPORARY TABLE tmp_shifted_workout_exercises AS
SELECT we.id
FROM workout_exercises we
JOIN workout_entries w ON w.id = we.workout_id
JOIN (
    SELECT workout_id, MIN(display_order) AS min_order
    FROM workout_exercises
    GROUP BY workout_id
) m ON m.workout_id = we.workout_id
WHERE m.min_order = 1;

-- Buoc 1: dua ve so am (khong the trung voi bat ky gia tri duong nao dang co).
UPDATE workout_exercises
SET display_order = -display_order
WHERE id IN (SELECT id FROM tmp_shifted_workout_exercises);

-- Buoc 2: doi ve vi tri 0-based.
UPDATE workout_exercises
SET display_order = -display_order - 1
WHERE id IN (SELECT id FROM tmp_shifted_workout_exercises);

DROP TEMPORARY TABLE tmp_shifted_workout_exercises;
