-- =====================================================================================
-- V109 — Bổ sung bài BODYWEIGHT_ONLY thay thế được cho nhóm PUSH / CORE
-- =====================================================================================
-- BỐI CẢNH
--   V107 + V108 đã giải quyết nhánh PULL: mọi bài cần xà kéo trong buổi tập
--   PULL đều tìm được bài thay thế BODYWEIGHT_ONLY.
--
--   Nhưng probe trên chính code `EquipmentAdapterService` (Tier 3 = bảng
--   `equipment_substitutions`, Tier 2 = BFS ngược trên cây progression) cho
--   thấy 9 bài vẫn KHÔNG có đường thay thế nào cho member chỉ có trọng
--   lượng cơ thể:
--
--     EX_245  Bench / Chair Dip              BENCH       PUSH  Beginner
--     EX_282  Parallel Bar Support Hold      DIP_BARS    PUSH  Beginner
--     EX_283  Parallel Bar Dip               DIP_BARS    PUSH  Intermediate
--     EX_284  Planche Lean                   DIP_BARS    PUSH  Intermediate
--     EX_285  Frog Stand                     DIP_BARS    PUSH  Intermediate
--     EX_286  Advanced Tuck Planche Hold     DIP_BARS    PUSH  Advanced
--     EX_287  Hanging Knee Raise             PULL_UP_BAR CORE  Beginner
--     EX_288  Hanging Leg Raise              PULL_UP_BAR CORE  Intermediate
--     EX_289  Tuck L-Sit Hold                DIP_BARS    CORE  Beginner
--
--   Vì sao không thay được?
--     - Tier 3 (`equipment_substitutions`): các bài trên có dòng ánh xạ, nhưng
--       bài thay thế được khai lại cần đúng dụng cụ đó (EX_245 -> EX_245 cần
--       BENCH, EX_282 -> EX_245 cần BENCH, EX_286 -> EX_284 cần DIP_BARS), nên
--       với member chỉ có BODYWEIGHT vẫn không dùng được. Riêng EX_287/EX_288
--       không có dòng nào.
--     - Tier 2 (cây progression): BFS ngược chỉ đi về các bài TIỀN KIỆN, và
--       đồng thời bắt buộc cùng `movement_group`. Kiểm tra toàn bộ nhánh tiền
--       kiện cho thấy không có tầng nào là BODYWEIGHT_ONLY:
--         EX_282 -> EX_245 (BENCH)
--         EX_286 -> EX_285 -> EX_284 -> EX_283 -> EX_282 -> EX_245   (5 tầng, không tầng nào bodyweight)
--         EX_288 -> EX_287 (PULL_UP_BAR)
--         EX_289 -> EX_263 (BODYWEIGHT, nhưng EX_289 đã bị chiếm sẵn bởi EX_263
--                      trong chính buổi tập — cơ chế `usedReplacements` cấm
--                      dùng lại một bài đang có, nên vẫn rơi về Lớp 1).
--
--   Nói cách khác: nhóm cơ PUSH trong thư viện chỉ có push-up / handstand, và
--   nhóm CORE không có bài nào tương đương với hanging raise hay L-sit. Không
--   có bài thay thế nào tồn tại — không phải logic sai, mà là THIẾU DỮ LIỆU.
--
-- GIẢI PHÁP (migration này)
--   1) Thêm 5 bài BODYWEIGHT_ONLY mới cho 2 nhóm cơ còn thiếu:
--        EX_304  Wall Pike Push-up Hold    PUSH  Beginner      -> EX_282
--        EX_305  Bench Triceps Dip         PUSH  Beginner      -> EX_245
--        EX_306  Wall Planche Lean Hold    PUSH  Intermediate  -> EX_284, EX_285
--        EX_307  Lying Straight-Leg Raise  CORE  Intermediate  -> EX_288
--        EX_308  Tuck L-Sit Hold (Floor)   CORE  Beginner      -> EX_289, EX_287
--      Mỗi bài một chức năng khác nhau nên một buổi tập có thể thay được
--      NHIỀU bài cần dụng cụ mà vẫn không lặp bài.
--   2) Khai báo ánh xạ thay thế trong `equipment_substitutions` (Tier 3 — tầng
--      ưu tiên cao nhất) cho cả 9 bài trên.
--
-- LƯU Ý
--   - Bài mới chưa có video demo / form rule nên chưa chấm điểm theo quỹ đạo
--     được (`has_reference = 0`). Content Manager có thể bổ sung sau bằng
--     chức năng "Phân tích video demo".
--   - Bài mới KHÔNG đưa vào workout nào: chúng là ứng viên thay thế, không
--     phải bài gốc của template.
--   - Cơ chế thay thế vẫn là "thay càng nhiều càng tốt": bài nào không tìm
--     được ứng viên vẫn giữ nguyên kèm cờ "cần dụng cụ" (Lớp 1).
--   - Mọi lệnh đều idempotent: chạy lại nhiều lần không đổi gì.
-- =====================================================================================

