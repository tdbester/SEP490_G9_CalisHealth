-- =====================================================================================
-- V100 — DỤNG CỤ MEMBER SẴN CÓ (survey) + CỘT member_profiles.available_equipment
--
-- 1) Câu hỏi mới AVAILABLE_EQUIPMENT (MULTIPLE_SELECT) ở CUỐI bước
--    CURRENT_TRAINING_ROUTINE của khảo sát onboarding: "Dụng cụ bạn đang sẵn có".
--    Câu hỏi bắt buộc (required) vì danh sách dụng cụ quyết định bài tập nào member
--    có thể tập.
--
-- 2) Cột `member_profiles.available_equipment` (TEXT, JSON array) để lưu lựa chọn:
--    khảo sát ghi vào đó (SurveyProfileSync) và màn Profile đọc/điều chỉnh được.
--    Lưu JSON array thay vì cột nhiều giá trị để không phụ thuộc vào dialect MySQL.
--
-- 3) Lưu ý tương thích: câu hỏi mới được thêm vào bảng `assessment_questions` —
--    nếu Content Manager đã tạo câu hỏi trùng question_code thì câu đó được giữ
--    nguyên (NOT EXISTS), chỉ phần liên kết bước và option được bổ sung.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 1) Cột mới trên member_profiles
--    DDL của MySQL tự commit nên một lần chạy hỏng giữa chừng có thể để lại cột
--    đã tạo -> câu lệnh dưới đây kiểm tra INFORMATION_SCHEMA trước để chạy lại
--    được an toàn (idempotent).
-- -------------------------------------------------------------------------------------
SET @add_column := (
    SELECT IF(COUNT(*) = 0,
              'ALTER TABLE member_profiles ADD COLUMN available_equipment TEXT NULL',
              'DO 0')
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'member_profiles'
      AND column_name = 'available_equipment'
);
PREPARE stmt FROM @add_column;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- -------------------------------------------------------------------------------------
-- 2) Câu hỏi AVAILABLE_EQUIPMENT
--    display_config.widget = "chips" -> client hiển thị dạng checkbox (MULTIPLE_SELECT
--    mặc định cũng là chips, nên khai báo rõ để không phụ thuộc mặc định).
-- -------------------------------------------------------------------------------------
INSERT INTO assessment_questions (question_code, question_text, description, question_type, required,
                                  validation_rules, unit, display_config, status)
SELECT 'AVAILABLE_EQUIPMENT', 'What equipment do you currently have?',
       'Pick every piece of equipment you can train with.',
       'MULTIPLE_SELECT', 1,
       '{"minSelections": 1, "maxSelections": 8}', NULL,
       '{"widget": "chips"}', 'ACTIVE'
WHERE NOT EXISTS (SELECT 1 FROM assessment_questions q WHERE q.question_code = 'AVAILABLE_EQUIPMENT');

-- -------------------------------------------------------------------------------------
-- 3) Các lựa chọn
-- -------------------------------------------------------------------------------------
INSERT INTO assessment_options (question_id, option_code, option_label, option_value, sort_order, status)
SELECT q.id, seed.option_code, seed.option_label, CAST(NULL AS CHAR(255)) AS option_value, seed.sort_order, 'ACTIVE'
FROM assessment_questions q
JOIN (
    SELECT 'BODYWEIGHT_ONLY' AS option_code, 'Bodyweight only (no equipment)' AS option_label, 1 AS sort_order
    UNION ALL SELECT 'PULL_UP_BAR',     'Pull-up bar',                  2
    UNION ALL SELECT 'DIP_BARS',        'Dip bars / parallel bars',    3
    UNION ALL SELECT 'PULLUP_BARS',     'Pull-up bars (parallel bars)', 4
    UNION ALL SELECT 'RINGS',           'Gymnastic rings',             5
    UNION ALL SELECT 'RESISTANCE_BAND', 'Resistance band',             6
    UNION ALL SELECT 'DUMBBELLS',       'Dumbbells',                   7
    UNION ALL SELECT 'BENCH',           'Bench / sturdy table',        8
) seed
WHERE q.question_code = 'AVAILABLE_EQUIPMENT'
  AND NOT EXISTS (SELECT 1 FROM assessment_options o
                  WHERE o.question_id = q.id AND o.option_code = seed.option_code);

-- -------------------------------------------------------------------------------------
-- 4) Liên kết vào bước CURRENT_TRAINING_ROUTINE, ở CUỐI (sort_order 5)
-- -------------------------------------------------------------------------------------
-- Bước CURRENT_TRAINING_ROUTINE của khảo sát onboarding (đúng survey + version),
-- không lấy theo step_code một cách chung chung để tránh gắn nhầm bước của survey khác.
SET @step_routine := (
    SELECT st.id
    FROM survey_steps st
    JOIN surveys s ON s.id = st.survey_id
    WHERE s.survey_code = 'CALISHEALTH_ONBOARDING'
      AND s.version = 1
      AND st.step_code = 'CURRENT_TRAINING_ROUTINE'
    ORDER BY st.id ASC
    LIMIT 1
);

INSERT INTO survey_step_questions (step_id, question_id, sort_order, is_active)
SELECT @step_routine, q.id, 5, 1
FROM assessment_questions q
WHERE q.question_code = 'AVAILABLE_EQUIPMENT'
  AND @step_routine IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM survey_step_questions l
      WHERE l.step_id = @step_routine AND l.question_id = q.id
  );
