-- =====================================================================================
-- V108.2 — Bổ sung cạnh progression cho các bài PULL bodyweight chưa có node
-- =====================================================================================
-- BỐI CẢNH
--   V107 thêm 7 bài PULL BODYWEIGHT_ONLY (EX_297..EX_303) và khai báo cây
--   progression. Nhưng 2 bài — "Prone Y-T-W Raise" (EX_299) và "Slow Reverse
--   Snow Angel" (EX_303) — không có bất kỳ cạnh tiền kiện nào, nên KHÔNG xuất
--   hiện trong màn Exercise Tree (cây chỉ dựng từ cạnh `progression_rules`).
--   Chúng chỉ sống được nhờ `equipment_substitutions` — tức chỉ xuất hiện khi
--   hệ thống tự thay bài, không xuất hiện như một bài tập độc lập trong thư viện
--   / cây tiến trình.
--
-- GIẢI PHÁP
--   Nối 2 bài này vào đúng chỗ của nhánh PULL, theo đúng nghĩa huấn luyện:
--     Prone Scapular Retraction -> Prone Y-T-W Raise -> Slow Reverse Snow Angel
--
--   "Prone Scapular Retraction" (EX_300) là bài kích hoạt lưng nền tảng, đã
--   được dùng làm tiền kiện cho Towel Row / Scapular Pull-up. Nó là điểm xuất
--   phát hợp lý để Y-T-W Raise (một biến thể nâng cao hơn) mọc lên.
--
-- LƯU Ý
--   - Cạnh mới KHÔNG làm thay đổi hành vi thay thế theo dụng cụ: Tier 3
--     (`equipment_substitutions`) vẫn được thử trước, và các bài này đã có
--     ánh xạ sẵn.
--   - Migration idempotent: chạy lại không đổi gì.
-- =====================================================================================

DROP TEMPORARY TABLE IF EXISTS seed_pull_tree_bridges;
CREATE TEMPORARY TABLE seed_pull_tree_bridges (
    prereq_code      VARCHAR(30) NOT NULL,
    target_code      VARCHAR(30) NOT NULL,
    measure_type     VARCHAR(16) NOT NULL,
    required_sets    INT NOT NULL,
    required_reps    INT,
    required_seconds INT,
    min_accuracy     DECIMAL(6,3) NOT NULL
);

INSERT INTO seed_pull_tree_bridges
    (prereq_code, target_code, measure_type, required_sets, required_reps, required_seconds, min_accuracy)
VALUES
('EX_300', 'EX_299', 'REPS', 3, 15, NULL, 80.000),  -- Scapular Retraction -> Y-T-W Raise
('EX_299', 'EX_303', 'REPS', 3, 10, NULL, 80.000);   -- Y-T-W Raise -> Slow Reverse Snow Angel

INSERT INTO progression_rules
    (rule_name, relationship, measure_type, required_sets, required_reps, required_seconds,
     min_accuracy, status, updated_at, exercise_id, prerequisite_exercise_id)
SELECT CONCAT(p.name, ' progression ', t.name),
       'PREREQUISITE',
       s.measure_type, s.required_sets, s.required_reps, s.required_seconds,
       s.min_accuracy, 'ACTIVE', CURRENT_TIMESTAMP(6), t.id, p.id
FROM seed_pull_tree_bridges s
JOIN exercises p ON p.code = s.prereq_code
JOIN exercises t ON t.code = s.target_code
WHERE NOT EXISTS (
    SELECT 1 FROM progression_rules existing
    WHERE existing.exercise_id = t.id
      AND existing.prerequisite_exercise_id = p.id
);

DROP TEMPORARY TABLE IF EXISTS seed_pull_tree_bridges;
