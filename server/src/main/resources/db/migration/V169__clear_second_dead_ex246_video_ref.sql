-- V169: Clear the second dead EX_246 demo-video reference.
--
-- V168 already cleared the live-row UUID (5ccb9d9b-...). The original seed URL in
-- V98 (6045feb0-...) is also HTTP 404 on Cloudinary (verified), so any exercise row
-- still pointing at it shows a broken player. The asset is gone for good: this
-- exercise needs a fresh demo upload by Content Manager; "Reconcile media" can only
-- relink files that moved folder, it cannot recreate a deleted asset.
-- V168 itself must not be edited (already applied), hence this follow-up migration.

UPDATE exercises SET video_url = NULL WHERE code = 'EX_246' AND video_url LIKE '%6045feb0-490e-42aa-a417-a72d25858e36%';
UPDATE media_files SET status = 'INACTIVE' WHERE file_url LIKE '%6045feb0-490e-42aa-a417-a72d25858e36%';
