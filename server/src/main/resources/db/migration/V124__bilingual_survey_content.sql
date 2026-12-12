-- Nội dung survey song ngữ: admin nhập cả bản tiếng Anh và tiếng Việt, member
-- đọc theo ngôn ngữ đang chọn. Cột gốc giữ nguyên tiếng Anh để tương thích dữ liệu
-- cũ; cột *_vi để NULL nghĩa là chưa có bản dịch -> hiển thị bản tiếng Anh.

ALTER TABLE survey_steps
    ADD COLUMN step_name_vi VARCHAR(255) NULL AFTER step_name,
    ADD COLUMN description_vi TEXT NULL AFTER description;

ALTER TABLE assessment_questions
    ADD COLUMN question_text_vi VARCHAR(500) NULL AFTER question_text,
    ADD COLUMN description_vi TEXT NULL AFTER description;

ALTER TABLE assessment_options
    ADD COLUMN option_label_vi VARCHAR(255) NULL AFTER option_label;
