-- =====================================================================================
-- V108.1 — Thêm bài tập PULL chỉ dùng trọng lượng cơ thể (BODYWEIGHT_ONLY)
-- =====================================================================================
-- BỐI CẢNH
--   Member khai "chỉ có trọng lượng cơ thể" vẫn thấy trong kế hoạch các bài
--   cần xà kéo (Pull-up, Chin-up, Dead Hang...) kèm badge "Cần PULL_UP_BAR".
--
--   Nguyên nhân gốc nằm ở CÂY PROGRESSION của nhánh PULL:
--     - Node gốc của nhánh là "Dead Hang" (cần xà kéo).
--     - Cả 3 bài BODYWEIGHT_ONLY sẵn có (Tuck Front Lever, Advanced Tuck Front
--       Lever, Tuck Back Lever) đều là HẬU DUỆ (bài tiến trình), KHÔNG phải
--       tiền kiện của bài nào.
--   Cơ chế điều chỉnh theo dụng cụ (EquipmentAdapterService) tìm bài thay thế
--   bằng BFS NGƯỢC trên cạnh "tiền kiện -> bài", nên từ bài cần xà kéo nó
--   chỉ đi về phía các bài cũng cần xà kéo. Không tìm được ứng viên nào ->
--   rơi về Lớp 1: giữ nguyên bài gốc + gắn cờ "cần dụng cụ".
--
--   Đối chiếu nhánh PUSH: gốc nhánh là "Scapular Push-up" / "Arm Circles" đều
--   BODYWEIGHT_ONLY nên BFS ngược tìm được bài thay thế hợp lệ. PULL thiếu
--   đúng những bài "neo" đó.
--
-- GIẢI PHÁP (migration này)
--   1) Thêm 7 bài PULL BODYWEIGHT_ONLY ở đầu nhánh PULL (level Beginner và
--      Intermediate) — mỗi bài một chức năng kéo ngang/lưng khác nhau, nên
--      một buổi tập PULL có thể thay được NHIỀU bài cần dụng cụ mà vẫn
--      không lặp bài.
--   2) Nối các bài mới vào cây progression theo đúng nghĩa huấn luyện
--      (bài dễ -> bài khó): Prone Scapular Retraction -> Towel Row -> Table Row
--      -> Australian Pull-up, v.v.
--   3) Khai báo ánh xạ thay thế trong `equipment_substitutions` (Tier 3 — tầng
--      ưu tiên cao nhất) cho các bài cần xà kéo / dây kháng lực. Đây đúng vai
--      trò của bảng này: "bài X cần dụng cụ D thì bài Y cùng vai trò trong
--      buổi tập thay được" — khác với cạnh progression (bài tiền kiện).
--
-- LƯU Ý
--   - Bài mới chưa có video demo / form rule nên chưa chấm điểm theo quỹ đạo
--     được (`has_reference = 0`). Content Manager có thể bổ sung sau bằng
--     chức năng "Phân tích video demo".
--   - Bài mới KHÔNG đưa vào workout nào: chúng là ứng viên thay thế, không
--     phải bài gốc của template.
--   - Mọi lệnh đều idempotent: chạy lại nhiều lần không đổi gì.
-- =====================================================================================

-- -----------------------------------------------------------------------------
-- 1) BÀI TẬP MỚI
-- -----------------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS seed_bodyweight_pull_exercises;
CREATE TEMPORARY TABLE seed_bodyweight_pull_exercises (
    code             VARCHAR(30) NOT NULL,
    name             VARCHAR(150) NOT NULL,
    type             VARCHAR(40) NOT NULL,
    category         VARCHAR(80) NOT NULL,
    difficulty_level VARCHAR(40) NOT NULL,
    instructions     TEXT,
    execution_steps  TEXT,
    default_sets     INT,
    default_reps     INT,
    duration         INT,
    equipment        VARCHAR(60) NOT NULL,
    movement_group   VARCHAR(20) NOT NULL
);

INSERT INTO seed_bodyweight_pull_exercises
    (code, name, type, category, difficulty_level, instructions, execution_steps,
     default_sets, default_reps, duration, equipment, movement_group)
