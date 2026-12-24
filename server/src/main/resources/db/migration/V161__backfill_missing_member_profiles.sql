-- V161: Tạo sẵn dòng member_profiles cho mọi tài khoản còn thiếu.
--
-- BOI CANH:
--   Truoc day AuthService.register() chi luu bang users; dong member_profiles
--   chi duoc tao khi member mo man Profile. Member moi dang ky lam xong survey
--   nhung chua bam "Start my training plan" bi LevelAssessmentService.activatePlan
--   thoat som (profile == null) nen khong luu duoc ho so/lich tap, du survey da
--   COMPLETED va man Result van hien level + ke hoach goi y.
--
-- V161 tao san 1 dong rong cho moi tai khoan chua co ho so (moi role, giong
-- quy uoc V81: moi tai khoan so huu 1 dong member_profiles). Cac cot fitness
-- de mac dinh (days_per_week/minutes_per_session = 0, fitness_level_id NULL)
-- nen khong doi du lieu cua bat ky ai; tai khoan da COMPLETED nhung chua kich
-- hoat chi can bam lai "Start my training plan" la du lieu duoc ghi day du.

INSERT INTO member_profiles (user_id)
SELECT u.id
FROM users u
WHERE NOT EXISTS (
    SELECT 1 FROM member_profiles p WHERE p.user_id = u.id
);
