-- V119: Noi dung tieng Viet nhap tay theo quota dung cu.
--
-- Pham vi (xem docs/manual-vi-quota-plan.md):
--   BODYWEIGHT_ONLY : EX_239, EX_241, EX_242 (da co) + EX_254, EX_260, EX_258, EX_257
--   PULL_UP_BAR     : EX_247, EX_249, EX_275
--   DIP_BARS        : EX_282, EX_283, EX_290
--   BENCH           : EX_240 (da co) + EX_245, EX_269
--   RESISTANCE_BAND : EX_250
--
-- Nguyen tac:
--   * Chi UPDATE cac cot *_vi. Ban tieng Anh giu nguyen lam nguon su that.
--   * Ban dich do nguoi nhap tay, KHONG dung may dich.
--   * Bai da co ban dich (EX_239/240/241/242) chi bo sung ghi chu sinh ly con thieu.
--   * Rollback: UPDATE ... SET cot_vi = NULL cho dung cac code trong file nay.
--
-- Thuat ngu thong nhat:
--   push-up = chong day, pull-up = keo xa, dip = dip, squat = squat,
--   plank = plank, lunge = lunge, hang = treo xa.

-- ===========================================================================
-- BODYWEIGHT_ONLY
-- ===========================================================================

-- EX_254 Bodyweight Squat
UPDATE exercises SET
    name_vi = 'Squat tự trọng',
    instructions_vi = 'Squat tự trọng là bài tập thân dưới nền tảng, phát triển sức mạnh, độ linh hoạt và sức bền cho cơ tứ đầu đùi, cơ mông và cơ gân kheo. Bài tập cũng rèn sự phối hợp cổ chân, gối và hông, đồng thời củng cố kỹ thuật squat an toàn.',
    execution_steps_vi = 'Đứng hai chân rộng bằng hông, mũi chân hơi hướng ra ngoài, tay thả lỏng trước người hoặc hai bên để giữ thăng bằng.
Siết bụng, giữ ngực cao, bắt đầu đẩy hông ra sau và xuống như thể đang ngồi vào ghế.
Hạ người có kiểm soát đến độ sâu thoải mái, giữ gối cùng hướng với mũi chân và gót chân vẫn áp đất.
Ấn qua phần giữa bàn chân và gót để đứng thẳng lên, giữ thân người ổn định và nhịp độ có kiểm soát.'
WHERE code = 'EX_254';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.breathing_cue_vi = 'Hít vào khi hạ xuống squat; thở ra khi đứng lên.',
    p.physiology_note_vi = 'Giữ gót chân áp đất, gối cùng hướng với mũi chân, cột sống trung tính và chuyển động có kiểm soát; dừng lại nếu đau gối, hông hoặc thắt lưng dữ dội hay kéo dài. Thận trọng hoặc xin ý kiến riêng từ bác sĩ hoặc chuyên viên vật lý trị liệu nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, đau ngực hoặc chóng mặt khi vận động, chấn thương gối/hông/cổ chân cấp, mới phẫu thuật chi dưới, rối loạn thăng bằng, hoặc tình trạng khiến việc nín thở không an toàn. Dừng ngay nếu đau, khó thở rõ rệt, chóng mặt hoặc cảm thấy không khoẻ.'
WHERE e.code = 'EX_254';

-- EX_260 Forearm Plank
UPDATE exercises SET
    name_vi = 'Plank cẳng tay',
    instructions_vi = 'Plank cẳng tay là bài giữ tĩnh nền tảng cho người mới, rèn cơ bụng ngang, cơ bụng thẳng và các cơ ổn định sâu của cột sống. Bài tập tăng sức bền thân người và khả năng kiểm soát tư thế với áp lực lên khớp rất thấp.',
    execution_steps_vi = 'Đặt hai cẳng tay trên sàn, khuỷu tay ngay dưới vai, hai chân duỗi ra sau.
