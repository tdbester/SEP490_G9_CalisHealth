-- Bản tiếng Việt cho nội dung khảo sát onboarding (bước 1-5 + câu hỏi + lựa chọn).
--
-- Cột gốc giữ nguyên tiếng Anh; cột *_vi NULL nghĩa là chưa có bản dịch và client
-- rơi về bản tiếng Anh (xem V124). Content Manager vẫn sửa được các bản dịch này
-- ở màn /admin/surveys, nên migration chỉ điền chỗ còn trống.
--
-- Đánh địa chỉ theo step_code / question_code / option_code (khoá nghiệp vụ ổn
-- định), không theo id, để chạy được trên mọi bản dữ liệu.

-- ---------------------------------------------------------------------------
-- 1. Tên và mô tả của 5 bước
-- ---------------------------------------------------------------------------
UPDATE survey_steps SET step_name_vi = 'Thông tin cơ thể'
WHERE step_code = 'BODY_INFORMATION' AND step_name_vi IS NULL;

UPDATE survey_steps
SET description_vi = 'Thu thập chiều cao, cân nặng và các chỉ số cơ thể cơ bản.'
WHERE step_code = 'BODY_INFORMATION' AND description_vi IS NULL;

UPDATE survey_steps SET step_name_vi = 'Mục tiêu và động lực'
WHERE step_code = 'GOALS_AND_MOTIVATION' AND step_name_vi IS NULL;

UPDATE survey_steps
SET description_vi = 'Xác định mục tiêu sức khoẻ hoặc kỹ năng, kỹ năng mong muốn và động lực tập luyện.'
WHERE step_code = 'GOALS_AND_MOTIVATION' AND description_vi IS NULL;

UPDATE survey_steps SET step_name_vi = 'Thói quen tập hiện tại'
WHERE step_code = 'CURRENT_TRAINING_ROUTINE' AND step_name_vi IS NULL;

UPDATE survey_steps
SET description_vi = 'Đánh giá tần suất, thời lượng tập và kỹ năng hiện có của bạn.'
WHERE step_code = 'CURRENT_TRAINING_ROUTINE' AND description_vi IS NULL;

UPDATE survey_steps SET step_name_vi = 'Kiểm tra trình độ'
WHERE step_code = 'LEVEL_TEST' AND step_name_vi IS NULL;

UPDATE survey_steps
SET description_vi = 'Đánh giá khả năng hiện tại qua số lần tối đa và thời gian giữ tĩnh.'
WHERE step_code = 'LEVEL_TEST' AND description_vi IS NULL;

UPDATE survey_steps SET step_name_vi = 'Kết quả và kế hoạch gợi ý'
WHERE step_code = 'RESULT_AND_RECOMMENDED_PLAN' AND step_name_vi IS NULL;

UPDATE survey_steps
SET description_vi = 'Phân loại trình độ của bạn và xây dựng kế hoạch tập phù hợp.'
WHERE step_code = 'RESULT_AND_RECOMMENDED_PLAN' AND description_vi IS NULL;

-- ---------------------------------------------------------------------------
-- 2. Nội dung câu hỏi
-- ---------------------------------------------------------------------------
UPDATE assessment_questions SET question_text_vi = 'Giới tính của bạn?' WHERE question_code = 'GENDER';
UPDATE assessment_questions SET question_text_vi = 'Bạn bao nhiêu tuổi?' WHERE question_code = 'AGE';
UPDATE assessment_questions SET question_text_vi = 'Chiều cao của bạn?' WHERE question_code = 'HEIGHT';
UPDATE assessment_questions SET question_text_vi = 'Cân nặng của bạn?' WHERE question_code = 'WEIGHT';
UPDATE assessment_questions SET question_text_vi = 'Mục tiêu chính của bạn?' WHERE question_code = 'GOAL_TYPE';
UPDATE assessment_questions SET question_text_vi = 'Mục tiêu sức khoẻ nào phù hợp với bạn nhất?'
WHERE question_code = 'HEALTH_GOAL';
UPDATE assessment_questions SET question_text_vi = 'Bạn muốn học kỹ năng nào?'
WHERE question_code = 'TRAINING_SKILLS';
UPDATE assessment_questions SET question_text_vi = 'Điều gì thúc đẩy bạn tập luyện?'
WHERE question_code = 'MOTIVATIONS';
UPDATE assessment_questions SET question_text_vi = 'Bạn đã tập luyện được bao lâu?'
WHERE question_code = 'TRAINING_EXPERIENCE';
UPDATE assessment_questions SET question_text_vi = 'Bạn đã tập bao nhiêu ngày mỗi tuần?'
WHERE question_code = 'TRAINING_DAYS_PER_WEEK';
UPDATE assessment_questions SET question_text_vi = 'Bạn muốn tập bao nhiêu ngày mỗi tuần cùng Calishealth?'
WHERE question_code = 'HOW_MANY_DAYS_PER_WEEK_DO_YOU_WANT_TO_TRAIN_WITH_CALISHE';
UPDATE assessment_questions SET question_text_vi = 'Mỗi buổi tập của bạn dài bao lâu?'
WHERE question_code = 'TRAINING_MINUTES_PER_SESSION';
UPDATE assessment_questions SET question_text_vi = 'Bạn hiện có dụng cụ gì?'
WHERE question_code = 'AVAILABLE_EQUIPMENT';
UPDATE assessment_questions SET question_text_vi = 'Số chống đẩy tối đa trong một hiệp'
WHERE question_code = 'PUSH_UP_MAX_REPS';
UPDATE assessment_questions SET question_text_vi = 'Số squat tối đa trong một hiệp'
WHERE question_code = 'SQUAT_MAX_REPS';
UPDATE assessment_questions SET question_text_vi = 'Thời gian giữ plank lâu nhất'
WHERE question_code = 'PLANK_MAX_SECONDS';

