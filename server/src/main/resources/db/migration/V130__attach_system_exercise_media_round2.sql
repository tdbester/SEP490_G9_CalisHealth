-- Gan media (video demo + anh giai phau) va metadata con thieu cho bai tap SYSTEM.
-- Nguon file: D:/new_data (mapped theo thu tu docx + ten bai), da upload qua API content manager.
-- Idempotent: chi dien khi cot dang NULL/rong, khong ghi de du lieu da co.

UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240474/calishealth/exercise-demos/d33c0781-aba6-41ce-be3e-056ec035f215.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240478/calishealth/exercise-anatomy/2e9684b4-5d24-4830-ab69-9f6fe987e840.png')
WHERE code = 'EX_1';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963100/calishealth/exercise-demos/c9b22ca5-3278-491f-b071-7ac0618c5a2a.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240611/calishealth/exercise-anatomy/416acde8-c696-4395-afeb-ef46c48de7ad.png')
WHERE code = 'EX_2';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795962998/calishealth/exercise-demos/e86a3b0d-aad8-4fc1-9337-58601fcd3bdc.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240614/calishealth/exercise-anatomy/655d7b8e-e983-455d-9a45-f7042aaaa86f.png')
WHERE code = 'EX_4';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963153/calishealth/exercise-demos/6a505095-8572-457b-b718-5fb794f35fc4.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240616/calishealth/exercise-anatomy/d69ba4f7-665f-420e-b8dd-9f6f0c167489.png')
WHERE code = 'EX_5';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963246/calishealth/exercise-demos/2ba5ed0a-01a1-4b43-a36d-27ae7d5d8558.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240619/calishealth/exercise-anatomy/d22cae67-bd29-4970-9ac6-aca436cc5e62.png')
WHERE code = 'EX_6';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963119/calishealth/exercise-demos/681ec580-5c48-452b-88e7-f52c6c2bda9f.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240622/calishealth/exercise-anatomy/190aed54-5893-49e9-af5c-4bbf7615bb6a.png')
WHERE code = 'EX_8';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240630/calishealth/exercise-demos/20e0a5a8-55f5-4f6c-9f04-7ab6de0a37fb.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240636/calishealth/exercise-anatomy/6655507a-f74d-4838-ba80-05c309933a2a.png')
WHERE code = 'EX_9';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240639/calishealth/exercise-demos/0ab729eb-5808-4063-a93d-d8e3bf0a150b.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240643/calishealth/exercise-anatomy/16c251aa-6370-44df-957b-362432d5dc62.png')
WHERE code = 'EX_10';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195633/calishealth/exercise-demos/fd8c702a-6fdb-4b6a-bce7-ba7fdedf43e1.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240646/calishealth/exercise-anatomy/0c101458-12a8-47b4-9267-ce02ea6265f1.png')
WHERE code = 'EX_37';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963199/calishealth/exercise-demos/03257726-1a5f-4d00-8575-ac6da9646262.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240648/calishealth/exercise-anatomy/bfbff06d-7463-4188-9d59-3c932fd96df7.png')
WHERE code = 'EX_38';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240651/calishealth/exercise-demos/2967241a-182f-453c-bbf4-ed1423799417.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240656/calishealth/exercise-anatomy/310aa4b6-986d-4876-942c-459176e48a9f.png')
WHERE code = 'EX_43';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240659/calishealth/exercise-demos/7679d107-c176-4afd-9231-042b31dee0ff.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240664/calishealth/exercise-anatomy/8571a3b1-e05b-49a6-8a9e-58c55bb531f2.png')
WHERE code = 'EX_44';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240666/calishealth/exercise-demos/63a1ef44-9569-4fce-870e-f85f5f212641.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240672/calishealth/exercise-anatomy/3a97c25c-7f0a-4a40-b763-3256a3bc6735.png')
WHERE code = 'EX_45';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194796/calishealth/exercise-demos/3388339c-8900-46c5-9df5-736a5dcddf96.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240674/calishealth/exercise-anatomy/85d414ac-9d87-4359-81e5-7aeb394e991a.png')
WHERE code = 'EX_47';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240677/calishealth/exercise-demos/151a7d65-309d-43a4-95d3-8baedbd52345.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240681/calishealth/exercise-anatomy/4dbde579-7f19-416b-a32a-68ad02fba1bc.png')
WHERE code = 'EX_49';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240683/calishealth/exercise-demos/f654e903-76b9-4520-b4c8-21b4f70ade2e.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240686/calishealth/exercise-anatomy/5a8627a0-a0e6-4513-aff9-7a78f38d9f01.png')
WHERE code = 'EX_50';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240688/calishealth/exercise-demos/90dd1089-7d75-448a-a924-8c9bd23f5c70.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240692/calishealth/exercise-anatomy/26880e6c-fee1-43b9-b7f3-af1eaddfed46.png')
WHERE code = 'EX_51';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795962869/calishealth/exercise-demos/9b662d80-4b6b-4fa5-8219-78521c469ada.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240695/calishealth/exercise-anatomy/aee5a9f3-20c6-4998-941a-d33add289259.png')
WHERE code = 'EX_104';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795962939/calishealth/exercise-demos/18bfd911-9ea0-4747-85bc-d1bca93be25f.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240697/calishealth/exercise-anatomy/503d162f-13bd-4f13-be92-6867488dfd4b.png')
WHERE code = 'EX_109';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240700/calishealth/exercise-demos/60486e48-02ce-4844-a0da-6fa4f8be6276.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240703/calishealth/exercise-anatomy/4a2cab43-ee9f-4686-ad9c-9e95ed2355d4.png')
WHERE code = 'EX_112';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963153/calishealth/exercise-demos/6a505095-8572-457b-b718-5fb794f35fc4.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240706/calishealth/exercise-anatomy/45e8b407-9993-4818-8b64-ee486e01179a.png')
WHERE code = 'EX_117';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240709/calishealth/exercise-demos/53cd1a6b-cfab-4086-803d-8da52e4d346e.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240712/calishealth/exercise-anatomy/f745fa4d-309e-43cc-882d-463bad839c04.png')
WHERE code = 'EX_118';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195472/calishealth/exercise-demos/4406962c-0270-43c2-ab46-f1ef318e1934.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240715/calishealth/exercise-anatomy/28423ea4-f82b-4336-89f8-9770220f0138.png')
WHERE code = 'EX_203';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194821/calishealth/exercise-demos/096a87be-da12-4a3e-b36e-05f2ce50f1aa.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240717/calishealth/exercise-anatomy/e901ce0e-a978-4e0a-a947-a935eb9ae8a3.png')
WHERE code = 'EX_204';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963127/calishealth/exercise-demos/52ccee8c-7150-42b0-b8e9-21075ac49b2a.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240720/calishealth/exercise-anatomy/f841121f-c9ff-4bbd-a304-cb40d555b4c9.png')
WHERE code = 'EX_206';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240723/calishealth/exercise-demos/0e546792-5497-4429-bb0e-f94c0311ff78.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240727/calishealth/exercise-anatomy/9a320389-369c-4eda-9d10-dfc8fad5303b.png')
WHERE code = 'EX_208';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240730/calishealth/exercise-demos/6c500883-ed8d-49a1-a698-1c234532a13b.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240733/calishealth/exercise-anatomy/8970c6e7-ad41-4fbb-a79d-1ac060af066a.png')
WHERE code = 'EX_210';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963022/calishealth/exercise-demos/f53ce3f7-a655-4d43-aae6-ae11bf068da9.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240736/calishealth/exercise-anatomy/060a6faa-9721-4779-9c17-5ad97ca72ac4.png')
WHERE code = 'EX_211';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963187/calishealth/exercise-demos/826a830c-7ed3-4e03-a7c5-9e1044510cb1.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240739/calishealth/exercise-anatomy/6f0560a5-9b48-481c-a4a0-3395199e088b.png')
WHERE code = 'EX_212';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240742/calishealth/exercise-demos/73f28996-7230-40b8-8102-6bf470f9d2dc.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240745/calishealth/exercise-anatomy/22428954-477b-4c0b-bd99-4c80aabc6bd2.png')
WHERE code = 'EX_297';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795962918/calishealth/exercise-demos/f86f6c21-2b8d-48f5-9047-913b377f7be2.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240745/calishealth/exercise-anatomy/22428954-477b-4c0b-bd99-4c80aabc6bd2.png')
WHERE code = 'EX_298';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240750/calishealth/exercise-demos/cdaedf5e-8292-43df-a029-9004a4311233.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240752/calishealth/exercise-anatomy/dd0ea193-1aa1-499b-9c8d-995cd82c9e98.png')
WHERE code = 'EX_300';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194959/calishealth/exercise-demos/86cbdd27-ebe6-4f56-9c7d-c433dbc849c5.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240755/calishealth/exercise-anatomy/83bb5b98-488f-41b8-bc55-4219c303164d.png')
WHERE code = 'EX_301';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240757/calishealth/exercise-demos/0579039b-d19d-409e-b2a1-74dfc41e9556.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240760/calishealth/exercise-anatomy/b66d3ddc-1d3c-4388-8396-f690dd0feaf4.png')
WHERE code = 'EX_302';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240762/calishealth/exercise-demos/5c49c2e2-404e-4a29-8c47-9bc5875f9be0.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240767/calishealth/exercise-anatomy/e1405b9f-7060-4e5f-bdcb-b4bfeaf9d4ef.png')
WHERE code = 'EX_303';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963064/calishealth/exercise-demos/ea8eee3d-eefb-4e11-b328-e980ed718c3c.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240769/calishealth/exercise-anatomy/f397f008-8cdd-4487-8071-04fb338ec5b1.png')
WHERE code = 'EX_304';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240709/calishealth/exercise-demos/53cd1a6b-cfab-4086-803d-8da52e4d346e.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240771/calishealth/exercise-anatomy/33e13404-c411-4617-a966-95f9652a481d.png')
WHERE code = 'EX_305';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963160/calishealth/exercise-demos/bdf39f0c-dbea-4d52-84d9-4af63777cd46.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240774/calishealth/exercise-anatomy/b7851ac5-bf1b-496f-a096-b763e0d2452b.png')
WHERE code = 'EX_306';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963022/calishealth/exercise-demos/f53ce3f7-a655-4d43-aae6-ae11bf068da9.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240776/calishealth/exercise-anatomy/3b30fb4d-dc66-4a83-885e-5bdc98202f29.png')
WHERE code = 'EX_307';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963199/calishealth/exercise-demos/03257726-1a5f-4d00-8575-ac6da9646262.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240778/calishealth/exercise-anatomy/96884e0e-9ad4-4541-a882-df73079da177.png')
WHERE code = 'EX_308';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795963042/calishealth/exercise-demos/7e64b5d9-75cf-4452-8550-34f72f4b018f.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240781/calishealth/exercise-anatomy/ffce6857-6a56-4753-bf6b-98bfeee73e7d.png')
WHERE code = 'EX_309';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240783/calishealth/exercise-demos/2c2de2f4-7426-4cce-ba44-9889a399fdba.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240787/calishealth/exercise-anatomy/5be8ebc8-db5b-4eb0-8dc6-733d65957242.png')
WHERE code = 'EX_310';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240790/calishealth/exercise-demos/127e2ba1-379c-4ac9-a52a-17bb1bfda8f1.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240794/calishealth/exercise-anatomy/699fad41-44a6-4daa-bc6a-c193f3d87a76.png')
WHERE code = 'EX_SYS_003';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240797/calishealth/exercise-demos/df33def9-e947-4b29-9d76-88ed145e320e.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240801/calishealth/exercise-anatomy/f256f219-5538-4a05-a8d3-cd1a0d91a6bc.png')
WHERE code = 'EX_SYS_011';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240805/calishealth/exercise-demos/4c320804-8035-42b1-a379-3cec2dcc4d46.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240809/calishealth/exercise-anatomy/2fb646b8-38a0-40bb-abab-5fc60f8536eb.png')
WHERE code = 'EX_SYS_017';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240811/calishealth/exercise-demos/e5006f11-8a0c-4db2-b884-d2c7b7cb83c6.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240814/calishealth/exercise-anatomy/af9a6c61-6489-49ab-9282-29c1c47fabd1.png')
WHERE code = 'EX_SYS_029';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240817/calishealth/exercise-demos/cdd66967-174c-420f-893f-5e9198fbda67.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240820/calishealth/exercise-anatomy/ed1abb94-b2e6-4c2b-a927-d93c6664ac1c.png')
WHERE code = 'EX_SYS_031';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1795962946/calishealth/exercise-demos/3b1574df-7e69-4489-9d43-993a1bd739c6.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240823/calishealth/exercise-anatomy/f065e585-18d9-413d-8d26-86a118e5aa07.png')
WHERE code = 'EX_SYS_053';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240825/calishealth/exercise-demos/69190b98-3245-499f-9d7c-3c905209e00c.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240827/calishealth/exercise-anatomy/2208f48a-d4a4-42b1-aab5-9353c8243287.png')
WHERE code = 'EX_SYS_043';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240832/calishealth/exercise-demos/5bbf7b97-4ad0-457d-88ca-cd79eac4bd44.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240836/calishealth/exercise-anatomy/6a953ef0-f404-495a-bbfe-619f69518e39.png')
WHERE code = 'EX_SYS_062';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194558/calishealth/exercise-demos/1cf72d08-f03b-4147-9dd4-ef07b4c8f61f.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240839/calishealth/exercise-anatomy/8a76b470-0456-4f4e-95ba-efbc914fd76e.png')
WHERE code = 'EX_SYS_067';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240842/calishealth/exercise-demos/f2e80358-2bb7-48d9-bad2-f58eda65d655.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240845/calishealth/exercise-anatomy/5e6a0597-d539-41a7-a8ba-dc4c2e83d145.png')
WHERE code = 'EX_SYS_069';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195219/calishealth/exercise-demos/e5b8d84d-e59e-4736-8b91-8b8edec3840c.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240847/calishealth/exercise-anatomy/38e913f0-0902-41d2-80d3-a47551187be1.png')
WHERE code = 'EX_SYS_083';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240850/calishealth/exercise-demos/18e16b99-fad3-4a1c-9a13-babaa1dc5ed2.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240853/calishealth/exercise-anatomy/7bf8a2a0-2132-4c12-a829-59bbf8bdedff.png')
WHERE code = 'EX_SYS_092';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240856/calishealth/exercise-demos/e185eec2-db59-485c-9780-525b6e994dc5.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240859/calishealth/exercise-anatomy/a58dea20-c5f0-4b24-990c-7e207f5a2680.png')
WHERE code = 'EX_SYS_093';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195429/calishealth/exercise-demos/e10af608-25db-43b5-849a-e5600f024a02.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240862/calishealth/exercise-anatomy/7bf109e1-5d09-48fe-a8d6-b610927a3472.png')
WHERE code = 'EX_SYS_096';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240864/calishealth/exercise-demos/f266c3d0-f005-4654-a582-f9422aec7e14.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240868/calishealth/exercise-anatomy/8c2845c0-5977-4d41-a74a-6a7c8fd3ee53.png')
WHERE code = 'EX_216';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240871/calishealth/exercise-demos/bf8d56f0-eeb2-4d3d-aac9-f60e8dd980c9.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240876/calishealth/exercise-anatomy/0d1af5d6-ac16-4954-9235-6ac6becdb594.png')
WHERE code = 'EX_222';
UPDATE exercises SET
  video_url = COALESCE(NULLIF(video_url, ''), 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797240878/calishealth/exercise-demos/04e4c00c-ebba-4b06-bbdc-2f186061f1a8.mp4'),
  anatomy_image_url = COALESCE(NULLIF(anatomy_image_url, ''), 'https://res.cloudinary.com/u9vojlr2/image/upload/v1797240882/calishealth/exercise-anatomy/c7229037-baff-4af0-95f2-c29b0481e884.png')
WHERE code = 'EX_223';