Nhấc người lên trên mũi chân và cẳng tay, tạo thành một đường thẳng từ đầu đến gót chân.
Siết cơ bụng, siết mông, giữ cổ trung tính và hông cân bằng.
Giữ tư thế trong khi thở đều, sau đó hạ gối xuống để nghỉ.'
WHERE code = 'EX_260';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.breathing_cue_vi = 'Thở đều và liên tục trong suốt thời gian giữ; không nín thở.',
    p.physiology_note_vi = 'Giữ hông cân bằng (không võng xuống hay nhô cao), sườn hạ xuống và cổ trung tính. Kết thúc hiệp khi tư thế bắt đầu sai thay vì cố gắng thêm. Thận trọng hoặc xin ý kiến bác sĩ nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, thoát vị bụng, tách cơ bụng, chấn thương lưng hoặc vai cấp, hoặc đang mang thai. Dừng ngay nếu đau lưng, chóng mặt hoặc khó thở rõ rệt.'
WHERE e.code = 'EX_260';

-- EX_258 Glute Bridge
UPDATE exercises SET
    name_vi = 'Nâng hông',
    instructions_vi = 'Nâng hông là bài tập trên sàn cho người mới, giúp khoẻ cơ mông và cơ gân kheo đồng thời siết cơ bụng và ổn định khung chậu. Bài tập ít tác động va chạm, thường được dùng để kích hoạt chuỗi cơ phía sau và hỗ trợ sức khoẻ lưng dưới và hông.',
    execution_steps_vi = 'Nằm ngửa, gập gối, bàn chân áp đất rộng bằng hông, hai tay đặt hai bên.
Siết bụng và hơi đưa khung chậu về sau để lưng dưới áp sát sàn ở tư thế trung tính.
Ấn qua gót chân và nâng hông lên cho đến khi thân người tạo thành đường thẳng từ vai đến gối.
Siết mông ở điểm cao nhất một chút, sau đó hạ xuống chậm rãi có kiểm soát.'
WHERE code = 'EX_258';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.breathing_cue_vi = 'Thở ra khi nâng hông; hít vào khi hạ xuống.',
    p.physiology_note_vi = 'Dùng lực từ gót chân, tránh ưỡn quá mức lưng dưới ở điểm cao nhất, giữ sườn hạ xuống và gối cùng hướng với hông. Nếu cơ gân kheo bị chuột rút, đưa bàn chân lại gần hông hơn. Thận trọng hoặc xin ý kiến bác sĩ nếu bạn có chấn thương lưng dưới, hông hoặc gân kheo cấp, mới phẫu thuật bụng hoặc cột sống, hoặc đang ở giai đoạn cuối thai kỳ (tư thế nằm ngửa). Dừng lại nếu đau lưng nhói, chóng mặt hoặc cảm thấy không khoẻ.'
WHERE e.code = 'EX_258';

-- EX_257 Reverse Lunge
UPDATE exercises SET
    name_vi = 'Lunge ngược',
    instructions_vi = 'Lunge ngược là bài tập thân dưới một chân cho người mới, tăng sức mạnh cho cơ mông, cơ gân kheo và cơ tứ đầu đùi. Bước ra sau dồn tải về phía hông và giảm lực cắt về trước ở gối, nên đây là lựa chọn thân thiện với gối hơn lunge về trước.',
    execution_steps_vi = 'Đứng thẳng, hai chân rộng bằng hông, siết bụng, tay đặt trên hông hoặc hai bên.
Bước một chân thẳng ra sau, tiếp đất bằng mũi bàn chân, giữ thân người thẳng.
Hạ người bằng cách gập cả hai gối cho đến khi gối sau lơ lửng ngay trên sàn và cẳng chân trước gần như thẳng đứng.
Ấn qua gót chân trước để đưa chân sau về tư thế đầu, sau đó đổi bên có kiểm soát.'
WHERE code = 'EX_257';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.breathing_cue_vi = 'Hít vào khi bước ra sau và hạ xuống; thở ra khi ấn về tư thế đầu.',
    p.physiology_note_vi = 'Giữ gối trước cùng hướng với mũi chân, gót chân trước áp đất và thân người thẳng; bước đủ dài để cẳng chân trước gần như thẳng đứng. Có thể vịn tường hoặc ghế nếu thăng bằng còn hạn chế. Thận trọng hoặc xin ý kiến bác sĩ nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, chấn thương gối/hông/cổ chân cấp, rối loạn thăng bằng, hoặc mới phẫu thuật chi dưới. Dừng ngay nếu đau nhói, chóng mặt, đau ngực hoặc khó thở rõ rệt.'