-- -----------------------------------------------------------------------------
-- 1) BÀI TẬP MỚI
-- -----------------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS seed_bodyweight_push_core_exercises;
CREATE TEMPORARY TABLE seed_bodyweight_push_core_exercises (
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

INSERT INTO seed_bodyweight_push_core_exercises
    (code, name, type, category, difficulty_level, instructions, execution_steps,
     default_sets, default_reps, duration, equipment, movement_group)
VALUES
-- --- Nhóm PUSH: thay cho dip / planche ---
('EX_304', 'Wall Pike Push-up Hold', 'SKILL', 'HOLD', 'Beginner',
 'The wall pike push-up hold is the bodyweight-only counterpart of the parallel bar support hold. With the hands on the floor and the hips piked high, the shoulders load in a straight-arm press position and the core works hard to keep the body rigid, training the same overhead pressing and scapular control that the parallel bar hold develops without any bars.',
 'Stand facing a wall and place the hands on the floor slightly in front of the feet.\nWalk the feet back while lifting the hips into a pike until the body forms an inverted V, heels light and legs mostly straight.\nSet the shoulders directly over the wrists, brace the glutes and abs, and keep the hips high.\nBend the elbows to lower the crown of the head toward the floor, then press back up to the starting pike and hold the top position.',
 3, 0, 20, 'BODYWEIGHT_ONLY', 'PUSH'),

('EX_305', 'Bench Triceps Dip', 'HEALTH', 'REPS', 'Beginner',
 'The bench triceps dip is the bodyweight-only equivalent of the bench dip performed on a chair, a step, or a low bench edge. It develops the triceps, anterior deltoids, and chest using only a stable surface for the hands and is the most accessible bodyweight substitute for a dip on parallel bars.',
 'Sit on the edge of a chair, step, or low bench and place the hands on the surface just outside the hips.\nSlide the hips forward off the edge, extending the legs, and support the body on the arms with the shoulders down and back.\nBend the elbows to about 90 degrees and lower the hips, keeping the back close to the chair.\nPress through the hands to straighten the arms and lift the hips back up without shrugging the shoulders.',
 3, 12, 0, 'BODYWEIGHT_ONLY', 'PUSH'),

('EX_306', 'Wall Planche Lean Hold', 'SKILL', 'HOLD', 'Intermediate',
 'The wall planche lean hold is a floor-based strength hold that trains the same anterior shoulder and core line as the planche lean performed on parallel bars. Standing with the hands on the floor, the body leans forward until the shoulders pass over the hands and the whole line from shoulders to heels becomes one straight plank, loading the wrists, shoulders, and trunk without any apparatus.',
 'Stand with the feet on the floor and the hands flat on the floor a comfortable stride ahead, fingers pointing forward.\nWalk the feet forward gradually while keeping the legs straight and the hips low, until the shoulders travel past the hands.\nPush the floor away, lock the elbows, and squeeze the glutes and abs so the body forms one straight line from head to heels.\nHold the position, then walk the feet back in small steps to release the load on the wrists.',
 3, 0, 20, 'BODYWEIGHT_ONLY', 'PUSH'),

-- --- Nhóm CORE: thay cho hanging raise / L-sit ---
('EX_307', 'Lying Straight-Leg Raise', 'HEALTH', 'REPS', 'Intermediate',
 'The lying straight-leg raise is the floor-based counterpart of the hanging leg raise. Lying on the back, the legs are lifted and lowered with the knees locked, which trains the lower abdominals and hip flexors through the same range of motion as a hanging raise while removing the need to hang from a bar.',
 'Lie on the back on a mat with the arms by the sides and the legs straight together.\nPress the lower back gently into the floor and tuck the pelvis to keep the core braced.\nLift both straight legs together to about 45 degrees above the floor without bending the knees.\nLower the legs slowly back toward the floor, stopping just before the lower back arches, and repeat without momentum.',
 3, 12, 0, 'BODYWEIGHT_ONLY', 'CORE'),

('EX_308', 'Tuck L-Sit Hold (Floor)', 'SKILL', 'HOLD', 'Beginner',
 'The floor tuck L-sit hold is the bodyweight-only version of the L-sit hold on parallel bars. With the hands on the floor and the knees drawn to the chest, the feet lift off the ground and the trunk locks into a seated tuck, training the same compressed L-sit position and the deep hip flexion that the parallel bar version builds.',
 'Sit on the floor and place the hands flat beside the hips, fingers pointing forward.\nPress firmly through the hands and lift the hips off the floor, leaning back slightly.\nDraw the knees toward the chest and keep the knees bent, lifting both feet clear of the floor.\nHold the tucked position with the arms locked and the shoulders pushed down away from the ears, then lower the hips under control.',
 3, 0, 20, 'BODYWEIGHT_ONLY', 'CORE');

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
FROM seed_bodyweight_push_core_exercises s
JOIN users u ON u.email = 'contentmanager@calishealth.com'
WHERE NOT EXISTS (
    SELECT 1 FROM exercises existing WHERE existing.code = s.code
);

DROP TEMPORARY TABLE IF EXISTS seed_bodyweight_push_core_exercises;

-- -----------------------------------------------------------------------------
-- 2) NHÓM CƠ BẮP
-- -----------------------------------------------------------------------------
-- EX_304/EX_305/EX_306: ngực + vai + tay (nhóm chính của nhánh PUSH).
INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM (SELECT 'EX_304' AS code UNION ALL
      SELECT 'EX_305' UNION ALL
      SELECT 'EX_306') AS seed(exercise_code)
