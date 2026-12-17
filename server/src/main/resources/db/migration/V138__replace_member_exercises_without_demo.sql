-- Thay the cac bai member-provided thieu video demo bang 17 bai tap doc la
-- nguon Calistree (Du_lieu_17_bai_tap_doc_la_Calistree_EN-VI.docx).
--
-- 1. MEM_011 (Step-Up on Bench) duoc giu lai va gan video demo.
-- 2. 10 bai thieu video con lai duoc xoa mem: khong bai nao dang nam trong
--    workout, plan hay session nen xoa an toan.
-- 3. 17 bai moi tao ra duoi dang MEM_051..MEM_067, phan bo cho
--    member01/02/03 va demo.member, 11 ACTIVE + 6 PENDING.
--
-- Khong dung anh giai phau (tai lieu ghi ro: bo nay khong dung anh giai phau).

-- ============================================================
-- 1. MEM_011: gan video demo Step-Up on Bench
-- ============================================================
UPDATE exercises
SET video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194965/calishealth/exercise-demos/aef84f97-a66e-4ed1-9eaf-c585ea8070ab.mp4',
    updated_at = NOW(6)
WHERE code = 'MEM_011';

-- ============================================================
-- 2. Xoa mem 10 bai thieu video demo
-- ============================================================
UPDATE exercises
SET active = 0,
    moderation_status = 'REJECTED',
    updated_at = NOW(6)
WHERE code IN ('MEM_014', 'MEM_015', 'MEM_016', 'MEM_021', 'MEM_022', 'MEM_023', 'MEM_025', 'MEM_036', 'MEM_046', 'MEM_047');

-- ============================================================
-- 3. Tao 17 bai moi
-- ============================================================
-- Dung UPDATE + INSERT co dieu kien thay vi xoa roi tao lai, de giu nguyen
-- exercises.id (reference cham form gan theo id) khi migration chay lai.

-- MEM_051: Hindu Push-up (ACTIVE)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_051');
UPDATE exercises SET
  name = 'Hindu Push-up',
  type = 'SKILL',
  category = 'REPS',
  difficulty_level = 'Intermediate',
  instructions = 'A flowing push-up: start in downward dog, dive the chest low and forward between the hands, then sweep up into upward dog and push back. It builds chest and shoulder strength with spine and shoulder mobility.',
  execution_steps = 'Start in downward dog with the feet wide, the hips high and the hands shoulder-width apart.
Bend the elbows and dive the chest forward and low, skimming the floor between the hands.
Keep sweeping forward and press up into upward dog, with the hips just above the floor.
Push the hips back and up to return to downward dog in one smooth motion, then repeat.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195598/calishealth/exercise-demos/0f5588ed-f8f4-4285-92b9-ddb4b8224dc7.mp4',
  default_sets = 3,
  default_reps = 8,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'ACTIVE',
  active = 1,
  created_by = (SELECT id FROM users WHERE email = 'leaderboard.member01@calishealth.com'),
  equipment = 'BODYWEIGHT_ONLY',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_051', 'Hindu Push-up', 'SKILL',
  'REPS',
  'Intermediate',
  'A flowing push-up: start in downward dog, dive the chest low and forward between the hands, then sweep up into upward dog and push back. It builds chest and shoulder strength with spine and shoulder mobility.',
  'Start in downward dog with the feet wide, the hips high and the hands shoulder-width apart.
Bend the elbows and dive the chest forward and low, skimming the floor between the hands.
Keep sweeping forward and press up into upward dog, with the hips just above the floor.
Push the hips back and up to return to downward dog in one smooth motion, then repeat.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195598/calishealth/exercise-demos/0f5588ed-f8f4-4285-92b9-ddb4b8224dc7.mp4',
  3, 8, 0,
  'CUSTOM', 'ACTIVE', 1,
  u.id, 'BODYWEIGHT_ONLY', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'leaderboard.member01@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Chest', 'Shoulders', 'Arms')
WHERE e.code = 'MEM_051';

-- MEM_052: Superman Push-up (PENDING)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_052');
UPDATE exercises SET
  name = 'Superman Push-up',
  type = 'SKILL',
  category = 'REPS',
  difficulty_level = 'Advanced',
  instructions = 'An explosive push-up where the hands and feet leave the floor at the top, so the body flies in one straight line like Superman before landing softly. It trains explosive pushing power and full-body tension.',
  execution_steps = 'Only try this after you have mastered clap push-ups. Start in a high plank with the body in one straight line.
