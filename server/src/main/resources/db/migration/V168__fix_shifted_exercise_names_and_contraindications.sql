-- V168: Fix shifted exercise name_vi values caused by id-based updates in V167.
--
-- Root cause: on production the numeric exercises.id is offset from the code number
-- (e.g. numeric id 243 is code EX_246 'Arm Circles & Shoulder Mobility Flow', Beginner).
-- V167 updated by id, so name_vi landed on the wrong exercise: id 243 in the member UI
-- showed the Vietnamese name 'Wide Push-up' (which belongs to EX_243, Intermediate),
-- looking like a duplicate Beginner Wide Push-up missing its video. EX_243 (Intermediate)
-- itself is correct and stays active/in workouts; EX_104 'Wide Grip Push-up' is a
-- different, already-deleted exercise and is NOT touched by this migration.
--
-- All targets below use the stable business code, never the numeric id.
--
-- 1) Clear every name_vi that equals a DIFFERENT system's English name (shifted values)
CREATE TEMPORARY TABLE tmp_v168_shifted (exercise_id BIGINT PRIMARY KEY);
INSERT IGNORE INTO tmp_v168_shifted SELECT e.id FROM exercises e WHERE e.source = 'SYSTEM' AND EXISTS (SELECT 1 FROM exercises o WHERE o.id <> e.id AND o.source = 'SYSTEM' AND o.name = e.name_vi);
UPDATE exercises SET name_vi = NULL WHERE id IN (SELECT exercise_id FROM tmp_v168_shifted);
DROP TEMPORARY TABLE tmp_v168_shifted;

-- 2) Clear name_vi = English name leftovers from V167 (UI then falls back to the English name in both languages)
UPDATE exercises SET name_vi = NULL WHERE active = 1 AND source = 'SYSTEM' AND name_vi = name;

-- 3) EX_246 demo video on Cloudinary returns HTTP 404 (verified); clear the broken URL instead of showing a broken player. Re-upload via Admin Media Sync.
UPDATE exercises SET video_url = NULL WHERE code = 'EX_246' AND video_url LIKE '%5ccb9d9b-73e7-4ce3-9dad-ec648c8cf6cb%';
UPDATE media_files SET status = 'INACTIVE' WHERE file_url LIKE '%5ccb9d9b-73e7-4ce3-9dad-ec648c8cf6cb%';

-- 4) Backfill correct name_vi by business code (45 exercises, from vi/seed dictionary)
UPDATE exercises SET name_vi = 'Hít đất tay rộng' WHERE code = 'EX_243' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Hít đất bả vai' WHERE code = 'EX_244' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Kéo xà bả vai' WHERE code = 'EX_248' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Giữ Superman' WHERE code = 'EX_252' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Squat lên ghế / squat có trợ giúp' WHERE code = 'EX_253' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Ngồi tựa tường' WHERE code = 'EX_255' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Chùng chân về trước' WHERE code = 'EX_256' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Nhón gót đứng' WHERE code = 'EX_259' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Plank cao' WHERE code = 'EX_261' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Plank bên hông' WHERE code = 'EX_262' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Giữ thân rỗng (Hollow)' WHERE code = 'EX_263' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Nâng chân nằm' WHERE code = 'EX_264' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Leo núi tại chỗ' WHERE code = 'EX_265' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Hít đất kim cương' WHERE code = 'EX_267' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Hít đất một tay chùng (Archer)' WHERE code = 'EX_268' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Hít đất pike' WHERE code = 'EX_270' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Hít đất pike chân cao' WHERE code = 'EX_271' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Hít đất trồng chuối vào tường' WHERE code = 'EX_273' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Trồng chuối' WHERE code = 'EX_274' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Kéo xà một tay chùng (Archer)' WHERE code = 'EX_276' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Kéo xà bùng nổ / kéo cao' WHERE code = 'EX_277' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Chuyển tiếp muscle-up' WHERE code = 'EX_278' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Giữ front lever co gối' WHERE code = 'EX_279' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Giữ front lever co gối nâng cao' WHERE code = 'EX_280' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Giữ back lever co gối' WHERE code = 'EX_281' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Planche nghiêng' WHERE code = 'EX_284' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Đứng ếch' WHERE code = 'EX_285' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Giữ planche co gối nâng cao' WHERE code = 'EX_286' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Gập gối treo xà' WHERE code = 'EX_287' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Gập chân treo xà' WHERE code = 'EX_288' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Giữ L-sit co gối' WHERE code = 'EX_289' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Squat Bulgaria' WHERE code = 'EX_292' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Squat tôm' WHERE code = 'EX_293' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Squat một chân (Pistol)' WHERE code = 'EX_294' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Squat bật nhảy' WHERE code = 'EX_295' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Burpee chuẩn' WHERE code = 'EX_296' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Kéo khăn' WHERE code = 'EX_297' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Giữ hít đất pike vào tường' WHERE code = 'EX_304' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Giữ planche nghiêng vào tường' WHERE code = 'EX_306' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Giữ hít đất kim cương' WHERE code = 'EX_309' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Giữ hít đất pike nâng cao' WHERE code = 'EX_310' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Hít đất planche giả' WHERE code = 'EX_SYS_015' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Lunge bật nhảy' WHERE code = 'EX_SYS_034' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Kéo vòng' WHERE code = 'EX_SYS_076' AND source = 'SYSTEM';
UPDATE exercises SET name_vi = 'Dip thanh thẳng' WHERE code = 'EX_SYS_155' AND source = 'SYSTEM';

-- 5) Normalize physiology contraindications from free English text to standard codes
UPDATE exercise_physiology_profiles SET contraindications = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(contraindications, '"High blood pressure"', '"hypertension"'), '"Cardiac condition"', '"cardiac_condition"'), '"Wrist pain"', '"wrist_pain"'), '"Shoulder pain"', '"shoulder_pain"'), '"Left knee pain"', '"knee_pain"'), '"Knee pain"', '"knee_pain"'), '"Elbow pain"', '"elbow_pain"'), '"Shoulder impingement"', '"shoulder_impingement"'), '"Lower back pain"', '"lower_back_pain"'), '"Balance impairment"', '"balance_impairment"'), '"Hip or ankle pain"', '"hip_or_ankle_pain"'), '"Hamstring cramping"', '"hamstring_cramping"'), '"Neck discomfort"', '"neck_discomfort"'), '"Late pregnancy (lying on the back)"', '"late_pregnancy_lying_on_the_back"'), '"Pregnancy"', '"pregnancy"'), '"Diastasis recti"', '"diastasis_recti"'), '"Eye or head-pressure conditions"', '"eye_or_head_pressure_conditions"'), '"Wrist or grip issues"', '"wrist_or_grip_issues"'), '"Shoulder pain or instability"', '"shoulder_pain_or_instability"'), '"Tight hamstrings or hip flexors"', '"tight_hamstrings_or_hip_flexors"') WHERE contraindications IS NOT NULL;