JOIN exercises e ON e.code = seed.exercise_code
JOIN muscle_groups m ON m.name = 'Chest';

INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM (SELECT 'EX_304' AS code UNION ALL
      SELECT 'EX_305' UNION ALL
      SELECT 'EX_306') AS seed(exercise_code)
JOIN exercises e ON e.code = seed.exercise_code
JOIN muscle_groups m ON m.name = 'Shoulders';

INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM (SELECT 'EX_305' AS code UNION ALL
      SELECT 'EX_306') AS seed(exercise_code)
JOIN exercises e ON e.code = seed.exercise_code
JOIN muscle_groups m ON m.name = 'Arms';

-- EX_307/EX_308: core + cơ bụng.
INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM (SELECT 'EX_307' AS code UNION ALL
      SELECT 'EX_308') AS seed(exercise_code)
JOIN exercises e ON e.code = seed.exercise_code
JOIN muscle_groups m ON m.name = 'Core';

INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM (SELECT 'EX_307' AS code UNION ALL
      SELECT 'EX_308') AS seed(exercise_code)
JOIN exercises e ON e.code = seed.exercise_code
JOIN muscle_groups m ON m.name = 'Legs';

-- -----------------------------------------------------------------------------
-- 3) ÁNH XẠ THAY THẾ THEO DỤNG CỤ (Tier 3 — ưu tiên cao nhất)
-- -----------------------------------------------------------------------------
-- `required_equipment` là dụng cụ của bài GỐC (bài member đang thiếu).
--
-- Vì mỗi buổi tập có thể chứa nhiều bài cùng nhóm cơ, mỗi bài gốc cần một
-- bài thay thế KHÁC NHAU — cơ chế `usedReplacements` của EquipmentAdapterService
-- cấm dùng lại một bài đang có sẵn trong buổi tập, nên phải khai đủ ứng viên
-- khác nhau theo thứ tự ưu tiên (priority ASC).
INSERT INTO equipment_substitutions
    (exercise_code, replacement_code, required_equipment, relation_type, priority, note, status)
SELECT s.exercise_code, s.replacement_code, s.required_equipment,
       'EQUIPMENT_VARIANT', s.priority, s.note, 'ACTIVE'