VALUES
-- --- Nhóm Beginner: kéo ngang / kích hoạt lưng, không cần dụng cụ ---
('EX_297', 'Towel Row', 'HEALTH', 'REPS', 'Beginner',
 'The towel row is a horizontal pulling exercise performed by hanging a towel over a sturdy door or table and pulling the body up toward it. It trains the lats, upper back, biceps, and rear shoulders using nothing but a towel, making it the most accessible entry point into horizontal pulling.',
 'Loop a towel over a sturdy door frame or table edge and grip both ends with an overhand grip, arms extended.\nWalk the feet forward until the body forms a straight line from head to heels, shoulders engaged and core braced.\nPull the chest toward the towel by driving the elbows down and back, keeping the shoulders away from the ears.\nLower under control until the arms are nearly straight, maintaining a rigid body line and avoiding hip sag.',
 3, 12, 0, 'BODYWEIGHT_ONLY', 'PULL'),

('EX_298', 'Table Row', 'HEALTH', 'REPS', 'Beginner',
 'The table row is an inverted row performed under a sturdy table or low bar. It is a horizontal pulling exercise that builds the lats, upper back, biceps, and pulling control, and it is the closest bodyweight-only equivalent of the Australian pull-up.',
 'Sit under a sturdy table or low bar and grip the edge overhead with an overhand grip, arms extended.\nExtend the legs and walk the heels forward until the body is in a straight line from head to heels.\nBrace the core and glutes, then pull the chest toward the table by driving the elbows down and back.\nLower with control until the arms are nearly straight, keeping the hips level and the shoulders down.',
 3, 10, 0, 'BODYWEIGHT_ONLY', 'PULL'),

('EX_299', 'Prone Y-T-W Raise', 'HEALTH', 'REPS', 'Beginner',
 'The prone Y-T-W raise is a floor-based upper-back exercise performed lying face down. Moving the arms and legs into the Y, T, and W shapes strengthens the rear shoulders, upper back, lower back, and glutes, and trains the scapular control needed for pulling movements.',
 'Lie face down on a mat with the legs extended and the arms reaching forward in a Y shape.\nKeep the neck relaxed and the forehead facing the floor rather than lifting the head.\nLift the chest, arms, and legs slightly off the floor while squeezing the shoulder blades together.\nMove the arms to a T shape and then a W shape, pausing briefly in each position before returning to the start.',
 3, 10, 0, 'BODYWEIGHT_ONLY', 'PULL'),

('EX_300', 'Prone Scapular Retraction', 'HEALTH', 'REPS', 'Beginner',
 'The prone scapular retraction is the floor-based entry point to pulling. Lying face down, the exerciser pulls the shoulder blades together and lifts the chest slightly, which activates the mid and lower trapezius and teaches the scapular depression and retraction that every overhead pull depends on.',
 'Lie face down on a mat with the arms extended in front and the palms facing down.\nSet the elbows slightly wider than the shoulders and keep the neck long, looking at the floor.\nSqueeze the shoulder blades together and down, lifting the chest a few centimetres off the floor.\nHold briefly, then lower the chest under control and reset before the next rep.',
 3, 15, 0, 'BODYWEIGHT_ONLY', 'PULL'),

-- --- Nhóm Intermediate: biến thể khó hơn, vẫn không dụng cụ ---
('EX_301', 'One-arm Table Row', 'HEALTH', 'REPS', 'Intermediate',
 'The one-arm table row is the unilateral version of the table row. Pulling with a single arm while the other hand rests on the support develops unilateral lat and arm strength, fixes side-to-side imbalances, and is the natural preparation for archer and one-arm pulling work.',
 'Lie under a sturdy table or low bar and grip the edge overhead with one hand, the other hand resting on the support for balance.\nWalk the feet forward into a straight body line with the shoulders stacked over the gripping hand.\nPull the chest toward the support with the working arm only, driving the elbow down and back.\nLower under control, then switch arms and complete the set on the opposite side.',
 3, 8, 0, 'BODYWEIGHT_ONLY', 'PULL'),

('EX_302', 'Archer Table Row', 'HEALTH', 'REPS', 'Intermediate',
 'The archer table row is a wide-elbow horizontal pull performed under a table or low bar, where the working arm pulls while the other arm stays extended. It trains unilateral pulling strength and is the direct preparation for the archer pull-up.',
 'Lie under a sturdy table or low bar and grip the edge overhead with both hands spaced wide apart.\nWalk the feet forward into a straight body line, then shift the body slightly toward the working arm.\nPull the chest toward the working hand while the opposite arm stays extended and reaches long.\nLower with control, then switch sides and complete the set on the other arm.',
 3, 6, 0, 'BODYWEIGHT_ONLY', 'PULL'),

