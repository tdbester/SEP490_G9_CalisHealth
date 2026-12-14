-- Xoa hai bai tap seed chi de test: "Seed Handstand" (SEED_EX_1) va
-- "Seed Chest Press" (SEED_EX_2).
--
-- Nguon goc: SystemExerciseListIntegrationTest tu chen hai bai nay vao database
-- dung chung truoc moi @Test, nen chung bi luu lai vinh vien va hien ra trong
-- danh sach bai tap he thong. Test da duoc sua de khong con ghi du lieu that,
-- migration nay don sach phan da lo ra truoc do.
--
-- Idempotent: `code IN (...)` khong khop dong nao thi bo qua, nen chay an toan
-- ca tren database chua tung co hai bai nay.
--
-- Thu tu xoa: bang con tham chieu `exercises` voi FK RESTRICT -> phai xoa con
-- truoc, cha sau. Khong dong toi lich su tap (`session_exercise_results`) vi
-- xoa lich su cua member la mat du lieu that.

-- 1) Bang lien ket nhom co (bang duy nhat da tung co du lieu cho 2 bai nay).
DELETE FROM exercise_muscle_groups
WHERE exercise_id IN (
    SELECT id FROM (SELECT id FROM exercises WHERE code IN ('SEED_EX_1', 'SEED_EX_2')) AS seed
);

-- 2) Cac bang con theo bai tap (phong khi moi truong khac co du lieu).
DELETE FROM exercise_reference_frames
WHERE exercise_id IN (
    SELECT id FROM (SELECT id FROM exercises WHERE code IN ('SEED_EX_1', 'SEED_EX_2')) AS seed
);

DELETE FROM exercise_reference_reps
WHERE exercise_id IN (
    SELECT id FROM (SELECT id FROM exercises WHERE code IN ('SEED_EX_1', 'SEED_EX_2')) AS seed
);

DELETE FROM form_rules
WHERE exercise_id IN (
    SELECT id FROM (SELECT id FROM exercises WHERE code IN ('SEED_EX_1', 'SEED_EX_2')) AS seed
);

DELETE FROM progression_rules
WHERE exercise_id IN (
    SELECT id FROM (SELECT id FROM exercises WHERE code IN ('SEED_EX_1', 'SEED_EX_2')) AS seed
);

DELETE FROM benchmark_criteria
WHERE exercise_id IN (
    SELECT id FROM (SELECT id FROM exercises WHERE code IN ('SEED_EX_1', 'SEED_EX_2')) AS seed
);

DELETE FROM exercise_physiology_profiles
WHERE exercise_id IN (
    SELECT id FROM (SELECT id FROM exercises WHERE code IN ('SEED_EX_1', 'SEED_EX_2')) AS seed
);

-- 3) Cuoi cung la chinh bai tap.
DELETE FROM exercises WHERE code IN ('SEED_EX_1', 'SEED_EX_2');