WHERE e.code = 'EX_257';

-- Bo sung ghi chu sinh ly cho 3 bai da co ban dich ten/huong dan.
UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.physiology_note_vi = 'Giữ cột sống trung tính, vai thả lỏng không nhún lên tai, kiểm soát khuỷu tay và giữ cổ tay thoải mái; dừng lại nếu đau nhói hoặc kéo dài ở cổ tay, khuỷu tay hay vai. Thận trọng hoặc xin ý kiến riêng từ bác sĩ hay chuyên viên vật lý trị liệu nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, đau ngực hoặc chóng mặt khi vận động, chấn thương vai/cổ tay cấp, mới phẫu thuật, hoặc tình trạng khiến nín thở không an toàn. Dừng ngay nếu đau, khó thở rõ rệt, chóng mặt hoặc cảm thấy không khoẻ.'
WHERE e.code = 'EX_239';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.physiology_note_vi = 'Giữ thân người thẳng hàng, kiểm soát khuỷu tay, vai thả lỏng không nhún lên tai và cổ tay thoải mái; dừng lại nếu đau nhói hoặc kéo dài ở cổ tay, khuỷu tay hay vai. Thận trọng hoặc xin ý kiến riêng từ bác sĩ hay chuyên viên vật lý trị liệu nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, đau ngực hoặc chóng mặt khi vận động, đau hay chấn thương gối, chấn thương vai/cổ tay cấp, mới phẫu thuật, hoặc tình trạng khiến nín thở không an toàn. Dừng ngay nếu đau, khó thở rõ rệt, chóng mặt hoặc cảm thấy không khoẻ.'
WHERE e.code = 'EX_241';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.physiology_note_vi = 'Giữ cột sống trung tính, hông cân bằng, kiểm soát khuỷu tay và vai không nhún lên tai; dừng lại nếu đau nhói hoặc kéo dài ở cổ tay, khuỷu tay hay vai. Thận trọng hoặc xin ý kiến riêng từ bác sĩ hay chuyên viên vật lý trị liệu nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, đau ngực hoặc chóng mặt khi vận động, chấn thương vai/cổ tay cấp, mới phẫu thuật, hoặc tình trạng khiến nín thở không an toàn. Dừng ngay nếu đau, khó thở rõ rệt, chóng mặt hoặc cảm thấy không khoẻ.'
WHERE e.code = 'EX_242';

-- ===========================================================================
-- PULL_UP_BAR
-- ===========================================================================

-- EX_247 Dead Hang
UPDATE exercises SET
    name_vi = 'Treo xà',
    instructions_vi = 'Treo xà là bài treo theo thời gian, tăng sức bền cơ nắm, giải áp vùng vai và rèn khả năng chịu đựng cho các động tác kéo. Đây là bài nền tảng cho tiến trình kéo xà và sức khoẻ vai.',
    execution_steps_vi = 'Nắm thanh xà chắc chắn, rộng hơn vai một chút, lòng bàn tay hướng về trước và ngón cái vòng qua xà.
Treo người với hai tay duỗi hết, vai vẫn gắn kết thay vì thả lỏng hoàn toàn, hai chân rời khỏi mặt đất.
Siết bụng nhẹ, hạ sườn và giữ thân người yên; tránh đung đưa quá nhiều hoặc nhún vai lên tai.
Giữ trong khoảng thời gian quy định trong khi thở đều, sau đó thả xuống có kiểm soát và nghỉ trước hiệp tiếp theo.'
WHERE code = 'EX_247';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.breathing_cue_vi = 'Thở chậm và liên tục trong suốt thời gian treo; tránh nín thở.',
    p.physiology_note_vi = 'Dùng thanh xà chắc chắn, giữ vai gắn kết thay vì sụp hoàn toàn và tránh đung đưa; dừng lại nếu đau nhói, tê hay ngứa ran, hoặc mất kiểm soát lực nắm. Thận trọng hoặc xin ý kiến riêng từ bác sĩ hay chuyên viên vật lý trị liệu nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, đau ngực hoặc chóng mặt khi vận động, vai không ổn định hay mới phẫu thuật vai, chấn thương cổ tay/khuỷu tay/bàn tay, hoặc tình trạng khiến việc treo hay gắng sức nắm không an toàn. Dừng ngay nếu đau, khó thở rõ rệt, chóng mặt hoặc cảm thấy không khoẻ.'