('EX_303', 'Slow Reverse Snow Angel', 'HEALTH', 'HOLD', 'Intermediate',
 'The slow reverse snow angel is a controlled floor-based upper-back hold. Lying face down, the arms and legs are lifted into the Y, T, and W positions and held for several seconds each, which builds rear shoulder endurance and postural control under time pressure.',
 'Lie face down on a mat with the arms reaching forward in a Y and the legs extended.\nKeep the neck relaxed and lift the chest, arms, and legs only slightly off the floor.\nMove the arms slowly into a T shape and hold for a slow count, keeping the shoulder blades active.\nContinue into a W shape and hold again, then lower everything under control and rest.',
 3, 0, 30, 'BODYWEIGHT_ONLY', 'PULL');

INSERT INTO exercises
    (code, name, type, category, difficulty_level, instructions, execution_steps,
     default_sets, default_reps, duration, source, moderation_status, active,
     goal, target_skill, icon, equipment, movement_group,
     share_with_community, demo_score, has_reference, created_by, updated_at)
SELECT s.code, s.name, s.type, s.category, s.difficulty_level, s.instructions,
       s.execution_steps, s.default_sets, s.default_reps, s.duration,
       'SYSTEM', 'ACTIVE', 1,
       NULL, NULL, NULL, s.equipment, s.movement_group,
       0, NULL, 0, u.id, NOW(6)
FROM seed_bodyweight_pull_exercises s
JOIN users u ON u.email = 'contentmanager@calishealth.com'
WHERE NOT EXISTS (
    SELECT 1 FROM exercises existing WHERE existing.code = s.code
);

DROP TEMPORARY TABLE IF EXISTS seed_bodyweight_pull_exercises;

-- -----------------------------------------------------------------------------
-- 2) NHÓM CƠ BẮP
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM (SELECT 'EX_297' AS code, 2 AS gid UNION ALL
      SELECT 'EX_298', 2 UNION ALL
      SELECT 'EX_299', 4 UNION ALL
      SELECT 'EX_300', 4 UNION ALL
      SELECT 'EX_301', 2 UNION ALL
      SELECT 'EX_302', 2 UNION ALL
      SELECT 'EX_303', 4) AS seed(exercise_code, muscle_group_id)
JOIN exercises e ON e.code = seed.exercise_code
JOIN muscle_groups m ON m.id = seed.muscle_group_id;

-- Vai + tay cho các bài kéo (nhóm cơ chính của nhánh PULL).
INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM (SELECT 'EX_297' AS code UNION ALL
      SELECT 'EX_298' UNION ALL
      SELECT 'EX_301' UNION ALL
      SELECT 'EX_302') AS seed(exercise_code)
JOIN exercises e ON e.code = seed.exercise_code
JOIN muscle_groups m ON m.name = 'Arms';

INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM (SELECT 'EX_297' AS code UNION ALL
      SELECT 'EX_298' UNION ALL
      SELECT 'EX_299' UNION ALL
      SELECT 'EX_300' UNION ALL
      SELECT 'EX_303') AS seed(exercise_code)
JOIN exercises e ON e.code = seed.exercise_code
JOIN muscle_groups m ON m.name = 'Shoulders';

-- -----------------------------------------------------------------------------
-- 3) CẠNH PROGRESSION (bài dễ -> bài khó)
-- -----------------------------------------------------------------------------
-- Đặt cạnh theo đúng nghĩa huấn luyện. Nhờ vậy cây PULL có nhánh dẫn từ
-- bài không dụng cụ lên tới bài cần xà kéo, và BFS ngược của
-- EquipmentAdapterService tìm được ứng viên BODYWEIGHT_ONLY cho bài cần xà.
DROP TEMPORARY TABLE IF EXISTS seed_bodyweight_pull_rules;
CREATE TEMPORARY TABLE seed_bodyweight_pull_rules (
    prereq_code      VARCHAR(30) NOT NULL,
    target_code      VARCHAR(30) NOT NULL,
    measure_type     VARCHAR(16) NOT NULL,
    required_sets    INT NOT NULL,
    required_reps    INT,
    required_seconds INT,
    min_accuracy     DECIMAL(6,3) NOT NULL
);

INSERT INTO seed_bodyweight_pull_rules
    (prereq_code, target_code, measure_type, required_sets, required_reps, required_seconds, min_accuracy)
VALUES
('EX_300', 'EX_297', 'REPS', 3, 15, NULL, 80.000),  -- Scapular Retraction -> Towel Row
('EX_297', 'EX_298', 'REPS', 3, 12, NULL, 80.000),  -- Towel Row -> Table Row
('EX_298', 'EX_249', 'REPS', 3, 10, NULL, 80.000),  -- Table Row -> Australian Pull-up
('EX_300', 'EX_248', 'REPS', 3, 12, NULL, 80.000),  -- Scapular Retraction -> Scapular Pull-up
('EX_301', 'EX_275', 'REPS', 3, 8, NULL, 85.000),   -- One-arm Table Row -> Strict Pull-up
('EX_302', 'EX_276', 'REPS', 3, 6, NULL, 85.000);   -- Archer Table Row -> Archer Pull-up

