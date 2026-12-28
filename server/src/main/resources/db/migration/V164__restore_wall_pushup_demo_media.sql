-- =====================================================================================
-- V164 — Khôi phục video demo + ảnh giải phẫu cho EX_239 (Wall Push-up)
-- =====================================================================================
-- Triệu chứng: chi tiết bài Wall Push-up báo mất video demo.
-- Nguyên nhân: URL cũ trong V98
--   (5099b294-8aff-46e2-a646-a91bea8b9aaf.mp4 / 0649e5f6-b3cf-4c59-970f-bf7844c19d9f.png)
--   đã bị xóa khỏi Cloudinary (404), không còn trong thùng rác để restore.
--
-- Khắc phục: khôi phục từ bản sao cùng kích thước còn sống trong Cloudinary trash
-- sang folder chính, rồi cập nhật exercises + media_files trỏ về URL mới, ACTIVE.
--   - video: 1-wall-push-up-recovered.mp4 (439590 bytes, đúng bản gốc)
--   - ảnh:   1-wall-push-up-recovered.png  (13368 bytes, đúng bản gốc)
-- Mọi lệnh idempotent.
-- =====================================================================================

SET @old_video = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795962827/calishealth/exercise-demos/5099b294-8aff-46e2-a646-a91bea8b9aaf.mp4';
SET @old_image = 'https://res.cloudinary.com/u9vojlr2/image/upload/v1795962832/calishealth/exercise-anatomy/0649e5f6-b3cf-4c59-970f-bf7844c19d9f.png';
SET @new_video = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1798451098/calishealth/exercise-demos/1-wall-push-up-recovered.mp4';
SET @new_image = 'https://res.cloudinary.com/u9vojlr2/image/upload/v1798451109/calishealth/exercise-anatomy/1-wall-push-up-recovered.png';

UPDATE exercises
SET video_url = @new_video,
    anatomy_image_url = @new_image,
    updated_at = NOW(6)
WHERE code = 'EX_239'
  AND source = 'SYSTEM';

INSERT INTO media_files
    (file_url, original_name, file_type, format, size_mb, size_bytes, duration_seconds,
     category, source, was_linked, content_hash, status, uploaded_at)
SELECT @new_video, '1.Wall Push-up.mp4', 'VIDEO', 'MP4', 0.42, 439590, 14,
       'DEMO_VIDEO', 'SYSTEM', 1,
       '6afb69d1f9afa0e9bc0996fbcab8951ba0d442d7a06453b319f02249316ce544',
       'ACTIVE', NOW(6)
WHERE NOT EXISTS (SELECT 1 FROM media_files WHERE file_url = @new_video);

INSERT INTO media_files
    (file_url, original_name, file_type, format, size_mb, size_bytes, duration_seconds,
     category, source, was_linked, content_hash, status, uploaded_at)
SELECT @new_image, '1.Wall Push-up.png', 'IMAGE', 'PNG', 0.01, 13368, NULL,
       'ANATOMY_IMAGE', 'SYSTEM', 1,
       '42d5acad801bf824aae72b9147ec193be6cb501ce776174d3a32196f25940619',
       'ACTIVE', NOW(6)
WHERE NOT EXISTS (SELECT 1 FROM media_files WHERE file_url = @new_image);

UPDATE media_files
SET status = 'ACTIVE',
    was_linked = 1,
    previous_status = NULL,
    reason = NULL,
    inactive_since = NULL,
    deletable_at = NULL,
    purge_at = NULL,
    trashed_at = NULL,
    trashed_by = NULL
WHERE file_url IN (@new_video, @new_image);

DELETE FROM media_files
WHERE file_url IN (@old_video, @old_image)
  AND NOT EXISTS (
      SELECT 1 FROM exercises e
      WHERE e.video_url = media_files.file_url
         OR e.anatomy_image_url = media_files.file_url
  );