Lower the chest under control to just above the floor, with the elbows about 45 degrees from the body.
Push up explosively so the hands and feet leave the floor and the arms reach forward, body staying straight.
Land softly on the hands first and bend the elbows to absorb the impact. Reset the plank before the next rep.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488345/calishealth/exercise-demos/aefb80bb-5e8f-4c27-813d-24d69797acc3.mp4',
  default_sets = 3,
  default_reps = 5,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'PENDING',
  active = 0,
  created_by = (SELECT id FROM users WHERE email = 'leaderboard.member02@calishealth.com'),
  equipment = 'BODYWEIGHT_ONLY',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_052', 'Superman Push-up', 'SKILL',
  'REPS',
  'Advanced',
  'An explosive push-up where the hands and feet leave the floor at the top, so the body flies in one straight line like Superman before landing softly. It trains explosive pushing power and full-body tension.',
  'Only try this after you have mastered clap push-ups. Start in a high plank with the body in one straight line.
Lower the chest under control to just above the floor, with the elbows about 45 degrees from the body.
Push up explosively so the hands and feet leave the floor and the arms reach forward, body staying straight.
Land softly on the hands first and bend the elbows to absorb the impact. Reset the plank before the next rep.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488345/calishealth/exercise-demos/aefb80bb-5e8f-4c27-813d-24d69797acc3.mp4',
  3, 5, 0,
  'CUSTOM', 'PENDING', 0,
  u.id, 'BODYWEIGHT_ONLY', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'leaderboard.member02@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Chest', 'Arms', 'Core')
WHERE e.code = 'MEM_052';

-- MEM_053: Korean Dip (PENDING)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_053');
UPDATE exercises SET
  name = 'Korean Dip',
  type = 'SKILL',
  category = 'REPS',
  difficulty_level = 'Advanced',
  instructions = 'A dip on a single bar held behind the back, with the body in front of the bar. It stretches the chest and front shoulders far more than a normal dip, so it needs strong shoulders and careful control.',
  execution_steps = 'Set a bar at about hip height. Stand with your back to it, grip it behind you shoulder-width apart and walk the feet forward.
Press up to straight arms with the body in front of the bar and the chest open.
Bend the elbows and lower under control until the upper arms are about parallel to the floor.
Press back up to straight arms. Stop if the front of the shoulders hurts.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195093/calishealth/exercise-demos/3e2da704-ea32-4fe6-84e8-c1653081802c.mp4',
  default_sets = 3,
  default_reps = 5,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'PENDING',
  active = 0,
  created_by = (SELECT id FROM users WHERE email = 'leaderboard.member03@calishealth.com'),
  equipment = 'DIP_BARS',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_053', 'Korean Dip', 'SKILL',
  'REPS',
  'Advanced',
  'A dip on a single bar held behind the back, with the body in front of the bar. It stretches the chest and front shoulders far more than a normal dip, so it needs strong shoulders and careful control.',
  'Set a bar at about hip height. Stand with your back to it, grip it behind you shoulder-width apart and walk the feet forward.
Press up to straight arms with the body in front of the bar and the chest open.
Bend the elbows and lower under control until the upper arms are about parallel to the floor.
Press back up to straight arms. Stop if the front of the shoulders hurts.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195093/calishealth/exercise-demos/3e2da704-ea32-4fe6-84e8-c1653081802c.mp4',
  3, 5, 0,
  'CUSTOM', 'PENDING', 0,
  u.id, 'DIP_BARS', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'leaderboard.member03@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Chest', 'Shoulders', 'Arms')
WHERE e.code = 'MEM_053';

-- MEM_054: Commando Pull-up (ACTIVE)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_054');
UPDATE exercises SET
  name = 'Commando Pull-up',
  type = 'HEALTH',
  category = 'REPS',
  difficulty_level = 'Intermediate',
  instructions = 'A pull-up with the body turned sideways and the hands close together on the bar, one in front of the other, so the head passes to alternate sides of the bar. It trains the back, arms and grip with an uneven load.',
  execution_steps = 'Hang from the bar with the hands close together, one in front of the other, and the body turned side-on to the bar.
Pull the shoulders down and back to start the pull, keeping the core tight.
Pull up until the head passes beside the bar, then lower slowly to a full hang.
Change the side the head passes on each rep so both sides do the same work.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195488/calishealth/exercise-demos/e95cfb27-a0f0-4102-8705-6f9462b8e0e4.mp4',
  default_sets = 3,
  default_reps = 6,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'ACTIVE',
  active = 1,
  created_by = (SELECT id FROM users WHERE email = 'leaderboard.member01@calishealth.com'),
  equipment = 'PULL_UP_BAR',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_054', 'Commando Pull-up', 'HEALTH',
  'REPS',
  'Intermediate',
  'A pull-up with the body turned sideways and the hands close together on the bar, one in front of the other, so the head passes to alternate sides of the bar. It trains the back, arms and grip with an uneven load.',
  'Hang from the bar with the hands close together, one in front of the other, and the body turned side-on to the bar.
