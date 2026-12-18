-- V141: Khoi phuc cac media con song da bi V139 xoa nham.
--
-- V139 duoc sinh tu mot lan quet SONG SONG. Cloudinary tra 404 tam thoi khi bi
-- goi qua nhieu cung luc, nen 9 URL con song bi danh dau nham la da chet va
-- bi dat ve NULL.
--
-- Kiem tra lai tuan tu 3 vong (GET + Range): 9 URL duoi day deu tra 200 OK ca
-- 3 lan, tuc la asset VAN CON tren Cloudinary.
--
-- Dung COALESCE(NULLIF(...)) nen chi dien khi cot dang trong: DB nao da co URL
-- tot hon (upload lai) thi giu nguyen, khong bi ghi de.
--
-- Luu y cho lan sau: khi quet asset Cloudinary phai chay tuan tu hoac gioi han
-- song song that thap, va xac nhan nhieu vong truoc khi ket luan 404.

UPDATE exercises
SET video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795962827/calishealth/exercise-demos/5099b294-8aff-46e2-a646-a91bea8b9aaf.mp4'),
    updated_at = NOW(6)
WHERE code = 'EX_239';

UPDATE exercises
SET video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795962877/calishealth/exercise-demos/afe3ca9e-9253-4bad-9187-29b7ef3987a8.mp4'),
    updated_at = NOW(6)
WHERE code = 'EX_244';

UPDATE exercises
SET video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795962900/calishealth/exercise-demos/f3dd62a4-6fcb-4dc4-85ec-89fcf7dd0085.mp4'),
    updated_at = NOW(6)
WHERE code = 'EX_247';

UPDATE exercises
SET video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963146/calishealth/exercise-demos/5572fdf5-4e4d-4175-82c0-57d5792e4ea4.mp4'),
    updated_at = NOW(6)
WHERE code = 'EX_282';

UPDATE exercises
SET anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1795962866/calishealth/exercise-anatomy/82f05969-e44a-477c-81eb-30eeb024dc76.png'),
    updated_at = NOW(6)
WHERE code = 'EX_242';

UPDATE exercises
SET anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1795962902/calishealth/exercise-anatomy/276fe1a8-5839-4a18-b533-daee76f6a4da.png'),
    updated_at = NOW(6)
WHERE code = 'EX_247';

UPDATE exercises
SET anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1795963149/calishealth/exercise-anatomy/4ff33159-09de-4eb9-8b22-db2285c4d70b.png'),
    updated_at = NOW(6)
WHERE code = 'EX_282';

UPDATE exercises
SET anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1795963196/calishealth/exercise-anatomy/f4cace8b-f7ca-47fc-9a9d-5410b59b3082.png'),
    updated_at = NOW(6)
WHERE code = 'EX_289';

UPDATE exercises
SET anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195929/calishealth/exercise-anatomy/8944526f-79c2-44af-aa34-d017d55e2aab.png'),
    updated_at = NOW(6)
WHERE code = 'EX_SYS_043';
