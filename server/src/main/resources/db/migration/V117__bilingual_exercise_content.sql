-- Noi dung dai cua bai tap duoc luu song ngu ngay trong DB.
--
-- Nhan ngan (cap do, nhom co, dung cu, don vi) van o tu dien client. Nhung cau mo ta,
-- cac buoc huong dan va ghi chu sinh ly lai do content manager viet, thay doi lien tuc,
-- nen khong the nhet vao code client: moi bai moi lai phai build lai front-end.
--
-- Moi cot *_vi deu DEFAULT NULL va khong bat buoc: bai chua co ban dich thi API tra null
-- va front-end roi ve ban tieng Anh. Khong bao gio hien thi mot ban dich tu sinh.

ALTER TABLE exercises
  ADD COLUMN name_vi            VARCHAR(150) DEFAULT NULL AFTER name,
  ADD COLUMN instructions_vi    TEXT         DEFAULT NULL AFTER instructions,
  ADD COLUMN execution_steps_vi TEXT         DEFAULT NULL AFTER execution_steps;

ALTER TABLE exercise_physiology_profiles
  ADD COLUMN breathing_cue_vi   VARCHAR(150) DEFAULT NULL AFTER breathing_cue,
  ADD COLUMN physiology_note_vi TEXT         DEFAULT NULL AFTER physiology_note;

ALTER TABLE workout_entries
  ADD COLUMN name_vi        VARCHAR(120) DEFAULT NULL AFTER name,
  ADD COLUMN description_vi TEXT         DEFAULT NULL AFTER description;

-- Ban dich mau cho cac bai demo chinh. Cac bai khac van de trong (front-end roi ve
-- tieng Anh) cho den khi content manager nhap ban dich o man chinh sua bai tap.
UPDATE exercises SET
  name_vi = 'Chống đẩy tường',
  instructions_vi = 'Chống đẩy tường là bài đẩy toàn thân nhẹ, phù hợp cho người mới: tăng sức mạnh ở ngực, vai và tay sau trong khi giảm áp lực lên cổ tay và vai. Đây là bước dễ hơn trước khi chuyển sang chống đẩy dốc hoặc chống đẩy trên sàn.',
  execution_steps_vi = 'Đứng đối diện một bức tường chắc chắn, cách tường khoảng một sải tay, hai chân rộng bằng hông, hai bàn tay áp phẳng lên tường ngang vai và rộng hơn vai một chút.\nSiết bụng và mông, giữ thân người thẳng từ đầu đến gót chân; tránh để hông võng xuống hay lưng dưới ưỡn.\nTừ từ gập khuỷu tay, giữ khuỷu khoảng 45 độ so với thân người thay vì xoè ngang ra, đưa ngực về phía tường.\nẤn đều lòng bàn tay để duỗi thẳng tay và trở về tư thế đầu, chuyển động có kiểm soát và thở đều.'
WHERE code = 'EX_239';

UPDATE exercises SET
  name_vi = 'Chống đẩy dốc',
  instructions_vi = 'Chống đẩy dốc là bài đẩy bằng trọng lượng cơ thể cho người mới, thực hiện với hai tay đặt trên mặt phẳng cao và chắc chắn nên chỉ phải đẩy một phần trọng lượng cơ thể. Bài tập phát triển ngực, vai trước và tay sau, đồng thời gây ít áp lực lên vai và cổ tay hơn chống đẩy trên sàn.',
  execution_steps_vi = 'Đặt tay rộng hơn vai một chút trên một mặt cao, chắc chắn như ghế băng hay bàn vững, giữ thân người thẳng từ đầu đến gót chân.\nSiết bụng, siết mông và giữ cổ trung tính; không để hông võng xuống hay lưng dưới ưỡn.\nGập khuỷu tay để hạ ngực về phía mặt tựa, giữ khuỷu khoảng 45 độ so với thân người thay vì xoè thẳng ra hai bên.\nẤn chắc lòng bàn tay để trở về tư thế đầu với nhịp độ có kiểm soát, giữ thân người luôn thẳng.'
WHERE code = 'EX_240';

UPDATE exercises SET
  name_vi = 'Chống đẩy quỳ gối',
  instructions_vi = 'Chống đẩy quỳ gối là bài đẩy bằng trọng lượng cơ thể cho người mới: đặt một phần trọng lượng lên đầu gối nên nhẹ hơn chống đẩy chuẩn. Bài tập phát triển ngực, vai trước, tay sau và độ ổn định của thân người.',
  execution_steps_vi = 'Bắt đầu ở tư thế quỳ bốn điểm, đặt tay rộng hơn vai một chút, cổ tay thẳng dưới vai.\nHạ đầu gối xuống sàn, có thể gác chéo hai cổ chân cho thoải mái, và tạo đường thẳng từ đầu đến đầu gối.\nSiết bụng và mông, rồi hạ ngực về phía sàn bằng cách gập khuỷu khoảng 45 độ so với thân người.\nẤn đều lòng bàn tay để duỗi thẳng tay và về tư thế đầu, giữ hông ngang bằng và không để lưng dưới võng.'
WHERE code = 'EX_241';

UPDATE exercises SET
  name_vi = 'Chống đẩy chuẩn',
  instructions_vi = 'Chống đẩy chuẩn là bài đẩy ngang bằng toàn bộ trọng lượng cơ thể, phát triển sức mạnh thân trên, sức bền khi đẩy và độ ổn định của thân người. Bài tập chủ yếu tác động vào ngực, tay sau và vai trước, đồng thời đòi hỏi sự phối hợp điều khiển vùng bụng.',
  execution_steps_vi = 'Đặt tay rộng hơn vai một chút trên sàn, cổ tay thẳng dưới vai, các ngón xoè ra để giữ vững.\nDuỗi chân về phía sau, siết bụng và mông, giữ đường thẳng từ đầu đến gót chân.\nGập khuỷu tay để hạ ngực về phía sàn, giữ khuỷu khoảng 45 độ so với thân người thay vì xoè thẳng ra hai bên.\nẤn đều lòng bàn tay để trở về tư thế đầu, giữ thân người thẳng và nhịp độ có kiểm soát.'
WHERE code = 'EX_242';

-- Cau nhac tho cho voice coach, cung chi cho cac bai demo chinh.
UPDATE exercise_physiology_profiles SET breathing_cue_vi = 'Hít vào khi hạ người về phía tường; thở ra khi đẩy ra.'
WHERE exercise_id = (SELECT id FROM exercises WHERE code = 'EX_239');
UPDATE exercise_physiology_profiles SET breathing_cue_vi = 'Hít vào khi hạ người xuống; thở ra khi đẩy lên.'
WHERE exercise_id = (SELECT id FROM exercises WHERE code = 'EX_240');
UPDATE exercise_physiology_profiles SET breathing_cue_vi = 'Hít vào khi hạ người xuống sàn; thở ra khi đẩy lên.'
WHERE exercise_id IN (SELECT id FROM exercises WHERE code IN ('EX_241', 'EX_242'));