Pull the shoulders down and back to start the pull, keeping the core tight.
Pull up until the head passes beside the bar, then lower slowly to a full hang.
Change the side the head passes on each rep so both sides do the same work.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195488/calishealth/exercise-demos/e95cfb27-a0f0-4102-8705-6f9462b8e0e4.mp4',
  3, 6, 0,
  'CUSTOM', 'ACTIVE', 1,
  u.id, 'PULL_UP_BAR', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'leaderboard.member01@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Back', 'Arms', 'Core')
WHERE e.code = 'MEM_054';

-- MEM_055: Typewriter Pull-up (PENDING)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_055');
UPDATE exercises SET
  name = 'Typewriter Pull-up',
  type = 'HEALTH',
  category = 'REPS',
  difficulty_level = 'Advanced',
  instructions = 'A wide-grip pull-up where, at the top, the body slides side to side along the bar like a typewriter while the chin stays above the bar. It builds strong lats and arms and prepares for one-arm pull-ups.',
  execution_steps = 'Hang from the bar with a wide overhand grip and the shoulders engaged.
Pull up until the chin is above the bar.
Keeping the chin above the bar, shift the body toward one hand and let the opposite arm straighten.
Slide across to the other side, then lower to a full hang under control.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194803/calishealth/exercise-demos/3034eec7-2875-4f13-b23b-19c6e8e53420.mp4',
  default_sets = 3,
  default_reps = 4,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'PENDING',
  active = 0,
  created_by = (SELECT id FROM users WHERE email = 'leaderboard.member02@calishealth.com'),
  equipment = 'PULL_UP_BAR',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_055', 'Typewriter Pull-up', 'HEALTH',
  'REPS',
  'Advanced',
  'A wide-grip pull-up where, at the top, the body slides side to side along the bar like a typewriter while the chin stays above the bar. It builds strong lats and arms and prepares for one-arm pull-ups.',
  'Hang from the bar with a wide overhand grip and the shoulders engaged.
Pull up until the chin is above the bar.
Keeping the chin above the bar, shift the body toward one hand and let the opposite arm straighten.
Slide across to the other side, then lower to a full hang under control.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194803/calishealth/exercise-demos/3034eec7-2875-4f13-b23b-19c6e8e53420.mp4',
  3, 4, 0,
  'CUSTOM', 'PENDING', 0,
  u.id, 'PULL_UP_BAR', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'leaderboard.member02@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Back', 'Arms', 'Shoulders')
WHERE e.code = 'MEM_055';

-- MEM_056: Tuck Skin-the-Cat (PENDING)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_056');
UPDATE exercises SET
  name = 'Tuck Skin-the-Cat',
  type = 'HEALTH',
  category = 'REPS',
  difficulty_level = 'Advanced',
  instructions = 'From a hang, tuck the knees and rotate backward through the arms until the body is inverted and then lowered into a German hang, then reverse the move. It builds shoulder mobility and pulling strength.',
  execution_steps = 'Hang from the bar with a firm overhand grip and tuck the knees toward the chest.
Pull the hips up and rotate backward, passing the knees between the arms until the body is inverted.
Lower the legs slowly toward the floor into a German hang, staying inside a comfortable shoulder range.
Reverse the move by pulling the hips back up and rotating out to the starting hang. Use a mat and stop if the shoulders pinch.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488352/calishealth/exercise-demos/66309143-4ee9-40a5-a501-14b108c3a318.mp4',
  default_sets = 3,
  default_reps = 5,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'PENDING',
  active = 0,
  created_by = (SELECT id FROM users WHERE email = 'demo.member@calishealth.com'),
  equipment = 'PULL_UP_BAR',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_056', 'Tuck Skin-the-Cat', 'HEALTH',
  'REPS',
  'Advanced',
  'From a hang, tuck the knees and rotate backward through the arms until the body is inverted and then lowered into a German hang, then reverse the move. It builds shoulder mobility and pulling strength.',
  'Hang from the bar with a firm overhand grip and tuck the knees toward the chest.
Pull the hips up and rotate backward, passing the knees between the arms until the body is inverted.
Lower the legs slowly toward the floor into a German hang, staying inside a comfortable shoulder range.
Reverse the move by pulling the hips back up and rotating out to the starting hang. Use a mat and stop if the shoulders pinch.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488352/calishealth/exercise-demos/66309143-4ee9-40a5-a501-14b108c3a318.mp4',
  3, 5, 0,
  'CUSTOM', 'PENDING', 0,
  u.id, 'PULL_UP_BAR', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'demo.member@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Back', 'Shoulders', 'Core')