WHERE e.code = 'EX_247';

-- EX_249 Australian Pull-up / Inverted Row
UPDATE exercises SET
    name_vi = 'Kéo xà nghiêng (Australian) / kéo ngang',
    instructions_vi = 'Kéo xà nghiêng, còn gọi là kéo ngang, là bài kéo ngang cho người mới thực hiện bên dưới một thanh xà thấp hoặc hệ thống treo chắc chắn. Bài tập tăng sức mạnh phần trên lưng, cơ xô, cơ nhị đầu và vai sau, đồng thời cải thiện tư thế và khả năng kiểm soát lực kéo.',
    execution_steps_vi = 'Đặt một thanh xà chắc chắn ở khoảng ngang hông và nắm rộng hơn vai một chút, lòng bàn tay hướng về trước hoặc nắm trung tính.
Bước chân về trước cho đến khi thân người tạo thành đường thẳng từ đầu đến gót chân, hai tay duỗi và ngực hướng về thanh xà.
Siết bụng và mông, sau đó kéo ngực về phía thanh xà bằng cách đưa khuỷu tay xuống và ra sau, giữ vai không nhún lên tai.
Hạ xuống có kiểm soát cho đến khi hai tay gần duỗi hết, giữ thân người thẳng và không để hông võng.'
WHERE code = 'EX_249';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.breathing_cue_vi = 'Thở ra khi kéo về phía xà; hít vào khi hạ xuống có kiểm soát.',
    p.physiology_note_vi = 'Dùng thanh xà chắc chắn, giữ cổ tay trung tính, vai hạ xuống và ra sau, thân người thẳng; dừng lại nếu đau vai, khuỷu tay hoặc cổ tay nhói hay kéo dài. Thận trọng hoặc xin ý kiến riêng từ bác sĩ hay chuyên viên vật lý trị liệu nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, đau ngực hoặc chóng mặt khi vận động, chấn thương vai/khuỷu tay/cổ tay cấp, mới phẫu thuật, hoặc tình trạng khiến việc kéo hay nín thở không an toàn. Dừng ngay nếu đau, khó thở rõ rệt, chóng mặt hoặc cảm thấy không khoẻ.'
WHERE e.code = 'EX_249';

-- EX_275 Strict Pull-up
UPDATE exercises SET
    name_vi = 'Kéo xà chuẩn',
    instructions_vi = 'Kéo xà chuẩn là bài kéo dọc cho trình độ trung cấp, thực hiện từ tư thế treo hoàn toàn mà không lấy đà. Bài tập tăng sức mạnh cơ xô, phần trên lưng và cơ nhị đầu, là nền tảng cho các kỹ năng kéo nâng cao.',
    execution_steps_vi = 'Nắm xà rộng hơn vai một chút, lòng bàn tay hướng ra ngoài và treo với hai tay duỗi thẳng.
Gắn kết bả vai bằng cách kéo chúng xuống và ra sau, đồng thời siết bụng.
Kéo ngực về phía xà cho đến khi cằm vượt qua xà, không đung đưa hay đá chân.
Hạ xuống có kiểm soát về tư thế treo hoàn toàn.'
WHERE code = 'EX_275';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.breathing_cue_vi = 'Thở ra khi kéo lên; hít vào khi hạ xuống.',
    p.physiology_note_vi = 'Bắt đầu mỗi lần lặp từ tư thế treo chủ động, tránh đung đưa và kiểm soát giai đoạn hạ. Dùng dây trợ lực hoặc bài hạ âm nếu chưa hoàn thành được đủ số lần. Thận trọng hoặc xin ý kiến bác sĩ nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, chấn thương vai/khuỷu tay/cổ tay cấp, viêm gân khuỷu tay, hoặc vai không ổn định. Dừng ngay nếu đau khớp nhói, chóng mặt hoặc khó thở rõ rệt.'
