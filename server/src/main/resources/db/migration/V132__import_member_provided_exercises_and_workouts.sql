-- =============================================================================
-- V132 - IMPORT 87 BAI TAP MEMBER-PROVIDED + 45 WORKOUT
--
-- NGUON: D:\new_data\Member
--   Du lieu 90 bai tap member-provided (EN-VI) - Full (1-90).docx
--   45_workout_tu_90_bai_member_provided_full.docx
--
-- QUY TAC
--   * Bo 3 bai khong nhap duoc:
--       #30 Straddle Forward Fold Hold  (khong co video demo)
--       #53 Thoracic Extension Roll on Foam (can FOAM_ROLLER)
--       #86 Barbell Bent-Over Row     (can BARBELL)
--     => 90 - 3 = 87 bai.
--   * Dung cu: GIU 8 ma cua he thong, khong them ma moi, khong sua schema.
--       BAR -> PULL_UP_BAR, BAND -> RESISTANCE_BAND, DUMBBELL -> DUMBBELLS,
--       PARALLEL_BARS -> DIP_BARS, WALL -> BODYWEIGHT_ONLY, PLYO_BOX -> BODYWEIGHT_ONLY.
--   * Tat ca bai ACTIVE ngay, khong qua PENDING (moderation_status = 'ACTIVE').
--   * So hiep cua bai HOLD lay tu chinh file workout (da doi chieu khop 100%).
--   * Tieu de song ngu: name = EN, name_vi = VI. Mo ta / huong dan giu NGUYEN
--     van ban cua member (EN vao cot goc, VI vao cot _vi), khong dich lai.
--   * Chu so huu: chia deu cho member04 / member05 / member06 (xoay vong).
--   * Idempotent: moi lenh deu kiem tra NOT EXISTS theo `code`.
-- =============================================================================

-- ----------------------------------------------------------------
-- 1) 87 BAI TAP (MPV_001..MPV_087)
-- ----------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS seed_member_exercises_v132;
CREATE TEMPORARY TABLE seed_member_exercises_v132 (
    code                VARCHAR(30)  NOT NULL,
    name                VARCHAR(150) NOT NULL,
    name_vi             VARCHAR(150),
    type                VARCHAR(40)  NOT NULL,
    category            VARCHAR(80)  NOT NULL,
    difficulty_level    VARCHAR(40)  NOT NULL,
    instructions        TEXT,
    instructions_vi     TEXT,
    execution_steps     TEXT,
    execution_steps_vi  TEXT,
    default_sets        INT NOT NULL,
    default_reps        INT NOT NULL,
    duration            INT NOT NULL,
    equipment           VARCHAR(60),
    movement_group      VARCHAR(20),
    owner_email         VARCHAR(190) NOT NULL,
    PRIMARY KEY (code)
) ENGINE=InnoDB;

INSERT INTO seed_member_exercises_v132
    (code, name, name_vi, type, category, difficulty_level, instructions, instructions_vi,
     execution_steps, execution_steps_vi, default_sets, default_reps, duration, equipment,
     movement_group, owner_email)