WHERE e.code = 'MEM_056';

-- MEM_057: Hanging Windshield Wiper (PENDING)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_057');
UPDATE exercises SET
  name = 'Hanging Windshield Wiper',
  type = 'HEALTH',
  category = 'REPS',
  difficulty_level = 'Advanced',
  instructions = 'Hanging from a bar with the legs raised straight up, rotate the legs from side to side like a windshield wiper. It trains the obliques and deep abs, and it also works the grip.',
  execution_steps = 'Hang from the bar with an overhand grip and lift the straight legs together up toward the bar.
Keep the shoulders level and the arms straight, then rotate the legs toward one side.
Lower the legs to the side as far as you can control without swinging.
Bring the legs back to the centre and rotate to the other side. One rep is both sides.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195354/calishealth/exercise-demos/6327158c-c4f8-4f97-b853-2d68459c00d8.mp4',
  default_sets = 3,
  default_reps = 6,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'PENDING',
  active = 0,
  created_by = (SELECT id FROM users WHERE email = 'demo.member@calishealth.com'),
  equipment = 'PULL_UP_BAR',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_057', 'Hanging Windshield Wiper', 'HEALTH',
  'REPS',
  'Advanced',
  'Hanging from a bar with the legs raised straight up, rotate the legs from side to side like a windshield wiper. It trains the obliques and deep abs, and it also works the grip.',
  'Hang from the bar with an overhand grip and lift the straight legs together up toward the bar.
Keep the shoulders level and the arms straight, then rotate the legs toward one side.
Lower the legs to the side as far as you can control without swinging.
Bring the legs back to the centre and rotate to the other side. One rep is both sides.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195354/calishealth/exercise-demos/6327158c-c4f8-4f97-b853-2d68459c00d8.mp4',
  3, 6, 0,
  'CUSTOM', 'PENDING', 0,
  u.id, 'PULL_UP_BAR', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'demo.member@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Core', 'Arms', 'Back')
WHERE e.code = 'MEM_057';

-- MEM_058: Reverse Nordic (ACTIVE)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_058');
UPDATE exercises SET
  name = 'Reverse Nordic',
  type = 'HEALTH',
  category = 'REPS',
  difficulty_level = 'Intermediate',
  instructions = 'Kneeling with the body in a straight line from knees to head, lean back slowly to stretch and strengthen the quadriceps and hip flexors. A good move for knee strength and thigh control.',
  execution_steps = 'Kneel on a soft mat with the knees hip-width apart and the body upright, arms crossed or held forward.
Squeeze the glutes and lean back slowly, keeping a straight line from the knees to the head.
Go back only as far as you can control, without arching the lower back.
Use the thighs to pull the body back to upright, then repeat.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195753/calishealth/exercise-demos/804ea489-862b-4d1d-b90c-f7bb095d594f.mp4',
  default_sets = 3,
  default_reps = 8,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'ACTIVE',
  active = 1,
  created_by = (SELECT id FROM users WHERE email = 'leaderboard.member02@calishealth.com'),
  equipment = 'BODYWEIGHT_ONLY',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_058', 'Reverse Nordic', 'HEALTH',
  'REPS',
  'Intermediate',
  'Kneeling with the body in a straight line from knees to head, lean back slowly to stretch and strengthen the quadriceps and hip flexors. A good move for knee strength and thigh control.',
  'Kneel on a soft mat with the knees hip-width apart and the body upright, arms crossed or held forward.
Squeeze the glutes and lean back slowly, keeping a straight line from the knees to the head.
Go back only as far as you can control, without arching the lower back.
Use the thighs to pull the body back to upright, then repeat.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797195753/calishealth/exercise-demos/804ea489-862b-4d1d-b90c-f7bb095d594f.mp4',
  3, 8, 0,
  'CUSTOM', 'ACTIVE', 1,
  u.id, 'BODYWEIGHT_ONLY', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'leaderboard.member02@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Legs', 'Core')
WHERE e.code = 'MEM_058';

-- MEM_059: Shrimp Squat (ACTIVE)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_059');
UPDATE exercises SET
  name = 'Shrimp Squat',
  type = 'HEALTH',
  category = 'REPS',
  difficulty_level = 'Advanced',
  instructions = 'A single-leg squat where the rear foot is held behind with the same-side hand while the knee lowers to touch the floor. It builds quad strength, balance and ankle mobility.',
  execution_steps = 'Stand on one leg, bend the other knee and hold that foot behind you with the same-side hand.
