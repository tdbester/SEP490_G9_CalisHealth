-- =====================================================================================
-- V111 — Thêm ứng viên PUSH bodyweight thứ 5 cho nhóm bài DIP_BARS
-- =====================================================================================
-- BỐI CẢNH
--   Sau V109 + V110, probe trên chính code `EquipmentAdapterService` cho thấy
--   chỉ còn MỘT bài gắn cờ "cần dụng cụ":
--
--     WO-TREE-PLAN-INT-SKL  MISSING [EX_286]  (Advanced Tuck Planche Hold)
--
--   Nguyên nhân: buổi tập này chứa 4 bài cùng nhóm cơ PUSH và cùng cần
--   DIP_BARS:
--
--     display_order 0  EX_283  Parallel Bar Dip            DIP_BARS  PUSH  Intermediate
--     display_order 1  EX_284  Planche Lean                 DIP_BARS  PUSH  Intermediate
--     display_order 2  EXEX_285 Frog Stand                  DIP_BARS  PUSH  Intermediate
--     display_order 3  EX_286  Advanced Tuck Planche Hold   DIP_BARS  PUSH  Advanced
--
--   Mỗi bài gốc cần MỘT bài thay thế khác nhau (cơ chế `usedReplacements` cấm
--   dùng lại bài đang có sẵn). V109 tạo 3 ứng viên (EX_304, EX_305, EX_306) và
--   V110 tạo thêm EX_309 -> tổng 4 ứng viên cho 4 bài gốc. Bài thứ 3 (EX_285)
--   bị "mất" một ứng viên vì `EX_242 Standard Push-up` đã có sẵn trong buổi tập
--   và bị chiếm trước, nên tới lượt bài thứ 4 (EX_286) thì hết ứng viên ->
--   rơi về Lớp 1 (giữ nguyên + gắn cờ ⚠).
--
-- GIẢI PHÁP
--   Thêm 1 ứng viên PUSH BODYWEIGHT_ONLY thứ 5 (EX_310 — Advanced Pike Push-up
--   Hold, độ khó Advanced để tương đương EX_286 Advanced Tuck Planche), và
--   khai ánh xạ cho EX_286.
--
-- LƯU Ý
--   - Bài mới chưa có video demo nên `has_reference = 0`.
--   - Bài mới KHÔNG đưa vào workout nào: chỉ là ứng viên thay thế.
--   - Migration idempotent: chạy lại nhiều lần không đổi gì.
-- =====================================================================================

-- -----------------------------------------------------------------------------
-- 1) BÀI TẬP MỚI
-- -----------------------------------------------------------------------------
INSERT INTO exercises
    (code, name, type, category, difficulty_level, instructions, execution_steps,
     default_sets, default_reps, duration, source, moderation_status, active,
     goal, target_skill, icon, equipment, movement_group,
     share_with_community, demo_score, has_reference, created_by, updated_at)
SELECT 'EX_310', 'Advanced Pike Push-up Hold', 'SKILL', 'HOLD', 'Advanced',
       'The advanced pike push-up hold is the most demanding bodyweight substitute for the advanced tuck planche. With the feet elevated onto a chair or box and the hips piked high, the full body weight passes through the shoulders and straight arms in a compressed overhead press position, building the locked-arm support and straight-body strength that the parallel bar planche requires.',
       'Stand facing away from a chair or box and place the hands on the floor a comfortable stride ahead.\nPlace one foot and then the other on the seat of the chair, walking the legs in until the hips are piked high.\nShift the shoulders forward past the wrists, keeping the legs straight and the hips pressed away from the chest.\nBend the elbows to lower the head between the hands, then press back up to the starting pike and hold the top position.',
       3, 0, 20, 'SYSTEM', 'ACTIVE', 1,
       NULL, NULL, NULL, 'BODYWEIGHT_ONLY', 'PUSH',
       0, NULL, 0, u.id, NOW(6)
FROM users u
WHERE u.email = 'contentmanager@calishealth.com'
  AND NOT EXISTS (
      SELECT 1 FROM exercises existing WHERE existing.code = 'EX_310'
  );

-- -----------------------------------------------------------------------------
-- 2) NHÓM CƠ BẮP
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM exercises e JOIN muscle_groups m ON m.name = 'Chest'
WHERE e.code = 'EX_310';

INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM exercises e JOIN muscle_groups m ON m.name = 'Shoulders'
WHERE e.code = 'EX_310';

INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM exercises e JOIN muscle_groups m ON m.name = 'Arms'
WHERE e.code = 'EX_310';

-- -----------------------------------------------------------------------------
-- 3) ÁNH XẠ THAY THẾ THEO DỤNG CỤ (Tier 3)
-- -----------------------------------------------------------------------------
INSERT INTO equipment_substitutions
    (exercise_code, replacement_code, required_equipment, relation_type, priority, note, status)
SELECT s.exercise_code, s.replacement_code, s.required_equipment,
       'EQUIPMENT_VARIANT', s.priority, s.note, 'ACTIVE'
FROM (
    SELECT 'EX_286' AS exercise_code, 'EX_310' AS replacement_code, 'DIP_BARS' AS required_equipment, 10 AS priority,
           'Advanced Tuck Planche thay bang Advanced Pike Push-up Hold' AS note
    UNION ALL SELECT 'EX_286', 'EX_309', 'DIP_BARS', 20, 'Advanced Tuck Planche thay bang Diamond Push-up Hold'
    UNION ALL SELECT 'EX_286', 'EX_306', 'DIP_BARS', 30, 'Advanced Tuck Planche thay bang Wall Planche Lean Hold'
    UNION ALL SELECT 'EX_286', 'EX_304', 'DIP_BARS', 40, 'Advanced Tuck Planche thay bang Wall Pike Push-up Hold'
) AS s
WHERE NOT EXISTS (
    SELECT 1 FROM equipment_substitutions existing
    WHERE existing.exercise_code = s.exercise_code
      AND existing.replacement_code = s.replacement_code
);

-- -----------------------------------------------------------------------------
-- 4) CẠNH PROGRESSION
-- -----------------------------------------------------------------------------
-- EX_306 (Wall Planche Lean Hold) -> EX_310 (Advanced Pike Push-up Hold).
INSERT INTO progression_rules
    (rule_name, relationship, measure_type, required_sets, required_reps, required_seconds,
     min_accuracy, status, updated_at, exercise_id, prerequisite_exercise_id)
SELECT CONCAT(p.name, ' progression ', t.name),
       'PREREQUISITE',
       'HOLD', 3, NULL, 20,
       85.000, 'ACTIVE', CURRENT_TIMESTAMP(6), t.id, p.id
FROM exercises p
JOIN exercises t ON t.code = 'EX_310'
WHERE p.code = 'EX_306'
  AND NOT EXISTS (
      SELECT 1 FROM progression_rules existing
      WHERE existing.exercise_id = t.id
        AND existing.prerequisite_exercise_id = p.id
  );
