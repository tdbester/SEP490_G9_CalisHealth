-- ============================================================
-- Seed du lieu cho "Exercise point rules" (benchmark_criteria)
-- ============================================================
-- Truoc day bang nay rong, nen man /content/benchmark-criteria khong co
-- bai nao de cau hinh va level test khong cham duoc diem.
--
-- 3 bai duoc lay dung theo bo cau hoi level test dang active trong khao sat:
--   PUSH_UP_MAX_REPS  -> EX_242 Standard Push-up   (REPS)
--   SQUAT_MAX_REPS    -> EX_254 Bodyweight Squat   (REPS)
--   PLANK_MAX_SECONDS -> EX_260 Forearm Plank      (HOLD)
--
-- Moi bai co 3 dai diem (1 / 2 / 3 diem) gan voi 3 level theo thu tu id:
--   dai 1 diem  -> level dau (Beginner)      : min 1, max = nguong 1 diem
--   dai 2 diem  -> level giua (Intermediate) : min = nguong1 + 1, max = nguong 2 diem
--   dai 3 diem  -> level cuoi (Advanced)     : min = nguong2 + 1, max NULL (mo)
-- Dung quy uoc nay de khop voi LevelBenchmarkService.currentThresholds().

-- Chi seed khi chua co du lieu, de khong ghi de cau hinh CM da sua.
SET @has_benchmark_rows = (
    SELECT COUNT(*) FROM benchmark_criteria
    WHERE benchmark_slot IS NOT NULL AND benchmark_slot NOT LIKE 'LEGACY%'
);

INSERT INTO benchmark_criteria (min_value, max_value, criterion_weight, exercise_id, fitness_level_id, benchmark_slot)
SELECT seed.min_value, seed.max_value, 1.000, e.id, fl.id, seed.benchmark_slot
FROM (
    -- Push-up: <=19 reps = 1 diem, 20-40 = 2 diem, >=41 = 3 diem
        SELECT 'PUSH_UP_MAX_REPS' AS benchmark_slot, 'EX_242' AS exercise_code, 1 AS band_index, 1 AS min_value, 19 AS max_value
  UNION ALL SELECT 'PUSH_UP_MAX_REPS', 'EX_242', 2, 20, 40
  UNION ALL SELECT 'PUSH_UP_MAX_REPS', 'EX_242', 3, 41, NULL
    -- Bodyweight Squat: <=29 = 1 diem, 30-60 = 2 diem, >=61 = 3 diem
  UNION ALL SELECT 'SQUAT_MAX_REPS', 'EX_254', 1, 1, 29
  UNION ALL SELECT 'SQUAT_MAX_REPS', 'EX_254', 2, 30, 60
  UNION ALL SELECT 'SQUAT_MAX_REPS', 'EX_254', 3, 61, NULL
    -- Forearm Plank (giay): <=44s = 1 diem, 45-90s = 2 diem, >=91s = 3 diem
  UNION ALL SELECT 'PLANK_MAX_SECONDS', 'EX_260', 1, 1, 44
  UNION ALL SELECT 'PLANK_MAX_SECONDS', 'EX_260', 2, 45, 90
  UNION ALL SELECT 'PLANK_MAX_SECONDS', 'EX_260', 3, 91, NULL
) seed
-- Level duoc gan theo band_index: level id nho nhat cho dai 1 diem.
JOIN (
    SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS band_index FROM fitness_levels
) fl ON fl.band_index = seed.band_index
JOIN exercises e ON e.code = seed.exercise_code
WHERE @has_benchmark_rows = 0;
