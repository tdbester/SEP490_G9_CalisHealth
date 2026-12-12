-- Thông báo song ngữ (hướng 3): lưu cả bản tiếng Anh và tiếng Việt trong DB.
--
-- <p>`title`/`message` giữ nguyên là bản tiếng Anh (dữ liệu cũ vẫn đọc được).
-- `title_vi`/`message_vi` là bản tiếng Việt do Content Manager / Admin nhập, hoặc
-- do server sinh sẵn cho thông báo hệ thống. Client chọn bản theo ngôn ngữ đang
-- dùng và rơi về tiếng Anh khi chưa có bản dịch.</p>

ALTER TABLE notifications
    ADD COLUMN title_vi VARCHAR(255) NULL,
    ADD COLUMN message_vi TEXT NULL;
