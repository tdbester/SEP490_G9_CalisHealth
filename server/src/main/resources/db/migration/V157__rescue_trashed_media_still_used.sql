-- Rescue media files that are in the trash (or due to be purged) while an exercise still shows them.
--
-- V139/V140/V142 cleared media links after transient 404 answers from Cloudinary, and left the rows of
-- media_files in TRASHED. Once the trash period ends, the daily clean-up deletes the asset for good,
-- which takes the demo video away from exercises that are still live.
--
-- A file an exercise still points at is put back to ACTIVE. was_linked is set so the file stays longer
-- in the trash if it is deleted again later, which leaves time to undo a wrong clean-up.
UPDATE media_files m
SET m.status = 'ACTIVE',
    m.previous_status = NULL,
    m.reason = NULL,
    m.inactive_since = NULL,
    m.deletable_at = NULL,
    m.purge_at = NULL,
    m.trashed_at = NULL,
    m.trashed_by = NULL,
    m.was_linked = 1
WHERE m.status = 'TRASHED'
  AND (
    m.file_url IN (SELECT e.video_url FROM exercises e WHERE e.video_url IS NOT NULL AND e.video_url <> '')
    OR m.file_url IN (SELECT e.anatomy_image_url FROM exercises e WHERE e.anatomy_image_url IS NOT NULL AND e.anatomy_image_url <> '')
  );
