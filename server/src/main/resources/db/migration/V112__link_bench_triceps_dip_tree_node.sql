-- =====================================================================================
-- V112 — Nối Bench Triceps Dip vào cây progression (node Exercise Tree)
-- =====================================================================================
-- BỐI CẢNH
--   V109 tạo EX_305 (Bench Triceps Dip) làm ứng viên thay thế cho các bài
--   nhóm PUSH cần BENCH / DIP_BARS. Nhưng cây Exercise Tree CHỈ dựng từ
--   `progression_rules`, nên bài không có cạnh nào sẽ không xuất hiện trên màn
--   Exercise Tree — member không tìm thấy và cũng không mở khoá được bài này
--   bằng tay, dù hệ thống vẫn dùng nó để thay bài tự động.
--
--   V110 / V111 đã nối EX_309 và EX_310 vào cây. EX_305 là trường hợp duy nhất
--   còn sót lại.
--
-- GIẢI PHÁP
--   Nối EX_305 vào đúng chỗ của nhánh PUSH, theo đúng nghĩa huấn luyện:
--     Wall Pike Push-up Hold (EX_304) -> Bench Triceps Dip (EX_305)
--   Vì EX_305 là bài đẩy tay trên ghế, nối sau EX_304 giữ được mạch
--   "bài dễ -> bài khó" của nhánh PUSH.
--
-- LƯU Ý
--   - Cạnh mới không làm thay đổi hành vi thay thế theo dụng cụ: Tier 3
--     (`equipment_substitutions`) vẫn được thử trước.
--   - Migration idempotent: chạy lại nhiều lần không đổi gì.
-- =====================================================================================

INSERT INTO progression_rules
    (rule_name, relationship, measure_type, required_sets, required_reps, required_seconds,
     min_accuracy, status, updated_at, exercise_id, prerequisite_exercise_id)
SELECT CONCAT(p.name, ' progression ', t.name),
       'PREREQUISITE',
       'REPS', 3, 12, NULL,
       80.000, 'ACTIVE', CURRENT_TIMESTAMP(6), t.id, p.id
FROM exercises p
JOIN exercises t ON t.code = 'EX_305'
WHERE p.code = 'EX_304'
  AND NOT EXISTS (
      SELECT 1 FROM progression_rules existing
      WHERE existing.exercise_id = t.id
        AND existing.prerequisite_exercise_id = p.id
  );