VALUES
('MPV_001','Knuckle Push-up','Chống đẩy nắm đấm','HEALTH','REPS','Beginner','A push-up on the knuckles that keeps the wrist straight and loads the forearm. Fists under the shoulders, body in one line.','Chống đẩy trên nắm đấm giúp cổ tay thẳng hàng và tăng tải cho cẳng tay. Nắm đấm dưới vai, thân người giữ một đường thẳng.','Kneel and place both fists on the floor with the knuckles down and the hands under the shoulders.
Step the feet back into a high plank with the body in a straight line from head to heels.
Brace the core and lower the chest by bending the elbows to about 45 degrees from the torso.
Press through the knuckles to return to the top, keeping the wrists straight and not bent back.','Quỳ xuống, đặt hai nắm đấm trên sàn, khớp ngón tay hướng xuống, tay dưới vai.
Bước chân ra sau thành plank cao, thân người thẳng từ đầu đến gót chân.
Siết cơ bụng và hạ ngực bằng cách gập khuỷu khoảng 45 độ so với thân.
Ấn qua nắm đấm để trở lên, giữ cổ tay thẳng, không ngửa ra sau.',3,8,0,'BODYWEIGHT_ONLY','PUSH','leaderboard.member04@calishealth.com'),
('MPV_002','Fingertip Push-up','Chống đẩy đầu ngón tay','HEALTH','REPS','Intermediate','A push-up on the fingertips that builds finger, hand and forearm strength while still loading the chest and triceps.','Chống đẩy trên đầu ngón tay, rèn sức mạnh ngón tay, bàn tay và cẳng tay trong khi vẫn tải lên ngực và tay sau.','Set the hands under the shoulders and spread the fingers wide.
Press the fingertips into the floor and keep the fingers nearly straight.
Lower the chest with the elbows about 45 degrees from the torso.
Press up evenly; stop if the fingers bend back sharply.','Đặt tay dưới vai và xoè các ngón thật rộng.
Ấn đầu ngón tay xuống sàn, giữ ngón gần như thẳng.
Hạ ngực, khuỷu khoảng 45 độ so với thân.
Đẩy đều lên; dừng lại nếu ngón tay bị bẻ ngửa mạnh.',3,6,0,'BODYWEIGHT_ONLY','PUSH','leaderboard.member05@calishealth.com'),
('MPV_003','Tiger Bend Push-up','Chống đẩy gập khuỷu','HEALTH','REPS','Advanced','From a forearm plank, press the palms down and straighten the elbows to rise into a push-up, then lower back onto the forearms.','Từ plank trên cẳng tay, ấn lòng bàn tay và duỗi khuỷu để nâng lên như chống đẩy, rồi hạ về cẳng tay.','Start in a forearm plank with the elbows under the shoulders.
Plant the palms and press the elbows straight to lift the chest.
Keep the hips level and the ribs down.
Lower slowly back onto the forearms.','Bắt đầu ở plank trên cẳng tay, khuỷu dưới vai.
Đặt lòng bàn tay xuống và duỗi khuỷu để nâng ngực.
Giữ hông ngang và xương sườn hạ xuống.
Hạ chậm trở lại trên cẳng tay.',3,5,0,'BODYWEIGHT_ONLY','PUSH','leaderboard.member06@calishealth.com'),
('MPV_004','Elbow Lever','Giữ thăng bằng trên khuỷu','HEALTH','HOLD','Intermediate','A balance hold on the elbows with the body horizontal and the feet off the floor. It builds core tension, wrist strength and shoulder control.','Giữ thăng bằng trên khuỷu với thân ngang và chân rời sàn. Bài này rèn căng cơ lõi, sức cổ tay và kiểm soát vai.','Place the hands together and tuck the elbows under the belly.
Lean forward until the elbows press into the lower abs.
Lift the legs with the hips level and the head up.
Hold while breathing, then lower the feet.','Đặt hai tay sát nhau và ép khuỷu xuống dưới bụng.
Nghiêng người về trước cho đến khi khuỷu ấn vào bụng dưới.
Nâng chân lên, giữ hông ngang và đầu ngẩng.
Giữ và thở đều, rồi hạ chân xuống.',1,0,15,'BODYWEIGHT_ONLY','CORE','leaderboard.member04@calishealth.com'),
('MPV_005','Tuck L-Sit on Parallettes','Giữ L-sit co chân trên xà kép','HEALTH','HOLD','Intermediate','A tucked L-sit on parallettes: knees to the chest while the arms support the body. It is the first step toward the full L-sit.','L-sit co chân trên xà kép nhỏ: gối về sát ngực trong khi tay chống đỡ cơ thể. Đây là bước đầu tiên để lên L-sit đầy đủ.','Grip the parallettes with straight arms and shoulders down.
Pull the knees toward the chest and lift the hips.
Keep the chest tall and push the floor away.
Hold while breathing, then lower slowly.','Nắm xà kép, tay thẳng, vai hạ xuống.
Kéo gối về sát ngực và nâng hông lên.
Giữ ngực cao và ấn mạnh xuống xà.
Giữ và thở đều, rồi hạ xuống chậm.',1,0,20,'DIP_BARS','CORE','leaderboard.member05@calishealth.com'),
('MPV_006','Tuck Planche','Giữ planche co chân','HEALTH','HOLD','Advanced','A tucked planche hold: knees to the chest, shoulders leaning forward past the wrists, hips lifted until the feet leave the ground.','Giữ planche co chân: gối sát ngực, vai nghiêng về trước qua cổ tay, hông nâng đến khi chân rời sàn.','Start on the floor with the arms straight and the elbows locked.
Lean the shoulders forward past the wrists.
Pull the knees to the chest and lift the hips until the feet clear the floor.
Hold while breathing and keep the elbows locked.','Bắt đầu trên sàn, tay thẳng và khoá khuỷu.
Nghiêng vai về trước qua cổ tay.
Kéo gối sát ngực và nâng hông cho đến khi chân rời sàn.
Giữ và thở đều, luôn khoá khuỷu.',1,0,10,'BODYWEIGHT_ONLY','PUSH','leaderboard.member06@calishealth.com'),
('MPV_007','Tripod Headstand Hold','Giữ trồng chuối đầu (tripod)','HEALTH','HOLD','Beginner','A supported headstand on the head and both hands with the knees tucked on the upper arms. It teaches inversion balance safely.','Trồng chuối có điểm tựa trên đầu và hai tay, gối co trên cánh tay. Bài này dạy giữ thăng bằng khi lộn ngược một cách an toàn.','Kneel and place the head and both hands in a triangle on the floor.
Lift the hips and walk the knees onto the upper arms.
Slowly lift the hips over the shoulders.
Hold while breathing and come down one leg at a time.','Quỳ, đặt đầu và hai tay thành hình tam giác trên sàn.
Nâng hông và bước gối lên cánh tay trên.
Từ từ nâng hông qua vai.
Giữ và thở, rồi hạ từng chân xuống.',1,0,20,'BODYWEIGHT_ONLY','CORE','leaderboard.member04@calishealth.com'),
('MPV_008','Forearm Stand Hold','Giữ trồng chuối trên cẳng tay','HEALTH','HOLD','Advanced','A balance hold upside down on the forearms with the shoulders stacked over the elbows. It builds shoulder stability and body control.','Giữ thăng bằng lộn ngược trên cẳng tay, vai xếp thẳng trên khuỷu. Bài rèn sự ổn định vai và kiểm soát cơ thể.','Start in a dolphin pose with the forearms parallel.
Walk the feet in and kick one leg up.
Stack the hips over the shoulders and press the elbows into the floor.
Hold, then lower with control.','Bắt đầu ở tư thế dolphin, hai cẳng tay song song.
Bước chân vào gần và đá một chân lên.
Xếp hông trên vai và ấn khuỷu xuống sàn.
Giữ rồi hạ xuống có kiểm soát.',1,0,15,'BODYWEIGHT_ONLY','CORE','leaderboard.member05@calishealth.com'),
('MPV_009','Straddle L-Sit Hold','Giữ L-sit dang chân','HEALTH','HOLD','Advanced','An L-sit with the legs spread wide, shifting the load to the hips and inner thighs while the arms stay locked.','L-sit với chân dang rộng, dồn tải sang hông và mặt trong đùi trong khi tay vẫn khoá thẳng.','Sit with the hands beside the hips and press down.
Lift the hips and spread the legs wide.
Keep the arms straight and the chest tall.
Hold while breathing, then lower slowly.','Ngồi, hai tay đặt cạnh hông và ấn xuống.
Nâng hông và dang chân rộng.
Giữ tay thẳng và ngực cao.
Giữ và thở đều, rồi hạ chậm.',1,0,20,'BODYWEIGHT_ONLY','CORE','leaderboard.member06@calishealth.com'),
('MPV_010','V-Sit Hold','Giữ V-sit','HEALTH','HOLD','Advanced','Lift the legs above hip height and lean slightly back so the torso and legs form a V while the hands press the floor.','Nâng chân cao hơn hông và ngả nhẹ ra sau để thân và chân tạo chữ V trong khi tay ấn xuống sàn.','Start in an L-sit with straight arms.
Tilt the pelvis back and lift the legs above hip height.
Lean the torso slightly back to balance.
Hold with the chest open, then lower.','Bắt đầu ở L-sit với tay thẳng.
Nghiêng khung chậu ra sau và nâng chân cao hơn hông.
Ngả thân nhẹ ra sau để thăng bằng.
Giữ với ngực mở, rồi hạ xuống.',1,0,15,'BODYWEIGHT_ONLY','CORE','leaderboard.member04@calishealth.com'),
('MPV_011','Planche Push-up','Chống đẩy planche','HEALTH','REPS','Advanced','A tucked planche push-up: from a tucked planche with locked elbows, bend the arms to lower the body, then press back up while keeping the hips high.','Chống đẩy planche co chân: từ planche co chân với khuỷu khoá, gập tay hạ thân xuống rồi ấn trở lên trong khi giữ hông cao.','Start in a tucked planche on the floor with straight arms and the shoulders leaning past the wrists.
Brace the core and keep the hips lifted.
Bend the elbows to lower the chest forward and down.
Press back to the tucked planche without dropping the hips.','Bắt đầu ở planche co chân trên sàn, tay thẳng, vai nghiêng qua cổ tay.
Siết cơ bụng và giữ hông nâng cao.
Gập khuỷu để hạ ngực về trước xuống dưới.
Ấn trở lại planche co chân mà không hạ hông.',3,4,0,'BODYWEIGHT_ONLY','PUSH','leaderboard.member05@calishealth.com'),
('MPV_012','Handstand Push Up Negatives','Chống đẩy trồng chuối (pha hạ)','HEALTH','REPS','Advanced','The lowering phase of a wall handstand push-up: lower from the handstand until the head lightly touches the floor, then come down.','Pha hạ của chống đẩy trồng chuối dựa tường: hạ từ trồng chuối đến khi đầu chạm nhẹ sàn rồi đưa người xuống.','Kick up to a wall handstand with the heels on the wall.
Keep the elbows tucked and lower slowly.
Touch the head lightly and control the descent.
Come down and reset.','Đá lên trồng chuối dựa tường, gót chạm tường.
Giữ khuỷu khép và hạ chậm.
Chạm đầu nhẹ và kiểm soát đà hạ.
Xuống và đặt lại tư thế.',3,3,0,'BODYWEIGHT_ONLY','PUSH','leaderboard.member06@calishealth.com'),
('MPV_013','Close-Grip Push-up','Chống đẩy hẹp','HEALTH','REPS','Beginner','A push-up with the hands close together under the chest, which increases the load on the triceps.','Chống đẩy với hai tay sát nhau dưới ngực, tăng tải cho cơ tay sau.','Set the hands under the chest with the thumbs nearly touching.
Keep the body in one straight line.
Lower with the elbows close to the ribs.
Press up to straight arms.','Đặt tay dưới ngực, hai ngón cái gần chạm nhau.
Giữ thân người một đường thẳng.
Hạ xuống với khuỷu sát sườn.
Đẩy lên đến khi tay thẳng.',3,10,0,'BODYWEIGHT_ONLY','PUSH','leaderboard.member04@calishealth.com'),
('MPV_014','Spiderman Push-up','Chống đẩy Spider-Man','HEALTH','REPS','Intermediate','A push-up where the knee drives to the elbow on the way down, adding hip flexion and obliques to the press.','Chống đẩy mà đầu gối đưa về phía khuỷu khi hạ xuống, thêm gập hông và cơ bụng chéo vào động tác đẩy.','Start in a high plank.
Lower and bring the right knee toward the right elbow.
Press back up while returning the foot.
Alternate sides each rep.','Bắt đầu ở plank cao.
Hạ xuống và đưa gối phải về khuỷu phải.
Đẩy lên và trả chân về.
Đổi bên mỗi lần.',3,8,0,'BODYWEIGHT_ONLY','PUSH','leaderboard.member05@calishealth.com'),
('MPV_015','Dive Bomber Push-up','Chống đẩy lao ngực (dive bomber)','HEALTH','REPS','Intermediate','A flowing push-up from an upward dog into a downward dog, moving the chest in an arc and training the shoulders through a long range.','Chống đẩy liên hoàn từ tư thế rắn hổ mang sang chó cúi đầu, đưa ngực theo vòng cung và rèn vai qua biên độ dài.','Start with the hips high like an inverted V.
Dive the chest forward and down with the elbows to the ribs.
Sweep into an upward extension with the hips low.
Push the hips back up to start again.','Bắt đầu với hông cao như chữ V ngược.
Lao ngực về trước xuống dưới, khuỷu sát sườn.
Chuyển sang tư thế ưỡn ngực, hông thấp.
Đẩy hông trở lại lên để lặp lại.',3,8,0,'BODYWEIGHT_ONLY','PUSH','leaderboard.member06@calishealth.com'),
('MPV_016','Wrist Push-up','Chống đẩy cổ tay','HEALTH','REPS','Beginner','A small-range push-up on the backs of the hands or knuckles that strengthens the wrists for handstands and planche work.','Chống đẩy biên độ nhỏ trên mu bàn tay hoặc nắm đấm, giúp cổ tay khoẻ hơn cho trồng chuối và planche.','Kneel and set the hands on the floor with the fingers forward.
Rock forward so the wrists bear some weight.
Bend and straighten the elbows slightly in a small range.
Move slowly and stop if the wrist pinches.','Quỳ và đặt tay trên sàn, các ngón hướng về trước.
Đưa người về trước để cổ tay chịu một phần trọng lượng.
Gập và duỗi nhẹ khuỷu trong biên độ nhỏ.
Làm chậm và dừng nếu cổ tay bị đau nhói.',3,10,0,'BODYWEIGHT_ONLY','PUSH','leaderboard.member04@calishealth.com'),
('MPV_017','Wheel Pose Hold','Giữ tư thế bánh xe (cầu)','HEALTH','HOLD','Intermediate','A backbend hold with the hands and feet on the floor that opens the chest, shoulders and hip flexors while strengthening the back.','Giữ tư thế ưỡn lưng với tay và chân trên sàn, mở ngực, vai và cơ gập hông, đồng thời rèn lưng.','Lie on the back with the feet hip-width and hands beside the ears.
Press the palms and lift the hips and chest.
Straighten the arms as far as comfortable.
Hold while breathing, then lower slowly.','Nằm ngửa, chân rộng bằng hông, tay đặt cạnh tai.
Ấn lòng bàn tay và nâng hông cùng ngực lên.
Duỗi tay xa nhất có thể mà thấy thoải mái.
Giữ và thở đều, rồi hạ xuống chậm.',1,0,30,'BODYWEIGHT_ONLY','CORE','leaderboard.member05@calishealth.com'),
('MPV_018','Crocodile Diaphragmatic Breathing','Thở cơ hoành tư thế cá sấu','HEALTH','HOLD','Beginner','Lying on the belly with the hands under the forehead, breathe into the belly and feel the abdomen and ribs expand against the floor.','Nằm sấp, tay chồng dưới trán, hít vào bụng và cảm nhận bụng cùng xương sườn nở ra trên sàn.','Lie face down with the hands stacked under the forehead.
Inhale slowly and let the belly press into the floor.
Exhale fully and feel the ribs settle.
Repeat for one minute without lifting the shoulders.','Nằm sấp, hai tay chồng dưới trán.
Hít chậm và để bụng ấn xuống sàn.
Thở ra hết và cảm nhận xương sườn hạ xuống.
Lặp lại trong một phút, không nhấc vai.',1,0,60,'BODYWEIGHT_ONLY','CORE','leaderboard.member06@calishealth.com'),
('MPV_019','Fish Pose','Tư thế cá','HEALTH','HOLD','Beginner','Lie back over a bolster or rolled mat with the chest open and the arms out: a gentle stretch for the chest and shoulders.','Nằm ngả lưng trên gối trụ hoặc thảm cuộn, ngực mở và tay dang ra: động tác kéo giãn nhẹ cho ngực và vai.','Place a rolled mat or bolster behind the shoulder blades.
Lie back with the head supported.
Open the arms and let the chest lift.
Breathe slowly for 45 seconds, then come up.','Đặt thảm cuộn hoặc gối trụ ngang dưới hai xương bả vai.
Nằm ngả ra sau với đầu được nâng đỡ.
Mở tay sang hai bên và để ngực nâng lên.
Thở chậm trong 45 giây, rồi ngồi dậy.',1,0,45,'BODYWEIGHT_ONLY','CORE','leaderboard.member04@calishealth.com'),
('MPV_020','Reverse Wrist Stretch Hold','Giữ kéo giãn cổ tay ngược','HEALTH','HOLD','Beginner','Kneel and place the backs of the hands on the floor with the fingers toward the knees to stretch the forearm flexors.','Quỳ và đặt mu bàn tay trên sàn, các ngón hướng về đầu gối để kéo giãn nhóm cơ gập cẳng tay.','Kneel and put the backs of the hands on the floor.
Point the fingers toward the knees.
Lean back gently until you feel the forearms stretch.
Hold 30 seconds and release slowly.','Quỳ và đặt mu bàn tay xuống sàn.
Hướng các ngón về phía đầu gối.
Ngả người nhẹ ra sau đến khi thấy cẳng tay giãn.
Giữ 30 giây rồi thả ra chậm.',1,0,30,'BODYWEIGHT_ONLY','CORE','leaderboard.member05@calishealth.com'),
('MPV_021','Cat-Cow on Forearms','Mèo-bò trên cẳng tay','HEALTH','HOLD','Beginner','On the forearms and knees, alternate rounding and arching the spine to mobilise the back and improve shoulder control.','Ở tư thế cẳng tay và đầu gối, luân phiên gù và ưỡn cột sống để vận động lưng và cải thiện kiểm soát vai.','Kneel with the forearms on the floor and the elbows under the shoulders.
Round the back up and tuck the chin (cat).
Drop the belly and lift the chest (cow).
Move slowly for 45 seconds.','Quỳ, cẳng tay trên sàn, khuỷu dưới vai.
Gù lưng lên và thu cằm (mèo).
Hạ bụng xuống và nâng ngực (bò).
Làm chậm trong 45 giây.',1,0,45,'BODYWEIGHT_ONLY','CORE','leaderboard.member06@calishealth.com'),
('MPV_022','Puppy Pose Hold','Giữ tư thế chó con','HEALTH','HOLD','Beginner','From all fours, walk the hands forward and melt the chest toward the floor while the hips stay over the knees.','Từ tư thế bốn điểm, bước tay về trước và hạ ngực về sàn trong khi hông vẫn trên đầu gối.','Start on hands and knees.
Walk the hands forward without moving the hips.
Let the chest sink and keep the elbows off the floor.
Hold 40 seconds with steady breathing.','Bắt đầu ở tư thế bốn điểm.
Bước tay về trước mà không đổi vị trí hông.
Để ngực chìm xuống, khuỷu không chạm sàn.
Giữ 40 giây, thở đều.',1,0,40,'BODYWEIGHT_ONLY','CORE','leaderboard.member04@calishealth.com'),
('MPV_023','Seal Stretch Hold','Giữ tư thế hải cẩu (seal)','HEALTH','HOLD','Beginner','Lie face down with the hands pressed under the shoulders, straighten the arms and lift the chest: a gentle back extension.','Nằm sấp, tay ấn dưới vai, duỗi tay và nâng ngực lên: động tác ưỡn lưng nhẹ.','Lie face down with the hands under the shoulders.
Press up and straighten the arms.
Keep the hips on the floor and relax the shoulders.
Hold 30 seconds with even breathing.','Nằm sấp, tay đặt dưới vai.
Ấn lên và duỗi thẳng tay.
Giữ hông trên sàn và thả lỏng vai.
Giữ 30 giây và thở đều.',1,0,30,'BODYWEIGHT_ONLY','CORE','leaderboard.member05@calishealth.com'),
('MPV_024','Figure-Four Glute Stretch Hold','Giữ kéo giãn mông (figure-four)','HEALTH','HOLD','Beginner','Lie on the back, cross one ankle over the other knee and pull the thigh toward the chest to stretch the glutes.','Nằm ngửa, đặt cổ chân này lên đầu gối kia và kéo đùi về phía ngực để kéo giãn cơ mông.','Lie on the back with the knees bent.
Cross the right ankle over the left knee.
Thread the hands behind the left thigh and pull gently.
Hold 30 seconds and switch sides.','Nằm ngửa, đầu gối gập.
Đặt cổ chân phải lên đầu gối trái.
Luồn tay sau đùi trái và kéo nhẹ.
Giữ 30 giây rồi đổi bên.',1,0,30,'BODYWEIGHT_ONLY','LEGS','leaderboard.member06@calishealth.com'),
('MPV_025','Lizard Lunge Hold','Giữ tư thế lunge thằn lằn','HEALTH','HOLD','Intermediate','A low lunge with both hands inside the front foot that opens the hip flexors, adductors and hamstrings.','Lunge thấp với hai tay đặt trong bàn chân trước, mở cơ gập hông, cơ khép và gân kheo.','Step one foot forward into a long lunge.
Lower the back knee to the floor if comfortable.
Place the hands inside the front foot.
Sink gently and hold 40 seconds, then switch.','Bước một chân lên trước thành lunge dài.
Hạ đầu gối sau xuống sàn nếu thấy thoải mái.
Đặt hai tay vào phía trong bàn chân trước.
Hạ người nhẹ và giữ 40 giây, rồi đổi bên.',1,0,40,'BODYWEIGHT_ONLY','LEGS','leaderboard.member04@calishealth.com'),
('MPV_026','Frog Stretch Hold','Giữ kéo giãn ếch','HEALTH','HOLD','Intermediate','On hands and knees with the knees wide and the feet turned out, shift the hips back to open the inner thighs.','Ở tư thế bốn điểm với gối dang rộng và bàn chân xoay ra ngoài, đẩy hông ra sau để mở mặt trong đùi.','Kneel with the knees wide and the feet out to the sides.
Keep the hands on the floor.
Shift the hips back slowly.
Hold 40 seconds without bouncing.','Quỳ với gối rộng và bàn chân xoay ra hai bên.
Giữ hai tay trên sàn.
Đẩy hông ra sau từ từ.
Giữ 40 giây, không nhún nhảy.',1,0,40,'BODYWEIGHT_ONLY','LEGS','leaderboard.member05@calishealth.com'),
('MPV_027','Pancake Stretch Hold','Giữ kéo giãn pancake','HEALTH','HOLD','Intermediate','Sit with the legs wide and fold forward from the hips with a long spine, stretching the hamstrings and adductors.','Ngồi với chân dang rộng và gập người từ hông với cột sống dài, kéo giãn gân kheo và cơ khép.','Sit with the legs wide and the toes up.
Tip the pelvis forward and lengthen the spine.
Walk the hands forward as far as comfortable.
Hold 45 seconds and breathe into the stretch.','Ngồi với chân dang rộng, mũi chân hướng lên.
Nghiêng khung chậu về trước và kéo dài cột sống.
Bước tay về trước xa nhất có thể.
Giữ 45 giây và thở sâu vào vùng giãn.',1,0,45,'BODYWEIGHT_ONLY','LEGS','leaderboard.member06@calishealth.com'),
('MPV_028','Middle Split Hold','Giữ xoạc ngang','HEALTH','HOLD','Advanced','A wide straddle that opens the adductors and hips. Go slowly and never force the range.','Tư thế chân dang rộng để mở cơ khép và hông. Đi chậm và không bao giờ ép biên độ.','Stand with a wide stance and the hands on a support.
Slide the feet out slowly with the knees straight.
Stop before any sharp pain in the inner thigh.
Hold 30 seconds and come in slowly.','Đứng rộng chân, tay đặt lên vật hỗ trợ.
Trượt chân ra ngoài từ từ, gối thẳng.
Dừng lại trước khi thấy đau nhói mặt trong đùi.
Giữ 30 giây rồi thu chân vào chậm.',1,0,30,'BODYWEIGHT_ONLY','LEGS','leaderboard.member04@calishealth.com'),
('MPV_029','Front Split Hold','Giữ xoạc dọc','HEALTH','HOLD','Advanced','A split with one leg forward and one back that stretches the front hamstring and the back hip flexor.','Xoạc dọc với một chân trước một chân sau, kéo giãn gân kheo chân trước và cơ gập hông chân sau.','Kneel in a low lunge with the front foot forward.
Slide the back knee back gradually.
Keep the hips square and the chest upright.
Hold 30 seconds, then switch legs.','Quỳ trong lunge thấp, chân trước đặt phía trước.
Trượt đầu gối sau ra xa dần.
Giữ hông vuông và ngực thẳng.
Giữ 30 giây rồi đổi chân.',1,0,30,'BODYWEIGHT_ONLY','LEGS','leaderboard.member05@calishealth.com'),
('MPV_030','Scapular Pull-up on Rings','Kéo bả vai trên vòng','HEALTH','REPS','Intermediate','A controlled shoulder-blade depression drill from a ring hang that builds scapular strength and stability for pulling movements.','Động tác hạ bả vai có kiểm soát khi treo vòng, giúp tăng sức mạnh và độ ổn định xương bả vai cho các bài kéo.','Grip the rings overhead and hang with straight arms and shoulders engaged.
Brace the core and keep the elbows locked without swinging.
Pull the shoulder blades down and slightly back to lift the body a few centimetres.
Pause briefly, then lower slowly back to the starting hang.','Nắm vòng trên cao và treo người với hai tay duỗi thẳng, vai kích hoạt nhẹ.
Siết cơ bụng và giữ khuỷu tay thẳng, không đung đưa lấy đà.
Kéo bả vai xuống dưới và hơi ra sau để nâng thân lên vài centimet.
Dừng ngắn rồi hạ từ từ về tư thế treo ban đầu.',3,10,0,'RINGS','PULL','leaderboard.member06@calishealth.com'),
('MPV_031','Ring Support Hold','Giữ chống trên vòng','HEALTH','HOLD','Intermediate','An isometric support hold on gymnastic rings that builds shoulder stability, locked-elbow strength, and balance.','Bài giữ tĩnh tư thế chống trên vòng thể dục, rèn độ vững khớp vai, sức khóa khuỷu tay và giữ thăng bằng.','Set the rings near hip height and grip them firmly with palms facing forward or slightly out.
Press down to straighten the arms and depress the shoulders away from the ears.
Brace the core and glutes with legs extended in a straight line.
Hold steadily with calm breathing, then lower under control.','Đặt vòng ngang hông và nắm chắc với lòng bàn tay hướng về trước hoặc hơi xoay ra ngoài.
Ấn tay xuống để duỗi thẳng tay và hạ thấp vai, tránh rụt cổ.
Siết cơ bụng và cơ mông, duỗi thẳng chân tạo đường thẳng thân.
Giữ vững nhịp thở đều rồi hạ người có kiểm soát.',1,0,25,'RINGS','PUSH','leaderboard.member04@calishealth.com'),
('MPV_032','Reverse-Grip Australian Row','Kéo ngang ngược tay','HEALTH','REPS','Beginner','A horizontal bodyweight row with a supinated grip that emphasizes biceps engagement, lower lats, and scapular retraction.','Bài kéo ngang bằng trọng lượng cơ thể với tay cầm ngửa, tăng huy động cơ tay trước, cơ xô dưới và khép bả vai.','Set a bar around waist height and take a shoulder-width underhand grip.
Walk the feet forward under the bar and keep the body in a straight plank.
Pull the chest toward the bar by driving elbows back and squeezing shoulder blades.
Lower smoothly to full arm extension without letting the hips sag.','Đặt thanh ngang tầm hông và nắm tay ngửa rộng bằng vai.
Bước chân về trước dưới xà và giữ thân người thẳng như tấm ván.
Kéo ngực về phía xà bằng cách đưa khuỷu tay ra sau và ép bả vai.
Hạ từ từ về tư thế duỗi tay thẳng, không để sụp hông.',3,12,0,'PULL_UP_BAR','PULL','leaderboard.member05@calishealth.com'),
('MPV_033','Straight-Arm Band Pulldown','Kéo thẳng tay với dây','HEALTH','REPS','Beginner','A straight-arm pull using a resistance band that targets the lats and shoulder extensors without fatiguing the biceps.','Bài kéo thẳng tay với dây kháng lực tác động vào cơ xô và cơ duỗi vai mà không làm mỏi cơ tay trước.','Anchor a band high above head height, step back slightly, and hinge softly at the hips.
Hold the band slightly wider than shoulder width with arms nearly straight.
Pull the band down in an arc toward the thighs using the lats.
Return the arms upward with control without shrugging the shoulders.','Neo dây ở điểm cao trên đầu, lùi nhẹ người và gập hông nhẹ.
Cầm dây rộng hơn vai một chút và giữ tay gần như thẳng.
Kéo dây xuống theo vòng cung về phía đùi bằng lực cơ xô.
Đưa tay lên có kiểm soát, không rụt vai.',3,15,0,'RESISTANCE_BAND','PULL','leaderboard.member06@calishealth.com'),
('MPV_034','Dip Negative','Hạ người dip có kiểm soát','HEALTH','REPS','Beginner','An eccentric-focused dip variation that builds lowering control and pressing strength before full dips are mastered.','Biến thể dip tập trung vào pha hạ người, giúp rèn kiểm soát và sức mạnh đẩy trước khi thực hiện rep đầy đủ.','Start at the top support position on parallel bars with arms locked and core braced.
Lean the torso slightly forward and lower slowly over 3 to 5 seconds.
Lower until the upper arms reach roughly parallel to the floor or comfortable depth.
Step or hop back up to the top rather than straining out of the bottom.','Bắt đầu ở tư thế chống trên xà kép, tay khóa thẳng và siết cơ bụng.
Hơi nghiêng thân về trước và hạ người từ từ trong 3–5 giây.
Hạ đến khi bắp tay ngang sàn hoặc biên độ thoải mái.
Bước hoặc bật nhẹ lên vị trí trên cùng thay vì gồng đẩy quá sức ở đáy.',3,6,0,'DIP_BARS','PUSH','leaderboard.member04@calishealth.com'),
('MPV_035','Ring Pelikan Curl','Cuộn kéo Pelikan trên vòng','HEALTH','REPS','Advanced','An advanced ring movement loading deep elbow flexion and shoulder extension through a controlled lean and curl.','Bài nâng cao trên vòng thể dục tạo tải lớn cho gập khuỷu sâu và duỗi vai qua nhịp ngả và kéo có kiểm soát.','Set the rings low, face away from the anchor, and take a supinated grip.
Lean forward smoothly into controlled shoulder extension with core braced.
Curl the body back upright by bending the elbows without jerking.
Stay within a pain-free shoulder range throughout each rep.','Đặt vòng thấp, quay lưng về điểm neo và nắm vòng ở tư thế ngửa tay.
Ngả người mượt mà vào tư thế duỗi vai có kiểm soát, giữ siết cơ lõi.
Cuộn kéo người trở lại thẳng đứng bằng cách gập khuỷu, không giật cục.
Giữ biên độ khớp vai trong ngưỡng không đau suốt mỗi lần.',3,6,0,'RINGS','PULL','leaderboard.member05@calishealth.com'),
('MPV_036','Hanging Scissor Kick','Đá cắt chân treo xà','HEALTH','REPS','Intermediate','A dynamic hanging core drill with alternating leg scissor kicks that trains lower abs, hip flexors, and stability.','Bài cơ bụng treo xà đá cắt chân luân phiên, rèn sức bền bụng dưới, cơ gập hông và giữ thân ổn định.','Hang from a bar with engaged shoulders and a slight posterior pelvic tilt.
Lift both legs slightly in front with toes pointed and body still.
Perform controlled alternating scissor kicks without swinging.
Breathe steadily and lower the legs smoothly at the end of the set.','Treo người trên xà với vai kích hoạt nhẹ và hơi cuộn xương chậu ra sau.
Nâng hai chân lên nhẹ phía trước, duỗi mũi chân và giữ thân đứng yên.
Thực hiện các nhịp đá cắt chân luân phiên có kiểm soát, không đung đưa.
Thở đều và hạ chân từ từ khi kết thúc hiệp.',3,12,0,'PULL_UP_BAR','CORE','leaderboard.member06@calishealth.com'),
('MPV_037','False-Grip Pull-up','Kéo xà tay cầm false grip','HEALTH','REPS','Intermediate','A pull-up using a false grip over the bar or rings to build wrist-to-forearm strength for muscle-up transitions.','Bài kéo xà với tay cầm false grip qua xà hoặc vòng, tăng sức mạnh cổ tay – cẳng tay cho pha chuyển tiếp muscle-up.','Place the wrists over the bar or rings with palms angled down toward the top.
Keep the wrists firm and engage the back and arms from a hang.
Pull upward smoothly while maintaining the false-grip wrist angle.
Lower under control back to the starting hang.','Đặt cổ tay qua xà hoặc vòng sao cho lòng bàn tay úp xuống phía trên.
Giữ cổ tay vững và kích hoạt cơ lưng, cơ tay từ tư thế treo.
Kéo người lên mượt mà trong khi vẫn giữ góc cổ tay false grip.
Hạ người có kiểm soát về tư thế treo ban đầu.',3,6,0,'PULL_UP_BAR','PULL','leaderboard.member04@calishealth.com'),
('MPV_038','German Hang Hold','Giữ tư thế German hang','HEALTH','HOLD','Advanced','An inverted ring hold lowering into controlled shoulder extension to build mobility and tendon resilience.','Bài giữ tĩnh trên vòng hạ vào tư thế duỗi vai có kiểm soát, giúp tăng độ linh hoạt vai và độ bền gân cơ.','Rotate backward from a hang or support into a tucked inversion on the rings.
Lower the hips carefully into a controlled German hang with active shoulders.
Breathe calmly within a comfortable, pain-free shoulder range.
Tuck the knees and exit smoothly back to the start.','Lật người ra sau từ tư thế treo hoặc chống vào tư thế cuộn gối lộn ngược trên vòng.
Hạ hông từ từ vào tư thế German hang có kiểm soát, giữ vai chủ động.
Thở chậm rãi trong biên độ khớp vai thoải mái, không đau.
Co gối và thoát thế nhẹ nhàng về vị trí ban đầu.',1,0,15,'RINGS','PULL','leaderboard.member05@calishealth.com'),
('MPV_039','Single-Arm Ring Row','Kéo ngang một tay trên vòng','HEALTH','REPS','Intermediate','A single-arm horizontal ring row that builds unilateral pulling strength and anti-rotation core control.','Bài kéo ngang một tay trên vòng thể dục, giúp phát triển sức kéo từng bên và kiểm soát chống xoay của cơ lõi.','Hold a waist-height ring with one hand and step the feet forward to set angle.
Brace the core and glutes so the hips and shoulders stay square.
Pull the chest toward the ring by driving the elbow back.
Lower smoothly to full arm extension, then switch sides.','Nắm vòng ngang hông bằng một tay và bước chân về trước để chọn góc nghiêng.
Siết cơ bụng và cơ mông để hông và vai giữ thẳng hàng, không xoay vặn.
Kéo ngực về phía vòng bằng cách đưa khuỷu tay ra sau.
Hạ người mượt mà về tư thế duỗi tay thẳng rồi đổi bên.',3,8,0,'RINGS','PULL','leaderboard.member06@calishealth.com'),
('MPV_040','Archer Ring Row','Kéo ngang cung thủ trên vòng','HEALTH','REPS','Intermediate','A unilateral-biased horizontal ring row where one arm pulls strongly while the other extends out to the side.','Bài kéo ngang nghiêng một bên trên vòng, một tay kéo mạnh trong khi tay kia duỗi thẳng sang ngang.','Grip both rings at a moderate height with feet forward and body straight.
Shift weight to one side as you pull that hand toward the ribs.
Extend the opposite arm straight out while keeping the torso square.
Return with control to the start and alternate sides.','Nắm cả hai vòng ở độ cao vừa phải, đặt chân về trước và giữ thân thẳng.
Dồn trọng tâm sang một bên đồng thời kéo tay bên đó về phía mạn sườn.
Duỗi thẳng tay đối diện sang ngang trong khi giữ thân không xoay vặn.
Trở lại vị trí ban đầu có kiểm soát rồi đổi bên.',3,8,0,'RINGS','PULL','leaderboard.member04@calishealth.com'),
('MPV_041','Bulgarian Ring Dip','Dip vòng kiểu Bulgarian','HEALTH','REPS','Advanced','A challenging ring dip with the rings turned out slightly from the body, demanding high shoulder stability.','Biến thể dip trên vòng nâng cao với vòng hơi hướng ra ngoài thân, đòi hỏi độ ổn định vai lớn.','Start in a ring support hold with elbows locked and a slight outward turnout.
Lean slightly forward and lower smoothly until shoulders near ring level.
Keep elbows tucked and avoid excessive ring swinging.
Press back up to full extension with steady control.','Bắt đầu ở tư thế chống trên vòng, khóa khuỷu và giữ vòng hơi xoay nhẹ ra ngoài.
Hơi nghiêng người về trước và hạ mượt mà đến khi vai gần ngang mức vòng.
Giữ khuỷu tay khép gọn và hạn chế vòng đung đưa.
Đẩy người lên duỗi tay thẳng có kiểm soát.',3,6,0,'RINGS','PUSH','leaderboard.member05@calishealth.com'),
('MPV_042','Ring False-Grip Hang Hold','Giữ treo false grip trên vòng','HEALTH','HOLD','Intermediate','An isometric hang holding a false grip on rings to condition wrist angle endurance and forearm strength.','Bài giữ tĩnh treo người với tư thế false grip trên vòng, rèn sức bền góc cổ tay và sức mạnh cẳng tay.','Place the wrists over the rings so the palms press down on top.
Engage the shoulders slightly downward without collapsing passively.
Breathe steadily and keep the wrist angle secure.
Release the grip carefully when the hold time ends.','Đặt cổ tay qua vòng sao cho lòng bàn tay tì xuống phía trên vòng.
Kích hoạt vai nhẹ xuống dưới, không thả sập hoàn toàn.
Thở đều và giữ góc cổ tay ổn định.
Thả tay nhẹ nhàng khi hết thời gian giữ.',1,0,20,'RINGS','PULL','leaderboard.member06@calishealth.com'),
('MPV_043','Flutter Kick','Đá chân nhịp nhỏ nằm ngửa','HEALTH','REPS','Beginner','A supine core and hip-flexor exercise using small alternating leg kicks to build lower ab endurance.','Bài cơ bụng và cơ gập hông nằm ngửa với các nhịp đá chân luân phiên biên độ nhỏ, rèn sức bền bụng dưới.','Lie on your back with lower back pressed gently into the floor.
Lift both legs slightly off the floor with toes pointed.
Perform small alternating up-and-down kicks without arching the back.
Keep breathing smoothly and lower the legs with control.','Nằm ngửa và ép nhẹ lưng dưới xuống sàn.
Nâng hai chân rời khỏi sàn một chút, duỗi mũi chân.
Đá chân lên xuống luân phiên biên độ nhỏ, không để võng lưng.
Giữ nhịp thở đều và hạ chân từ từ.',3,20,0,'BODYWEIGHT_ONLY','CORE','leaderboard.member04@calishealth.com'),
('MPV_044','Scissor Crunch','Gập bụng bắt chéo chân','HEALTH','REPS','Intermediate','A core exercise pairing upper-body bracing with alternating horizontal leg crosses for abs and obliques.','Bài cơ lõi kết hợp siết thân trên với chuyển động chân bắt chéo ngang, tác động vào cơ bụng và liên sườn.','Lie on your back with shoulders lifted slightly if comfortable and lower back down.
Extend the legs at a controlled angle above the floor.
Cross one leg over the other smoothly, alternating sides.
Avoid straining the neck or lifting the lower back off the floor.','Nằm ngửa, hơi nâng vai khỏi sàn nếu thoải mái và giữ lưng dưới áp sàn.
Duỗi chân ở độ cao vừa sức phía trên mặt sàn.
Bắt chéo chân này qua chân kia mượt mà, luân phiên đổi bên.
Không gồng cổ hoặc làm cong võng lưng dưới.',3,16,0,'BODYWEIGHT_ONLY','CORE','leaderboard.member05@calishealth.com'),
('MPV_045','Bear Plank Hold','Giữ Bear Plank','HEALTH','HOLD','Beginner','A quadruped hold with knees hovering just off the floor to build deep core bracing and shoulder stability.','Bài giữ tĩnh tư thế bốn điểm với gối nhấc nhẹ khỏi sàn, tăng siết cơ lõi sâu và độ vững khớp vai.','Start on hands and knees with hands under shoulders and knees under hips.
Lift the knees a few centimetres off the floor with a neutral spine.
Brace the core and keep the hips level without piking or sagging.
Breathe steadily, then lower the knees gently to the floor.','Bắt đầu ở tư thế bốn điểm, tay dưới vai và gối dưới hông.
Nhấc gối cách sàn vài centimet trong khi giữ cột sống trung tính.
Siết cơ bụng và giữ hông ngang, không đẩy mông cao hoặc võng lưng.
Thở đều rồi hạ gối nhẹ nhàng xuống sàn.',1,0,30,'BODYWEIGHT_ONLY','CORE','leaderboard.member06@calishealth.com'),
('MPV_046','Side Plank Reach Through','Side Plank luồn tay','HEALTH','REPS','Intermediate','A dynamic side plank threading the top arm under the torso to challenge oblique control and shoulder stability.','Biến thể side plank luồn tay trên xuống dưới thân, thử thách kiểm soát cơ liên sườn và độ vững khớp vai.','Set up in a side plank with hips lifted high in a straight line.
Keep the supporting shoulder active and core braced.
Reach the top arm smoothly under the torso with a slight controlled twist.
Return the arm up without dropping the hips, then switch sides.','Vào tư thế side plank, nâng hông cao tạo đường thẳng.
Giữ vai trụ kích hoạt vững vàng và siết cơ lõi.
Luồn tay trên mượt mà xuống dưới thân với nhịp xoay nhẹ có kiểm soát.
Đưa tay trở lên mà không để sụp hông, sau đó đổi bên.',3,10,0,'BODYWEIGHT_ONLY','CORE','leaderboard.member04@calishealth.com'),
('MPV_047','Seated Pike Leg Lift','Ngồi nâng chân duỗi thẳng','HEALTH','REPS','Intermediate','A seated leg lift with extended legs that strengthens hip flexors, lower abs, and upright seated posture.','Bài nâng chân ở tư thế ngồi duỗi thẳng, giúp tăng sức mạnh cơ gập hông, cơ bụng dưới và giữ lưng thẳng.','Sit tall on the floor with legs extended straight in front.
Place hands lightly beside the hips and keep the spine tall.
Lift the straight legs a few inches off the floor using core and hip flexors.
Lower slowly with control and repeat.','Ngồi thẳng người trên sàn, hai chân duỗi thẳng về trước.
Đặt tay nhẹ cạnh hông và giữ lưng thẳng.
Nâng hai chân thẳng rời sàn vài centimet bằng cơ bụng và cơ gập hông.
Hạ chân từ từ có kiểm soát và lặp lại.',3,10,0,'BODYWEIGHT_ONLY','CORE','leaderboard.member05@calishealth.com'),
('MPV_048','Straddle Pike Compression','Giữ nén chân dang chữ V','HEALTH','HOLD','Advanced','An active straddle compression hold building hip-flexor strength and core control for straddle L-sits.','Bài giữ nén chủ động ở tư thế dang chân chữ V, rèn sức mạnh cơ gập hông và cơ lõi cho straddle L-sit.','Sit with legs spread wide in a straddle, knees straight, and toes pointed.
Place hands on the floor between or in front of the legs.
Actively lift the thighs upward off the floor using hip flexors and core.
Hold steadily with chest lifted, then release smoothly.','Ngồi mở rộng chân sang hai bên (straddle), duỗi thẳng gối và mũi chân.
Đặt tay trên sàn ở giữa hoặc phía trước hai chân.
Chủ động nhấc đùi lên khỏi sàn bằng lực cơ gập hông và cơ lõi.
Giữ vững với ngực mở rồi hạ chân nhẹ nhàng.',1,0,20,'BODYWEIGHT_ONLY','CORE','leaderboard.member06@calishealth.com'),
('MPV_049','L-Sit Compression Lift','Nâng chân nén tư thế L-sit','HEALTH','REPS','Intermediate','A dynamic compression lift raising the legs toward horizontal to build hip-flexor power and shoulder depression.','Bài tập nén nâng chân lên ngang giúp tăng lực cơ gập hông và khả năng hạ vai cho tư thế L-sit.','Grip the supports with straight arms and shoulders depressed.
Brace the core and lift both legs cleanly toward horizontal.
Pause briefly at the top without swinging the legs.
Lower smoothly back down and repeat.','Nắm chắc tay đỡ với khuỷu tay thẳng và hạ thấp vai.
Siết cơ lõi và nâng cả hai chân lên hướng tới vị trí nằm ngang.
Dừng ngắn ở đỉnh nhịp nâng, không quăng chân lấy đà.
Hạ chân xuống mượt mà và lặp lại.',3,8,0,'DIP_BARS','CORE','leaderboard.member04@calishealth.com'),
('MPV_050','Dumbbell Triceps Kickback','Duỗi tay sau với tạ đơn','HEALTH','REPS','Beginner','A hinged triceps extension with a dumbbell that isolates the back of the upper arm through full elbow extension.','Bài duỗi tay sau với tạ đơn ở tư thế gập hông, cô lập cơ tay sau qua biên độ duỗi khuỷu tay.','Hinge at the hips with a flat back and keep the upper arm close to the ribs.
Start with the elbow bent near 90 degrees holding a light dumbbell.
Extend the elbow straight back while keeping the upper arm still.
Lower the weight slowly back to the start without swinging.','Gập hông giữ lưng thẳng và giữ bắp tay ép sát mạn sườn.
Bắt đầu với khuỷu tay gập khoảng 90 độ, cầm tạ đơn nhẹ.
Duỗi thẳng khuỷu tay ra sau trong khi giữ nguyên vị trí bắp tay.
Hạ tạ từ từ về vị trí ban đầu, không vung tay.',3,12,0,'DUMBBELLS','PUSH','leaderboard.member05@calishealth.com'),
('MPV_051','Forearm Wall Slide','Trượt cẳng tay lên tường','HEALTH','REPS','Beginner','A wall mobility drill sliding the forearms upward to promote scapular upward rotation and shoulder comfort.','Bài vận động trên tường trượt cẳng tay lên cao, giúp bả vai xoay lên trên và cải thiện biên độ vai.','Stand facing a wall with forearms resting against it at shoulder height.
Gently tuck the ribs and keep a neutral spine without arching.
Slide both forearms upward along the wall smoothly.
Slide back down under control and repeat.','Đứng đối diện tường, đặt hai cẳng tay tì lên tường ngang tầm vai.
Hơi thu nhẹ xương sườn và giữ cột sống trung tính, không võng lưng.
Trượt hai cẳng tay lên cao dọc theo tường một cách mượt mà.
Trượt xuống có kiểm soát về vị trí ban đầu và lặp lại.',3,12,0,'BODYWEIGHT_ONLY','PUSH','leaderboard.member06@calishealth.com'),
('MPV_052','Child''s Pose Lateral Walk','Tư thế em bé đi tay sang ngang','HEALTH','HOLD','Beginner','A side-walked child''s pose hold that stretches the lateral lat and side ribs while encouraging calm breathing.','Bài giữ tư thế em bé đi tay sang ngang, giúp kéo giãn cơ xô và mạn sườn đồng thời điều hòa nhịp thở.','Kneel with big toes touching and sit the hips back toward the heels.
Walk both hands toward one side until you feel a side stretch.
Keep the shoulder relaxed and breathe deeply into the side ribs.
Hold for the set time, then walk through center to the other side.','Quỳ trên sàn, hai ngón cái chạm nhau và lùi mông về phía gót chân.
Đi bộ hai tay sang một bên đến khi thấy giãn nhẹ ở mạn sườn.
Thả lỏng vai và hít thở sâu vào vùng xương sườn bên.
Giữ hết thời gian rồi đi tay qua giữa để đổi sang bên còn lại.',1,0,25,'BODYWEIGHT_ONLY','PULL','leaderboard.member04@calishealth.com'),
('MPV_053','Front Lever Pull','Kéo ngang từ Front Lever','HEALTH','REPS','Advanced','An advanced horizontal pull from a front lever or progression leverage demanding strong lats and full-body tension.','Bài kéo ngang nâng cao từ tư thế front lever hoặc biến thể phù hợp, đòi hỏi cơ xô khỏe và siết toàn thân.','Set a controlled front lever or progression line with straight arms.
Brace the core and glutes so the hips do not sag.
Pull the bar toward the hip or waist line by driving elbows back.
Lower slowly back to full arm extension.','Vào tư thế front lever hoặc biến thể phù hợp có kiểm soát, giữ tay thẳng.
Siết cơ bụng và cơ mông để không bị sụp hông.
Kéo xà về phía hông hoặc eo bằng cách đưa khuỷu tay ra sau.
Hạ từ từ về tư thế duỗi tay thẳng.',3,5,0,'PULL_UP_BAR','PULL','leaderboard.member05@calishealth.com'),
('MPV_054','Wall Chest-to-Wall Handstand Walk','Bước tay trồng chuối áp ngực tường','HEALTH','REPS','Intermediate','A controlled hand-stepping drill near a wall that builds shoulder endurance, weight shifting, and balance.','Bài bước tay có kiểm soát khi trồng chuối áp ngực vào tường, tăng sức bền vai, chuyển trọng tâm và thăng bằng.','Kick up or walk into a chest-to-wall handstand with hands shoulder-width apart.
Brace the core and glutes to maintain a stacked body line.
Take small, controlled hand steps within a safe range.
Lower down carefully when fatigued and keep shoulders active.','Đá lên hoặc bước vào tư thế trồng chuối áp ngực vào tường, tay rộng bằng vai.
Siết cơ lõi và cơ mông để giữ trục thân thẳng hàng.
Bước từng bước tay nhỏ có kiểm soát trong phạm vi an toàn.
Hạ xuống cẩn thận khi mỏi và luôn giữ vai kích hoạt.',3,6,0,'BODYWEIGHT_ONLY','PUSH','leaderboard.member06@calishealth.com'),
('MPV_055','Parallel Bar Support Walk','Bước tay chống trên xà kép','HEALTH','REPS','Intermediate','A forward and backward hand-walking drill in a parallel-bar support hold for dynamic shoulder stability.','Bài bước tiến – lùi ở tư thế chống trên xà kép, phát triển độ ổn định khớp vai động và kiểm soát cơ lõi.','Press up into a parallel-bar support hold with elbows straight and core braced.
Shift weight slightly onto one hand and step the other hand forward.
Follow smoothly with the other hand while keeping the torso steady.
Step back to the starting point with control.','Đẩy người lên tư thế chống trên xà kép, giữ khuỷu thẳng và siết cơ lõi.
Dồn trọng lượng nhẹ sang một tay rồi nhích tay kia tiến về trước.
Di chuyển tay còn lại mượt mà trong khi giữ thân ổn định.
Bước ngược lại về vị trí ban đầu có kiểm soát.',3,8,0,'DIP_BARS','PUSH','leaderboard.member04@calishealth.com'),
('MPV_056','Hanging Knee-to-Chest Raise','Treo xà co gối lên ngực','HEALTH','REPS','Beginner','A controlled hanging core exercise bringing the knees toward the chest with a slight pelvic curl.','Bài cơ bụng treo xà đưa đầu gối về phía ngực kèm cuộn nhẹ xương chậu, tác động vào bụng dưới và cơ gập hông.','Hang from a bar with engaged shoulders and keep the body still.
Brace the core and lift the knees toward the chest.
Curl the pelvis slightly upward at the top without swinging.
Lower the knees slowly back to the starting hang.','Treo người trên xà với vai kích hoạt nhẹ và giữ thân đứng yên.
Siết cơ bụng và nâng đầu gối lên phía ngực.
Hơi cuộn xương chậu lên trên ở đỉnh chuyển động, không đung đưa.
Hạ gối từ từ về tư thế treo ban đầu.',3,12,0,'PULL_UP_BAR','CORE','leaderboard.member05@calishealth.com'),
('MPV_057','Seated L-Sit Progression Hold','Giữ nền tảng L-sit trên sàn','HEALTH','HOLD','Beginner','A floor L-sit progression holding a tucked or single-leg lift to build hip-flexor endurance and pressing posture.','Biến thể giữ tĩnh nền tảng cho L-sit trên sàn (co gối hoặc nâng từng chân), rèn sức bền cơ gập hông và tư thế đẩy.','Sit on the floor with hands placed just outside the hips.
Press through the palms and keep the shoulders depressed.
Lift the hips slightly or tuck one or both knees off the floor.
Hold while breathing steadily, then set down gently.','Ngồi trên sàn, đặt hai tay ngay bên ngoài hông.
Ấn lòng bàn tay xuống và giữ vai hạ thấp.
Nhấc nhẹ hông hoặc co một/hai chân rời khỏi sàn.
Giữ và thở đều rồi hạ chân xuống nhẹ nhàng.',1,0,20,'BODYWEIGHT_ONLY','CORE','leaderboard.member06@calishealth.com'),
('MPV_058','Tibialis Raise Against Wall','Nâng mũi chân dựa tường','HEALTH','REPS','Beginner','A wall-supported shin raise lifting the toes upward to strengthen the tibialis anterior and support ankle stability.','Bài nâng mũi chân dựa tường giúp tăng sức mạnh cơ chày trước và hỗ trợ độ ổn định khớp cổ chân.','Lean your upper back against a wall and walk your feet forward about one foot length.
Keep the knees straight and heels planted firmly on the floor.
Pull the toes upward toward the shins as high as possible.
Lower the toes slowly with control and repeat.','Tựa lưng trên vào tường và bước hai chân về trước khoảng một bàn chân.
Giữ gối thẳng và đặt gót chân vững trên sàn.
Kéo mũi chân hướng lên về phía ống đồng cao nhất có thể.
Hạ mũi chân từ từ có kiểm soát và lặp lại.',3,15,0,'BODYWEIGHT_ONLY','LEGS','leaderboard.member04@calishealth.com'),
('MPV_059','Jefferson Curl','Cuộn gập cột sống Jefferson','HEALTH','REPS','Intermediate','A slow segmental forward fold articulating the spine vertebra by vertebra to mobilize the posterior chain.','Động tác cuộn gập người chậm rãi từng đốt sống giúp kéo giãn chuỗi cơ sau và tăng linh hoạt cột sống.','Stand tall with feet hip-width apart, knees straight, and arms relaxed.
Tuck the chin to the chest and round the upper back forward slowly.
Continue rolling down one vertebra at a time toward the toes without forcing.
Reverse the motion from the lower back up to stand tall again.','Đứng thẳng, hai chân rộng bằng hông, gối thẳng và thả lỏng hai tay.
Thu cằm về ngực và cuộn gù lưng trên về trước từ từ.
Tiếp tục cuộn xuống từng đốt sống hướng về mũi chân, không ép quá sức.
Cuộn ngược lại từ lưng dưới lên trên để đứng thẳng trở lại.',3,6,0,'BODYWEIGHT_ONLY','CORE','leaderboard.member05@calishealth.com'),
('MPV_060','Standing Hip Circles','Xoay khớp hông đứng','HEALTH','REPS','Beginner','Controlled standing hip circles moving the femur through a smooth arc to warm up and mobilize the hip joint.','Bài xoay khớp hông ở tư thế đứng theo vòng tròn mượt mà, giúp làm nóng và mở biên độ khớp hông.','Stand tall on one leg, using a light wall touch for balance if needed.
Lift the opposite knee forward and open it out to the side.
Sweep the leg backward in a wide, controlled circle without twisting the torso.
Complete the reps smoothly and switch to the other leg.','Đứng thẳng trên một chân, có thể chạm nhẹ tường để giữ thăng bằng.
Nâng gối chân còn lại lên trước rồi mở rộng sang ngang.
Đưa chân vòng ra sau theo quỹ đạo rộng có kiểm soát, không vặn thân.
Hoàn thành số lần mượt mà rồi đổi sang chân còn lại.',3,10,0,'BODYWEIGHT_ONLY','LEGS','leaderboard.member06@calishealth.com'),
('MPV_061','Adductor Rockback','Đẩy hông ra sau giãn cơ khép','HEALTH','REPS','Beginner','A quadruped hip rockback with one leg extended out to the side to mobilize the inner thighs and groin.','Tư thế chống bốn điểm duỗi một chân sang ngang và đẩy hông ra sau, giúp kéo giãn nhóm cơ khép đùi trong.','Start on hands and knees, then extend one leg straight out to the side.
Keep the extended foot flat and the spine neutral.
Slowly sit the hips back toward the heel until feeling a gentle inner-thigh stretch.
Return forward smoothly, finish the reps, and switch sides.','Bắt đầu ở tư thế bốn điểm, sau đó duỗi thẳng một chân sang ngang.
Đặt bàn chân duỗi áp phẳng sàn và giữ cột sống trung tính.
Từ từ đẩy hông ra sau về phía gót chân đến khi thấy giãn nhẹ đùi trong.
Đưa người trở lại về trước mượt mà, hoàn thành hiệp rồi đổi bên.',3,10,0,'BODYWEIGHT_ONLY','LEGS','leaderboard.member04@calishealth.com'),
('MPV_062','Cossack Squat','Squat ngang Cossack','HEALTH','REPS','Intermediate','A deep lateral squat shifting weight onto one leg while the other extends straight, building leg strength and hip mobility.','Bài squat ngang sâu dồn trọng tâm sang một chân trong khi chân kia duỗi thẳng, tăng sức mạnh chân và linh hoạt hông.','Take a wide stance with toes angled slightly outward.
Shift hips to one side and bend that knee deeply while keeping the heel down.
Keep the opposite leg straight with toes pointing up and chest upright.
Push through the bent leg back to center and alternate sides.','Đứng rộng chân hơn vai nhiều lần, mũi chân hơi hướng ra ngoài.
Chuyển hông sang một bên và gập sâu gối bên đó, giữ gót chân chạm sàn.
Duỗi thẳng chân đối diện, mũi chân hướng lên và giữ ngực mở thẳng.
Đạp mạnh chân gập trở về giữa rồi đổi sang bên còn lại.',3,8,0,'BODYWEIGHT_ONLY','LEGS','leaderboard.member05@calishealth.com'),
('MPV_063','Horse Stance Hold','Giữ trung bình tấn (Horse Stance)','HEALTH','HOLD','Intermediate','A wide isometric squat hold that builds lower-body endurance, adductor strength, and pelvic stability.','Bài giữ tĩnh tư thế trung bình tấn rộng chân, rèn sức bền thân dưới, cơ đùi trong và độ vững khung chậu.','Step the feet out wide with toes pointed forward or slightly out.
Bend the knees and sink the hips down toward thigh-parallel height.
Press the knees outward over the toes and keep the torso upright.
Hold steadily while breathing deeply, then stand up slowly.','Bước hai chân dang rộng, mũi chân hướng về trước hoặc hơi xoay nhẹ.
Gập gối và hạ hông thấp xuống ngang tầm đùi song song sàn.
Mở gối hướng theo mũi chân và giữ lưng thẳng đứng.
Giữ vững nhịp thở sâu rồi đứng thẳng lên từ từ.',1,0,30,'BODYWEIGHT_ONLY','LEGS','leaderboard.member06@calishealth.com'),
('MPV_064','Single-Leg Box Jump & Squat','Bật nhảy & Squat một chân trên bục','HEALTH','REPS','Advanced','A unilateral lower-body drill combining single-leg box squat control with explosive single-leg box jump power.','Bài tập thân dưới một chân kết hợp kiểm soát squat một chân và sức bật nhảy một chân lên bục.','Stand on one leg facing a sturdy low box with core braced.
Sit back into a controlled single-leg squat dip to load the leg.
Drive through the standing foot and swing the arms to land softly on the box.
Stand tall, step down carefully, and repeat before switching legs.','Đứng một chân đối diện bục thấp chắc chắn và siết cơ lõi.
Hạ hông ra sau theo nhịp squat một chân có kiểm soát để nạp lực.
Đạp mạnh chân trụ kết hợp đánh tay để bật tiếp đất êm trên bục.
Đứng thẳng, bước xuống cẩn thận và lặp lại trước khi đổi chân.',3,6,0,'BODYWEIGHT_ONLY','LEGS','leaderboard.member04@calishealth.com'),
('MPV_065','Sumo Squat','Squat rộng chân Sumo','HEALTH','REPS','Beginner','A wide-stance squat with toes turned out that targets the inner thighs, glutes, and quadriceps.','Bài squat đứng chân rộng và mũi chân xoay ngoài, tác động mạnh vào cơ đùi trong, cơ mông và cơ đùi trước.','Stand with feet much wider than shoulder width and toes turned out 45 degrees.
Keep the chest upright and core braced as you push the hips back.
Lower until the thighs are parallel to the floor with knees tracking over toes.
Drive through the heels to return to standing and squeeze the glutes.','Đứng rộng chân hơn vai nhiều lần, mũi chân xoay ra ngoài khoảng 45 độ.
Giữ ngực thẳng và siết cơ bụng khi đẩy nhẹ hông ra sau.
Hạ người đến khi đùi song song sàn, đầu gối mở theo hướng mũi chân.
Đạp gót chân đứng thẳng lên và siết chặt cơ mông.',3,15,0,'BODYWEIGHT_ONLY','LEGS','leaderboard.member05@calishealth.com'),
('MPV_066','Lying Hip Abduction Pulse','Nằm nghiêng nhấp nâng chân ngang','HEALTH','REPS','Beginner','A side-lying glute medius drill using small controlled top-range pulses to build hip abduction endurance.','Bài tập cơ mông nhỡ ở tư thế nằm nghiêng với các nhịp nhấp biên độ nhỏ trên cao, rèn sức bền cơ dạng hông.','Lie on your side with legs stacked straight and hips perpendicular to the floor.
Lift the top leg about 30 to 40 degrees with toes pointing forward.
Perform small, controlled upward pulses without rolling the hips back.
Complete all pulses, lower smoothly, and switch sides.','Nằm nghiêng thẳng người, hai chân chồng lên nhau và hông vuông góc sàn.
Nâng chân trên lên khoảng 30–40 độ, mũi chân hướng thẳng về trước.
Thực hiện các nhịp nhấp nhỏ có kiểm soát lên trên, không ngả hông ra sau.
Hoàn thành đủ nhịp nhấp, hạ chân từ từ rồi đổi bên.',3,20,0,'BODYWEIGHT_ONLY','LEGS','leaderboard.member06@calishealth.com'),
('MPV_067','Side-Lying Clam Raise','Nằm nghiêng mở gối vỏ sò','HEALTH','REPS','Beginner','A side-lying hip external rotation exercise with knees bent to isolate and strengthen the glute medius.','Bài xoay ngoài khớp hông nằm nghiêng co gối, giúp cô lập và tăng sức mạnh cơ mông nhỡ ổn định hông.','Lie on your side with hips stacked and knees bent at roughly 45 degrees.
Keep the feet touching together and brace the core lightly.
Lift the top knee open like a clamshell without letting the pelvis roll back.
Pause briefly at the top, lower slowly, and switch sides after the set.','Nằm nghiêng giữ hai hông chồng thẳng, đầu gối gập khoảng 45 độ.
Giữ hai bàn chân chạm nhau và siết nhẹ cơ bụng.
Mở nâng đầu gối trên lên như vỏ sò mà không để khung chậu ngả ra sau.
Dừng ngắn ở đỉnh, hạ xuống chậm rồi đổi bên sau khi xong hiệp.',3,15,0,'BODYWEIGHT_ONLY','LEGS','leaderboard.member04@calishealth.com'),
('MPV_068','Donkey Kick Pulse','Đá gót lên cao nhấp mông','HEALTH','REPS','Beginner','A quadruped glute isolation exercise pulsing the bent leg upward to target the gluteus maximus.','Bài cô lập cơ mông ở tư thế chống bốn điểm, nhấp gót chân gập hướng lên trần để kích hoạt cơ mông lớn.','Start on hands and knees with hands under shoulders and core braced.
Keep one knee bent at 90 degrees and lift the heel toward the ceiling.
Pulse the heel upward in a small range by squeezing the glute.
Avoid overarching the lower back, then switch legs.','Bắt đầu ở tư thế bốn điểm, tay dưới vai và siết cơ bụng giữ lưng phẳng.
Giữ một gối gập 90 độ và nâng bàn chân hướng lên trần nhà.
Nhấp gót chân lên cao trong biên độ nhỏ bằng cách siết cơ mông.
Không để võng lưng dưới, sau đó đổi sang chân còn lại.',3,20,0,'BODYWEIGHT_ONLY','LEGS','leaderboard.member05@calishealth.com'),
('MPV_069','Single-Leg Calf Raise','Nhón bắp chân một chân','HEALTH','REPS','Beginner','A unilateral calf raise through full ankle range to build calf strength, tendon resilience, and balance.','Bài nhón gót một chân qua hết biên độ cổ chân, tăng sức mạnh bắp chuối, độ bền gân gót và thăng bằng.','Stand on one foot with light fingertip support on a wall or rail.
Keep the standing knee straight and core engaged.
Press through the ball of the foot to rise as high onto tiptoe as possible.
Lower the heel slowly back to the floor and switch legs after the set.','Đứng trên một chân, chạm nhẹ đầu ngón tay vào tường hoặc thanh vịn.
Giữ thẳng gối chân trụ và siết nhẹ cơ lõi.
Nhấn mũi bàn chân để nhón gót lên cao nhất có thể.
Hạ gót chân từ từ chạm sàn rồi đổi chân sau khi hết hiệp.',3,12,0,'BODYWEIGHT_ONLY','LEGS','leaderboard.member06@calishealth.com'),
('MPV_070','Standing Big Toe Extension','Đứng nâng duỗi ngón chân cái','HEALTH','REPS','Beginner','A foot-control mobility drill isolating big toe extension while keeping the lesser toes grounded.','Bài kiểm soát bàn chân nâng riêng ngón chân cái trong khi giữ bốn ngón còn lại áp sàn, tăng linh hoạt bàn chân.','Stand barefoot with feet hip-width apart and weight evenly distributed.
Press the four smaller toes gently into the floor.
Lift only the big toes upward as high as you can control.
Hold briefly, lower slowly, and repeat.','Đứng chân trần rộng bằng hông, phân bổ trọng lượng đều hai bàn chân.
Ấn nhẹ bốn ngón chân nhỏ xuống mặt sàn.
Nâng riêng hai ngón chân cái hướng lên cao nhất có thể.
Giữ ngắn, hạ xuống từ từ và lặp lại.',3,12,0,'BODYWEIGHT_ONLY','LEGS','leaderboard.member04@calishealth.com'),
('MPV_071','Ankle Swivels','Xoay đảo cổ chân','HEALTH','REPS','Beginner','A controlled ankle inversion and eversion drill that mobilizes the subtalar joint and improves ankle control.','Động tác xoay lật cổ chân trong – ngoài có kiểm soát, giúp linh hoạt khớp dưới sên và tăng kiểm soát cổ chân.','Stand or sit with feet flat on the floor and knees aligned.
Gently roll the ankles outward onto the outer edges of the feet.
Smoothly swivel inward toward the inner arches without pain.
Move slowly with control through each repetition.','Đứng hoặc ngồi với hai bàn chân đặt phẳng sàn, đầu gối thẳng trục.
Nhẹ nhàng lật cổ chân ra ngoài sang mép ngoài bàn chân.
Xoay mượt mà vào trong hướng về lòng bàn chân trong ngưỡng thoải mái.
Di chuyển chậm rãi có kiểm soát qua từng lần tập.',3,15,0,'BODYWEIGHT_ONLY','LEGS','leaderboard.member05@calishealth.com'),
('MPV_072','Prone Hyperextension','Nằm sấp nâng ngực duỗi lưng','HEALTH','REPS','Beginner','A floor back-extension exercise lifting the chest off the ground to strengthen the erector spinae and upper back.','Bài duỗi lưng nằm sấp nâng ngực rời sàn, giúp tăng sức mạnh cơ dựng sống và nhóm cơ lưng trên.','Lie face down with legs extended, toes pointed, and hands beside the temples.
Brace the glutes and core while keeping the neck neutral.
Lift the chest smoothly off the floor using the back muscles.
Pause briefly at the top and lower back down with control.','Nằm sấp duỗi thẳng chân, mũi chân duỗi và đặt tay nhẹ cạnh thái dương.
Siết nhẹ cơ mông và cơ bụng, giữ cổ thẳng tự nhiên.
Nâng ngực mượt mà rời khỏi sàn bằng lực cơ lưng.
Dừng ngắn ở đỉnh rồi hạ xuống có kiểm soát.',3,12,0,'BODYWEIGHT_ONLY','PULL','leaderboard.member06@calishealth.com'),
('MPV_073','Pike Compression Pulse','Ngồi nhấp nâng chân nén chữ V','HEALTH','REPS','Intermediate','A seated pike compression drill pulsing straight legs upward to build hip-flexor power for L-sits and presses.','Bài nén cơ gập hông ở tư thế ngồi khép chân, nhấp nâng hai chân thẳng lên cao phục vụ L-sit và press handstand.','Sit with legs straight together in front and hands placed beside the knees.
Lean the torso slightly forward with chest open and knees locked.
Lift both straight legs off the floor and pulse upward in a tight range.
Keep toes pointed and lower smoothly at the end of the set.','Ngồi duỗi thẳng hai chân khép sát về trước, đặt tay trên sàn ngang tầm gối.
Hơi nghiêng thân về trước, mở ngực và khóa thẳng đầu gối.
Nhấc cả hai chân thẳng rời sàn và nhấp lên trên trong biên độ gọn.
Giữ mũi chân duỗi thẳng và hạ chân từ từ khi hết hiệp.',3,12,0,'BODYWEIGHT_ONLY','CORE','leaderboard.member04@calishealth.com'),
('MPV_074','Pseudo Planche Push-up Hold','Giữ chống đẩy Pseudo Planche','HEALTH','HOLD','Intermediate','An isometric lean hold in a pseudo planche push-up position to condition anterior deltoids, wrists, and core.','Bài giữ tĩnh tư thế nghiêng vai về trước của pseudo planche push-up, rèn vai trước, cổ tay và cơ lõi.','Start in a high plank with hands placed near the lower ribs and fingers angled out.
Protract the shoulder blades and lean the shoulders forward past the wrists.
Keep the body in one hollow line with glutes and core squeezed.
Hold steadily while breathing, then shift weight back to release.','Vào tư thế plank cao, đặt tay lùi ngang sườn dưới và xoay nhẹ mũi tay ra ngoài.
Đẩy căng bả vai và nghiêng vai về trước vượt qua cổ tay.
Giữ thân trên một đường thẳng siết chặt cơ bụng và cơ mông.
Giữ vững nhịp thở đều rồi lùi trọng tâm về sau để thoát thế.',1,0,20,'BODYWEIGHT_ONLY','PUSH','leaderboard.member05@calishealth.com'),
('MPV_075','Ring Support Swing','Đung đưa kiểm soát trên vòng','HEALTH','REPS','Advanced','A dynamic ring support drill introducing small controlled swings to train shoulder stability under movement.','Bài giữ chống trên vòng kết hợp nhịp đung đưa biên độ nhỏ có kiểm soát, rèn độ vững vai khi chuyển động.','Press into a strong ring support hold with elbows locked and shoulders depressed.
Brace the entire body into a tight hollow line.
Initiate a small, controlled forward-and-back swing from the shoulders.
Stabilize back to a still support hold before dismounting.','Đẩy người lên tư thế chống trên vòng vững chắc, khóa khuỷu và hạ thấp vai.
Siết toàn thân tạo đường thẳng căng cứng.
Tạo nhịp đung đưa tiến – lùi biên độ nhỏ có kiểm soát từ khớp vai.
Ổn định lại về tư thế chống đứng yên trước khi hạ xuống.',3,10,0,'RINGS','PUSH','leaderboard.member06@calishealth.com'),
('MPV_076','Scapular Push-up','Chống đẩy bả vai','HEALTH','REPS','Beginner','A straight-arm plank drill retracting and protracting the shoulder blades to build serratus anterior strength.','Bài tập plank giữ thẳng tay, khép và đẩy rộng hai bả vai để tăng sức mạnh cơ răng cưa trước và ổn định vai.','Set up in a high plank with hands under shoulders and elbows locked straight.
Keep the core braced and body straight without bending the arms.
Pinch the shoulder blades together as the chest sinks slightly.
Push the floor away to spread the shoulder blades apart at the top.','Vào tư thế plank cao, tay đặt dưới vai và khóa thẳng khuỷu tay.
Siết cơ bụng giữ thân thẳng, tuyệt đối không gập khuỷu tay.
Ép hai xương bả vai sát vào nhau khi ngực hạ nhẹ xuống.
Ấn mạnh sàn để đẩy căng hai bả vai tách rộng ở vị trí cao nhất.',3,12,0,'BODYWEIGHT_ONLY','PUSH','leaderboard.member04@calishealth.com'),
('MPV_077','Incline Diamond Push-up','Chống đẩy kim cương nghiêng cao','HEALTH','REPS','Beginner','An elevated close-hand push-up with thumbs and index fingers forming a diamond to target the triceps safely.','Biến thể chống đẩy tay hẹp hình kim cương trên điểm tựa cao, giúp tập trung vào cơ tay sau và ngực trong.','Place hands on a sturdy bench with thumbs and index fingers touching in a diamond.
Step feet back into a straight plank line from head to heels.
Lower the chest toward the hands with elbows tucked close to the torso.
Press back up to full arm extension while keeping the core tight.','Đặt tay lên ghế chắc chắn, ngón cái và ngón trỏ chạm nhau tạo hình kim cương.
Bước chân ra sau tạo đường thẳng plank từ đầu đến gót chân.
Hạ ngực về phía hai tay, giữ khuỷu khép gần thân.
Đẩy thẳng tay trở lại vị trí ban đầu và giữ siết cơ lõi.',3,12,0,'BENCH','PUSH','leaderboard.member05@calishealth.com'),
('MPV_078','Lying Flutter Kicks','Nằm ngửa đá chân cắt kéo dọc','HEALTH','REPS','Beginner','A floor core exercise performing rapid controlled vertical leg kicks while keeping the lower back pressed down.','Bài cơ bụng nằm sàn thực hiện nhịp đá chân lên xuống liên tục có kiểm soát, giữ lưng dưới áp sát sàn.','Lie flat on your back with hands beside the hips and lower back pressed down.
Raise both straight legs a few inches off the ground with pointed toes.
Kick the legs up and down alternately in a steady, controlled rhythm.
Keep breathing smoothly and lower the legs gently after finishing.','Nằm ngửa trên sàn, hai tay đặt cạnh hông và ép lưng dưới chạm sàn.
Nâng hai chân duỗi thẳng cách mặt sàn vài centimet, duỗi mũi chân.
Đá hai chân lên xuống luân phiên theo nhịp đều và có kiểm soát.
Giữ nhịp thở đều và hạ chân nhẹ nhàng khi kết thúc.',3,20,0,'BODYWEIGHT_ONLY','CORE','leaderboard.member06@calishealth.com'),
('MPV_079','Heel Walking','Đi bộ bằng gót chân','HEALTH','HOLD','Beginner','Walking forward on the heels with toes lifted to strengthen the shin muscles and improve ankle dorsiflexion.','Bài đi bộ trên gót chân với mũi chân nhấc cao, giúp tăng sức mạnh cơ ống đồng và cải thiện gập cổ chân.','Stand tall and pull the front of both feet upward so only the heels touch the floor.
Keep the knees straight and posture upright without leaning back.
Take short, controlled steps forward on your heels.
Continue smoothly for the set time, then lower the feet.','Đứng thẳng và nhấc mũi hai bàn chân lên cao sao cho chỉ còn gót chạm sàn.
Giữ thẳng đầu gối và thân người thẳng đứng, không ngả người ra sau.
Bước các bước nhỏ có kiểm soát về phía trước bằng gót chân.
Tiếp tục di chuyển đều đặn hết thời gian rồi hạ bàn chân xuống.',1,0,30,'BODYWEIGHT_ONLY','LEGS','leaderboard.member04@calishealth.com'),
('MPV_080','Toe Walking','Đi bộ nhón mũi chân','HEALTH','HOLD','Beginner','Walking on the balls of the feet with heels elevated high to build calf endurance and foot-arch stability.','Bài đi bộ nhón cao gót trên mũi bàn chân, rèn sức bền bắp chân và độ vững vòm bàn chân.','Rise up onto the balls of both feet with heels lifted as high as possible.
Keep the knees straight, core braced, and ankles aligned.
Walk forward with smooth, deliberate steps without dropping the heels.
Maintain balance until the duration finishes, then lower slowly.','Nhón cao người lên hai mũi bàn chân, nâng gót cao nhất có thể.
Giữ thẳng gối, siết nhẹ cơ bụng và giữ cổ chân thẳng trục.
Bước đi về trước từng bước đều đặn, không để hạ thấp gót chân.
Duy trì thăng bằng đến hết thời gian rồi hạ gót từ từ.',1,0,30,'BODYWEIGHT_ONLY','LEGS','leaderboard.member05@calishealth.com'),
('MPV_081','Walking','Đi bộ nhịp điệu cơ bản','HEALTH','HOLD','Beginner','A brisk, natural-stride walking drill promoting full-body rhythm, posture alignment, and active recovery.','Bài đi bộ sải bước tự nhiên giúp điều hòa nhịp thở, căn chỉnh tư thế cột sống và phục hồi vận động.','Stand tall with head neutral, shoulders relaxed, and core lightly engaged.
Step forward smoothly rolling from heel through midfoot to toes.
Allow the arms to swing naturally opposite the legs.
Keep an even pace and steady breathing throughout.','Đứng thẳng tự nhiên, đầu nhìn thẳng, thả lỏng vai và siết nhẹ cơ bụng.
Bước chân mượt mà, tiếp đất từ gót lăn qua lòng bàn chân tới mũi chân.
Để hai tay vung tự nhiên nhịp nhàng đối xứng với bước chân.
Duy trì tốc độ ổn định và nhịp thở đều suốt bài tập.',1,0,60,'BODYWEIGHT_ONLY','LEGS','leaderboard.member06@calishealth.com'),
('MPV_082','Butt Walk','Đi bộ bằng hông trên sàn','HEALTH','REPS','Beginner','A seated floor locomotion drill shifting hips forward and backward to mobilize the pelvis, spine, and core.','Bài di chuyển trên sàn ở tư thế ngồi bằng cách nhích luân phiên hai bên hông, tăng linh hoạt khung chậu và cơ lõi.','Sit tall on the floor with legs extended straight in front and arms bent.
Lift one hip slightly and shift that leg and glute forward.
Alternate sides to walk forward across the floor without using the hands.
Reverse the movement backward for balanced pelvic control.','Ngồi thẳng lưng trên sàn, hai chân duỗi thẳng về trước và gập khuỷu tay.
Nhấc nhẹ một bên hông và đẩy chân cùng mông bên đó tiến lên trước.
Luân phiên đổi bên để tiến về trước trên sàn mà không chống tay.
Di chuyển ngược lại về phía sau để cân bằng kiểm soát khung chậu.',3,16,0,'BODYWEIGHT_ONLY','CORE','leaderboard.member04@calishealth.com'),
('MPV_083','Bear Crawl','Bò tư thế gấu (Bear Crawl)','HEALTH','HOLD','Intermediate','A contralateral quadruped crawl with knees hovering off the floor to build core stability and coordination.','Bài bò bốn điểm với đầu gối nhấc khỏi sàn, phối hợp tay chân chéo bên giúp tăng ổn định cơ lõi và vai.','Start on hands and knees with knees hovering just above the floor.
Keep the back flat and hips level without swaying side to side.
Step the right hand and left foot forward together in a short step.
Alternate sides smoothly with steady breathing.','Bắt đầu ở tư thế bốn điểm với hai gối nhấc cách mặt sàn vài centimet.
Giữ lưng phẳng và hông ngang bằng, hạn chế lắc lư sang hai bên.
Bước đồng thời tay phải và chân trái về trước một bước ngắn.
Luân phiên đổi bên mượt mà kết hợp nhịp thở đều.',1,0,30,'BODYWEIGHT_ONLY','CORE','leaderboard.member05@calishealth.com'),
('MPV_084','Arch Body Flutter Kicks','Nằm sấp đá chân tư thế cánh cung','HEALTH','REPS','Intermediate','A prone arch-body drill alternating straight-leg kicks to strengthen the lower back, glutes, and hamstrings.','Bài tập chuỗi cơ sau ở tư thế nằm sấp uốn nhẹ thân, đá luân phiên hai chân thẳng để rèn lưng dưới và mông.','Lie face down with arms extended forward or hands stacked under the chin.
Lift the chest and thighs slightly off the floor into a gentle arch.
Kick the straight legs up and down alternately with toes pointed.
Maintain steady breathing and lower smoothly at the end of the set.','Nằm sấp với hai tay duỗi thẳng về trước hoặc chồng dưới cằm.
Nhấc nhẹ ngực và đùi rời khỏi sàn tạo đường cong nhẹ.
Đá hai chân thẳng lên xuống luân phiên, duỗi mũi chân.
Duy trì nhịp thở đều và hạ người nhẹ nhàng khi hết hiệp.',3,20,0,'BODYWEIGHT_ONLY','PULL','leaderboard.member06@calishealth.com'),
('MPV_085','Tuck L-Sit','Giữ L-sit co chân trên sàn','HEALTH','HOLD','Intermediate','A floor tucked L-sit holding knees tight to the chest with straight arms to build compression and scapular depression.','Bài giữ tĩnh L-sit co gối sát ngực trên sàn với hai tay thẳng, rèn lực nén cơ lõi và hạ bả vai.','Sit on the floor and place both palms flat beside the hips.
Lock the elbows straight and push the shoulders down away from the ears.
Lift the hips and pull both knees tightly toward the chest off the floor.
Hold steadily while breathing, then lower gently to the floor.','Ngồi trên sàn và đặt hai lòng bàn tay áp phẳng ngay cạnh hông.
Khóa thẳng khuỷu tay và ấn vai hạ thấp cách xa tai.
Nâng hông lên và kéo hai đầu gối co sát về phía ngực rời khỏi sàn.
Giữ vững nhịp thở đều rồi hạ người nhẹ nhàng xuống sàn.',1,0,20,'BODYWEIGHT_ONLY','CORE','leaderboard.member04@calishealth.com'),
('MPV_086','Archer Push-up','Chống đẩy cung thủ (Archer)','HEALTH','REPS','Advanced','A wide unilateral-biased push-up shifting weight onto one pressing arm while the opposite arm extends straight.','Biến thể chống đẩy rộng tay dồn lực sang một bên tay đẩy trong khi tay đối diện duỗi thẳng sang ngang.','Set up in a wide high plank with hands placed well outside shoulder width.
Brace the core and lower the chest toward one hand by bending that elbow.
Keep the opposite arm straight out to the side with fingers pointing outward.
Press back up to the center and alternate sides each repetition.','Vào tư thế plank cao rộng tay, đặt hai tay rộng hơn vai nhiều lần.
Siết cơ bụng và hạ ngực về phía một tay bằng cách gập khuỷu bên đó.
Duỗi thẳng tay đối diện sang ngang, các ngón tay hướng ra ngoài.
Đẩy người trở về giữa và luân phiên đổi bên sau mỗi lần.',3,8,0,'BODYWEIGHT_ONLY','PUSH','leaderboard.member05@calishealth.com'),
('MPV_087','Patrick Step to Reverse Lunge','Bước Patrick kết hợp Lunge lùi','HEALTH','REPS','Intermediate','A knee-resilience combo pairing a forward Patrick step-down with a controlled reverse lunge on the same leg.','Chuỗi kết hợp tăng sức bền khớp gối giữa bước hạ Patrick về trước và bước lunge lùi trên cùng một chân.','Stand tall on one leg with core braced and torso upright.
Bend the standing knee forward over the toes to tap the opposite heel in front.
Return upright, then immediately step that same free leg back into a reverse lunge.
Drive through the front foot to stand tall and repeat before switching legs.','Đứng thẳng trên một chân trụ, siết cơ bụng và giữ thân thẳng đứng.
Gập gối chân trụ hướng qua mũi chân để chạm nhẹ gót chân kia phía trước.
Đứng thẳng lại, sau đó bước ngay chân tự do ra sau thành tư thế lunge lùi.
Đạp mạnh chân trước đứng thẳng lên và lặp lại trước khi đổi chân.',3,8,0,'BODYWEIGHT_ONLY','LEGS','leaderboard.member06@calishealth.com');

INSERT INTO exercises
    (code, name, name_vi, type, category, difficulty_level, instructions, instructions_vi,
     execution_steps, execution_steps_vi, default_sets, default_reps, duration, source,
     moderation_status, active, equipment, movement_group, share_with_community, has_reference,
     created_by, updated_at)
SELECT s.code, s.name, s.name_vi, s.type, s.category, s.difficulty_level, s.instructions,
       s.instructions_vi, s.execution_steps, s.execution_steps_vi, s.default_sets,
       s.default_reps, s.duration, 'CUSTOM', 'ACTIVE', 1, s.equipment, s.movement_group, 1, 0,
       u.id, NOW(6)
FROM seed_member_exercises_v132 s
JOIN users u ON u.email = s.owner_email
WHERE NOT EXISTS (SELECT 1 FROM exercises existing WHERE existing.code = s.code);

-- ----------------------------------------------------------------
-- 2) NHOM CO BAP
-- ----------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS seed_member_muscle_groups_v132;
CREATE TEMPORARY TABLE seed_member_muscle_groups_v132 (
    exercise_code VARCHAR(30) NOT NULL,
    muscle_name   VARCHAR(80) NOT NULL,
    PRIMARY KEY (exercise_code, muscle_name)
) ENGINE=InnoDB;

INSERT INTO seed_member_muscle_groups_v132 (exercise_code, muscle_name) VALUES
('MPV_001','Chest'),
('MPV_001','Arms'),
('MPV_001','Shoulders'),
('MPV_002','Chest'),
('MPV_002','Arms'),
('MPV_002','Shoulders'),
('MPV_003','Arms'),
('MPV_003','Shoulders'),
('MPV_003','Chest'),
('MPV_004','Core'),
('MPV_004','Shoulders'),
('MPV_004','Arms'),
('MPV_005','Core'),
('MPV_005','Arms'),
('MPV_005','Shoulders'),
('MPV_006','Shoulders'),
('MPV_006','Arms'),
('MPV_006','Core'),
('MPV_007','Shoulders'),
('MPV_007','Core'),
('MPV_007','Arms'),
('MPV_008','Shoulders'),
('MPV_008','Core'),
('MPV_008','Arms'),
('MPV_009','Core'),
('MPV_009','Arms'),
('MPV_009','Legs'),
('MPV_010','Core'),
('MPV_010','Legs'),
('MPV_010','Arms'),
('MPV_011','Shoulders'),
('MPV_011','Chest'),
('MPV_011','Arms'),
('MPV_011','Core'),
('MPV_012','Shoulders'),
('MPV_012','Arms'),
('MPV_012','Core'),
('MPV_013','Chest'),
('MPV_013','Arms'),
('MPV_013','Shoulders'),
('MPV_014','Chest'),
('MPV_014','Core'),
('MPV_014','Arms'),
('MPV_015','Chest'),
('MPV_015','Shoulders'),
('MPV_015','Back'),
('MPV_015','Arms'),
('MPV_016','Arms'),
('MPV_016','Shoulders'),
('MPV_017','Back'),
('MPV_017','Shoulders'),
('MPV_017','Legs'),
('MPV_017','Core'),
('MPV_018','Core'),
('MPV_019','Chest'),
('MPV_019','Back'),
('MPV_019','Shoulders'),
('MPV_020','Arms'),
('MPV_021','Back'),
('MPV_021','Core'),
('MPV_021','Shoulders'),
('MPV_022','Shoulders'),
('MPV_022','Back'),
('MPV_023','Back'),
('MPV_023','Core'),
('MPV_023','Chest'),
('MPV_024','Legs'),
('MPV_024','Core'),
('MPV_025','Legs'),
('MPV_025','Core'),
('MPV_026','Legs'),
('MPV_027','Legs'),
('MPV_027','Back'),
('MPV_028','Legs'),
('MPV_029','Legs'),
('MPV_030','Back'),
('MPV_030','Shoulders'),
('MPV_030','Arms'),
('MPV_031','Chest'),
('MPV_031','Shoulders'),
('MPV_031','Arms'),
('MPV_032','Back'),
('MPV_032','Arms'),
('MPV_032','Shoulders'),
('MPV_033','Back'),
('MPV_033','Shoulders'),
('MPV_034','Chest'),
('MPV_034','Shoulders'),
('MPV_034','Arms'),
('MPV_035','Arms'),
('MPV_035','Back'),
('MPV_035','Shoulders'),
('MPV_036','Core'),
('MPV_036','Legs'),
('MPV_037','Back'),
('MPV_037','Arms'),
('MPV_037','Shoulders'),
('MPV_038','Shoulders'),
('MPV_038','Chest'),
('MPV_038','Back'),
('MPV_039','Back'),
('MPV_039','Arms'),
('MPV_039','Core'),
('MPV_040','Back'),
('MPV_040','Arms'),
('MPV_040','Shoulders'),
('MPV_041','Chest'),
('MPV_041','Shoulders'),
('MPV_041','Arms'),
('MPV_042','Arms'),
('MPV_042','Back'),
('MPV_042','Shoulders'),
('MPV_043','Core'),
('MPV_043','Legs'),
('MPV_044','Core'),
('MPV_044','Legs'),
('MPV_045','Core'),
('MPV_045','Shoulders'),
('MPV_045','Legs'),
('MPV_046','Core'),
('MPV_046','Shoulders'),
('MPV_047','Core'),
('MPV_047','Legs'),
('MPV_048','Core'),
('MPV_048','Legs'),
('MPV_049','Core'),
('MPV_049','Arms'),
('MPV_049','Shoulders'),
('MPV_050','Arms'),
('MPV_050','Shoulders'),
('MPV_051','Shoulders'),
('MPV_051','Back'),
('MPV_052','Back'),
('MPV_052','Shoulders'),
('MPV_053','Back'),
('MPV_053','Core'),
('MPV_053','Shoulders'),
('MPV_054','Shoulders'),
('MPV_054','Arms'),
('MPV_054','Core'),
('MPV_055','Shoulders'),
('MPV_055','Arms'),
('MPV_055','Core'),
('MPV_056','Core'),
('MPV_056','Legs'),
('MPV_057','Core'),
('MPV_057','Arms'),
('MPV_057','Legs'),
('MPV_058','Legs'),
('MPV_059','Back'),
('MPV_059','Legs'),
('MPV_059','Core'),
('MPV_060','Legs'),
('MPV_060','Core'),
('MPV_061','Legs'),
('MPV_062','Legs'),
('MPV_062','Core'),
('MPV_063','Legs'),
('MPV_063','Core'),
('MPV_064','Legs'),
('MPV_064','Core'),
('MPV_065','Legs'),
('MPV_065','Core'),
('MPV_066','Legs'),
('MPV_066','Core'),
('MPV_067','Legs'),
('MPV_068','Legs'),
('MPV_068','Core'),
('MPV_069','Legs'),
('MPV_070','Legs'),
('MPV_071','Legs'),
('MPV_072','Back'),
('MPV_072','Core'),
('MPV_073','Core'),
('MPV_073','Legs'),
('MPV_074','Shoulders'),
('MPV_074','Chest'),
('MPV_074','Core'),
('MPV_074','Arms'),
('MPV_075','Shoulders'),
('MPV_075','Core'),
('MPV_075','Arms'),
('MPV_075','Chest'),
('MPV_076','Shoulders'),
('MPV_076','Chest'),
('MPV_076','Core'),
('MPV_077','Arms'),
('MPV_077','Chest'),
('MPV_077','Shoulders'),
('MPV_078','Core'),
('MPV_078','Legs'),
('MPV_079','Legs'),
('MPV_080','Legs'),
('MPV_081','Legs'),
('MPV_081','Core'),
('MPV_082','Core'),
('MPV_082','Legs'),
('MPV_083','Core'),
('MPV_083','Shoulders'),
('MPV_083','Legs'),
('MPV_084','Back'),
('MPV_084','Legs'),
('MPV_084','Core'),
('MPV_085','Core'),
('MPV_085','Arms'),
('MPV_085','Shoulders'),
('MPV_086','Chest'),
('MPV_086','Shoulders'),
('MPV_086','Arms'),
('MPV_086','Core'),
('MPV_087','Legs'),
('MPV_087','Core');

INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM seed_member_muscle_groups_v132 s
JOIN exercises e ON e.code = s.exercise_code
JOIN muscle_groups mg ON mg.name = s.muscle_name
WHERE NOT EXISTS (
    SELECT 1 FROM exercise_muscle_groups existing
    WHERE existing.exercise_id = e.id AND existing.muscle_group_id = mg.id
);

DROP TEMPORARY TABLE IF EXISTS seed_member_muscle_groups_v132;

-- ----------------------------------------------------------------
-- 3) 45 WORKOUT (MPW_001..MPW_045)
--    Bai da bi bo (#30, #53, #86) duoc loai khoi danh sach bai cua workout.
-- ----------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS seed_member_workouts_v132;
CREATE TEMPORARY TABLE seed_member_workouts_v132 (
    code                VARCHAR(30)  NOT NULL,
    name                VARCHAR(120) NOT NULL,
    name_vi             VARCHAR(120),
    description         TEXT,
    description_vi      TEXT,
    type                VARCHAR(40),
    level               VARCHAR(30)  NOT NULL,
    total_sets          INT NOT NULL,
    estimated_duration  INT NOT NULL,
    owner_email         VARCHAR(190) NOT NULL,
    PRIMARY KEY (code)
) ENGINE=InnoDB;

INSERT INTO seed_member_workouts_v132
    (code, name, name_vi, description, description_vi, type, level, total_sets,
     estimated_duration, owner_email)
VALUES
('MPW_001','Wrist & Shoulder Warm-up','Khởi động cổ tay & vai','Short warm-up before any hand-balancing or push-up session: prepare the wrists, open the shoulders.','Khởi động ngắn trước mọi buổi trồng chuối hoặc chống đẩy: làm nóng cổ tay, mở vai.','FLEX','Beginner',6,5,'leaderboard.member04@calishealth.com'),
('MPW_002','Push-up Progression Ladder','Thang tiến chống đẩy','Push-up variants ordered from easier to harder: build volume on the easy ones, finish on the hardest.','Các biến thể chống đẩy xếp từ dễ đến khó: làm nhiều ở bài dễ, kết thúc bằng bài khó nhất.','HEALTH','Intermediate',12,14,'leaderboard.member05@calishealth.com'),
('MPW_003','Push-up Strength Circuit','Vòng tập sức mạnh chống đẩy','Three different push-up angles in one circuit for balanced chest, shoulder and triceps work.','Ba góc chống đẩy khác nhau trong một vòng tập để phát triển ngực, vai và tay sau cân đối.','HEALTH','Intermediate',12,14,'leaderboard.member06@calishealth.com'),
('MPW_004','Advanced Press Skills','Kỹ năng đẩy nâng cao','Advanced pressing skills: from push-up strength into planche and handstand pressing.','Kỹ năng đẩy nâng cao: từ sức mạnh chống đẩy lên planche và đẩy trồng chuối.','SKILL','Advanced',10,11,'leaderboard.member04@calishealth.com'),
('MPW_005','L-Sit Progression Lab','Phòng luyện L-sit','L-sit progression on the floor and parallettes: tucked, straddle, then V-sit.','Tiến trình L-sit trên sàn và xà kép: co chân, dang chân, rồi V-sit.','SKILL','Intermediate',3,1,'leaderboard.member05@calishealth.com'),
('MPW_006','Hand Balance Foundations','Nền tảng thăng bằng bằng tay','First step toward handstands: safe inverted hold plus the wrist and shoulder prep it needs.','Bước đầu tiên hướng tới trồng chuối: giữ lộn ngược an toàn cùng bài chuẩn bị cổ tay và vai.','SKILL','Beginner',6,5,'leaderboard.member06@calishealth.com'),
('MPW_007','Inverted Balance Builder','Xây thăng bằng lộn ngược','Advanced inverted control: forearm stand and elbow lever, opened up with wheel pose.','Kiểm soát lộn ngược nâng cao: trồng chuối cẳng tay và giữ trên khuỷu, mở vai bằng tư thế bánh xe.','SKILL','Advanced',4,2,'leaderboard.member04@calishealth.com'),
('MPW_008','Core Tension Holds','Giữ căng cơ lõi','Isometric core tension on the hands: lever, planche and L-sit family.','Giữ căng cơ lõi trên tay: nhóm lever, planche và L-sit.','SKILL','Intermediate',4,2,'leaderboard.member05@calishealth.com'),
('MPW_009','Backbend & Chest Opener','Ưỡn lưng & mở ngực','Open the chest, shoulders and hip flexors, then finish with slow diaphragmatic breathing.','Mở ngực, vai và cơ gập hông, kết thúc bằng thở cơ hoành chậm.','FLEX','Intermediate',4,3,'leaderboard.member06@calishealth.com'),
('MPW_010','Hip Mobility Flow','Chuỗi linh hoạt hông','Open the hips from every angle: lunge, frog, glute and pancake.','Mở hông từ nhiều hướng: lunge, ếch, mông và pancake.','FLEX','Intermediate',4,3,'leaderboard.member04@calishealth.com'),
('MPW_011','Front Split Prep','Chuẩn bị xoạc dọc','Progressive work toward the front split: stretch the hamstring and hip flexor first.','Luyện dần tiến tới xoạc dọc: kéo giãn gân kheo và cơ gập hông trước.','FLEX','Advanced',3,2,'leaderboard.member05@calishealth.com'),
('MPW_012','Middle Split Prep','Chuẩn bị xoạc ngang','Progressive work toward the middle split: open the adductors before the final hold.','Luyện dần tiến tới xoạc ngang: mở cơ khép trước khi giữ tư thế cuối.','FLEX','Advanced',3,2,'leaderboard.member06@calishealth.com'),
('MPW_013','Hamstring & Lower Back Release','Thả lỏng gân kheo & lưng dưới','Gentle release for tight hamstrings and lower back after sitting for a long time.','Thả lỏng nhẹ gân kheo và lưng dưới sau khi ngồi lâu.','FLEX','Beginner',3,2,'leaderboard.member04@calishealth.com'),
('MPW_014','Post-Session Cooldown','Hạ nhiệt sau buổi tập','Five-minute cooldown after any workout: breathing, chest, hips, shoulders.','Hạ nhiệt 5 phút sau mọi buổi tập: thở, ngực, hông, vai.','FLEX','Beginner',4,3,'leaderboard.member05@calishealth.com'),
('MPW_015','Wrist Recovery & Breathing Reset','Hồi phục cổ tay & thở thư giãn','Recovery day for the wrists and shoulders after handstand or planche work.','Ngày hồi phục cổ tay – vai sau các buổi trồng chuối hoặc planche.','FLEX','Beginner',4,3,'leaderboard.member06@calishealth.com'),
('MPW_016','Upper Back & Thoracic Opener','Mở lưng trên & cột sống ngực','Mobilize the thoracic spine and open the lats and shoulders before upper-body pulling work.','Làm linh hoạt cột sống ngực và mở cơ xô, vai trước các buổi tập kéo thân trên.','FLEX','Beginner',7,7,'leaderboard.member04@calishealth.com'),
('MPW_017','Shoulder Extension & German Hang Prep','Mở khớp vai sau & Chuẩn bị German Hang','Safely open anterior shoulders and biceps tendons to prepare for skin-the-cat and German hang.','Mở mặt trước khớp vai và gân tay trước an toàn để chuẩn bị cho tư thế German hang trên vòng.','FLEX','Intermediate',8,7,'leaderboard.member05@calishealth.com'),
('MPW_018','Posterior Chain & Spine Decompression','Giãn chuỗi cơ sau & Giải áp cột sống','Loaded and unloaded spinal flexion drills to lengthen hamstrings, calves and lower back.','Chuỗi bài cuộn giãn cột sống giúp kéo dài gân kheo, bắp chân và giảm căng vùng lưng dưới.','FLEX','Intermediate',7,6,'leaderboard.member06@calishealth.com'),
('MPW_019','Ankle & Adductor Mobility Flow','Chuỗi linh hoạt cổ chân & cơ khép hông','Improve ankle dorsiflexion, big toe extension and groin mobility for deep squats.','Cải thiện độ gập cổ chân, duỗi ngón cái và mở khớp háng ngang để vào tư thế squat sâu.','FLEX','Beginner',12,11,'leaderboard.member04@calishealth.com'),
('MPW_020','Full-Body Joint Prep & Mobility','Khởi động khớp & Linh hoạt toàn thân','Head-to-toe mobility warm-up covering thoracic spine, hips, adductors and ankles.','Khởi động linh hoạt từ trên xuống dưới gồm cột sống ngực, khớp hông, cơ khép và cổ chân.','FLEX','Beginner',9,8,'leaderboard.member05@calishealth.com'),
('MPW_021','Beginner Pulling & Back Builder','Nền tảng sức mạnh kéo & lưng','Build foundational horizontal and scapular pulling strength using rows, bands and floor back work.','Xây dựng sức mạnh kéo ngang và kiểm soát bả vai cơ bản với kéo xà thấp, dây kháng lực và duỗi lưng.','HEALTH','Beginner',10,12,'leaderboard.member06@calishealth.com'),
('MPW_022','Scapular Control & Band Pulls','Kiểm soát bả vai & Kéo kháng lực','Master scapular depression and retraction on rings and bands to build clean pulling mechanics.','Làm chủ chuyển động hạ và khép bả vai trên vòng treo và dây kháng lực để kéo đúng kỹ thuật.','HEALTH','Beginner',12,14,'leaderboard.member04@calishealth.com'),
('MPW_023','Ring Pulling & False-Grip Prep','Kéo vòng treo & nền tảng False Grip','Develop scapular control, false-grip endurance and unilateral ring rowing strength.','Phát triển kiểm soát bả vai, sức bền tay cầm false grip và sức mạnh kéo một bên trên vòng treo.','SKILL','Intermediate',10,12,'leaderboard.member05@calishealth.com'),
('MPW_024','Unilateral Ring Row Progression','Tiến trình kéo vòng treo một tay','Progress from bilateral rows to archer and single-arm ring rows for anti-rotation back strength.','Tăng dần độ khó từ kéo hai tay sang cung thủ và kéo một tay trên vòng để chống xoay thân người.','HEALTH','Intermediate',9,12,'leaderboard.member06@calishealth.com'),
('MPW_025','Biceps Tendon & Pelikan Conditioning','Tăng cường gân tay trước & Kéo Pelikan','Condition straight-arm biceps tendons and shoulder extension with ring curls and German hangs.','Gia cố gân cơ tay trước và độ mở khớp vai với cuộn vòng Pelikan và giữ German hang.','SKILL','Advanced',8,9,'leaderboard.member04@calishealth.com'),
('MPW_026','False-Grip & Muscle-Up Transition Prep','Luyện False Grip & Chuyển tiếp Muscle-Up','Build wrist-flexed false-grip hang endurance and pulling height needed for strict ring muscle-ups.','Xây dựng sức bền treo false grip và chiều cao kéo xà cần thiết cho kỹ thuật ring muscle-up chuẩn.','SKILL','Advanced',10,11,'leaderboard.member05@calishealth.com'),
('MPW_027','Advanced Ring & Lever Strength','Sức mạnh vòng treo & Front Lever','High-tension straight-arm and bent-arm pulling strength for front lever and ring mastery.','Sức mạnh kéo thẳng tay và gập tay cường độ cao cho front lever và kiểm soát vòng treo nâng cao.','SKILL','Advanced',10,12,'leaderboard.member06@calishealth.com'),
('MPW_028','Beginner Push & Triceps Foundation','Nền tảng đẩy & tay sau cơ bản','Entry-level pushing workout focusing on scapular stability, incline press and controlled dip negatives.','Buổi tập đẩy cho người mới tập trung vào ổn định bả vai, chống đẩy nghiêng cao và hạ người dip.','HEALTH','Beginner',12,14,'leaderboard.member04@calishealth.com'),
('MPW_029','Dip & Triceps Strength Builder','Xây dựng sức mạnh Dip & Tay sau','Strengthen elbows, triceps and lower chest through controlled dip negatives, support holds and extensions.','Tăng sức mạnh khuỷu tay, tay sau và ngực dưới qua bài hạ dip chậm, giữ chống xà và duỗi tay sau.','HEALTH','Intermediate',12,14,'leaderboard.member05@calishealth.com'),
('MPW_030','Planche Lean & Handstand Control','Kiểm soát Planche Lean & Trồng chuối','Build straight-arm shoulder protraction and inverted wall control for planche and handstand skills.','Xây dựng lực đẩy thẳng tay khóa vai và kiểm soát trồng chuối dựa tường cho planche và handstand.','SKILL','Intermediate',10,11,'leaderboard.member06@calishealth.com'),
('MPW_031','Handstand Shoulder Endurance','Sức bền vai cho Trồng chuối','Condition shoulder elevation and hand shifting under bodyweight load on bars and against the wall.','Tăng sức bền nhún vai đẩy cao và chuyển trọng tâm tay trên xà kép cũng như dựa tường.','SKILL','Intermediate',12,13,'leaderboard.member04@calishealth.com'),
('MPW_032','Unilateral Push & Chest Power','Sức mạnh đẩy một bên & Ngực vai','Progress from incline diamond push-ups to archer push-ups and ring support stability.','Phát triển từ chống đẩy kim cương nghiêng cao lên chống đẩy cung thủ và giữ thăng bằng trên vòng.','HEALTH','Intermediate',10,12,'leaderboard.member05@calishealth.com'),
('MPW_033','Ring Support & Unilateral Push','Chống vòng treo & Đẩy một bên','Master ring support stability before progressing to Bulgarian dips and one-arm archer push-ups.','Làm chủ độ ổn định chống trên vòng treo trước khi tập Bulgarian dip và chống đẩy cung thủ.','SKILL','Advanced',10,13,'leaderboard.member06@calishealth.com'),
('MPW_034','Advanced Straight-Arm & Ring Press','Đẩy thẳng tay & Ép vòng treo nâng cao','Combine pseudo planche leans, ring support swings and deep Bulgarian ring dips for elite pushing power.','Kết hợp giữ nghiêng pseudo planche, đung đưa trên vòng và Bulgarian dip sâu cho sức đẩy đỉnh cao.','SKILL','Advanced',8,9,'leaderboard.member04@calishealth.com'),
('MPW_035','Beginner Core & Ground Locomotion','Cơ lõi cơ bản & Di chuyển sàn','Strengthen deep abdominal control and hip stability with floor holds, kicks and locomotion drills.','Tăng cường kiểm soát bụng sâu và ổn định hông qua các bài giữ tĩnh, đá chân và di chuyển sàn.','HEALTH','Beginner',10,14,'leaderboard.member05@calishealth.com'),
('MPW_036','Animal Flow & Crawling Conditioning','Thể lực di chuyển sàn & Bò gấu','Full-body coordination and core endurance using bear holds, bear crawls and seated hip walks.','Phối hợp toàn thân và sức bền cơ lõi qua chuỗi giữ bear plank, bò gấu và đi bộ bằng hông.','HEALTH','Beginner',8,8,'leaderboard.member06@calishealth.com'),
('MPW_037','Hollow & Arch Body Tension Circuit','Vòng tập căng thân trước & chuỗi sau','Balance anterior core kicks and crunches with posterior arch holds for full trunk stiffness.','Cân bằng các bài đá chân bụng dưới với giữ căng lưng sau để tạo độ cứng trục thân người.','HEALTH','Intermediate',12,17,'leaderboard.member04@calishealth.com'),
('MPW_038','Bar Hanging Core & Obliques','Cơ lõi treo xà & Cơ liên sườn','Dynamic hanging leg raises combined with rotational side planks and crawling for full core stability.','Các bài nâng chân treo xà kết hợp side plank xoay người và bò gấu giúp siết chặt toàn diện cơ lõi.','HEALTH','Intermediate',10,12,'leaderboard.member05@calishealth.com'),
('MPW_039','Pike Compression & Floor L-Sit','Nén cơ gập hông & L-Sit sàn','Targeted hip-flexor compression drills to unlock a clean floor L-sit and press-to-handstand.','Chuỗi bài nén cơ gập hông chuyên sâu giúp mở khóa L-sit trên sàn và kỹ thuật ép trồng chuối.','SKILL','Intermediate',8,8,'leaderboard.member06@calishealth.com'),
('MPW_040','Advanced Compression & Posterior Chain','Nén cơ nâng cao & Chuỗi cơ sau','High-intensity straddle compression and parallel bar lifts balanced with posterior chain tension.','Bài nén dang chân cường độ cao và nâng chân trên xà kép cân bằng cùng sức bền chuỗi cơ sau.','SKILL','Advanced',10,12,'leaderboard.member04@calishealth.com'),
('MPW_041','Ankle, Foot & Tibialis Conditioning','Tăng cường cổ chân, bàn chân & ống đồng','Bulletproof the lower legs, ankles and arches with walking drills, calf raises and tibialis work.','Gia cố cổ chân, vòm bàn chân và cơ chày trước qua các bài đi bộ chuyên biệt và nhón bắp chân.','HEALTH','Beginner',14,15,'leaderboard.member05@calishealth.com'),
('MPW_042','Glute & Hip Stability Circuit','Vòng tập ổn định mông & khớp hông','Activate and strengthen the glutes, hip abductors and adductors with controlled floor movements.','Kích hoạt và làm khỏe cơ mông, cơ dạng và cơ khép hông bằng các chuyển động kiểm soát trên sàn.','HEALTH','Beginner',15,20,'leaderboard.member06@calishealth.com'),
('MPW_043','Lower Body Strength & Knee Resilience','Sức mạnh thân dưới & Bảo vệ khớp gối','Build unilateral leg strength, lateral mobility and isometric endurance for resilient knees.','Xây dựng sức mạnh chân một bên, linh hoạt ngang và sức bền tĩnh giúp khớp gối khỏe vững.','HEALTH','Intermediate',10,10,'leaderboard.member04@calishealth.com'),
('MPW_044','Lateral Squat & Horse Stance Endurance','Squat ngang & Sức bền Trung bình tấn','Develop inner-thigh flexibility and isometric quad endurance with sumo squats, Cossacks and horse stance.','Phát triển độ dẻo cơ đùi trong và sức bền tĩnh đùi trước qua Sumo Squat, Cossack và Horse Stance.','HEALTH','Intermediate',10,11,'leaderboard.member05@calishealth.com'),
('MPW_045','Explosive Legs & Posterior Mobility','Sức mạnh bùng nổ chân & Dẻo cột sống','Combine single-leg plyometric power with loaded spinal flexion and full-body strength.','Kết hợp sức mạnh bật nhảy một chân với bài kéo tạ đòn và cuộn giãn cột sống Jefferson.','HEALTH','Advanced',7,8,'leaderboard.member06@calishealth.com');

INSERT INTO workout_entries
    (code, name, name_vi, description, description_vi, type, level, source,
     moderation_status, template_status, is_shared_with_community, days_per_week,
     day_sequence, total_sets, estimated_duration, created_by, created_at, updated_at)
SELECT s.code, s.name, s.name_vi, s.description, s.description_vi, s.type, s.level, 'CUSTOM',
       'ACTIVE', 'PUBLISHED', 1, 3, 1, s.total_sets, s.estimated_duration, u.id, NOW(6), NOW(6)
FROM seed_member_workouts_v132 s
JOIN users u ON u.email = s.owner_email
WHERE NOT EXISTS (SELECT 1 FROM workout_entries existing WHERE existing.code = s.code);

DROP TEMPORARY TABLE IF EXISTS seed_member_workouts_v132;

-- ----------------------------------------------------------------
-- 4) BAI TAP TRONG TUNG WORKOUT (display_order 0-based)
-- ----------------------------------------------------------------
INSERT INTO workout_exercises (workout_id, exercise_id, display_order, sets, reps,
                               duration_seconds, rest_seconds)
SELECT w.id, e.id, v.display_order, v.sets, v.reps, v.duration_seconds, v.rest_seconds
FROM (
    SELECT 'MPW_001' AS workout_code, 'MPV_016' AS exercise_code, 0 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_001' AS workout_code, 'MPV_020' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_001' AS workout_code, 'MPV_021' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 45 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_001' AS workout_code, 'MPV_022' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 40 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_002' AS workout_code, 'MPV_013' AS exercise_code, 0 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_002' AS workout_code, 'MPV_001' AS exercise_code, 1 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_002' AS workout_code, 'MPV_002' AS exercise_code, 2 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_002' AS workout_code, 'MPV_014' AS exercise_code, 3 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_003' AS workout_code, 'MPV_014' AS exercise_code, 0 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_003' AS workout_code, 'MPV_015' AS exercise_code, 1 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_003' AS workout_code, 'MPV_001' AS exercise_code, 2 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_003' AS workout_code, 'MPV_013' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_004' AS workout_code, 'MPV_003' AS exercise_code, 0 AS display_order, 3 AS sets, 5 AS reps, NULL AS duration_seconds, 90 AS rest_seconds UNION ALL
    SELECT 'MPW_004' AS workout_code, 'MPV_011' AS exercise_code, 1 AS display_order, 3 AS sets, 4 AS reps, NULL AS duration_seconds, 90 AS rest_seconds UNION ALL
    SELECT 'MPW_004' AS workout_code, 'MPV_006' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 10 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_004' AS workout_code, 'MPV_012' AS exercise_code, 3 AS display_order, 3 AS sets, 3 AS reps, NULL AS duration_seconds, 90 AS rest_seconds UNION ALL
    SELECT 'MPW_005' AS workout_code, 'MPV_005' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_005' AS workout_code, 'MPV_009' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_005' AS workout_code, 'MPV_010' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 15 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_006' AS workout_code, 'MPV_007' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_006' AS workout_code, 'MPV_016' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_006' AS workout_code, 'MPV_021' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 45 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_006' AS workout_code, 'MPV_022' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 40 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_007' AS workout_code, 'MPV_008' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 15 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_007' AS workout_code, 'MPV_007' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_007' AS workout_code, 'MPV_004' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 15 AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_007' AS workout_code, 'MPV_017' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_008' AS workout_code, 'MPV_004' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 15 AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_008' AS workout_code, 'MPV_006' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 10 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_008' AS workout_code, 'MPV_005' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_008' AS workout_code, 'MPV_009' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_009' AS workout_code, 'MPV_019' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 45 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_009' AS workout_code, 'MPV_023' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_009' AS workout_code, 'MPV_017' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_009' AS workout_code, 'MPV_018' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 60 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_010' AS workout_code, 'MPV_025' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 40 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_010' AS workout_code, 'MPV_026' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 40 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_010' AS workout_code, 'MPV_024' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_010' AS workout_code, 'MPV_027' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 45 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_011' AS workout_code, 'MPV_025' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 40 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_011' AS workout_code, 'MPV_024' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_011' AS workout_code, 'MPV_029' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_012' AS workout_code, 'MPV_026' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 40 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_012' AS workout_code, 'MPV_027' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 45 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_012' AS workout_code, 'MPV_028' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_013' AS workout_code, 'MPV_027' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 45 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_013' AS workout_code, 'MPV_023' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_013' AS workout_code, 'MPV_021' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 45 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_014' AS workout_code, 'MPV_018' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 60 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_014' AS workout_code, 'MPV_019' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 45 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_014' AS workout_code, 'MPV_022' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 40 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_014' AS workout_code, 'MPV_024' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_015' AS workout_code, 'MPV_020' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_015' AS workout_code, 'MPV_022' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 40 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_015' AS workout_code, 'MPV_019' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 45 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_015' AS workout_code, 'MPV_018' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 60 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_016' AS workout_code, 'MPV_051' AS exercise_code, 0 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_016' AS workout_code, 'MPV_052' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 25 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_016' AS workout_code, 'MPV_033' AS exercise_code, 2 AS display_order, 3 AS sets, 15 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_017' AS workout_code, 'MPV_051' AS exercise_code, 0 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_017' AS workout_code, 'MPV_052' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 25 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_017' AS workout_code, 'MPV_030' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_017' AS workout_code, 'MPV_038' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 15 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_018' AS workout_code, 'MPV_061' AS exercise_code, 0 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_018' AS workout_code, 'MPV_059' AS exercise_code, 1 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_018' AS workout_code, 'MPV_052' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 25 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_019' AS workout_code, 'MPV_071' AS exercise_code, 0 AS display_order, 3 AS sets, 15 AS reps, NULL AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_019' AS workout_code, 'MPV_070' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_019' AS workout_code, 'MPV_060' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_019' AS workout_code, 'MPV_061' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_020' AS workout_code, 'MPV_060' AS exercise_code, 0 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_020' AS workout_code, 'MPV_061' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_020' AS workout_code, 'MPV_071' AS exercise_code, 2 AS display_order, 3 AS sets, 15 AS reps, NULL AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_021' AS workout_code, 'MPV_033' AS exercise_code, 0 AS display_order, 3 AS sets, 15 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_021' AS workout_code, 'MPV_032' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_021' AS workout_code, 'MPV_072' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_021' AS workout_code, 'MPV_052' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 25 AS duration_seconds, 20 AS rest_seconds UNION ALL
    SELECT 'MPW_022' AS workout_code, 'MPV_051' AS exercise_code, 0 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_022' AS workout_code, 'MPV_033' AS exercise_code, 1 AS display_order, 3 AS sets, 15 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_022' AS workout_code, 'MPV_030' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_022' AS workout_code, 'MPV_032' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_023' AS workout_code, 'MPV_030' AS exercise_code, 0 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_023' AS workout_code, 'MPV_042' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_023' AS workout_code, 'MPV_040' AS exercise_code, 2 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_023' AS workout_code, 'MPV_039' AS exercise_code, 3 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_024' AS workout_code, 'MPV_032' AS exercise_code, 0 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_024' AS workout_code, 'MPV_040' AS exercise_code, 1 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_024' AS workout_code, 'MPV_039' AS exercise_code, 2 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_025' AS workout_code, 'MPV_033' AS exercise_code, 0 AS display_order, 3 AS sets, 15 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_025' AS workout_code, 'MPV_042' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_025' AS workout_code, 'MPV_035' AS exercise_code, 2 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 90 AS rest_seconds UNION ALL
    SELECT 'MPW_025' AS workout_code, 'MPV_038' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 15 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_026' AS workout_code, 'MPV_030' AS exercise_code, 0 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_026' AS workout_code, 'MPV_042' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_026' AS workout_code, 'MPV_037' AS exercise_code, 2 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_026' AS workout_code, 'MPV_034' AS exercise_code, 3 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_027' AS workout_code, 'MPV_037' AS exercise_code, 0 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_027' AS workout_code, 'MPV_053' AS exercise_code, 1 AS display_order, 3 AS sets, 5 AS reps, NULL AS duration_seconds, 90 AS rest_seconds UNION ALL
    SELECT 'MPW_027' AS workout_code, 'MPV_035' AS exercise_code, 2 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 90 AS rest_seconds UNION ALL
    SELECT 'MPW_027' AS workout_code, 'MPV_038' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 15 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_028' AS workout_code, 'MPV_076' AS exercise_code, 0 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_028' AS workout_code, 'MPV_077' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_028' AS workout_code, 'MPV_034' AS exercise_code, 2 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_028' AS workout_code, 'MPV_050' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_029' AS workout_code, 'MPV_076' AS exercise_code, 0 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_029' AS workout_code, 'MPV_055' AS exercise_code, 1 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_029' AS workout_code, 'MPV_034' AS exercise_code, 2 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_029' AS workout_code, 'MPV_050' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_030' AS workout_code, 'MPV_076' AS exercise_code, 0 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_030' AS workout_code, 'MPV_074' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_030' AS workout_code, 'MPV_055' AS exercise_code, 2 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_030' AS workout_code, 'MPV_054' AS exercise_code, 3 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_031' AS workout_code, 'MPV_051' AS exercise_code, 0 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_031' AS workout_code, 'MPV_076' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_031' AS workout_code, 'MPV_055' AS exercise_code, 2 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_031' AS workout_code, 'MPV_054' AS exercise_code, 3 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_032' AS workout_code, 'MPV_076' AS exercise_code, 0 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_032' AS workout_code, 'MPV_077' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_032' AS workout_code, 'MPV_086' AS exercise_code, 2 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_032' AS workout_code, 'MPV_031' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 25 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_033' AS workout_code, 'MPV_031' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 25 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_033' AS workout_code, 'MPV_075' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_033' AS workout_code, 'MPV_041' AS exercise_code, 2 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 90 AS rest_seconds UNION ALL
    SELECT 'MPW_033' AS workout_code, 'MPV_086' AS exercise_code, 3 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_034' AS workout_code, 'MPV_031' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 25 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_034' AS workout_code, 'MPV_074' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_034' AS workout_code, 'MPV_075' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 75 AS rest_seconds UNION ALL
    SELECT 'MPW_034' AS workout_code, 'MPV_041' AS exercise_code, 3 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 90 AS rest_seconds UNION ALL
    SELECT 'MPW_035' AS workout_code, 'MPV_045' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_035' AS workout_code, 'MPV_043' AS exercise_code, 1 AS display_order, 3 AS sets, 20 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_035' AS workout_code, 'MPV_078' AS exercise_code, 2 AS display_order, 3 AS sets, 20 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_035' AS workout_code, 'MPV_082' AS exercise_code, 3 AS display_order, 3 AS sets, 16 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_036' AS workout_code, 'MPV_045' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_036' AS workout_code, 'MPV_083' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_036' AS workout_code, 'MPV_082' AS exercise_code, 2 AS display_order, 3 AS sets, 16 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_036' AS workout_code, 'MPV_046' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_037' AS workout_code, 'MPV_043' AS exercise_code, 0 AS display_order, 3 AS sets, 20 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_037' AS workout_code, 'MPV_044' AS exercise_code, 1 AS display_order, 3 AS sets, 16 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_037' AS workout_code, 'MPV_072' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_037' AS workout_code, 'MPV_084' AS exercise_code, 3 AS display_order, 3 AS sets, 20 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_038' AS workout_code, 'MPV_056' AS exercise_code, 0 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_038' AS workout_code, 'MPV_036' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_038' AS workout_code, 'MPV_046' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_038' AS workout_code, 'MPV_083' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_039' AS workout_code, 'MPV_057' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_039' AS workout_code, 'MPV_047' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_039' AS workout_code, 'MPV_073' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_039' AS workout_code, 'MPV_085' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_040' AS workout_code, 'MPV_049' AS exercise_code, 0 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_040' AS workout_code, 'MPV_048' AS exercise_code, 1 AS display_order, 1 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_040' AS workout_code, 'MPV_044' AS exercise_code, 2 AS display_order, 3 AS sets, 16 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_040' AS workout_code, 'MPV_084' AS exercise_code, 3 AS display_order, 3 AS sets, 20 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_041' AS workout_code, 'MPV_071' AS exercise_code, 0 AS display_order, 3 AS sets, 15 AS reps, NULL AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_041' AS workout_code, 'MPV_070' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_041' AS workout_code, 'MPV_079' AS exercise_code, 2 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_041' AS workout_code, 'MPV_080' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_041' AS workout_code, 'MPV_058' AS exercise_code, 4 AS display_order, 3 AS sets, 15 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_041' AS workout_code, 'MPV_069' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_042' AS workout_code, 'MPV_060' AS exercise_code, 0 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_042' AS workout_code, 'MPV_067' AS exercise_code, 1 AS display_order, 3 AS sets, 15 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_042' AS workout_code, 'MPV_066' AS exercise_code, 2 AS display_order, 3 AS sets, 20 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_042' AS workout_code, 'MPV_068' AS exercise_code, 3 AS display_order, 3 AS sets, 20 AS reps, NULL AS duration_seconds, 45 AS rest_seconds UNION ALL
    SELECT 'MPW_042' AS workout_code, 'MPV_065' AS exercise_code, 4 AS display_order, 3 AS sets, 15 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_043' AS workout_code, 'MPV_061' AS exercise_code, 0 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_043' AS workout_code, 'MPV_087' AS exercise_code, 1 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_043' AS workout_code, 'MPV_062' AS exercise_code, 2 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_043' AS workout_code, 'MPV_063' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_044' AS workout_code, 'MPV_061' AS exercise_code, 0 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_044' AS workout_code, 'MPV_065' AS exercise_code, 1 AS display_order, 3 AS sets, 15 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_044' AS workout_code, 'MPV_062' AS exercise_code, 2 AS display_order, 3 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_044' AS workout_code, 'MPV_063' AS exercise_code, 3 AS display_order, 1 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'MPW_045' AS workout_code, 'MPV_081' AS exercise_code, 0 AS display_order, 1 AS sets, NULL AS reps, 60 AS duration_seconds, 30 AS rest_seconds UNION ALL
    SELECT 'MPW_045' AS workout_code, 'MPV_064' AS exercise_code, 1 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 90 AS rest_seconds UNION ALL
    SELECT 'MPW_045' AS workout_code, 'MPV_059' AS exercise_code, 2 AS display_order, 3 AS sets, 6 AS reps, NULL AS duration_seconds, 60 AS rest_seconds
) v
JOIN workout_entries w ON w.code = v.workout_code
JOIN exercises e ON e.code = v.exercise_code
WHERE NOT EXISTS (
    SELECT 1 FROM workout_exercises existing
    WHERE existing.workout_id = w.id AND existing.display_order = v.display_order
);

-- ----------------------------------------------------------------
-- 5) KIEM TRA NHANH SAU KHI CHAY
--    SELECT source, moderation_status, COUNT(*) FROM exercises
--    WHERE code LIKE 'MPV_%' GROUP BY 1, 2;
--    SELECT template_status, COUNT(*) FROM workout_entries
--    WHERE code LIKE 'MPW_%' GROUP BY 1;
-- ----------------------------------------------------------------