WHERE e.code = 'EX_275';

-- ===========================================================================
-- DIP_BARS
-- ===========================================================================

-- EX_282 Parallel Bar Support Hold
UPDATE exercises SET
    name_vi = 'Giữ đỡ trên xà kép',
    instructions_vi = 'Giữ đỡ trên xà kép là bài giữ tĩnh với hai tay khoá thẳng và cơ thể nâng đỡ phía trên xà. Bài tập tăng sức mạnh cơ tay sau, vai và sự ổn định bả vai, là nền tảng cho dip, L-sit và planche.',
    execution_steps_vi = 'Nắm xà kép và ấn người lên cho đến khi hai tay duỗi khoá hoàn toàn.
Đẩy vai xuống và ra xa tai, giữ ngực cao.
Giữ khuỷu tay khoá, thân người thẳng hoặc hơi gập bụng, và siết phần thân.
Giữ theo thời gian mà không nhún vai hay sụp xuống, sau đó bước hoặc hạ xuống cẩn thận.'
WHERE code = 'EX_282';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.breathing_cue_vi = 'Thở đều; không nín thở.',
    p.physiology_note_vi = 'Giữ người cao và chủ động hạ vai xuống. Tăng dần đến vài hiệp khoảng 30-60 giây trước khi chuyển sang dip hạ âm. Kết thúc hiệp khi vai bắt đầu nhún. Thận trọng hoặc xin ý kiến bác sĩ nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, hoặc chấn thương vai/khuỷu tay/cổ tay cấp. Dừng ngay nếu đau khớp nhói, chóng mặt hoặc khó thở rõ rệt.'
WHERE e.code = 'EX_282';

-- EX_283 Parallel Bar Dip
UPDATE exercises SET
    name_vi = 'Dip xà kép',
    instructions_vi = 'Dip xà kép là bài đẩy bằng trọng lượng cơ thể, hạ và nâng người giữa hai thanh xà. Bài tập tác động vào ngực, cơ tay sau và vai trước, tạo nền tảng đẩy cho các tiến trình muscle-up và planche.',
    execution_steps_vi = 'Nhảy hoặc bước lên tư thế giữ đỡ với khuỷu khoá và vai hạ xuống.
Hạ người bằng cách gập khuỷu tay, hơi đưa thân người về trước, hai tay gần như dưới vai.
Chỉ hạ xuống đến mức kiểm soát được mà không nhún vai hay mất siết thân (khoảng khi cánh tay trên song song mặt sàn).
Ấn người lên đến khi khoá hoàn toàn và lặp lại. Dùng bài hạ âm hoặc dây trợ lực nếu chưa làm được đủ số lần.'
WHERE code = 'EX_283';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.breathing_cue_vi = 'Hít vào khi hạ xuống; thở ra khi ấn lên.',
    p.physiology_note_vi = 'Nắm vững tư thế giữ đỡ trước khi tăng độ sâu. Không để vai trượt về trước hay nhún, và không thả rơi xuống vị trí thấp nhất. Dùng bài hạ âm hoặc trợ lực, giảm biên độ nếu vai trước hoặc khuỷu tay bị căng. Thận trọng hoặc xin ý kiến bác sĩ nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, chấn thương vai/khuỷu tay/cổ tay cấp, hoặc vai không ổn định. Dừng ngay nếu đau khớp nhói, chóng mặt hoặc khó thở rõ rệt.'
WHERE e.code = 'EX_283';

-- EX_290 L-Sit Hold
UPDATE exercises SET
    name_vi = 'Giữ L-sit',
    instructions_vi = 'L-sit là bài giữ tĩnh với hai tay thẳng đỡ cơ thể và hai chân duỗi thẳng, nâng ngang phía trước. Bài tập rèn sức mạnh ép của cơ bụng, cơ gập hông và cơ tứ đầu đùi, cùng với sức mạnh cơ tay sau và sự ổn định vai.',
    execution_steps_vi = 'Vào tư thế giữ đỡ với hai tay khoá và vai hạ xuống.