Lower slowly, leaning the torso forward a little, until the rear knee lightly touches the floor behind the standing heel.
Keep the standing foot flat and the knee tracking over the toes.
Push through the standing leg to rise, then switch legs.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488361/calishealth/exercise-demos/2efb4625-db9f-4c23-901e-e30837e4e007.mp4',
  default_sets = 3,
  default_reps = 5,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'ACTIVE',
  active = 1,
  created_by = (SELECT id FROM users WHERE email = 'leaderboard.member03@calishealth.com'),
  equipment = 'BODYWEIGHT_ONLY',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_059', 'Shrimp Squat', 'HEALTH',
  'REPS',
  'Advanced',
  'A single-leg squat where the rear foot is held behind with the same-side hand while the knee lowers to touch the floor. It builds quad strength, balance and ankle mobility.',
  'Stand on one leg, bend the other knee and hold that foot behind you with the same-side hand.
Lower slowly, leaning the torso forward a little, until the rear knee lightly touches the floor behind the standing heel.
Keep the standing foot flat and the knee tracking over the toes.
Push through the standing leg to rise, then switch legs.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488361/calishealth/exercise-demos/2efb4625-db9f-4c23-901e-e30837e4e007.mp4',
  3, 5, 0,
  'CUSTOM', 'ACTIVE', 1,
  u.id, 'BODYWEIGHT_ONLY', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'leaderboard.member03@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Legs', 'Core')
WHERE e.code = 'MEM_059';

-- MEM_060: Dragon Squat (ACTIVE)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_060');
UPDATE exercises SET
  name = 'Dragon Squat',
  type = 'HEALTH',
  category = 'REPS',
  difficulty_level = 'Advanced',
  instructions = 'A deep single-leg squat in which the free leg crosses behind the working leg and the torso rotates as you lower, with a hand touching the floor for balance. It builds leg strength, hip mobility and balance.',
  execution_steps = 'Stand tall and shift the weight onto the right leg.
Start sitting back and down, crossing the left leg behind the right one.
Rotate the torso and place the left hand on the floor for balance while the left leg stretches out behind.
Press through the right leg to rise back to standing, then repeat on the other side.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488366/calishealth/exercise-demos/e152792a-8bbb-459a-9bc1-b3cf413d85d5.mp4',
  default_sets = 3,
  default_reps = 5,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'ACTIVE',
  active = 1,
  created_by = (SELECT id FROM users WHERE email = 'leaderboard.member01@calishealth.com'),
  equipment = 'BODYWEIGHT_ONLY',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_060', 'Dragon Squat', 'HEALTH',
  'REPS',
  'Advanced',
  'A deep single-leg squat in which the free leg crosses behind the working leg and the torso rotates as you lower, with a hand touching the floor for balance. It builds leg strength, hip mobility and balance.',
  'Stand tall and shift the weight onto the right leg.
Start sitting back and down, crossing the left leg behind the right one.
Rotate the torso and place the left hand on the floor for balance while the left leg stretches out behind.
Press through the right leg to rise back to standing, then repeat on the other side.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488366/calishealth/exercise-demos/e152792a-8bbb-459a-9bc1-b3cf413d85d5.mp4',
  3, 5, 0,
  'CUSTOM', 'ACTIVE', 1,
  u.id, 'BODYWEIGHT_ONLY', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'leaderboard.member01@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Legs', 'Core')
WHERE e.code = 'MEM_060';

-- MEM_061: Sissy Squat (ACTIVE)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_061');
UPDATE exercises SET
  name = 'Sissy Squat',
  type = 'HEALTH',
  category = 'REPS',
  difficulty_level = 'Intermediate',
  instructions = 'A squat that leans back with the knees travelling far forward over the toes and the heels raised, to load the quadriceps strongly. Hold a wall or post for balance.',
  execution_steps = 'Stand with the feet hip-width apart, holding a wall or post with one hand for balance.
Rise onto the balls of the feet and push the knees forward while the torso leans back.
Lower until the knees are deeply bent, keeping a straight line from the knees to the head.
Press back up and repeat. Stop if the knees hurt.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194631/calishealth/exercise-demos/920ff46b-388a-4703-af89-cfc6af1ecb17.mp4',
  default_sets = 3,
  default_reps = 8,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'ACTIVE',
  active = 1,
  created_by = (SELECT id FROM users WHERE email = 'leaderboard.member02@calishealth.com'),
  equipment = 'BODYWEIGHT_ONLY',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_061', 'Sissy Squat', 'HEALTH',
  'REPS',
  'Intermediate',
  'A squat that leans back with the knees travelling far forward over the toes and the heels raised, to load the quadriceps strongly. Hold a wall or post for balance.',
  'Stand with the feet hip-width apart, holding a wall or post with one hand for balance.