FROM (
    -- --- Nhóm PUSH: dip / planche ---
    SELECT 'EX_282' AS exercise_code, 'EX_304' AS replacement_code, 'DIP_BARS' AS required_equipment, 10 AS priority,
           'Parallel Bar Support Hold thay bang Wall Pike Push-up Hold' AS note
    UNION ALL SELECT 'EX_282', 'EX_305', 'DIP_BARS', 20, 'Parallel Bar Support Hold thay bang Bench Triceps Dip'
    UNION ALL SELECT 'EX_245', 'EX_305', 'BENCH', 10, 'Bench Dip thay bang Bench Triceps Dip'
    UNION ALL SELECT 'EX_245', 'EX_304', 'BENCH', 20, 'Bench Dip thay bang Wall Pike Push-up Hold'
    UNION ALL SELECT 'EX_283', 'EX_304', 'DIP_BARS', 10, 'Parallel Bar Dip thay bang Wall Pike Push-up Hold'
    UNION ALL SELECT 'EX_283', 'EX_305', 'DIP_BARS', 20, 'Parallel Bar Dip thay bang Bench Triceps Dip'
    UNION ALL SELECT 'EX_284', 'EX_306', 'DIP_BARS', 10, 'Planche Lean thay bang Wall Planche Lean Hold'
    UNION ALL SELECT 'EX_284', 'EX_304', 'DIP_BARS', 20, 'Planche Lean thay bang Wall Pike Push-up Hold'
    UNION ALL SELECT 'EX_285', 'EX_306', 'DIP_BARS', 10, 'Frog Stand thay bang Wall Planche Lean Hold'
    UNION ALL SELECT 'EX_285', 'EX_304', 'DIP_BARS', 20, 'Frog Stand thay bang Wall Pike Push-up Hold'
    UNION ALL SELECT 'EX_286', 'EX_306', 'DIP_BARS', 10, 'Advanced Tuck Planche thay bang Wall Planche Lean Hold'
    UNION ALL SELECT 'EX_286', 'EX_304', 'DIP_BARS', 20, 'Advanced Tuck Planche thay bang Wall Pike Push-up Hold'
    -- --- Nhóm CORE: hanging raise / L-sit ---
    UNION ALL SELECT 'EX_287', 'EX_308', 'PULL_UP_BAR', 10, 'Hanging Knee Raise thay bang Tuck L-Sit Hold (Floor)'
    UNION ALL SELECT 'EX_287', 'EX_307', 'PULL_UP_BAR', 20, 'Hanging Knee Raise thay bang Lying Straight-Leg Raise'
    UNION ALL SELECT 'EX_288', 'EX_307', 'PULL_UP_BAR', 10, 'Hanging Leg Raise thay bang Lying Straight-Leg Raise'
    UNION ALL SELECT 'EX_288', 'EX_308', 'PULL_UP_BAR', 20, 'Hanging Leg Raise thay bang Tuck L-Sit Hold (Floor)'
    UNION ALL SELECT 'EX_289', 'EX_308', 'DIP_BARS', 10, 'Tuck L-Sit Hold thay bang Tuck L-Sit Hold (Floor)'
    UNION ALL SELECT 'EX_289', 'EX_307', 'DIP_BARS', 20, 'Tuck L-Sit Hold thay bang Lying Straight-Leg Raise'
) AS s
WHERE NOT EXISTS (
    SELECT 1 FROM equipment_substitutions existing
    WHERE existing.exercise_code = s.exercise_code
      AND existing.replacement_code = s.replacement_code
);

-- -----------------------------------------------------------------------------
-- 4) CẠNH PROGRESSION (bài dễ -> bài khó)
-- -----------------------------------------------------------------------------
-- Nối bài mới vào cây để chúng xuất hiện trong màn Exercise Tree (cây chỉ
-- dựng từ cạnh `progression_rules`) và để Tier 2 (BFS ngược) tìm được chúng
-- khi không có dòng substitution.
--
--   Nhánh PUSH:  Wall Pike Push-up Hold -> Wall Planche Lean Hold
--   Nhánh CORE:  Tuck L-Sit Hold (Floor) -> Lying Straight-Leg Raise
DROP TEMPORARY TABLE IF EXISTS seed_push_core_tree_rules;
CREATE TEMPORARY TABLE seed_push_core_tree_rules (
    prereq_code      VARCHAR(30) NOT NULL,
    target_code      VARCHAR(30) NOT NULL,
    measure_type     VARCHAR(16) NOT NULL,
    required_sets    INT NOT NULL,
    required_reps    INT,
    required_seconds INT,
    min_accuracy     DECIMAL(6,3) NOT NULL
);

INSERT INTO seed_push_core_tree_rules
    (prereq_code, target_code, measure_type, required_sets, required_reps, required_seconds, min_accuracy)
VALUES
('EX_304', 'EX_306', 'HOLD', 3, NULL, 20, 80.000),  -- Pike Push-up Hold -> Wall Planche Lean Hold
('EX_308', 'EX_307', 'REPS', 3, 12, NULL, 80.000);   -- Tuck L-Sit -> Lying Straight-Leg Raise

INSERT INTO progression_rules
    (rule_name, relationship, measure_type, required_sets, required_reps, required_seconds,
     min_accuracy, status, updated_at, exercise_id, prerequisite_exercise_id)
SELECT CONCAT(p.name, ' progression ', t.name),
       'PREREQUISITE',
       s.measure_type, s.required_sets, s.required_reps, s.required_seconds,
       s.min_accuracy, 'ACTIVE', CURRENT_TIMESTAMP(6), t.id, p.id
FROM seed_push_core_tree_rules s
JOIN exercises p ON p.code = s.prereq_code
JOIN exercises t ON t.code = s.target_code
WHERE NOT EXISTS (
    SELECT 1 FROM progression_rules existing
    WHERE existing.exercise_id = t.id
      AND existing.prerequisite_exercise_id = p.id
);

DROP TEMPORARY TABLE IF EXISTS seed_push_core_tree_rules;
