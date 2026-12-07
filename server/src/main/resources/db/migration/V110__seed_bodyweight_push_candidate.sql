-- =====================================================================================
-- V110 — Thêm 1 bài PUSH bodyweight nữa để bù số bài thay thế còn thiếu
-- =====================================================================================
-- BỐI CẢNH
--   V109 thêm 5 bài BODYWEIGHT_ONLY cho nhóm PUSH / CORE và khai 9 ánh xạ thay
--   thế. Sau khi chạy, probe trên chính code `EquipmentAdapterService` cho thấy
--   chỉ còn ĐÚNG MỘT buổi tập còn bài gắn cờ "cần dụng cụ":
--
--     WO-TREE-PLAN-INT-SKL  MISSING [EX_285, EX_286]
--
--   Nguyên nhân: buổi tập này chứa 4 bài cùng nhóm cơ PUSH và cùng cần
--   DIP_BARS:
--
--     display_order 0  EX_283  Parallel Bar Dip            DIP_BARS  PUSH
--     display_order 1  EX_284  Planche Lean                 DIP_BARS  PUSH
--     display_order 2  EX_285  Frog Stand                   DIP_BARS  PUSH
--     display_order 3  EX_286  Advanced Tuck Planche Hold   DIP_BARS  PUSH
--
--   V109 chỉ tạo 3 bài thay thế nhóm PUSH (EX_304, EX_305, EX_306). Cơ chế
--   `usedReplacements` của EquipmentAdapterService cấm dùng lại một bài đang
--   có sẵn trong buổi tập, nên 3 bài đầu được thay thành công còn bài thứ 4
--   không còn ứng viên nào -> rơi về Lớp 1 (giữ nguyên + gắn cờ ⚠).
--
--   Đây đúng là hành vi mong muốn: "thay càng nhiều càng tốt, không nhất thiết
--   thay hết". Nhưng ở đây việc thiếu ứng viên là do THIẾU DỮ LIỆU, nên
--   bổ sung thay vì để member thấy badge ⚠.
--
-- GIẢI PHÁP
--   Thêm 1 bài PUSH BODYWEIGHT_ONLY nữa (EX_309 — Diamond Push-up Hold, độ
--   khó Intermediate, khớp EX_285 Frog Stand và EX_286 Advanced Tuck Planche),
--   và khai ánh xạ cho EX_285 / EX_286.
--
-- LƯU Ý
--   - Bài mới chưa có video demo nên `has_reference = 0` — chấm điểm theo quỹ
--     đạo chưa dùng được cho tới khi Content Manager bổ sung.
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
SELECT 'EX_309', 'Diamond Push-up Hold', 'SKILL', 'HOLD', 'Intermediate',
       'The diamond push-up hold is a bodyweight-only strength hold that keeps the elbows close to the torso and the feet elevated on the hands, turning the push-up into a triceps-dominant hold with the shoulders held behind the wrists. It trains the locked-arm support, straight-body tension, and scapular depression that the frog stand and the advanced tuck planche build on the parallel bars.',
       'Lie face down and place the hands under the shoulders with the fingers turned slightly outward.\nWalk the feet up towards the hands and lift the hips into a pike, resting the weight on the hands and the balls of the feet.\nShift the shoulders forward past the wrists, bend the elbows slightly, and lock the arms straight.\nSqueeze the glutes and abs to keep the body rigid, then hold the position without letting the hips sag.',
       3, 0, 20, 'SYSTEM', 'ACTIVE', 1,
       NULL, NULL, NULL, 'BODYWEIGHT_ONLY', 'PUSH',
       0, NULL, 0, u.id, NOW(6)
FROM users u
WHERE u.email = 'contentmanager@calishealth.com'
  AND NOT EXISTS (
      SELECT 1 FROM exercises existing WHERE existing.code = 'EX_309'
  );

-- -----------------------------------------------------------------------------
-- 2) NHÓM CƠ BẮP
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM exercises e JOIN muscle_groups m ON m.name = 'Chest'
WHERE e.code = 'EX_309';

INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM exercises e JOIN muscle_groups m ON m.name = 'Shoulders'
WHERE e.code = 'EX_309';

INSERT IGNORE INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, m.id
FROM exercises e JOIN muscle_groups m ON m.name = 'Arms'
WHERE e.code = 'EX_309';

-- -----------------------------------------------------------------------------
-- 3) ÁNH XẠ THAY THẾ THEO DỤNG CỤ (Tier 3)
-- -----------------------------------------------------------------------------
INSERT INTO equipment_substitutions
    (exercise_code, replacement_code, required_equipment, relation_type, priority, note, status)
SELECT s.exercise_code, s.replacement_code, s.required_equipment,
       'EQUIPMENT_VARIANT', s.priority, s.note, 'ACTIVE'
FROM (
    SELECT 'EX_285' AS exercise_code, 'EX_309' AS replacement_code, 'DIP_BARS' AS required_equipment, 10 AS priority,
           'Frog Stand thay bang Diamond Push-up Hold' AS note
    UNION ALL SELECT 'EX_285', 'EX_306', 'DIP_BARS', 20, 'Frog Stand thay bang Wall Planche Lean Hold'
    UNION ALL SELECT 'EX_285', 'EX_304', 'DIP_BARS', 30, 'Frog Stand thay bang Wall Pike Push-up Hold'
    UNION ALL SELECT 'EX_286', 'EX_309', 'DIP_BARS', 10, 'Advanced Tuck Planche thay bang Diamond Push-up Hold'
    UNION ALL SELECT 'EX_286', 'EX_306', 'DIP_BARS', 20, 'Advanced Tuck Planche thay bang Wall Planche Lean Hold'
    UNION ALL SELECT 'EX_286', 'EX_304', 'DIP_BARS', 30, 'Advanced Tuck Planche thay bang Wall Pike Push-up Hold'
) AS s
WHERE NOT EXISTS (
    SELECT 1 FROM equipment_substitutions existing
    WHERE existing.exercise_code = s.exercise_code
      AND existing.replacement_code = s.replacement_code
);

-- -----------------------------------------------------------------------------
-- 4) CẠNH PROGRESSION
-- -----------------------------------------------------------------------------
-- EX_304 (Pike Push-up Hold) -> EX_309 (Diamond Push-up Hold): bài dễ -> bài khó.
INSERT INTO progression_rules
    (rule_name, relationship, measure_type, required_sets, required_reps, required_seconds,
     min_accuracy, status, updated_at, exercise_id, prerequisite_exercise_id)
SELECT CONCAT(p.name, ' progression ', t.name),
       'PREREQUISITE',
       'HOLD', 3, NULL, 20,
       80.000, 'ACTIVE', CURRENT_TIMESTAMP(6), t.id, p.id
FROM exercises p
JOIN exercises t ON t.code = 'EX_309'
WHERE p.code = 'EX_304'
  AND NOT EXISTS (
      SELECT 1 FROM progression_rules existing
      WHERE existing.exercise_id = t.id
        AND existing.prerequisite_exercise_id = p.id
  );