Rise onto the balls of the feet and push the knees forward while the torso leans back.
Lower until the knees are deeply bent, keeping a straight line from the knees to the head.
Press back up and repeat. Stop if the knees hurt.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194631/calishealth/exercise-demos/920ff46b-388a-4703-af89-cfc6af1ecb17.mp4',
  3, 8, 0,
  'CUSTOM', 'ACTIVE', 1,
  u.id, 'BODYWEIGHT_ONLY', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'leaderboard.member02@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Legs', 'Core')
WHERE e.code = 'MEM_061';

-- MEM_062: Shiko (ACTIVE)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_062');
UPDATE exercises SET
  name = 'Shiko',
  type = 'HEALTH',
  category = 'REPS',
  difficulty_level = 'Beginner',
  instructions = 'A sumo-style move: from a wide squat, shift the weight onto one leg, lift the other leg high to the side, then stomp it down. It builds hip mobility, balance and leg strength.',
  execution_steps = 'Stand with the feet wider than the shoulders, toes turned out, and sit into a half squat.
Shift the weight onto one leg while keeping the back straight.
Raise the other leg out to the side as high as you can control while staying balanced.
Place the foot down firmly, return to the centre and alternate sides.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488379/calishealth/exercise-demos/00ff4f95-0d0f-4f0a-af11-6c6cb6c9fdbd.mp4',
  default_sets = 3,
  default_reps = 10,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'ACTIVE',
  active = 1,
  created_by = (SELECT id FROM users WHERE email = 'demo.member@calishealth.com'),
  equipment = 'BODYWEIGHT_ONLY',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_062', 'Shiko', 'HEALTH',
  'REPS',
  'Beginner',
  'A sumo-style move: from a wide squat, shift the weight onto one leg, lift the other leg high to the side, then stomp it down. It builds hip mobility, balance and leg strength.',
  'Stand with the feet wider than the shoulders, toes turned out, and sit into a half squat.
Shift the weight onto one leg while keeping the back straight.
Raise the other leg out to the side as high as you can control while staying balanced.
Place the foot down firmly, return to the centre and alternate sides.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488379/calishealth/exercise-demos/00ff4f95-0d0f-4f0a-af11-6c6cb6c9fdbd.mp4',
  3, 10, 0,
  'CUSTOM', 'ACTIVE', 1,
  u.id, 'BODYWEIGHT_ONLY', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'demo.member@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Legs', 'Core')
WHERE e.code = 'MEM_062';

-- MEM_063: Duck Walk (ACTIVE)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_063');
UPDATE exercises SET
  name = 'Duck Walk',
  type = 'HEALTH',
  category = 'HOLD',
  difficulty_level = 'Beginner',
  instructions = 'Walking forward in a deep squat with the chest up and the hands on the hips or behind the head. It burns the quads and glutes and improves ankle and hip mobility.',
  execution_steps = 'Squat down as low as is comfortable with the feet slightly turned out and the chest up.
Keep the hips low and take small steps forward.
Keep the knees in line with the toes and the back straight.
Walk for the set time, then stand up slowly.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194530/calishealth/exercise-demos/16db9d01-ffae-4fb3-b1d1-a3a3d5d4e7b7.mp4',
  default_sets = 1,
  default_reps = NULL,
  duration = 30,
  source = 'CUSTOM',
  moderation_status = 'ACTIVE',
  active = 1,
  created_by = (SELECT id FROM users WHERE email = 'leaderboard.member01@calishealth.com'),
  equipment = 'BODYWEIGHT_ONLY',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_063', 'Duck Walk', 'HEALTH',
  'HOLD',
  'Beginner',
  'Walking forward in a deep squat with the chest up and the hands on the hips or behind the head. It burns the quads and glutes and improves ankle and hip mobility.',
  'Squat down as low as is comfortable with the feet slightly turned out and the chest up.
Keep the hips low and take small steps forward.
Keep the knees in line with the toes and the back straight.
Walk for the set time, then stand up slowly.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797194530/calishealth/exercise-demos/16db9d01-ffae-4fb3-b1d1-a3a3d5d4e7b7.mp4',
  1, NULL, 30,
  'CUSTOM', 'ACTIVE', 1,
  u.id, 'BODYWEIGHT_ONLY', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'leaderboard.member01@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Legs', 'Core')
WHERE e.code = 'MEM_063';