-- ---------------------------------------------------------------------------
-- 3. Nhãn lựa chọn (mã lựa chọn là hợp đồng với phần chấm điểm nên chỉ dịch nhãn)
-- ---------------------------------------------------------------------------
UPDATE assessment_options SET option_label_vi = 'Nam'
WHERE option_code = 'MALE'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'GENDER');

UPDATE assessment_options SET option_label_vi = 'Nữ'
WHERE option_code = 'FEMALE'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'GENDER');

UPDATE assessment_options SET option_label_vi = 'Khác / không muốn nêu'
WHERE option_code = 'OTHER'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'GENDER');

UPDATE assessment_options SET option_label_vi = 'Cải thiện sức khoẻ và thể lực'
WHERE option_code = 'HEALTH'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'GOAL_TYPE');

UPDATE assessment_options SET option_label_vi = 'Học kỹ năng calisthenics'
WHERE option_code = 'SKILLS'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'GOAL_TYPE');

UPDATE assessment_options SET option_label_vi = 'Giảm cân'
WHERE option_code = 'LOSE_WEIGHT'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'HEALTH_GOAL');

UPDATE assessment_options SET option_label_vi = 'Tăng cơ'
WHERE option_code = 'BUILD_MUSCLE'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'HEALTH_GOAL');

UPDATE assessment_options SET option_label_vi = 'Giữ dáng'
WHERE option_code = 'STAY_FIT'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'HEALTH_GOAL');

UPDATE assessment_options SET option_label_vi = 'Đã tăng cường sức khoẻ'
WHERE option_code = 'HEALTH'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'MOTIVATIONS');

UPDATE assessment_options SET option_label_vi = 'Nhiều năng lượng hơn'
WHERE option_code = 'ENERGY'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'MOTIVATIONS');

UPDATE assessment_options SET option_label_vi = 'Tự tin hơn'
WHERE option_code = 'CONFIDENCE'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'MOTIVATIONS');

UPDATE assessment_options SET option_label_vi = 'Ngoại hình đẹp hơn'
WHERE option_code = 'APPEARANCE'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'MOTIVATIONS');

UPDATE assessment_options SET option_label_vi = 'Giảm căng thẳng'
WHERE option_code = 'STRESS_RELIEF'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'MOTIVATIONS');

UPDATE assessment_options SET option_label_vi = 'Tôi chưa từng tập'
WHERE option_code = 'NONE'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'TRAINING_EXPERIENCE');

UPDATE assessment_options SET option_label_vi = 'Dưới 6 tháng'
WHERE option_code = 'UNDER_6_MONTHS'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'TRAINING_EXPERIENCE');

UPDATE assessment_options SET option_label_vi = '6 đến 12 tháng'
WHERE option_code = 'MONTHS_6_TO_12'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'TRAINING_EXPERIENCE');

UPDATE assessment_options SET option_label_vi = 'Trên 1 năm'
WHERE option_code = 'OVER_1_YEAR'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'TRAINING_EXPERIENCE');

UPDATE assessment_options SET option_label_vi = 'Khoảng 15 phút'
WHERE option_code = 'MIN_15'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'TRAINING_MINUTES_PER_SESSION');

UPDATE assessment_options SET option_label_vi = 'Khoảng 30 phút'
WHERE option_code = 'MIN_30'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'TRAINING_MINUTES_PER_SESSION');

UPDATE assessment_options SET option_label_vi = 'Khoảng 45 phút'
WHERE option_code = 'MIN_45'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'TRAINING_MINUTES_PER_SESSION');

UPDATE assessment_options SET option_label_vi = '60 phút trở lên'
WHERE option_code = 'MIN_60_PLUS'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'TRAINING_MINUTES_PER_SESSION');

UPDATE assessment_options SET option_label_vi = 'Chỉ trọng lượng cơ thể (không dụng cụ)'
WHERE option_code = 'BODYWEIGHT_ONLY'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'AVAILABLE_EQUIPMENT');

UPDATE assessment_options SET option_label_vi = 'Xà kéo'
WHERE option_code = 'PULL_UP_BAR'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'AVAILABLE_EQUIPMENT');

UPDATE assessment_options SET option_label_vi = 'Xà song song'
WHERE option_code = 'DIP_BARS'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'AVAILABLE_EQUIPMENT');

UPDATE assessment_options SET option_label_vi = 'Xà kéo (song song)'
WHERE option_code = 'PULLUP_BARS'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'AVAILABLE_EQUIPMENT');

UPDATE assessment_options SET option_label_vi = 'Vòng thể dục'
WHERE option_code = 'RINGS'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'AVAILABLE_EQUIPMENT');

UPDATE assessment_options SET option_label_vi = 'Dây kháng lực'
WHERE option_code = 'RESISTANCE_BAND'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'AVAILABLE_EQUIPMENT');

UPDATE assessment_options SET option_label_vi = 'Tạ đơn'
WHERE option_code = 'DUMBBELLS'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'AVAILABLE_EQUIPMENT');

UPDATE assessment_options SET option_label_vi = 'Ghế / bàn chắc chắn'
WHERE option_code = 'BENCH'
  AND question_id IN (SELECT id FROM assessment_questions WHERE question_code = 'AVAILABLE_EQUIPMENT');

-- Kỹ năng: nhãn kỹ năng giữ nguyên tên riêng tiếng Anh (Muscle-up, Handstand...)
-- vì đó là tên bài tập/kỹ năng trong thư viện.
