-- V107: lớp phòng vệ mất media (L1 + L2 + L3).
--
-- Sau sự cố mất video/ảnh demo của 58 bài tập hệ thống (Dec 2026), registry media_files và
-- storage_settings được bổ sung hai cột để hệ thống không còn xoá hàng loạt media khi có sự cố.
--
-- 1) media_files.was_linked: tệp TỪNG được gắn vào một bài tập (video demo / ảnh anatomy).
--    Tệp loại này được giữ trong thùng rác lâu hơn (storage_settings.linked_trash_retention_days),
--    để một sự cố xoá nhầm vẫn còn cơ hội khôi phục.
--
-- 2) storage_settings.linked_trash_retention_days: số ngày giữ tệp đã từng gắn vào bài tập.
--    Mặc định 30 ngày (dài hơn trash_retention_days mặc định 7 ngày).

ALTER TABLE media_files
    ADD COLUMN was_linked TINYINT(1) NOT NULL DEFAULT 0 AFTER source;

ALTER TABLE storage_settings
    ADD COLUMN linked_trash_retention_days INT NOT NULL DEFAULT 30 AFTER trash_retention_days;

-- Tệp đang được một bài tập dùng, và tệp đã nằm trong thùng rác, đều từng gắn vào bài tập.
UPDATE media_files m
SET m.was_linked = 1
WHERE m.was_linked = 0
  AND (m.status = 'TRASHED'
       OR EXISTS (SELECT 1 FROM exercises e
                  WHERE e.video_url = m.file_url
                     OR e.anatomy_image_url = m.file_url));

UPDATE storage_settings SET linked_trash_retention_days = 30 WHERE id = 1;
