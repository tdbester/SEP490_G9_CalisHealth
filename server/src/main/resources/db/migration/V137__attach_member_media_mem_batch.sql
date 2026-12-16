-- Gan media (video demo + anh giai phau) cho cac bai member-provided MEM_*
-- tu thu muc 'Member-Provided Ex - Binh'.
--
-- Media duoc upload qua API Content Manager vao cac bai tam EX_xxxx (member
-- endpoint bi gioi han 10 file/ngay), sau do gan URL vao bai MEM tuong ung.
-- Bai tam bi an (DELETED) de khong hien trong CM; media van con trong registry.
--
-- KHONG doi moderation_status cua bai MEM: bai dang PENDING van giu PENDING.

START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS seed_mem_media_v137;
CREATE TEMPORARY TABLE seed_mem_media_v137 (
  code VARCHAR(20) NOT NULL PRIMARY KEY,
  video_url VARCHAR(1000),
  anatomy_url VARCHAR(1000),
  tmp_code VARCHAR(20)
) ENGINE=MEMORY;

INSERT INTO seed_mem_media_v137 (code, video_url, anatomy_url, tmp_code) VALUES
  ('MEM_001', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195214/calishealth/exercise-demos/a9c38be6-2b9b-408d-8485-5df9d7c54817.mp4', NULL, 'EX_5681'),
  ('MEM_002', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195176/calishealth/exercise-demos/63b08236-bc2e-4d03-b509-7d4c9156df15.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195178/calishealth/exercise-anatomy/f2ba6574-378d-4810-ab76-8258ffb88692.jpg', 'EX_5682'),
  ('MEM_003', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195188/calishealth/exercise-demos/efcff3f1-8a76-4a89-8945-1a467d55e63a.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195192/calishealth/exercise-anatomy/512b6514-bd55-44e5-b6d0-f08b8da0127f.jpg', 'EX_5683'),
  ('MEM_004', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195206/calishealth/exercise-demos/30c83b89-0b8f-4917-b4d2-b9f11ed2ea37.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195211/calishealth/exercise-anatomy/bab9cf6f-14a2-4e0a-a079-946d658781f0.jpg', 'EX_5684'),
  ('MEM_005', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195119/calishealth/exercise-demos/8a6ade5e-4f35-4d51-ae29-dfd2845c3a9e.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195123/calishealth/exercise-anatomy/d5fc8f0d-9f5b-4857-b3ad-451b3de04f60.jpg', 'EX_5685'),
  ('MEM_006', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195146/calishealth/exercise-demos/7a12fc96-4719-41eb-851b-da908cdee619.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195149/calishealth/exercise-anatomy/9ec2e4ae-e260-4716-9678-014af544da96.jpg', 'EX_5686'),
  ('MEM_007', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194608/calishealth/exercise-demos/fd007fda-2e58-4626-b968-ab72223373ac.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195152/calishealth/exercise-anatomy/0bf86cd2-9eeb-46a4-9031-3bca30d162d6.jpg', 'EX_5687'),
  ('MEM_008', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195219/calishealth/exercise-demos/e5b8d84d-e59e-4736-8b91-8b8edec3840c.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797449374/calishealth/exercise-anatomy/ab2ac9d5-f522-4de2-a070-24cac7983d93.jpg', 'EX_5688'),
  ('MEM_009', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194933/calishealth/exercise-demos/0fd8429c-849c-443e-b3d3-7cc82afd3b69.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195236/calishealth/exercise-anatomy/465b2fca-6ca2-4d3e-96ac-7a573c785008.jpg', 'EX_5689'),
  ('MEM_010', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195248/calishealth/exercise-demos/c0655c9c-7bca-4acd-8c35-fb21a7c63296.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195252/calishealth/exercise-anatomy/c7d409ee-797c-4291-972f-77a6748b22b3.jpg', 'EX_5690'),
  ('MEM_012', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195354/calishealth/exercise-demos/6327158c-c4f8-4f97-b853-2d68459c00d8.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195359/calishealth/exercise-anatomy/fd833237-6e7f-408d-a80b-29ae7c297bd2.jpg', 'EX_5691'),
  ('MEM_013', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195362/calishealth/exercise-demos/24bbebad-d866-4a08-9013-3b72795c9833.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195365/calishealth/exercise-anatomy/609e6226-3124-4b92-a546-5ba1dd6a69c7.jpg', 'EX_5692'),
  ('MEM_017', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195162/calishealth/exercise-demos/c8508ca5-b00d-4185-9c09-862511dc7632.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195165/calishealth/exercise-anatomy/09e124ce-22ef-4cb6-b4e6-00442fa915c1.jpg', 'EX_5693'),
  ('MEM_018', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195168/calishealth/exercise-demos/79a39f1c-ed82-4709-bc4b-d371bb46c05a.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195173/calishealth/exercise-anatomy/abd45328-bd86-4e44-b3c7-0aff1f0c4da8.jpg', 'EX_5694'),
  ('MEM_019', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195182/calishealth/exercise-demos/2335acbb-2d56-433d-9dde-fbb0d1eb19e4.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195185/calishealth/exercise-anatomy/945d1473-fff9-4d76-b23d-2201684b17e2.jpg', 'EX_5695'),
  ('MEM_020', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195199/calishealth/exercise-demos/2e3fc84c-6ea8-46e0-a99a-159837aae196.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195202/calishealth/exercise-anatomy/024e50b8-b6cb-4401-adf0-9cb624027d9e.jpg', 'EX_5696'),
  ('MEM_024', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195126/calishealth/exercise-demos/194e1beb-e1ec-4ba3-9574-4de1c9bd7a8a.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195129/calishealth/exercise-anatomy/fdc9440a-48a9-4ed5-aac0-d1ccde417161.jpg', 'EX_5697'),
  ('MEM_026', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195132/calishealth/exercise-demos/ab097215-b2e1-41c5-b3ef-d02611528892.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195137/calishealth/exercise-anatomy/0f52763d-6df9-4884-bca9-4a45ff49af02.jpg', 'EX_5698'),
  ('MEM_027', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195139/calishealth/exercise-demos/20b6413f-6449-4e4f-9172-b69750cfe582.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195143/calishealth/exercise-anatomy/d2a848b5-65db-4dc1-a1bb-06c56d5a9f0e.jpg', 'EX_5699'),
  ('MEM_028', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195155/calishealth/exercise-demos/9f4c167e-01e4-4716-9afa-70da27ccb8b0.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195159/calishealth/exercise-anatomy/732a4718-6b0c-48ce-8825-5f08bda08664.jpg', 'EX_5700'),
  ('MEM_029', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195227/calishealth/exercise-demos/03a40abf-0119-410b-ab98-b145b363e3bf.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195231/calishealth/exercise-anatomy/a72f0d33-5bc4-4e93-82d1-e739c1636252.jpg', 'EX_5701'),
  ('MEM_030', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195234/calishealth/exercise-demos/daba7916-67bc-4392-8cef-3becf49cf698.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195236/calishealth/exercise-anatomy/465b2fca-6ca2-4d3e-96ac-7a573c785008.jpg', 'EX_5702'),
  ('MEM_031', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195242/calishealth/exercise-demos/4d742406-0e93-4f9a-8e62-229c60bba981.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195245/calishealth/exercise-anatomy/c3504e6f-319f-49a5-8139-8a72b54e4e27.jpg', 'EX_5703'),
  ('MEM_032', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195255/calishealth/exercise-demos/493243ed-fc37-42f5-8a69-835b75b538b1.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195258/calishealth/exercise-anatomy/23527640-11c5-431f-99c5-e91c6df7bc47.jpg', 'EX_5704'),
  ('MEM_033', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797449408/calishealth/exercise-demos/2f410640-b953-49d3-b79b-4f318a29be8e.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797449412/calishealth/exercise-anatomy/d407ef5e-ea3d-4d04-9f76-a1e56ceb5c22.jpg', 'EX_5705'),
  ('MEM_034', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195262/calishealth/exercise-demos/bd1027f7-38c2-46e0-8f69-64e63a54eb09.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195265/calishealth/exercise-anatomy/9030e4cd-6323-4fee-9ac7-f7f798b99010.jpg', 'EX_5706'),
  ('MEM_035', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195268/calishealth/exercise-demos/11c6acc1-11a2-425c-a953-b42fa43c38f0.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195271/calishealth/exercise-anatomy/76be992d-2642-4e45-bd10-97f751635362.jpg', 'EX_5707'),
  ('MEM_037', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194977/calishealth/exercise-demos/01b430d9-00ec-49ec-b07c-527166e09863.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195278/calishealth/exercise-anatomy/37ccabdd-7163-4c23-8cdc-90a7e983b9a2.jpg', 'EX_5708'),
  ('MEM_038', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195281/calishealth/exercise-demos/7635d74a-7fa4-4295-a590-f2647997573c.mp4', NULL, 'EX_5709'),
  ('MEM_039', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963160/calishealth/exercise-demos/bdf39f0c-dbea-4d52-84d9-4af63777cd46.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195287/calishealth/exercise-anatomy/3d575da9-a69e-40bf-9b6d-3a8dd01767d5.jpg', 'EX_5710'),
  ('MEM_040', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195299/calishealth/exercise-demos/e7a77cc0-f64b-4240-b1b9-312fcad6b1c3.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195304/calishealth/exercise-anatomy/fd32d88d-ee49-44a7-87dd-ee71e8f5e88e.jpg', 'EX_5711'),
  ('MEM_041', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195308/calishealth/exercise-demos/bb3bcfb6-1744-4c7b-9f85-e8447bb2d71c.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195310/calishealth/exercise-anatomy/7b760418-b2f2-4b0e-8962-06bcb750c20c.jpg', 'EX_5712'),
  ('MEM_042', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195313/calishealth/exercise-demos/864f6707-a12e-481c-87ba-f2aead2499c9.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195318/calishealth/exercise-anatomy/603aadac-26ed-4c48-aace-c1fd329980ec.jpg', 'EX_5713'),
  ('MEM_043', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195321/calishealth/exercise-demos/ab38b7e4-5090-456d-91f6-e5f3f3a85d68.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195325/calishealth/exercise-anatomy/8062342e-eda8-435b-b33b-6019347714a7.jpg', 'EX_5714'),
  ('MEM_044', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195338/calishealth/exercise-demos/aa577895-86fa-4a29-8e32-b19dbcd8abc8.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195343/calishealth/exercise-anatomy/1893e525-1bd0-4947-ac5c-0f9609bad5de.jpg', 'EX_5715'),
  ('MEM_045', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195347/calishealth/exercise-demos/3951e1e6-d464-456e-b44c-64460858c79f.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195350/calishealth/exercise-anatomy/b87436b5-4d79-40af-aec8-be722f4c855e.jpg', 'EX_5716'),
  ('MEM_048', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195368/calishealth/exercise-demos/f778b534-9cb3-4f7a-8b59-ed02577bcedc.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195371/calishealth/exercise-anatomy/8b2d7f6b-e7d8-48b2-9e43-f3eca87e57d2.jpg', 'EX_5717'),
  ('MEM_049', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963180/calishealth/exercise-demos/9b833d67-3dd4-4d11-8a57-29ca3f69b75c.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195377/calishealth/exercise-anatomy/cc878d4d-aa03-4fe4-a990-d02e36282e33.jpg', 'EX_5718'),
  ('MEM_050', 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195380/calishealth/exercise-demos/a1e744ab-a182-4fea-a937-269a77b21ca1.mp4', 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797195383/calishealth/exercise-anatomy/41d00ad0-0a76-43a3-b704-fde125758ccc.jpg', 'EX_5680');

UPDATE exercises e
JOIN seed_mem_media_v137 s ON s.code = e.code
SET e.video_url = COALESCE(s.video_url, e.video_url),
    e.anatomy_image_url = COALESCE(s.anatomy_url, e.anatomy_image_url),
    e.updated_at = NOW(6)
WHERE e.source = 'CUSTOM';

-- An cac bai tam: giu media trong registry, chi an khoi danh sach CM.
UPDATE exercises e
JOIN seed_mem_media_v137 s ON s.tmp_code = e.code
SET e.moderation_status = 'DELETED', e.active = 0, e.has_reference = 0, e.updated_at = NOW(6);

DROP TEMPORARY TABLE seed_mem_media_v137;

COMMIT;