Nâng hai chân duỗi thẳng lên đến ngang hông, khoá gối và duỗi mũi chân.
Giữ ngực cao và vai hạ xuống; không ngả người ra sau hay để chân sụp.
Giữ theo thời gian rồi hạ xuống. Quay lại phiên bản co chân hoặc một chân nếu gối bị gập.'
WHERE code = 'EX_290';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.breathing_cue_vi = 'Thở đều; không nín thở.',
    p.physiology_note_vi = 'Bắt đầu từ L-sit co chân và một chân, đồng thời tăng độ dẻo cơ gân kheo và sức ép thân. Giữ gối khoá và vai hạ xuống. Ưu tiên các hiệp ngắn nhưng sạch hơn là hiệp dài mà bị sụp. Thận trọng hoặc xin ý kiến bác sĩ nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, hoặc chấn thương vai/cổ tay/hông/lưng cấp. Dừng ngay nếu đau khớp nhói, chóng mặt hoặc khó thở rõ rệt.'
WHERE e.code = 'EX_290';

-- ===========================================================================
-- BENCH
-- ===========================================================================

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.physiology_note_vi = 'Dùng mặt tựa chắc chắn, không trơn và giữ vai hạ xuống ra sau thay vì nhún lên tai; dừng lại nếu đau nhói hoặc kéo dài ở cổ tay, khuỷu tay hay vai. Thận trọng hoặc xin ý kiến riêng từ bác sĩ hay chuyên viên vật lý trị liệu nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, đau ngực hoặc chóng mặt khi vận động, chấn thương vai/cổ tay cấp, mới phẫu thuật, hoặc tình trạng khiến nín thở không an toàn. Dừng ngay nếu đau, khó thở rõ rệt, chóng mặt hoặc cảm thấy không khoẻ.'
WHERE e.code = 'EX_240';

-- EX_245 Bench / Chair Dip
UPDATE exercises SET
    name_vi = 'Dip ghế băng / ghế tựa',
    instructions_vi = 'Dip ghế băng hoặc ghế tựa là bài tập bằng trọng lượng cơ thể cho người mới, tăng sức mạnh cơ tay sau và vai trước nhờ một mặt tựa cao chắc chắn. Bài tập cũng tác động vào ngực và các cơ ổn định vai, đồng thời đòi hỏi kiểm soát chuyển động khuỷu tay.',
    execution_steps_vi = 'Ngồi ở mép một ghế băng hoặc ghế chắc chắn, đặt hai tay cạnh hông với các ngón hướng về trước, bước chân ra trước để hông rời khỏi mặt ghế.
Giữ thân người thẳng hoặc hơi ngả, siết bụng và giữ vai ở tư thế thoải mái, không nhún.
Gập khuỷu tay để hạ hông về phía sàn, giữ khuỷu hướng ra sau và dừng trước khi vai bị chèn ép hay khó chịu.
Ấn qua lòng bàn tay để duỗi thẳng tay và trở về tư thế đầu, giữ chuyển động mượt và có kiểm soát.'
WHERE code = 'EX_245';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.breathing_cue_vi = 'Hít vào khi hạ xuống; thở ra khi ấn lên.',
    p.physiology_note_vi = 'Dùng mặt tựa chắc chắn, không trơn, giữ vai thả lỏng không nhún lên tai và không hạ sâu quá mức thoải mái; dừng lại nếu đau khuỷu tay, vai hoặc cổ tay nhói hay kéo dài. Thận trọng hoặc xin ý kiến riêng từ bác sĩ hay chuyên viên vật lý trị liệu nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, đau ngực hoặc chóng mặt khi vận động, từng bị hội chứng chèn ép vai hay vai không ổn định, đau hay chấn thương khuỷu tay/cổ tay, mới phẫu thuật, hoặc tình trạng khiến nín thở không an toàn. Dừng ngay nếu đau, khó thở rõ rệt, chóng mặt hoặc cảm thấy không khoẻ.'