INSERT INTO progression_rules
    (rule_name, relationship, measure_type, required_sets, required_reps, required_seconds,
     min_accuracy, status, updated_at, exercise_id, prerequisite_exercise_id)
SELECT CONCAT(p.name, ' progression ', t.name),
       'PREREQUISITE',
       s.measure_type, s.required_sets, s.required_reps, s.required_seconds,
       s.min_accuracy, 'ACTIVE', CURRENT_TIMESTAMP(6), t.id, p.id
FROM seed_bodyweight_pull_rules s
JOIN exercises p ON p.code = s.prereq_code
JOIN exercises t ON t.code = s.target_code
WHERE NOT EXISTS (
    SELECT 1 FROM progression_rules existing
    WHERE existing.exercise_id = t.id
      AND existing.prerequisite_exercise_id = p.id
);

DROP TEMPORARY TABLE IF EXISTS seed_bodyweight_pull_rules;

-- -----------------------------------------------------------------------------
-- 4) ÁNH XẠ THAY THẾ THEO DỤNG CỤ (Tier 3 — ưu tiên cao nhất)
-- -----------------------------------------------------------------------------
-- Mỗi bài cần xà kéo / dây kháng lực được ánh xạ sang một bài
-- BODYWEIGHT_ONLY khác nhau, để một buổi tập PULL vẫn thay được NHIỀU bài
-- cần dụng cụ mà không lặp bài (coi chế `usedReplacements` của
-- EquipmentAdapterService).
--
-- `required_equipment` là dụng cụ của bài GỐC (bài member đang thiếu).
INSERT INTO equipment_substitutions
    (exercise_code, replacement_code, required_equipment, relation_type, priority, note, status)
SELECT s.exercise_code, s.replacement_code, s.required_equipment,
       'EQUIPMENT_VARIANT', s.priority, s.note, 'ACTIVE'
FROM (
    SELECT 'EX_247' AS exercise_code, 'EX_297' AS replacement_code, 'PULL_UP_BAR' AS required_equipment, 10 AS priority,
           'Dead Hang thay bang Towel Row (keo ngang bang khan)' AS note
    UNION ALL SELECT 'EX_247', 'EX_299', 'PULL_UP_BAR', 20, 'Dead Hang thay bang Prone Y-T-W Raise'
    UNION ALL SELECT 'EX_248', 'EX_300', 'PULL_UP_BAR', 10, 'Scapular Pull-up thay bang Prone Scapular Retraction'
    UNION ALL SELECT 'EX_249', 'EX_298', 'PULL_UP_BAR', 10, 'Australian Pull-up thay bang Table Row'
    UNION ALL SELECT 'EX_249', 'EX_297', 'PULL_UP_BAR', 20, 'Australian Pull-up thay bang Towel Row'
    UNION ALL SELECT 'EX_250', 'EX_301', 'RESISTANCE_BAND', 10, 'Band-Assisted Pull-up thay bang One-arm Table Row'
    UNION ALL SELECT 'EX_250', 'EX_298', 'RESISTANCE_BAND', 20, 'Band-Assisted Pull-up thay bang Table Row'
    UNION ALL SELECT 'EX_251', 'EX_302', 'PULL_UP_BAR', 10, 'Chin-up thay bang Archer Table Row'
    UNION ALL SELECT 'EX_275', 'EX_303', 'PULL_UP_BAR', 10, 'Strict Pull-up thay bang Slow Reverse Snow Angel'
    UNION ALL SELECT 'EX_276', 'EX_302', 'PULL_UP_BAR', 10, 'Archer Pull-up thay bang Archer Table Row'
    UNION ALL SELECT 'EX_277', 'EX_301', 'PULL_UP_BAR', 10, 'Explosive Pull-up thay bang One-arm Table Row'
    UNION ALL SELECT 'EX_278', 'EX_303', 'PULL_UP_BAR', 10, 'Muscle-up Transition thay bang Slow Reverse Snow Angel'
) AS s
WHERE NOT EXISTS (
    SELECT 1 FROM equipment_substitutions existing
    WHERE existing.exercise_code = s.exercise_code
      AND existing.replacement_code = s.replacement_code
);
