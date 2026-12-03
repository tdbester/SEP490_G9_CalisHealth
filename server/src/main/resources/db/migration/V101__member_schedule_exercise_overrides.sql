-- =====================================================================================
-- V101 — THAY BÀI TẬP TRONG BUỔI TẬP ĐÃ XẾP (member_schedule_entries.exercise_overrides)
--
-- Member có thể hạ một bài trong buổi tập xuống bài dễ hơn theo Exercise Tree
-- (progression_rules). Thay đổi này KHÔNG sửa `workout_exercises` — đó là dữ liệu
-- dùng chung do Content Manager quản lý. Thay vào đó, mỗi entry của lịch lưu
-- danh sách bài đã thay, dạng JSON object: {"EX_240":"EX_239"}.
--
-- Cột lưu JSON TEXT để không phụ thuộc dialect MySQL và để thêm bài mới
-- không cần đổi schema.
-- =====================================================================================

-- DDL của MySQL tự commit nên một lần chạy hỏng giữa chừng có thể để lại cột
-- đã tạo -> kiểm tra INFORMATION_SCHEMA trước để chạy lại được an toàn.
SET @add_column := (
    SELECT IF(COUNT(*) = 0,
              'ALTER TABLE member_schedule_entries ADD COLUMN exercise_overrides TEXT NULL',
              'DO 0')
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'member_schedule_entries'
      AND column_name = 'exercise_overrides'
);
PREPARE stmt FROM @add_column;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
