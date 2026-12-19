-- Số buổi tập/tuần không còn mặc định 3: chỉ lấy từ câu trả lời survey
-- "How many days per week do you want to train with Calishealth".
-- Member chưa trả lời -> 0 (chưa có kế hoạch), không tự sinh 3 buổi.
--
-- Dùng prepared statement để migration chạy được cả khi cột đã/m chưa tồn tại.

SET @db := DATABASE();
SET @has_days_per_week := (SELECT COUNT(*) FROM information_schema.COLUMNS
                          WHERE TABLE_SCHEMA = @db
                            AND TABLE_NAME = 'member_profiles'
                            AND COLUMN_NAME = 'days_per_week');
SET @sql := IF(@has_days_per_week = 0,
               'ALTER TABLE member_profiles ADD COLUMN days_per_week INT NOT NULL DEFAULT 0',
               'ALTER TABLE member_profiles ALTER COLUMN days_per_week SET DEFAULT 0');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE member_profiles
SET days_per_week = 0
WHERE days_per_week = 3;