-- MEM_064: Kip-up (PENDING)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_064');
UPDATE exercises SET
  name = 'Kip-up',
  type = 'HEALTH',
  category = 'REPS',
  difficulty_level = 'Advanced',
  instructions = 'A dynamic move from lying on the back to standing in one motion: roll the legs overhead, then snap the hips forward and land on the feet in a squat. It trains explosive power, core strength and coordination.',
  execution_steps = 'Lie on a soft mat, roll the knees toward the chest and place the hands by the head with the fingers pointing toward the feet.
Roll back so the hips and legs pass over the head, then kick the legs up and forward.
Snap the hips forward and press through the hands at the same moment.
Land with both feet under you in a squat, then stand up. Practise the roll slowly first.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488385/calishealth/exercise-demos/12f31570-8644-43a8-a8dc-8cb48138b961.mp4',
  default_sets = 3,
  default_reps = 5,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'PENDING',
  active = 0,
  created_by = (SELECT id FROM users WHERE email = 'demo.member@calishealth.com'),
  equipment = 'BODYWEIGHT_ONLY',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_064', 'Kip-up', 'HEALTH',
  'REPS',
  'Advanced',
  'A dynamic move from lying on the back to standing in one motion: roll the legs overhead, then snap the hips forward and land on the feet in a squat. It trains explosive power, core strength and coordination.',
  'Lie on a soft mat, roll the knees toward the chest and place the hands by the head with the fingers pointing toward the feet.
Roll back so the hips and legs pass over the head, then kick the legs up and forward.
Snap the hips forward and press through the hands at the same moment.
Land with both feet under you in a squat, then stand up. Practise the roll slowly first.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488385/calishealth/exercise-demos/12f31570-8644-43a8-a8dc-8cb48138b961.mp4',
  3, 5, 0,
  'CUSTOM', 'PENDING', 0,
  u.id, 'BODYWEIGHT_ONLY', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'demo.member@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Core', 'Legs', 'Arms')
WHERE e.code = 'MEM_064';

-- MEM_065: Squat to Forward Roll (ACTIVE)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_065');
UPDATE exercises SET
  name = 'Squat to Forward Roll',
  type = 'HEALTH',
  category = 'REPS',
  difficulty_level = 'Intermediate',
  instructions = 'A squat that flows into a forward roll across the rounded upper back, then back up to a squat. It trains body control and mobility and prepares for tumbling.',
  execution_steps = 'Squat low on a mat with the hands on the floor in front of the feet.
Tuck the chin and push the hips up and over, rolling along the rounded upper back and never onto the neck.
Keep the knees tucked and the body round as you roll.
Use the momentum to return to the squat and stand up.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488389/calishealth/exercise-demos/919f12db-090f-4563-a279-f86162b7c96b.mp4',
  default_sets = 3,
  default_reps = 5,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'ACTIVE',
  active = 1,
  created_by = (SELECT id FROM users WHERE email = 'leaderboard.member03@calishealth.com'),
  equipment = 'BODYWEIGHT_ONLY',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_065', 'Squat to Forward Roll', 'HEALTH',
  'REPS',
  'Intermediate',
  'A squat that flows into a forward roll across the rounded upper back, then back up to a squat. It trains body control and mobility and prepares for tumbling.',
  'Squat low on a mat with the hands on the floor in front of the feet.
Tuck the chin and push the hips up and over, rolling along the rounded upper back and never onto the neck.
Keep the knees tucked and the body round as you roll.
Use the momentum to return to the squat and stand up.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488389/calishealth/exercise-demos/919f12db-090f-4563-a279-f86162b7c96b.mp4',
  3, 5, 0,
  'CUSTOM', 'ACTIVE', 1,
  u.id, 'BODYWEIGHT_ONLY', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'leaderboard.member03@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Core', 'Legs', 'Back')
WHERE e.code = 'MEM_065';

-- MEM_066: Cartwheel (ACTIVE)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_066');
UPDATE exercises SET
  name = 'Cartwheel',
  type = 'HEALTH',
  category = 'REPS',
  difficulty_level = 'Intermediate',
  instructions = 'A sideways rotation over the hands in a straight line, with the arms and legs extended like a wheel. It trains coordination, shoulder strength and spatial awareness.',
  execution_steps = 'Stand sideways on an open, soft surface with the arms up and step into a lunge.