WHERE e.code = 'EX_245';

-- EX_269 Decline Push-up
UPDATE exercises SET
    name_vi = 'Chống đẩy chân cao',
    instructions_vi = 'Chống đẩy chân cao là biến thể chống đẩy trình độ trung cấp với hai chân đặt cao trên ghế băng hoặc hộp. Bài tập dồn tải về phần ngực trên và vai trước, chuẩn bị cho vai tiến tới các bài pike và chống đẩy chuối ngược.',
    execution_steps_vi = 'Đặt hai chân trên mặt phẳng chắc chắn và hai tay trên sàn, rộng hơn vai một chút.
Siết bụng và giữ thân người thẳng từ đầu đến gót chân.
Hạ ngực về phía sàn với khuỷu tay khoảng 45 độ so với thân người.
Ấn lên đến khi hai tay duỗi hoàn toàn mà không để hông võng.'
WHERE code = 'EX_269';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.breathing_cue_vi = 'Hít vào khi hạ xuống; thở ra khi ấn lên.',
    p.physiology_note_vi = 'Giữ hông cân bằng và siết thân, tránh nhún vai hay để đầu sụp xuống, và giảm độ cao nếu tư thế bắt đầu sai. Thận trọng hoặc xin ý kiến bác sĩ nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, chấn thương vai/cổ tay/lưng cấp, hoặc bệnh glôcôm hay các tình trạng khác bị ảnh hưởng bởi tư thế đầu thấp hơn tim. Dừng ngay nếu đau khớp, chóng mặt hoặc khó thở rõ rệt.'
WHERE e.code = 'EX_269';

-- ===========================================================================
-- RESISTANCE_BAND
-- ===========================================================================

-- EX_250 Band-Assisted Pull-up
UPDATE exercises SET
    name_vi = 'Kéo xà có dây trợ lực',
    instructions_vi = 'Kéo xà có dây trợ lực là bài kéo dọc trình độ trung cấp, dùng dây đàn hồi để giảm một phần trọng lượng cơ thể. Bài tập tăng sức mạnh cơ xô, phần trên lưng, cơ nhị đầu và cơ nắm, hướng tới kéo xà không trợ lực.',
    execution_steps_vi = 'Quấn dây trợ lực quanh một thanh xà chắc chắn và đặt đầu gối hoặc bàn chân vào dây, đảm bảo bố trí an toàn và ổn định.
Nắm xà rộng hơn vai một chút, lòng bàn tay hướng về trước và ngón cái vòng qua xà.
Bắt đầu từ tư thế treo có kiểm soát, siết bụng và kéo ngực về phía xà bằng cách đưa khuỷu tay xuống và ra sau.
Hạ xuống có kiểm soát đến khi hai tay gần duỗi thẳng, giữ vai gắn kết và không đung đưa mất kiểm soát.'
WHERE code = 'EX_250';

UPDATE exercise_physiology_profiles p JOIN exercises e ON e.id = p.exercise_id SET
    p.breathing_cue_vi = 'Thở ra khi kéo lên; hít vào khi hạ xuống có kiểm soát.',
    p.physiology_note_vi = 'Dùng dây và thanh xà chắc chắn, tránh đá chân hay đung đưa, giữ vai gắn kết thay vì thả lỏng hoàn toàn; dừng lại nếu đau nhói, tê hay ngứa ran, hoặc mất kiểm soát lực nắm. Thận trọng hoặc xin ý kiến riêng từ bác sĩ hay chuyên viên vật lý trị liệu nếu bạn có huyết áp cao không kiểm soát, bệnh tim mạch đã biết, đau ngực hoặc chóng mặt khi vận động, vai không ổn định hay mới phẫu thuật vai, chấn thương cổ tay/khuỷu tay/bàn tay, hoặc tình trạng khiến việc kéo hay nín thở không an toàn. Dừng ngay nếu đau, khó thở rõ rệt, chóng mặt hoặc cảm thấy không khoẻ.'
WHERE e.code = 'EX_250';