Reach the first hand to the floor along a line and kick the back leg up.
Place the second hand and let the legs pass over in a wide straddle with straight arms.
Land one foot at a time into a lunge and stand tall.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488394/calishealth/exercise-demos/015935f2-c496-4358-a90f-5eb7dd6adfa9.mp4',
  default_sets = 3,
  default_reps = 4,
  duration = 0,
  source = 'CUSTOM',
  moderation_status = 'ACTIVE',
  active = 1,
  created_by = (SELECT id FROM users WHERE email = 'demo.member@calishealth.com'),
  equipment = 'BODYWEIGHT_ONLY',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_066', 'Cartwheel', 'HEALTH',
  'REPS',
  'Intermediate',
  'A sideways rotation over the hands in a straight line, with the arms and legs extended like a wheel. It trains coordination, shoulder strength and spatial awareness.',
  'Stand sideways on an open, soft surface with the arms up and step into a lunge.
Reach the first hand to the floor along a line and kick the back leg up.
Place the second hand and let the legs pass over in a wide straddle with straight arms.
Land one foot at a time into a lunge and stand tall.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488394/calishealth/exercise-demos/015935f2-c496-4358-a90f-5eb7dd6adfa9.mp4',
  3, 4, 0,
  'CUSTOM', 'ACTIVE', 1,
  u.id, 'BODYWEIGHT_ONLY', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'demo.member@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Shoulders', 'Core', 'Arms')
WHERE e.code = 'MEM_066';

-- MEM_067: Candle Pose (ACTIVE)
SET @ex_id := (SELECT id FROM exercises WHERE code = 'MEM_067');
UPDATE exercises SET
  name = 'Candle Pose',
  type = 'HEALTH',
  category = 'HOLD',
  difficulty_level = 'Beginner',
  instructions = 'A supported shoulder stand: lie on the back, lift the legs and hips overhead and support the lower back with the hands, with the legs vertical. It builds core and shoulder control and gives the legs a gentle rest.',
  execution_steps = 'Lie on the back on a mat with the arms by the sides and the legs together.
Lift the legs overhead and roll the hips up, placing the hands on the lower back.
Straighten the legs toward the ceiling so the body forms one line over the shoulders.
Hold and breathe, keeping the weight on the shoulders, not the neck. Roll down slowly. Avoid with neck injuries.',
  video_url = 'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488399/calishealth/exercise-demos/467643e4-6744-4298-9a0e-53fd93b33c9f.mp4',
  default_sets = 1,
  default_reps = NULL,
  duration = 30,
  source = 'CUSTOM',
  moderation_status = 'ACTIVE',
  active = 1,
  created_by = (SELECT id FROM users WHERE email = 'demo.member@calishealth.com'),
  equipment = 'BODYWEIGHT_ONLY',
  updated_at = NOW(6)
WHERE id = @ex_id;
INSERT INTO exercises (
  code, name, type, category, difficulty_level, instructions, execution_steps,
  video_url, default_sets, default_reps, duration, source, moderation_status, active,
  created_by, equipment, created_at, updated_at, share_with_community, has_reference
)
SELECT
  'MEM_067', 'Candle Pose', 'HEALTH',
  'HOLD',
  'Beginner',
  'A supported shoulder stand: lie on the back, lift the legs and hips overhead and support the lower back with the hands, with the legs vertical. It builds core and shoulder control and gives the legs a gentle rest.',
  'Lie on the back on a mat with the arms by the sides and the legs together.
Lift the legs overhead and roll the hips up, placing the hands on the lower back.
Straighten the legs toward the ceiling so the body forms one line over the shoulders.
Hold and breathe, keeping the weight on the shoulders, not the neck. Roll down slowly. Avoid with neck injuries.',
  'https://res.cloudinary.com/u9vojlr2/video/upload/v1797488399/calishealth/exercise-demos/467643e4-6744-4298-9a0e-53fd93b33c9f.mp4',
  1, NULL, 30,
  'CUSTOM', 'ACTIVE', 1,
  u.id, 'BODYWEIGHT_ONLY', NOW(6), NOW(6), 0, 0
FROM users u
WHERE u.email = 'demo.member@calishealth.com' AND @ex_id IS NULL
LIMIT 1;
DELETE FROM exercise_muscle_groups WHERE exercise_id = @ex_id;
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM exercises e
JOIN muscle_groups mg ON mg.name IN ('Core', 'Back', 'Shoulders')
WHERE e.code = 'MEM_067';

-- ============================================================
-- 4. Kiem tra nhanh sau khi chay
-- ============================================================
SELECT code, name, moderation_status, active, created_by
FROM exercises
WHERE code = 'MEM_011' OR code IN ('MEM_014', 'MEM_015', 'MEM_016', 'MEM_021', 'MEM_022', 'MEM_023', 'MEM_025', 'MEM_036', 'MEM_046', 'MEM_047') OR code BETWEEN 'MEM_051' AND 'MEM_067'
ORDER BY code;
