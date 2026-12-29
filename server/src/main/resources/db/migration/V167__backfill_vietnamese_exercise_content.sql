-- V167: Bo sung ban dich tieng Viet day du cho tat ca bai tap he thong dang hoat dong.
-- Ap dung cho cac bai SYSTEM active (name_vi / instructions_vi / execution_steps_vi).
-- Nguon: dich tu ban tieng Anh goc, giu nguyen so buoc va thu tu tuong ung.
-- Idempotent: chi cap nhat nhung truong con trong hoac bang NULL.

UPDATE exercises SET name_vi = 'Wide Push-up', instructions_vi = 'Wide push-up là một biến thể chống đẩy sử dụng trọng lượng cơ thể, thực hiện với hai tay đặt rộng hơn vai, tập trung vào phần cơ ngực ngoài và cơ vai. Đây là biến thể ở mức trung bình, đòi hỏi vị trí vai ổn định và kiểm soát hướng di chuyển của khuỷu tay.', execution_steps_vi = 'Đặt hai tay rộng hơn vai trên sàn, giữ cổ tay thẳng hàng với khuỷu tay và xòe các ngón tay để tạo sự ổn định.
Duỗi thẳng hai chân ra sau, gồng cơ lõi và cơ mông, giữ cơ thể thành một đường thẳng từ đầu đến gót chân.
Hạ ngực xuống gần sàn bằng cách gập khuỷu tay, giữ khuỷu tay có kiểm soát và tránh để khuỷu tay xòe ra quá mức.
Đẩy đều qua lòng bàn tay để trở về vị trí bắt đầu, giữ thân người ổn định và nhịp độ có kiểm soát.' WHERE id = 243 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Scapular Push-up', instructions_vi = 'Scapular push-up là bài tập tập trung vào sự ổn định với biên độ nhỏ, thực hiện ở tư thế chống đẩy bằng cách di chuyển xương bả vai mà không gập khuỷu tay. Bài tập này giúp tăng cường cơ răng trước và cải thiện khả năng kiểm soát xương bả vai để có cơ chế đẩy khỏe mạnh hơn.', execution_steps_vi = 'Bắt đầu ở tư thế plank cao hoặc chống đẩy bằng đầu gối với hai tay đặt dưới vai, cánh tay thẳng, cơ lõi gồng chặt và cơ thể tạo thành một đường thẳng.
Giữ khuỷu tay khóa chặt và nhẹ nhàng để ngực hạ xuống một chút khi hai xương bả vai di chuyển lại gần nhau.
Đẩy sàn ra xa để tách hai xương bả vai ra xa nhau, nâng phần lưng trên lên một chút mà không gập khuỷu tay hoặc nhún vai.
Trở về vị trí bắt đầu một cách có kiểm soát, giữ cổ ở vị trí trung tính và duy trì nhịp thở đều đặn trong suốt quá trình.' WHERE id = 244 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Arm Circles & Shoulder Mobility Flow', instructions_vi = 'Arm circles & shoulder mobility flow là bài khởi động dựa trên thời gian, tác động thấp, di chuyển vai thông qua các kiểu xoay tròn và vươn tay có kiểm soát. Bài tập này chuẩn bị cho phức hợp khớp vai trước các bài tập đẩy và kéo, đồng thời thúc đẩy sự linh hoạt của khớp.', execution_steps_vi = 'Đứng thẳng với hai chân rộng bằng hông, thả lỏng vai và giữ cổ dài mà không nhún vai.
Bắt đầu với những vòng xoay tay nhỏ về phía trước, dần dần tăng kích thước vòng xoay chỉ trong phạm vi thoải mái, không đau.
Đảo ngược hướng và thực hiện các vòng xoay về phía sau, giữ cho chuyển động mượt mà và có kiểm soát.
Thêm các động tác xoay vai nhẹ nhàng, vươn tay chéo người hoặc vươn tay qua đầu tùy theo khả năng, di chuyển liên tục mà không ép buộc khớp vai.' WHERE id = 246 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Scapular Pull-up', instructions_vi = 'Scapular pull-up là bài tập treo người với biên độ nhỏ giúp tăng cường cơ cầu vai dưới và cơ lats, đồng thời cải thiện khả năng kiểm soát xương bả vai. Đây là bài tập nền tảng để phát triển kỹ thuật kéo xà an toàn và hiệu quả.', execution_steps_vi = 'Nắm thanh xà đơn chắc chắn với khoảng cách rộng hơn vai một chút, lòng bàn tay hướng về phía trước và ngón cái quấn quanh thanh xà.
Treo người với cánh tay thẳng, cơ lõi gồng nhẹ và vai ở trạng thái chủ động thay vì thả lỏng hoàn toàn.
Không gập khuỷu tay, kéo xương bả vai xuống và vào trong như thể đang kéo chúng về phía túi quần sau.
Hạ xương bả vai xuống một cách có kiểm soát để trở về vị trí bắt đầu, giữ cơ thể ổn định và nhịp thở đều đặn.' WHERE id = 248 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Chin-up (Nắm tay ngửa)', instructions_vi = 'Chin-up là bài tập kéo xà dọc trình độ trung cấp, thực hiện với lòng bàn tay hướng về phía cơ thể, tập trung vào cơ tay trước cùng với cơ lats và phần lưng trên. Bài tập giúp xây dựng sức mạnh kéo, sức bền lực nắm và sự ổn định của khớp vai.', execution_steps_vi = 'Nắm thanh xà chắc chắn với khoảng cách rộng bằng vai, lòng bàn tay hướng về phía cơ thể và ngón cái quấn quanh thanh xà.
Treo người với cánh tay gần như thẳng, cơ lõi gồng nhẹ và xương bả vai được kích hoạt thay vì thả lỏng hoàn toàn.
Kéo ngực về phía thanh xà bằng cách đẩy khuỷu tay xuống và ra sau, giữ thân người ổn định và tránh đung đưa quá mức.
Hạ người xuống có kiểm soát cho đến khi cánh tay gần như thẳng, duy trì sự kích hoạt của xương bả vai và nhịp thở đều đặn.' WHERE id = 251 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Superman Hold', instructions_vi = 'Superman hold là bài tập nằm sấp dựa trên thời gian, giúp tăng cường sức mạnh cho lưng dưới, cơ mông và các cơ lưng trên thông qua tư thế duỗi người có kiểm soát. Đây là bài tập thân thiện với người mới bắt đầu để xây dựng sức bền chuỗi cơ sau và hỗ trợ cột sống.', execution_steps_vi = 'Nằm sấp trên thảm với chân duỗi thẳng, tay vươn về phía trước và trán thả lỏng hướng xuống sàn.
Gồng nhẹ cơ lõi và giữ cổ ở vị trí trung tính bằng cách nhìn xuống thay vì ngẩng đầu quá cao.
Nâng ngực, tay và chân lên khỏi sàn một khoảng nhỏ, giữ chuyển động mượt mà và có kiểm soát.
Giữ tư thế trong thời gian quy định trong khi thở đều, sau đó hạ xuống có kiểm soát và nghỉ trước khi lặp lại.' WHERE id = 252 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Box Squat / Assisted Squat', instructions_vi = 'Box squat hoặc squat có hỗ trợ là bài tập thân thiện với người mới bắt đầu cho phần thân dưới, sử dụng hộp, ghế hoặc điểm tựa để kiểm soát độ sâu của squat và giảm yêu cầu về thăng bằng. Bài tập phát triển cơ đùi trước, cơ mông và cơ gân kheo đồng thời rèn luyện kỹ thuật squat an toàn.', execution_steps_vi = 'Đứng quay lưng lại với một chiếc hộp hoặc ghế chắc chắn, hai chân rộng bằng hông và mũi chân hướng nhẹ ra ngoài.
Gồng cơ lõi, giữ ngực thẳng và đẩy hông ra sau và xuống dưới như thể đang ngồi xuống bề mặt đó.
Hạ người xuống có kiểm soát cho đến khi hông chạm nhẹ hoặc đạt đến hộp, giữ cho đầu gối thẳng hàng với mũi chân.
Nhấn lực qua phần giữa bàn chân và gót chân để đứng dậy, duy trì thân người ổn định và nhịp độ có kiểm soát.' WHERE id = 253 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Wall Sit', instructions_vi = 'Wall sit là bài tập đẳng trường (isometric) dựa trên thời gian, giúp xây dựng sức bền cho cơ đùi trước, cơ mông và các cơ ổn định của phần thân dưới. Đây là lựa chọn ít tác động để phát triển sức mạnh chân và khả năng chịu đựng khi duy trì nỗ lực.', execution_steps_vi = 'Đứng tựa lưng vào một bức tường chắc chắn, hai chân rộng bằng hông và cách tường khoảng một hoặc hai bàn chân.
Trượt người xuống cho đến khi đầu gối gập một góc thoải mái, lý tưởng nhất là gần 90 độ nếu có thể, với lưng áp sát vào tường.
Giữ đầu gối thẳng hàng với mũi chân, trọng lượng phân bổ qua gót chân và phần giữa bàn chân, cơ lõi gồng nhẹ.
Giữ tư thế trong thời gian quy định trong khi thở đều, sau đó đứng dậy từ từ và có kiểm soát.' WHERE id = 255 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Forward Lunge', instructions_vi = 'Forward lunge là bài tập đơn phương cho phần thân dưới phù hợp với người mới bắt đầu, giúp tăng cường sức mạnh cơ đùi trước và cơ mông, đồng thời cải thiện khả năng giữ thăng bằng và kiểm soát hông. Bài tập này cũng rèn luyện sự ổn định của cổ chân và sự phối hợp giữa hai chân.', execution_steps_vi = 'Đứng thẳng với hai chân rộng bằng hông, gồng cơ lõi, đặt tay lên hông hoặc để dọc theo cơ thể để giữ thăng bằng.
Bước một chân về phía trước với khoảng cách thoải mái, giữ thân người thẳng đứng và bàn chân trước đặt phẳng trên sàn.
Hạ đầu gối chân sau xuống gần sàn bằng cách gập cả hai đầu gối, giữ đầu gối chân trước thẳng hàng với các ngón chân và giữ thân người ổn định.
Đạp mạnh gót chân trước để trở về vị trí ban đầu, sau đó lặp lại với chân còn lại theo nhịp độ có kiểm soát.' WHERE id = 256 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Standing Calf Raise', instructions_vi = 'Standing calf raise là bài tập phù hợp cho người mới bắt đầu giúp tăng cường sức mạnh cơ bụng chân (gastrocnemius và soleus). Bài tập giúp cải thiện sự ổn định của cổ chân, lực đẩy và sức bền phần cẳng chân, đồng thời hỗ trợ sự dẻo dai của gân Achilles khi được tập luyện tăng dần.', execution_steps_vi = 'Đứng thẳng với hai chân rộng bằng hông, đặt tay lên tường hoặc ghế để hỗ trợ nhẹ nếu cần. Gồng cơ lõi và giữ đầu gối thẳng nhưng không khóa khớp.
Nhón gót lên cao hết mức có thể bằng mũi bàn chân, giữ lại một chút ở điểm cao nhất.
Hạ gót chân xuống sàn từ từ một cách có kiểm soát và lặp lại.' WHERE id = 259 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'High Plank', instructions_vi = 'High plank là bài tập đẳng trường (isometric) phù hợp cho người mới bắt đầu, giúp rèn luyện cơ lõi trong khi tạo áp lực lên vai, ngực và cơ răng trước. Bài tập giúp phát triển độ cứng cáp của thân người và sự ổn định của vai, là nền tảng cho các bài chống đẩy và nhiều kỹ năng calisthenics khác.', execution_steps_vi = 'Bắt đầu ở tư thế chống tay và mũi chân, hai tay đặt thẳng dưới vai và cánh tay duỗi thẳng.
Duỗi thẳng hai chân ra phía sau với khoảng cách rộng bằng hông, tạo thành một đường thẳng từ đầu đến gót chân.
Gồng cơ bụng, siết cơ mông và đẩy sàn ra xa để giữ cho xương bả vai mở rộng.
Giữ tư thế với cổ ở vị trí trung tính và hơi thở đều đặn, sau đó hạ đầu gối xuống để nghỉ.' WHERE id = 261 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Side Plank', instructions_vi = 'Side plank là bài tập đẳng trường (isometric) cấp độ cơ bản nhắm vào cơ liên sườn, cơ vuông thắt lưng và cơ dạng hông. Bài tập giúp xây dựng sự ổn định cho thân người theo chiều ngang, hỗ trợ sức khỏe cột sống và sự cân bằng của cơ lõi.', execution_steps_vi = 'Nằm nghiêng trên một bên với khuỷu tay đặt thẳng dưới vai và hai chân xếp chồng lên nhau (hoặc đặt chân trên ra phía trước để giữ thăng bằng dễ hơn).
Gồng cơ lõi và nâng hông khỏi sàn sao cho cơ thể tạo thành một đường thẳng từ đầu đến chân.
Giữ hông thẳng hàng, cổ ở vị trí trung tính và tay trên đặt lên hông hoặc vươn lên cao.
Giữ tư thế trong khi thở đều, sau đó hạ xuống có kiểm soát và đổi bên.' WHERE id = 262 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Hollow Body Hold', instructions_vi = 'Hollow body hold là một bài tập isometric cho cơ lõi ở mức trung cấp, tác động mạnh vào cơ lõi phía trước và cơ gập hông. Bài tập này rèn luyện khả năng tạo áp lực toàn thân và tư thế nghiêng xương chậu ra sau, tạo nền tảng cho nhiều tư thế trong thể dục dụng cụ và calisthenics.', execution_steps_vi = 'Nằm ngửa, hai tay duỗi thẳng qua đầu và hai chân duỗi thẳng.
Gồng cơ bụng và ấn chặt phần lưng dưới xuống sàn.
Nhấc vai, tay và chân cách sàn vài inch, tạo thành hình dáng "quả chuối" nông.
Giữ tư thế trong khi hít thở đều; co đầu gối hoặc nâng chân cao hơn để giảm độ khó nếu lưng dưới bị nhấc khỏi sàn.' WHERE id = 263 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Lying Leg Raise', instructions_vi = 'Lying leg raise là bài tập cơ lõi dành cho người mới bắt đầu, tập trung vào cơ bụng dưới và cơ gập hông. Bài tập này xây dựng sức mạnh nâng chân và khả năng kiểm soát xương chậu cần thiết cho các bài tập L-sit và các biến thể cơ lõi trên xà.', execution_steps_vi = 'Nằm ngửa, hai chân duỗi thẳng và đặt tay dưới hông hoặc dọc theo cơ thể.
Ấn lưng dưới xuống sàn và gồng cơ bụng.
Nâng hai chân lên cùng lúc cho đến khi chúng gần như thẳng đứng (có thể co nhẹ đầu gối nếu cần).
Hạ chân xuống từ từ mà không để lưng dưới bị võng, dừng lại ngay phía trên mặt sàn.' WHERE id = 264 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Mountain Climber', instructions_vi = 'Mountain climber là bài tập vận động dành cho người mới bắt đầu, thực hiện ở tư thế plank, kết hợp giữa sự ổn định của cơ lõi và thử thách tim mạch. Bài tập này rèn luyện cơ bụng, cơ gập hông và vai đồng thời làm tăng nhịp tim.', execution_steps_vi = 'Bắt đầu ở tư thế high plank với hai tay đặt dưới vai và cơ thể tạo thành một đường thẳng.
Gồng cơ lõi và đưa một đầu gối về phía ngực.
Đổi chân nhanh chóng, duỗi một chân ra sau trong khi chân kia đưa về phía trước, thực hiện theo chuyển động chạy có kiểm soát.
Giữ hông cân bằng và vai ổn định, tiếp tục với tốc độ đảm bảo đúng kỹ thuật.' WHERE id = 265 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Diamond Push-up', instructions_vi = 'Diamond push-up là một biến thể chống đẩy trung cấp với hai tay đặt sát nhau dưới ngực. Bài tập này tập trung nhiều hơn vào cơ tay sau và cơ ngực trong, đồng thời xây dựng sức mạnh khuỷu tay và cổ tay cần thiết cho các kỹ năng đẩy nâng cao.', execution_steps_vi = 'Bắt đầu ở tư thế high plank với hai tay đặt sát nhau dưới ngực, tạo thành hình kim cương bằng ngón cái và ngón trỏ.
Gồng cơ lõi và giữ cơ thể thành một đường thẳng từ đầu đến gót chân.
Hạ ngực về phía bàn tay, giữ khuỷu tay sát cơ thể.
Đẩy người trở lại vị trí ban đầu cho đến khi tay duỗi thẳng hoàn toàn mà không để hông bị võng.' WHERE id = 267 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Archer Push-up', instructions_vi = 'Archer push-up là biến thể chống đẩy một bên ở trình độ trung cấp, trong đó một tay chịu lực chính trong khi tay kia duỗi thẳng sang bên. Bài tập này xây dựng sức mạnh đẩy một tay và là bước đệm để tiến tới chống đẩy một tay.', execution_steps_vi = 'Bắt đầu ở tư thế chống đẩy rộng tay, hai bàn tay đặt cách xa hơn chiều rộng vai.
Dồn trọng tâm cơ thể về một bên tay, gập khuỷu tay đó trong khi giữ tay còn lại duỗi thẳng.
Hạ thấp ngực về phía tay đang chịu lực, giữ cơ thể trên một đường thẳng.
Đẩy người trở lại vị trí trung tâm và đổi bên.' WHERE id = 268 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Pike Push-up', instructions_vi = 'Pike push-up là bài tập đẩy theo phương thẳng đứng ở trình độ trung cấp, thực hiện với hông nâng cao trong tư thế chữ V ngược. Bài tập này tác động vào cơ vai và cơ tay sau, là bước tiến quan trọng để thực hiện handstand push-up.', execution_steps_vi = 'Bắt đầu ở tư thế chữ V ngược (downward-dog) với hai tay rộng bằng vai và hông nâng cao.
Giữ chân thẳng nhất có thể và gồng chắc cơ lõi.
Gập khuỷu tay và hạ đỉnh đầu xuống sàn ở khoảng giữa hai bàn tay.
Sử dụng lực vai đẩy người trở lại vị trí ban đầu.' WHERE id = 270 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Elevated Pike Push-up', instructions_vi = 'Elevated pike push-up là bài tập đẩy theo phương thẳng đứng nâng cao với bàn chân đặt trên bục hoặc ghế. Góc tập dốc hơn làm tăng áp lực lên cơ vai và cơ tay sau, giúp thu hẹp khoảng cách giữa pike push-up và handstand push-up.', execution_steps_vi = 'Đặt hai chân lên một bề mặt cao ổn định và hai tay trên sàn, rộng bằng vai, hông nâng cao.
Di chuyển tay lùi về phía bục cho đến khi thân người thẳng đứng nhất có thể.
Gập khuỷu tay và hạ đầu xuống giữa hai bàn tay, giữ cơ lõi gồng chắc.
Đẩy mạnh người trở lại vị trí ban đầu.' WHERE id = 271 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Wall Chest-to-Wall Handstand Hold', instructions_vi = 'Chest-to-wall handstand hold là kỹ năng giữ tư thế tĩnh ở trình độ trung cấp, trong đó cơ thể ở tư thế lộn ngược với ngực hướng về phía tường. Bài tập này xây dựng sức bền cơ vai, khả năng chịu lực của cổ tay, tạo đường thẳng cho cơ thể và rèn luyện sự căn chỉnh cho tư thế handstand tự do.', execution_steps_vi = 'Đặt hai tay cách tường khoảng 15-20 cm, rộng bằng vai.
Đá chân hoặc bước chân lên tường cho đến khi ngực hướng vào tường và cơ thể tạo thành một đường thẳng.
Đẩy vai lên cao, siết chặt cơ mông và thu xương sườn vào trong.
Giữ tư thế trong khi hít thở đều đặn, sau đó hạ xuống có kiểm soát.' WHERE id = 272 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Wall Handstand Push-up (HSPU)', instructions_vi = 'Wall handstand push-up là bài tập đẩy dọc nâng cao được thực hiện ở tư thế trồng chuối dựa vào tường. Bài tập này tạo áp lực lớn lên cơ vai và cơ tay sau, đồng thời phát triển sức mạnh đẩy qua đầu và khả năng kiểm soát cơ thể.', execution_steps_vi = 'Đá chân lên tư thế trồng chuối mặt hướng vào tường với hai tay rộng bằng vai.
Gồng cơ lõi và giữ cơ thể trên một đường thẳng.
Hạ đầu xuống sàn (có thể dùng đệm nếu cần) một cách có kiểm soát.
Đẩy ngược lên cho đến khi khuỷu tay duỗi thẳng hoàn toàn.' WHERE id = 273 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Handstand', instructions_vi = 'Handstand tự do là một kỹ năng thăng bằng nâng cao, giữ cơ thể lộn ngược trên hai bàn tay mà không có điểm tựa. Bài tập này phát triển sức mạnh vai, khả năng thăng bằng và sự căng cứng toàn thân, là kỹ năng nền tảng của calisthenics và thể dục dụng cụ.', execution_steps_vi = 'Bắt đầu ở tư thế bước kiễng ngắn với hai tay đặt trên sàn rộng bằng vai và cánh tay duỗi thẳng.
Đá từng chân lên một, đưa hai chân khép lại phía trên hông.
Chồng thẳng cổ tay, vai, hông và bàn chân, đẩy vai lên cao và siết chặt cơ mông.
Giữ tư thế trong khi thực hiện các điều chỉnh nhỏ bằng bàn tay để giữ thăng bằng, sau đó thoát thế an toàn bằng cách xoay người hoặc hạ chân xuống có kiểm soát.' WHERE id = 274 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Archer Pull-up', instructions_vi = 'Archer pull-up là bài tập kéo xà đơn phương nâng cao, trong đó một tay thực hiện kéo trong khi tay kia duỗi thẳng sang bên. Bài tập này tăng tải trọng lên cơ lats và cánh tay đang hoạt động, đồng thời là bước tiến tới bài tập kéo xà một tay.', execution_steps_vi = 'Nắm thanh xà với khoảng cách rộng, lòng bàn tay hướng ra ngoài và treo người với cánh tay thẳng.
Kéo cơ thể về phía một bên tay trong khi giữ cánh tay đối diện duỗi thẳng dọc theo thanh xà.
Đưa cằm chạm tay đang kéo, giữ vai cân bằng và gồng cơ lõi.
Hạ người xuống có kiểm soát về vị trí trung tâm và đổi bên.' WHERE id = 276 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Explosive Pull-up / High Pull', instructions_vi = 'Explosive pull-up (kéo xà bùng nổ) là bài tập kéo xà được thực hiện với tốc độ tối đa, mục tiêu là đưa phần ngực trên về phía thanh xà thay vì chỉ đưa cằm qua xà. Bài tập này rèn luyện tốc độ phát lực của cơ lats và cánh tay, là bước đệm quan trọng để thực hiện Muscle-up.', execution_steps_vi = 'Treo người trên thanh xà với lòng bàn tay hướng ra ngoài, khoảng cách rộng bằng vai hoặc rộng hơn một chút, cánh tay thẳng và vai chủ động.
Gồng cơ lõi và bắt chéo cổ chân, sau đó thúc khuỷu tay xuống và ra sau, tăng tốc mạnh nhất có thể.
Kéo cho đến khi phần ngực trên tiến sát thanh xà, giữ cơ thể cứng cáp không bị vung vẩy.
Hạ người xuống có kiểm soát về tư thế treo người hoàn toàn và chuẩn bị trước lần lặp tiếp theo. Dừng hiệp tập khi tốc độ kéo thanh xà giảm xuống.' WHERE id = 277 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Muscle-up Transition', instructions_vi = 'Muscle-up kết hợp giữa động tác kéo xà bùng nổ và chống xà trong một chuyển động liên tục, đưa bạn từ tư thế treo người dưới xà lên tư thế chống người trên xà. Bài tập này đòi hỏi sức mạnh kéo, kỹ thuật chuyển tiếp nhanh và dứt khoát qua xà, cùng với sức mạnh đẩy.', execution_steps_vi = 'Treo người trên xà với kiểu nắm false grip hoặc nắm tiêu chuẩn, cơ thể gồng chặt với tư thế hơi hollow.
Kéo xà bùng nổ theo quỹ đạo hơi cong, đưa xà về phía ngực dưới hoặc bụng.
Xoay khuỷu tay qua xà thật nhanh và đổ ngực về phía trước để thực hiện chuyển tiếp.
Đẩy người lên tư thế chống xà thẳng tay, sau đó hạ xuống có kiểm soát về tư thế treo. Các phiên bản nghiêm ngặt (strict) cần tránh dùng lực quán tính (kipping).' WHERE id = 278 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Tuck Front Lever Hold', instructions_vi = 'Tuck Front Lever là bài tập giữ tư thế tĩnh với cánh tay thẳng, trong đó cơ thể nằm ngang, mặt hướng lên trên, ở dưới xà hoặc vòng treo, với đầu gối co sát vào ngực. Bài tập này xây dựng sức mạnh cơ lats, cơ lõi và xương bả vai, là bước đầu tiên để tiến tới Front Lever hoàn chỉnh.', execution_steps_vi = 'Treo người trên xà với kiểu nắm úp và cánh tay duỗi thẳng hoàn toàn.
Kéo vai xuống và ra sau, sau đó nâng hông và đầu gối vào tư thế co chặt.
Ngả người ra sau cho đến khi lưng gần như song song với sàn, đẩy xà xuống phía hông.
Giữ tư thế với khuỷu tay khóa chặt và không để hông bị võng, sau đó hạ xuống chậm rãi. Sử dụng dây kháng lực nếu cần.' WHERE id = 279 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Advanced Tuck Front Lever Hold', instructions_vi = 'Advanced Tuck Front Lever là bước tiếp theo sau Tuck Front Lever: lưng được giữ phẳng và hông mở rộng hơn để đầu gối cách xa ngực hơn. Đòn bẩy dài hơn làm tăng áp lực lên cơ lats, cơ lõi và sức mạnh vai khi tay thẳng.', execution_steps_vi = 'Bắt đầu ở tư thế Tuck Front Lever vững chắc với cánh tay thẳng và vai hạ thấp.
Làm phẳng lưng sao cho thân người song song với sàn, giữ đầu gối gập một góc khoảng 90 độ.
Mở hông nhẹ nhàng để đầu gối di chuyển ra xa ngực mà không để hông bị võng.
Giữ tư thế lưng phẳng, sau đó quay lại tư thế tuck và hạ xuống có kiểm soát.' WHERE id = 280 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Tuck Back Lever Hold', instructions_vi = 'Tuck Back Lever là bài tập giữ tư thế tĩnh với cánh tay thẳng dưới xà hoặc vòng treo, mặt hướng xuống dưới, đầu gối co và lưng song song với sàn. Bài tập này tạo ra lực kéo giãn và tải trọng lớn lên vai, ngực và cơ tay trước, là bước nhập môn cho Back Lever hoàn chỉnh.', execution_steps_vi = 'Từ tư thế treo ngược với đầu gối co, giữ cánh tay thẳng và nắm chắc xà.
Hạ người ra sau chậm rãi với khuỷu tay khóa chặt cho đến khi hông ngang tầm vai và lưng song song với sàn.
Giữ tư thế co chặt và nhấn xuống xà hoặc vòng treo để giữ ổn định.
Giữ tư thế, sau đó co chặt hơn và xoay người trở lại theo quỹ đạo cũ trước khi hạ chân xuống.' WHERE id = 281 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Planche Lean', instructions_vi = 'Planche lean là tư thế giữ tĩnh trong trạng thái plank cao với vai đẩy về phía trước vượt quá cổ tay. Bài tập này tạo áp lực lên cơ vai trước, cổ tay và cơ lõi, đồng thời rèn luyện khả năng đẩy xương bả vai và sức mạnh đẩy tay thẳng cho động tác Planche.', execution_steps_vi = 'Bắt đầu ở tư thế plank cao với cánh tay khóa chặt và bàn tay đặt dưới vai.
Ngả người về phía trước cho đến khi vai vượt qua cổ tay, hơi cuộn lưng trên và đẩy sàn ra xa.
Giữ khuỷu tay khóa chặt, cơ thể ở tư thế hollow body, cơ mông và cơ lõi siết chặt.
Giữ tư thế trong thời gian quy định mà không gập tay, sau đó trở về tư thế plank trung tính.' WHERE id = 284 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Frog Stand', instructions_vi = 'Frog stand là bài tập giữ thăng bằng cơ thể trên hai tay với đầu gối đặt lên bắp tay. Tuck planche nâng cơ thể khỏi sàn với đầu gối co và hông ngang tầm vai. Cả hai bài tập này giúp phát triển khả năng đẩy xương bả vai, sự chịu đựng của cổ tay và khả năng giữ thăng bằng.', execution_steps_vi = 'Ngồi xổm với hai tay đặt trên sàn, sau đó ngả người về phía trước và đặt đầu gối lên bắp tay.
Chuyển trọng tâm về phía trước cho đến khi bàn chân rời khỏi sàn và bạn giữ thăng bằng trên hai tay (frog stand).
Đối với tuck planche, khóa chặt cánh tay, đẩy và hạ xương bả vai, nâng hông ngang tầm vai với đầu gối co.
Giữ tư thế trong thời gian quy định, sau đó hạ xuống có kiểm soát. Sử dụng thảm hoặc gối phía trước khi mới tập.' WHERE id = 285 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Advanced Tuck Planche Hold', instructions_vi = 'Advanced tuck planche phát triển dựa trên tuck planche bằng cách làm phẳng lưng và mở hông, giúp cơ thể được giữ xa hơn về phía trước so với bàn tay. Đòn bẩy dài hơn làm tăng đáng kể áp lực lên vai, cổ tay và cơ lõi.', execution_steps_vi = 'Bắt đầu ở tư thế tuck planche ổn định với cánh tay khóa chặt và xương bả vai đẩy ra.
Ngả người về phía trước nhiều hơn và làm phẳng lưng sao cho thân người nằm ngang, giữ đầu gối gập.
Mở hông nhẹ nhàng để đầu gối tách xa khỏi ngực mà không để hông bị hạ thấp.
Giữ tư thế lưng phẳng, sau đó trở về tư thế tuck và hạ xuống có kiểm soát.' WHERE id = 286 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Hanging Knee Raise', instructions_vi = 'Hanging knee raise là bài tập cơ lõi, trong đó bạn nâng đầu gối về phía ngực khi đang treo người trên xà. Bài tập này tác động vào cơ bụng, đặc biệt là cơ bụng dưới, cùng với cơ gập hông và lực nắm, giúp làm tiền đề cho bài tập nâng chân thẳng.', execution_steps_vi = 'Treo người trên xà với lòng bàn tay hướng ra ngoài, cơ thể thẳng và vai chủ động.
Siết cơ lõi và nâng đầu gối về phía ngực, hơi cuộn xương chậu lên trên.
Dừng lại một chút ở điểm cao nhất mà không đung đưa hoặc dùng đà.
Hạ chân xuống từ từ về tư thế treo người hoàn toàn và lặp lại.' WHERE id = 287 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Hanging Leg Raise', instructions_vi = 'Hanging leg raise là bài tập nâng thẳng chân từ tư thế treo người lên phía thanh xà, kết thúc với mũi chân chạm hoặc gần chạm thanh xà. Đòn bẩy dài khiến đây là bài tập đòi hỏi cao cho cơ bụng, cơ gập hông và lực nắm.', execution_steps_vi = 'Treo người trên thanh xà với tư thế nắm úp chắc chắn, hai chân khép sát, mũi chân duỗi thẳng.
Gồng cơ lõi và cuộn xương chậu lên khi bạn nâng thẳng hai chân, tránh đung đưa người.
Nâng chân cho đến khi mũi chân gần chạm thanh xà trong khi giữ khuỷu tay thẳng và thân người cố định.
Hạ chân xuống có kiểm soát về tư thế treo người hoàn toàn. Co đầu gối nếu việc giữ thẳng chân trở nên quá khó.' WHERE id = 288 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Tuck L-Sit Hold', instructions_vi = 'Tuck L-sit là bài tập giữ tư thế tĩnh, trong đó bạn chống cơ thể trên hai tay thẳng với đầu gối co về phía ngực và bàn chân nhấc khỏi sàn. Đòn bẩy ngắn hơn khiến đây là bước đầu tiên hướng tới bài L-sit hoàn chỉnh, giúp xây dựng sức mạnh cơ lõi, cơ gập hông và cơ tay sau.', execution_steps_vi = 'Vào tư thế chống trên xà kép, parallettes hoặc sàn nhà, đẩy vai xa khỏi tai.
Gồng cơ lõi và nhấc cả hai bàn chân khỏi sàn, kéo đầu gối về phía ngực.
Giữ ngực cao, xương bả vai thu lại và khóa chặt khuỷu tay.
Giữ tư thế trong thời gian quy định, sau đó hạ chân xuống. Nếu không thể nhấc cả hai chân, hãy nhấc từng chân một.' WHERE id = 289 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dragon Flag', instructions_vi = 'Dragon Flag là bài tập cơ lõi nâng cao, được phổ biến bởi Bruce Lee, trong đó cơ thể được giữ cứng từ vai đến mũi chân khi hạ xuống và nâng lên như một đường thẳng. Bài tập này xây dựng sức mạnh chống duỗi cho toàn bộ cơ lõi và cũng tác động vào cơ lats, cơ mông và cơ gập hông.', execution_steps_vi = 'Nằm trên ghế hoặc sàn nhà và nắm chắc phía sau đầu, với trọng lượng cơ thể dồn vào phần lưng trên và vai.
Nâng hông và chân lên thành một đường thẳng đứng, giữ cơ thể cứng cáp.
Hạ cơ thể xuống chậm rãi như một khối thống nhất mà không gập hông, dừng lại ngay phía trên bề mặt.
Nâng người trở lại có kiểm soát. Bắt đầu với các phiên bản tuck, half-lay hoặc các bài tập negative.' WHERE id = 291 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Bulgarian Split Squat', instructions_vi = 'Bulgarian split squat là biến thể squat một chân với bàn chân sau đặt trên ghế, giúp chân trước chịu phần lớn tải trọng. Bài tập này tăng cường cơ đùi trước và cơ mông, đồng thời xây dựng khả năng thăng bằng, ổn định hông và kiểm soát đơn phương.', execution_steps_vi = 'Đứng cách ghế một sải chân và đặt mu bàn chân sau lên ghế.
Giữ thân người thẳng đứng, trọng tâm dồn vào giữa bàn chân trước.
Hạ người xuống cho đến khi đùi trước song song với sàn, giữ đầu gối chân trước thẳng hàng với mũi chân.
Đạp mạnh qua bàn chân trước để đứng lên, hoàn thành tất cả số lần lặp trên một chân rồi đổi bên.' WHERE id = 292 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Shrimp Squat', instructions_vi = 'Shrimp squat là bài tập ngồi xổm một chân, trong đó chân không trụ được gập ra phía sau trong khi chân trụ hạ thấp người cho đến khi đầu gối chân sau gần chạm sàn. Bài tập này giúp xây dựng sức mạnh và khả năng thăng bằng cho cơ đùi trước, cơ mông và cơ gân kheo, đồng thời là bước đệm phổ biến để tiến tới bài tập pistol squat.', execution_steps_vi = 'Đứng trên một chân với đầu gối chân còn lại gập lại và gót chân hướng về phía cơ mông, có thể giữ bàn chân đó ở phía sau nếu muốn.
Đưa tay tự do về phía trước để giữ thăng bằng và giữ bàn chân trụ phẳng trên sàn.
Hạ thấp người từ từ cho đến khi đầu gối chân sau chạm nhẹ hoặc gần chạm sàn.
Dùng lực từ bàn chân trụ để đẩy người đứng thẳng dậy, sau đó đổi chân. Có thể bám vào điểm tựa nếu cần.' WHERE id = 293 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Pistol Squat', instructions_vi = 'Pistol squat là bài tập ngồi xổm một chân với biên độ sâu, chân còn lại duỗi thẳng ra phía trước. Bài tập này đòi hỏi cơ đùi trước, cơ gân kheo và cơ mông khỏe mạnh, cùng với khả năng linh hoạt của cổ chân và hông, khả năng thăng bằng và kiểm soát cơ lõi tốt.', execution_steps_vi = 'Đứng trên một chân với chân còn lại duỗi thẳng ra phía trước và hai tay đưa về phía trước để giữ thăng bằng.
Từ từ hạ người xuống tư thế ngồi xổm sâu trên chân trụ, giữ gót chân chạm sàn và chân còn lại không chạm đất.
Giữ ngực thẳng và đầu gối hướng theo hướng mũi chân trong suốt quá trình thực hiện.
Dùng lực từ toàn bộ bàn chân để đứng thẳng dậy, sau đó đổi chân.' WHERE id = 294 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Jump Squat', instructions_vi = 'Jump squat là bài tập squat kết hợp plyometric, trong đó bạn đẩy người lên cao thành một cú nhảy ở cuối mỗi lần lặp. Bài tập này giúp xây dựng sức mạnh bùng nổ cho cơ đùi trước, cơ mông, cơ gân kheo và cơ bắp chân, đồng thời tác động vào cơ lõi và làm tăng nhịp tim nhanh chóng.', execution_steps_vi = 'Đứng với hai chân rộng bằng vai, ngực thẳng và gồng cơ lõi.
Hạ người xuống tư thế squat, đồng thời vung hai tay ra phía sau.
Dùng lực từ bàn chân bật nhảy lên cao một cách bùng nổ, đồng thời vung hai tay về phía trước.
Tiếp đất nhẹ nhàng bằng phần giữa bàn chân với đầu gối hơi khuỵu và tiếp tục thực hiện lần squat tiếp theo.' WHERE id = 295 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Standard Burpee', instructions_vi = 'Burpee là bài tập rèn luyện toàn thân kết hợp giữa squat, bật nhảy ra sau thành tư thế plank, chống đẩy, bật nhảy thu chân về và một cú nhảy bùng nổ. Bài tập này làm tăng nhịp tim nhanh chóng và tác động vào cơ chân, cơ ngực, cơ vai, cơ tay và cơ lõi.', execution_steps_vi = 'Đứng với hai chân rộng bằng vai, sau đó hạ người xuống tư thế squat và đặt hai tay xuống sàn.
Bật hai chân ra sau thành tư thế high plank, giữ cơ lõi gồng chắc và lưng thẳng.
Hạ người xuống thực hiện chống đẩy (tùy chọn nếu không đảm bảo kỹ thuật), sau đó đẩy người lên.
Bật hai chân thu về phía tay, sau đó bật nhảy lên cao một cách bùng nổ với hai tay đưa qua đầu, và lặp lại.' WHERE id = 296 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Towel Row', instructions_vi = 'Một bài tập kéo ngang sử dụng khăn quấn quanh một cột trụ chắc chắn hoặc vắt qua xà. Ngả người ra sau với cánh tay thẳng và kéo ngực về phía tay; chiếc khăn cũng giúp thử thách sức mạnh nắm tay.', execution_steps_vi = 'Quấn khăn quanh một cột trụ chắc chắn (hoặc vắt qua xà) và nắm lấy hai đầu khăn với lòng bàn tay hướng vào nhau.
Đặt chân về phía trước và ngả người ra sau với cánh tay thẳng sao cho cơ thể tạo thành một đường thẳng từ đầu đến gót chân.
Gồng cơ lõi và cơ mông, sau đó kéo ngực về phía tay bằng cách đẩy khuỷu tay xuống và ra sau, giữ vai cách xa tai.
Hạ người xuống có kiểm soát cho đến khi cánh tay gần như thẳng, duy trì đường thẳng của cơ thể và tránh để hông bị võng.' WHERE id = 297 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Table Row', instructions_vi = 'Một bài tập kéo ngược trọng lượng cơ thể thực hiện dưới cạnh một chiếc bàn chắc chắn: nằm bên dưới, nắm lấy cạnh bàn và kéo ngực lên phía bàn, sau đó hạ xuống có kiểm soát. Một giải pháp thay thế đơn giản tại nhà cho xà hoặc vòng treo.', execution_steps_vi = 'Nằm dưới một chiếc bàn chắc chắn (hoặc xà thấp) và nắm lấy cạnh bàn phía trên đầu bằng cả hai tay, rộng hơn vai một chút.
Bước chân về phía trước cho đến khi cơ thể tạo thành một đường thẳng từ đầu đến gót chân, cánh tay duỗi thẳng và ngực hướng về phía điểm tựa.
Gồng cơ lõi và cơ mông, sau đó kéo ngực lên phía cạnh bàn bằng cách đẩy khuỷu tay xuống và ra sau.
Hạ người xuống có kiểm soát cho đến khi cánh tay gần như thẳng, duy trì đường thẳng của cơ thể và tránh để hông bị võng.' WHERE id = 298 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Prone Y-T-W Raise', instructions_vi = 'Prone Y-T-W raise là bài tập lưng trên thực hiện trên sàn ở tư thế nằm sấp. Di chuyển cánh tay và chân theo hình chữ Y, T và W giúp tăng cường sức mạnh cơ vai sau, lưng trên, lưng dưới và cơ mông, đồng thời rèn luyện khả năng kiểm soát xương bả vai cần thiết cho các chuyển động kéo.', execution_steps_vi = 'Nằm sấp trên thảm với chân duỗi thẳng và cánh tay vươn về phía trước tạo thành hình chữ Y.
Giữ cổ thư giãn và trán hướng xuống sàn thay vì ngẩng đầu lên.
Nâng ngực, cánh tay và chân lên khỏi sàn một chút trong khi ép chặt hai xương bả vai lại với nhau.
Di chuyển cánh tay sang hình chữ T rồi đến hình chữ W, dừng lại một chút ở mỗi vị trí trước khi quay lại trạng thái ban đầu.' WHERE id = 299 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Prone Scapular Retraction', instructions_vi = 'Prone scapular retraction là bài tập nhập môn cho các động tác kéo thực hiện trên sàn. Ở tư thế nằm sấp, người tập ép hai xương bả vai lại với nhau và nâng ngực lên một chút, giúp kích hoạt cơ cầu vai giữa và dưới, đồng thời rèn luyện kỹ thuật hạ và ép xương bả vai mà mọi động tác kéo trên cao đều cần đến.', execution_steps_vi = 'Nằm sấp trên thảm với cánh tay duỗi thẳng phía trước và lòng bàn tay úp xuống.
Đặt khuỷu tay rộng hơn vai một chút và giữ cổ thẳng, mắt nhìn xuống sàn.
Ép hai xương bả vai lại với nhau và xuống dưới, nâng ngực lên khỏi sàn vài centimet.
Giữ tư thế trong giây lát, sau đó hạ ngực xuống có kiểm soát và ổn định lại trước khi thực hiện lần lặp tiếp theo.' WHERE id = 300 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'One-arm Table Row', instructions_vi = 'One-arm table row là biến thể tập một tay của bài table row. Việc kéo bằng một tay trong khi tay kia đặt trên điểm tựa giúp phát triển sức mạnh cơ lats và cánh tay đơn phương, khắc phục sự mất cân bằng giữa hai bên cơ thể, và là bước chuẩn bị tự nhiên cho các bài tập kéo kiểu archer và kéo một tay.', execution_steps_vi = 'Nằm dưới một chiếc bàn chắc chắn hoặc thanh xà thấp, nắm lấy cạnh bàn bằng một tay, tay còn lại đặt trên điểm tựa để giữ thăng bằng.
Bước chân về phía trước sao cho cơ thể tạo thành một đường thẳng với vai nằm ngay phía trên bàn tay đang nắm.
Kéo ngực về phía điểm tựa chỉ bằng cánh tay đang tập, đẩy khuỷu tay xuống và ra sau.
Hạ người xuống có kiểm soát, sau đó đổi tay và hoàn thành hiệp tập ở phía bên kia.' WHERE id = 301 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Archer Table Row', instructions_vi = 'Archer table row là bài tập kéo ngang với khuỷu tay mở rộng, thực hiện dưới bàn hoặc thanh xà thấp, trong đó một tay thực hiện kéo trong khi tay kia giữ thẳng. Bài tập này rèn luyện sức mạnh kéo đơn phương và là bước chuẩn bị trực tiếp cho bài archer pull-up.', execution_steps_vi = 'Nằm dưới một chiếc bàn chắc chắn hoặc thanh xà thấp, nắm lấy cạnh bàn bằng cả hai tay với khoảng cách rộng.
Bước chân về phía trước để cơ thể tạo thành một đường thẳng, sau đó hơi nghiêng người về phía cánh tay đang tập.
Kéo ngực về phía bàn tay đang tập trong khi cánh tay đối diện giữ thẳng và vươn dài.
Hạ người xuống có kiểm soát, sau đó đổi bên và hoàn thành hiệp tập ở cánh tay còn lại.' WHERE id = 302 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Slow Reverse Snow Angel', instructions_vi = 'Slow reverse snow angel là bài tập giữ tư thế lưng trên có kiểm soát trên sàn. Khi nằm sấp, cánh tay và chân được nâng lên theo các vị trí chữ Y, T và W và giữ trong vài giây ở mỗi vị trí, giúp xây dựng sức bền cơ vai sau và khả năng kiểm soát tư thế dưới áp lực thời gian.', execution_steps_vi = 'Nằm sấp trên thảm với hai tay vươn về phía trước tạo thành hình chữ Y và hai chân duỗi thẳng.
Giữ cổ thả lỏng, nâng ngực, cánh tay và chân lên khỏi sàn một chút.
Di chuyển cánh tay chậm rãi sang hình chữ T và giữ trong một nhịp đếm chậm, giữ cho xương bả vai hoạt động.
Tiếp tục di chuyển sang hình chữ W và giữ lại, sau đó hạ mọi thứ xuống có kiểm soát và nghỉ ngơi.' WHERE id = 303 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Wall Pike Push-up Hold', instructions_vi = 'Wall pike push-up hold là bài tập tương đương với bài giữ tư thế trên xà kép (parallel bar support hold) nhưng chỉ sử dụng trọng lượng cơ thể. Với hai tay đặt trên sàn và hông nâng cao, vai chịu tải ở tư thế đẩy tay thẳng và cơ lõi phải làm việc vất vả để giữ cơ thể cứng cáp, rèn luyện khả năng đẩy qua đầu và kiểm soát xương bả vai tương tự như khi tập trên xà kép mà không cần dụng cụ.', execution_steps_vi = 'Đứng đối diện với tường và đặt hai tay lên sàn, hơi chếch phía trước bàn chân.
Bước chân lùi lại trong khi nâng hông lên cao cho đến khi cơ thể tạo thành hình chữ V ngược, gót chân nhẹ và chân gần như thẳng.
Đặt vai thẳng phía trên cổ tay, gồng cơ mông và cơ bụng, giữ hông ở vị trí cao.
Gập khuỷu tay để hạ đỉnh đầu về phía sàn, sau đó đẩy ngược trở lại tư thế pike ban đầu và giữ ở vị trí cao nhất.' WHERE id = 306 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Bench Triceps Dip', instructions_vi = 'Bench triceps dip là bài tập tương đương với chống xà trên ghế, bục hoặc cạnh ghế thấp. Bài tập này phát triển cơ tay sau, cơ vai trước và cơ ngực chỉ bằng cách sử dụng một bề mặt ổn định cho tay, đây là bài tập thay thế dễ tiếp cận nhất cho bài chống xà trên xà kép.', execution_steps_vi = 'Ngồi trên cạnh ghế, bục hoặc ghế thấp và đặt hai tay lên bề mặt ngay sát hông.
Trượt hông ra khỏi cạnh ghế, duỗi thẳng chân và đỡ cơ thể bằng hai tay với vai hạ thấp và đẩy về phía sau.
Gập khuỷu tay một góc khoảng 90 độ và hạ thấp hông, giữ lưng gần với ghế.
Dùng lực từ bàn tay đẩy thẳng cánh tay và nâng hông trở lại vị trí ban đầu mà không nhún vai.' WHERE id = 307 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Wall Planche Lean Hold', instructions_vi = 'Wall Planche Lean Hold là bài tập giữ tư thế dựa trên sàn giúp rèn luyện cơ vai trước và cơ lõi tương tự như bài Planche lean trên xà kép. Ở tư thế đứng với hai tay đặt trên sàn, cơ thể nghiêng về phía trước cho đến khi vai vượt qua vị trí bàn tay và toàn bộ đường thẳng từ vai đến gót chân tạo thành một đường plank thẳng, tạo áp lực lên cổ tay, vai và thân người mà không cần dụng cụ.', execution_steps_vi = 'Đứng với hai chân trên sàn và hai tay đặt phẳng trên sàn cách một khoảng thoải mái về phía trước, các ngón tay hướng về phía trước.
Từ từ bước chân về phía trước trong khi giữ thẳng chân và hạ thấp hông, cho đến khi vai vượt qua vị trí bàn tay.
Đẩy mạnh sàn, khóa khuỷu tay, siết chặt cơ mông và cơ bụng để cơ thể tạo thành một đường thẳng từ đầu đến gót chân.
Giữ tư thế, sau đó bước chân lùi lại từng bước nhỏ để giảm tải áp lực lên cổ tay.' WHERE id = 308 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Lying Straight-Leg Raise', instructions_vi = 'Lying straight-leg raise là bài tập nằm nâng chân thẳng trên sàn tương đương với bài treo người nâng chân. Khi nằm ngửa, chân được nâng lên và hạ xuống với đầu gối khóa thẳng, giúp rèn luyện cơ bụng dưới và cơ gập hông thông qua cùng phạm vi chuyển động như bài treo người nâng chân mà không cần phải treo người trên xà.', execution_steps_vi = 'Nằm ngửa trên thảm với hai tay đặt dọc theo cơ thể và hai chân duỗi thẳng khép vào nhau.
Ấn nhẹ phần lưng dưới xuống sàn và cuộn xương chậu để giữ cơ lõi được gồng chặt.
Nâng cả hai chân thẳng lên khoảng 45 độ so với mặt sàn mà không gập đầu gối.
Từ từ hạ chân trở lại gần sàn, dừng lại ngay trước khi lưng dưới bị võng, và lặp lại mà không dùng đà.' WHERE id = 309 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Tuck L-sit Hold (Floor)', instructions_vi = 'Tuck L-sit hold trên sàn là phiên bản tập luyện bằng trọng lượng cơ thể của bài L-sit trên xà kép. Với hai tay đặt trên sàn và đầu gối co về phía ngực, bàn chân nhấc khỏi mặt đất và thân người khóa chặt trong tư thế co gối, giúp rèn luyện tư thế L-sit co gối và khả năng gập hông sâu tương tự như phiên bản trên xà kép.', execution_steps_vi = 'Ngồi trên sàn và đặt hai tay phẳng bên cạnh hông, các ngón tay hướng về phía trước.
Ấn mạnh tay xuống sàn và nhấc hông khỏi mặt đất, hơi ngả người ra sau.
Co đầu gối về phía ngực và giữ đầu gối gập, nhấc cả hai bàn chân khỏi sàn.
Giữ tư thế co gối với cánh tay khóa thẳng và vai đẩy xuống xa khỏi tai, sau đó hạ hông xuống một cách có kiểm soát.' WHERE id = 310 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Diamond Push-up Hold', instructions_vi = 'Diamond push-up hold là bài tập giữ tư thế tĩnh sử dụng trọng lượng cơ thể, giữ khuỷu tay sát thân người và đặt chân cao hơn tay, biến bài chống đẩy thành bài tập tập trung vào cơ tay sau với vai đặt phía sau cổ tay. Bài tập này rèn luyện khả năng giữ thẳng tay, sự căng cứng toàn thân và hạ xương bả vai, vốn là nền tảng cho frog stand và advanced tuck planche trên xà kép.', execution_steps_vi = 'Nằm sấp và đặt hai tay dưới vai với các ngón tay hướng nhẹ ra ngoài.
Bước chân về phía tay và nâng hông lên tư thế pike, dồn trọng lượng lên tay và mũi bàn chân.
Đẩy vai về phía trước vượt qua cổ tay, hơi khuỵu khuỷu tay rồi duỗi thẳng tay.
Siết chặt cơ mông và cơ bụng để giữ cơ thể cứng cáp, sau đó giữ nguyên tư thế mà không để hông bị võng xuống.' WHERE id = 313 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Advanced Pike Push-up Hold', instructions_vi = 'Advanced pike push-up hold là bài tập thay thế đòi hỏi cao nhất cho advanced tuck planche. Với chân đặt trên ghế hoặc bục và hông nâng cao, toàn bộ trọng lượng cơ thể dồn qua vai và cánh tay duỗi thẳng trong tư thế ép vai, giúp xây dựng sức mạnh giữ thẳng tay và sự cứng cáp toàn thân cần thiết cho planche trên xà kép.', execution_steps_vi = 'Đứng quay lưng với ghế hoặc bục và đặt hai tay trên sàn cách đó một khoảng vừa phải.
Đặt lần lượt từng chân lên ghế, bước chân vào cho đến khi hông được nâng cao.
Đẩy vai về phía trước vượt qua cổ tay, giữ chân thẳng và hông đẩy xa khỏi ngực.
Khuỵu khuỷu tay để hạ đầu xuống giữa hai tay, sau đó đẩy ngược lên tư thế pike ban đầu và giữ ở vị trí cao nhất.' WHERE id = 314 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Sphinx Push-up', instructions_vi = 'Sphinx push-up là bài tập đẩy tập trung vào cơ tay sau, thực hiện từ tư thế forearm plank, duỗi thẳng khuỷu tay để nâng ngực trong khi hông giữ cố định. Bài tập này xây dựng sức mạnh ở biên độ duỗi thẳng tay, hỗ trợ cho các bài chống đẩy và chống xà.', execution_steps_vi = 'Vào tư thế forearm plank với khuỷu tay đặt ngay dưới vai và hai chân rộng bằng hông.
Gồng cơ bụng và ấn cả hai cẳng tay xuống sàn để bắt đầu duỗi thẳng khuỷu tay.
Nâng ngực lên cao nhất có thể mà không để hông bị võng hoặc vai bị nhún về phía tai.
Dừng lại ở đỉnh động tác, sau đó hạ xuống có kiểm soát cho đến khi cẳng tay chạm sàn trở lại.' WHERE id = 5087 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Hindu Push-up', instructions_vi = 'Hindu push-up là bài tập chuyển động từ tư thế downward dog, lao ngực xuống dưới rồi vươn lên, đưa cột sống qua một vòng cung đầy đủ trong khi vai và cơ tay sau hoạt động liên tục. Đây là bài tập rèn luyện thể lực cổ điển của các đô vật (dand), giúp phát triển sức mạnh và độ linh hoạt của cột sống ngực cùng lúc.', execution_steps_vi = 'Bắt đầu ở tư thế downward dog với hông nâng cao, gót chân hướng về phía sàn và hai tay rộng bằng vai.
Khuỵu khuỷu tay và lao ngực về phía trước rồi xuống dưới, lướt sát qua tay khi hông hạ thấp.
Tiếp tục cho đến khi cánh tay duỗi thẳng trong tư thế giống upward dog, ấn vai xuống và tránh xa tai.
Đẩy hông ngược lên trên để trở về tư thế downward dog, giữ nguyên vị trí tay trong suốt vòng lặp.' WHERE id = 5088 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Push-up Negative', instructions_vi = 'Nửa phần hạ người của động tác chống đẩy được thực hiện riêng biệt: bạn bắt đầu ở vị trí cao nhất và hạ người xuống trong ba đến năm giây, sau đó đặt đầu gối xuống hoặc bước tay về phía sau để quay lại vị trí ban đầu. Bài tập này xây dựng sức mạnh cần thiết cho lần chống đẩy hoàn chỉnh đầu tiên.', execution_steps_vi = 'Bắt đầu ở tư thế plank cao hoặc ở vị trí cao nhất của động tác chống đẩy với cơ thể tạo thành một đường thẳng.
Hạ ngực xuống chậm rãi trong ba đến năm giây, giữ khuỷu tay sát vào xương sườn.
Dừng lại cách sàn khoảng một inch (2.5cm), sau đó hạ đầu gối xuống và đặt lại vị trí tay cho lần lặp tiếp theo.
Giữ mỗi lần lặp mượt mà thay vì thả lỏng đột ngột ở vị trí thấp nhất.' WHERE id = 5089 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Plank Shoulder Tap', instructions_vi = 'Từ tư thế plank cao, bạn nhấc một tay lên và chạm vào vai đối diện, buộc cơ lõi phải chống lại sự xoay người mỗi lần thực hiện. Bài tập này rèn luyện sức mạnh chống xoay cùng với sự ổn định của khớp vai.', execution_steps_vi = 'Thiết lập tư thế plank cao với hai chân rộng hơn hông để giữ thăng bằng.
Gồng cơ bụng và đưa tay trái chạm vào vai phải mà không làm lệch hông.
Đưa tay về vị trí cũ và lặp lại với bên còn lại.
Tiếp tục luân phiên với nhịp độ kiểm soát trong suốt hiệp tập.' WHERE id = 5090 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Curtsy Lunge', instructions_vi = 'Một biến thể của lunge trong đó chân sau bắt chéo ra phía sau chân trước giống như động tác nhún chào, tạo áp lực lên cơ mông nhỡ và cơ khép trong khi thử thách khả năng giữ thăng bằng. Đường di chuyển chéo khiến đây trở thành bài tập ổn định khớp hông hiệu quả.', execution_steps_vi = 'Đứng thẳng với hai tay đặt trên hông và hai chân rộng bằng hông.
Bước chân trái chéo ra phía sau chân phải theo đường chéo, giữ khung chậu hướng về phía trước.
Hạ người xuống cho đến khi đùi trước gần song song với sàn, giữ đầu gối trước thẳng hàng với các ngón chân.
Đạp mạnh bằng bàn chân trước để đứng lên và lặp lại với bên còn lại.' WHERE id = 5091 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Deep Squat Hold', instructions_vi = 'Tư thế squat sâu được giữ ở vị trí thấp nhất với gót chân chạm sàn, giúp mở khớp cổ chân, hông và cơ khép trong khi cơ chân hoạt động đẳng trường. Đây vừa là tư thế cải thiện độ linh hoạt, vừa là bài tập sức bền cho đôi chân.', execution_steps_vi = 'Đứng với hai chân rộng bằng vai và các ngón chân hướng nhẹ ra ngoài.
Ngồi xuống tư thế squat sâu nhất có thể với gót chân chạm sàn và ngực giữ thẳng.
Giữ tư thế trong 30 giây, dùng khuỷu tay đẩy vào đầu gối để giúp mở khớp hông.
Đứng lên chậm rãi bằng cách nhấn lực qua toàn bộ bàn chân và gồng cơ mông.' WHERE id = 5092 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Hip Airplane', instructions_vi = 'Đứng thăng bằng trên một chân, bạn gập người về phía trước và xoay khung chậu mở ra rồi đóng lại giống như máy bay đang nghiêng cánh, giúp rèn luyện khả năng kiểm soát khớp hông trên ba mặt phẳng. Đây là bài tập ổn định đòi hỏi kỹ thuật cao, thường được dùng trong phục hồi chức năng cho người chạy bộ.', execution_steps_vi = 'Đứng trên chân trái với đầu gối hơi chùng và hai tay dang sang hai bên.
Gập người về phía trước một chút, sau đó xoay hông phải mở ra sao cho đầu gối phải hướng ra ngoài và khung chậu xoay theo.
Xoay trở lại vị trí cân bằng trong khi vẫn giữ tư thế gập người và giữ đầu gối chân trụ ổn định.
Hoàn thành số lần lặp ở một bên, sau đó đổi bên.' WHERE id = 5093 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Reverse Nordic Curl', instructions_vi = 'Ở tư thế quỳ thẳng, bạn ngả toàn bộ cơ thể ra sau trong khi giữ hông duỗi thẳng, giúp cơ đùi trước chịu lực cản như một bài tập duỗi gối lệch tâm. Đây là bài tập xây dựng sức mạnh cơ đùi trước và gân đầu gối rất hiệu quả, phổ biến trong chuẩn bị thể lực cho vận động viên.', execution_steps_vi = 'Quỳ trên thảm mềm với thân người thẳng đứng và hông đẩy về phía trước.
Giữ hông duỗi thẳng và gồng cơ mông, từ từ ngả người ra sau từ khớp gối.
Chỉ ngả đến mức bạn có thể kiểm soát mà không bị gập hông, sau đó dừng lại.
Đẩy đầu gối về phía trước và co cơ đùi trước để trở về tư thế thẳng đứng.' WHERE id = 5094 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Clamshell', instructions_vi = 'Nằm nghiêng với đầu gối gập, bạn xoay đầu gối phía trên mở ra trong khi hai bàn chân vẫn chạm nhau, giúp cô lập cơ mông nhỡ. Đây là bài tập khởi động và phục hồi chức năng khớp gối tiêu chuẩn.', execution_steps_vi = 'Nằm nghiêng với đầu gối gập một góc 90 độ và hai bàn chân đặt chồng lên nhau.
Giữ khung chậu cố định và nâng đầu gối phía trên bằng cách xoay khớp hông.
Dừng lại khi khớp hông đạt giới hạn, sau đó hạ xuống một cách có kiểm soát.
Hoàn thành số lần lặp ở một bên trước khi đổi bên.' WHERE id = 5095 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dead Bug', instructions_vi = 'Nằm ngửa với tay và chân giơ lên, bạn hạ các chi đối diện xuống trong khi giữ lưng dưới áp sát sàn. Bài tập này rèn luyện khả năng kiểm soát cơ lõi chống duỗi và sự phối hợp mà không gây áp lực lên cột sống.', execution_steps_vi = 'Nằm ngửa với hai tay hướng lên trần nhà và đầu gối gập 90 độ phía trên hông.
Ấn nhẹ lưng dưới xuống sàn và gồng cơ bụng.
Hạ tay phải qua đầu và chân trái về phía sàn cùng một lúc.
Trở về vị trí bắt đầu và lặp lại với các chi đối diện, giữ lưng phẳng.' WHERE id = 5096 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Roll-up', instructions_vi = 'Nằm phẳng, bạn cuộn cột sống rời khỏi sàn từng đốt sống một để chuyển sang tư thế gập người ngồi, sau đó hạ người xuống có kiểm soát. Bài tập này rèn luyện sức mạnh cơ lõi sâu và sự linh hoạt của cột sống, một đặc trưng của Pilates.', execution_steps_vi = 'Nằm ngửa với hai chân duỗi thẳng và hai tay đưa qua đầu.
Thở ra và thu cằm, cuộn đầu và vai lên trong khi hai tay vươn về phía trước.
Tiếp tục cuộn cột sống cho đến khi bạn ở tư thế ngồi gập người về phía trước.
Hít vào ở đỉnh, sau đó thở ra khi hạ người xuống từng đốt sống một.' WHERE id = 5097 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'V-Up', instructions_vi = 'Nằm phẳng, bạn nâng đồng thời hai chân thẳng và thân người lên để tay chạm vào bàn chân tạo thành hình chữ V, sau đó hạ cả hai xuống có kiểm soát. Bài tập đòi hỏi sự phối hợp mạnh mẽ của cơ bụng và cơ gập hông.', execution_steps_vi = 'Nằm ngửa với hai tay đưa qua đầu và hai chân duỗi thẳng.
Thở ra và nâng đồng thời hai chân và thân người lên cho đến khi tay chạm vào ống chân hoặc bàn chân.
Giữ tư thế chữ V trong chốc lát với ngực mở và hai chân thẳng.
Hạ cả hai phần xuống chậm rãi mà không để lưng dưới đập mạnh xuống sàn.' WHERE id = 5098 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Bird Dog', instructions_vi = 'Từ tư thế quỳ chống tay, bạn vươn một tay và chân đối diện ra xa trong khi giữ cột sống cố định, giúp rèn luyện khả năng chống xoay và sự phối hợp. Đây là bài tập tiêu chuẩn để ổn định thắt lưng và khởi động.', execution_steps_vi = 'Bắt đầu ở tư thế quỳ chống tay với lưng phẳng và mắt nhìn về phía trước vài inch.
Vươn tay phải về phía trước và chân trái ra sau cho đến khi cả hai song song với thân người.
Giữ trong một giây mà không để hông xoay hoặc lưng dưới bị võng.
Trở về vị trí ban đầu và lặp lại với bên đối diện, thực hiện luân phiên nhịp nhàng.' WHERE id = 5099 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Copenhagen Plank (Knee Support)', instructions_vi = 'Một biến thể plank nghiêng với chân trên đặt trên ghế hoặc băng ghế và đầu gối gập lại, nâng hông để tạo áp lực lên cơ đùi trong. Đây là một trong những bài tập giữ tư thế hiệu quả nhất để ngăn ngừa chấn thương háng trong thể thao.', execution_steps_vi = 'Nằm nghiêng với đầu gối chân trên đặt trên một chiếc ghế thấp và chân dưới nằm bên dưới.
Gồng cơ liên sườn và nâng hông lên cho đến khi cơ thể tạo thành một đường thẳng.
Giữ trong 30 giây với đầu gối chân trên ấn chặt vào ghế.
Hạ người xuống chậm rãi và đổi bên.' WHERE id = 5100 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Pseudo Planche Push-up', instructions_vi = 'Với bàn tay xoay ra ngoài đặt gần hông và vai đổ về phía trước, bài chống đẩy này tạo áp lực lên cơ vai trước và cơ ngực tương tự như tư thế Planche. Đây là bài tập xây dựng sức mạnh chính trên lộ trình tập luyện để đạt được Planche hoàn chỉnh.', execution_steps_vi = 'Quỳ xuống và đặt bàn tay cạnh eo với các ngón tay hướng về phía sau và khuỷu tay khóa chặt.
Duỗi thẳng chân, gồng cơ lõi và đổ vai về phía trước cho đến khi vai vượt qua vị trí bàn tay.
Hạ ngực xuống gần sàn với khuỷu tay ép sát vào mạng sườn.
Đẩy người trở lại vị trí ban đầu trong khi vẫn giữ tư thế đổ người, sau đó ổn định lại trước khi thực hiện lần lặp tiếp theo.' WHERE id = 5101 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Couch Stretch', instructions_vi = 'Ở tư thế quỳ với bàn chân sau đặt cao trên tường và bàn chân còn lại đặt phía trước, bạn cuộn xương chậu và giữ tư thế để kéo giãn sâu cơ gập hông và cơ đùi trước. Đây là bài tập yêu thích sau khi ngồi lâu hoặc chạy bộ.', execution_steps_vi = 'Quỳ với đầu gối chân sau đặt trên thảm gấp và cẳng chân sau đặt thẳng đứng dựa vào tường.
Đặt bàn chân trước về phía trước sao cho đầu gối nằm ngay trên cổ chân.
Cuộn xương chậu vào trong và siết chặt cơ mông của chân sau để tăng độ sâu khi kéo giãn.
Hít thở chậm trong 30 giây, sau đó đổi chân.' WHERE id = 5102 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = '90/90 Hip Switch', instructions_vi = 'Ngồi với cả hai đầu gối gập một góc 90 độ, bạn xoay xương chậu từ bên này sang bên kia, giúp rèn luyện khả năng xoay trong và xoay ngoài của khớp hông. Đây là bài khởi động đơn giản cho các bài tập squat và nâng tạ.', execution_steps_vi = 'Ngồi trên sàn với chân phải đặt phía trước gập 90 độ và chân trái gập 90 độ sang một bên.
Giữ ngực thẳng và đặt hai tay trên sàn phía sau lưng.
Nhấc cả hai đầu gối lên và xoay chúng sang phía đối diện để chân trái chuyển ra phía trước.
Chuyển đổi qua lại nhịp nhàng trong suốt hiệp tập.' WHERE id = 5103 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Feet-Elevated Diamond Push-up', instructions_vi = 'Biến thể chống đẩy kim cương với bàn chân đặt trên ghế hoặc bục, giúp dồn nhiều trọng lượng hơn vào đôi tay và kéo dài phạm vi chuyển động cho cơ tay sau. Bài tập này biến một động tác quen thuộc thành bài tập khóa khớp khó hơn.', execution_steps_vi = 'Đặt bàn chân lên một chiếc ghế chắc chắn và đặt hai bàn tay sát nhau dưới ngực sao cho ngón cái và ngón trỏ chạm nhau.
Gồng cơ thể thành một đường thẳng và giữ khuỷu tay sát vào mạng sườn.
Hạ ngực xuống cho đến khi gần chạm vào bàn tay.
Đẩy người trở lại vị trí tay thẳng và lặp lại mà không để hông bị võng xuống.' WHERE id = 5104 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Bear Crawl', instructions_vi = 'Bò về phía trước, phía sau hoặc sang ngang trên hai tay và mũi chân với đầu gối cách mặt sàn, bài tập Bear Crawl giúp rèn luyện khả năng phối hợp đối bên, sự ổn định của vai và sức bền cơ lõi. Các bài tập bò theo quãng đường là lựa chọn ưa thích của các huấn luyện viên vận động và thể lực.', execution_steps_vi = 'Bắt đầu ở tư thế chống tay và mũi chân với đầu gối cách sàn khoảng 2.5 cm và lưng giữ phẳng.
Di chuyển tay phải và chân trái về phía trước cùng lúc, sau đó đổi sang cặp đối diện.
Giữ hông thấp và cố định thay vì lắc lư sang hai bên.
Bò theo quãng đường đã định, sau đó bò ngược lại vị trí ban đầu.' WHERE id = 5105 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'One-Arm Plank', instructions_vi = 'Tư thế plank cao chống bằng một tay với hai chân mở rộng, giúp tăng gấp đôi áp lực chống xoay lên cơ liên sườn và vai của bên tay trụ. Đây là một biến thể nâng cao đòi hỏi nhiều sức mạnh hơn so với plank tiêu chuẩn.', execution_steps_vi = 'Thiết lập tư thế plank cao với hai chân rộng hơn hông và hai tay đặt dưới vai.
Dồn trọng lượng lên tay phải và nhấc tay trái khỏi sàn, đặt tay sau đầu hoặc dọc theo cơ thể.
Giữ tư thế trong 45 giây với hông cân bằng và vai thẳng hàng phía trên tay trụ.
Đổi bên và lặp lại.' WHERE id = 5106 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Butterfly Stretch Hold', instructions_vi = 'Ở tư thế ngồi với hai lòng bàn chân chạm nhau và đầu gối mở sang hai bên, bạn thực hiện giãn cơ khép bằng cách gập người về phía trước nhẹ nhàng. Bài tập này giúp chuẩn bị cho cơ đùi trong trước khi thực hiện các bài squat hoặc lunge với tư thế chân rộng.', execution_steps_vi = 'Ngồi thẳng lưng với hai lòng bàn chân chạm nhau và đầu gối mở rộng.
Giữ lấy cổ chân hoặc ống chân và kéo dài cột sống.
Gập người từ hông về phía trước và giữ trong 30 giây.
Nhấn nhẹ đầu gối xuống bằng khuỷu tay nếu cảm thấy bài tập giãn cơ còn dễ.' WHERE id = 5107 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Inchworm', instructions_vi = 'Từ tư thế đứng, bạn gập người về phía trước, dùng tay bò ra tư thế plank, sau đó bò ngược lại và cuộn người đứng lên. Bài tập này làm nóng cơ gân kheo và vai, đồng thời rèn luyện khả năng gồng cơ lõi trong tư thế plank di động.', execution_steps_vi = 'Đứng thẳng, sau đó gập người từ hông và đặt hai tay xuống sàn.
Bò hai tay ra phía trước cho đến khi đạt tư thế plank cao.
Giữ tư thế gồng cơ trong một nhịp, sau đó bò hai tay ngược lại về phía bàn chân.
Cuộn người đứng thẳng lên, giữ đầu gối hơi chùng.' WHERE id = 5108 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Pike Push-up with Leg Lift', instructions_vi = 'Từ tư thế pike, bạn hạ đầu xuống sàn trong khi nhấc một chân lên, giúp tăng cường tác động vào cơ gập hông và cơ lõi bên cạnh việc tập trung vào vai. Việc nhấc chân cũng làm tăng độ khó khi giữ tư thế handstand.', execution_steps_vi = 'Bắt đầu ở tư thế pike với hông cao, hai tay rộng bằng vai và gót chân hướng xuống sàn.
Gập khuỷu tay và hạ đầu xuống sàn vào khoảng giữa hai bàn tay.
Khi đẩy người lên, nhấc một chân hướng lên trần nhà mà không làm võng lưng dưới.
Đặt chân xuống và đổi chân cho mỗi lần lặp lại.' WHERE id = 5109 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Crab Walk', instructions_vi = 'Ở tư thế ngồi với hai tay đặt phía sau và hông nhấc cao, bạn di chuyển tiến, lùi hoặc sang ngang bằng tay và chân. Bài tập này giúp mở rộng phần thân trước đồng thời tạo áp lực lên vai và cơ mông.', execution_steps_vi = 'Ngồi với đầu gối gập và hai tay đặt sau hông, các ngón tay hướng ra ngoài.
Dùng lực từ tay và chân để nhấc hông lên.
Di chuyển tay và chân cùng lúc về phía trước, giữ hông ở vị trí cao.
Di chuyển theo khoảng cách đã định, sau đó thực hiện ngược lại.' WHERE id = 5110 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Standing Quad Stretch Hold', instructions_vi = 'Đứng trên một chân, bạn kéo gót chân còn lại về phía cơ mông và giữ nguyên, giúp kéo giãn mặt trước đùi. Đây là bài tập giãn cơ đơn giản sau khi chạy hoặc tập squat, đồng thời kiểm tra khả năng giữ thăng bằng.', execution_steps_vi = 'Đứng thẳng và vịn vào tường bằng một tay để giữ thăng bằng.
Gập đầu gối trái và dùng tay còn lại nắm lấy cổ chân trái.
Cuộn xương chậu và nhẹ nhàng kéo gót chân về phía cơ mông.
Giữ trong 30 giây, sau đó đổi chân.' WHERE id = 5111 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Commando Pull-up', instructions_vi = 'Treo người ngang dưới xà với hai tay đặt thẳng hàng, bạn kéo vai về một bên xà, luân phiên các bên trong mỗi lần lặp. Bài tập này tạo ra yêu cầu xoay bất đối xứng, giúp xây dựng sức mạnh kéo đơn phương.', execution_steps_vi = 'Treo người dưới xà với hai tay đặt sát nhau, tay này trước tay kia.
Kéo người lên sao cho đầu vượt qua một bên xà, xoay nhẹ thân người.
Hạ người xuống có kiểm soát, sau đó kéo sang bên còn lại ở lần lặp tiếp theo.
Luân phiên vị trí tay sau mỗi lần lặp hoặc mỗi hiệp.' WHERE id = 5112 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Nordic Curl', instructions_vi = 'Với cổ chân được cố định, bạn hạ thân người về phía trước trong khi giữ hông thẳng, và cơ gân kheo sẽ chịu lực trong suốt quá trình chuyển động. Đây là một trong những bài tập cơ gân kheo lệch tâm (eccentric) mạnh mẽ nhất mà không cần tạ.', execution_steps_vi = 'Quỳ trên đệm với cổ chân được cố định dưới một điểm tựa chắc chắn.
Giữ hông duỗi thẳng và thân người thẳng hàng với đùi.
Hạ người về phía trước chậm nhất có thể trong tầm kiểm soát, gồng cơ gân kheo.
Dùng tay đỡ lấy cơ thể và đẩy ngược trở lại vị trí bắt đầu.' WHERE id = 5113 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Deep Sissy Squat', instructions_vi = 'Nhón gót chân và gập đầu gối về phía trước, bạn hạ thấp cơ thể theo một đường thẳng phía sau đầu gối, tạo ra lực kéo giãn lớn cho cơ đùi trước. Đây là bài tập sức mạnh tập trung vào khớp gối đòi hỏi sự kiên trì trong quá trình tập luyện.', execution_steps_vi = 'Đứng thẳng với hai chân rộng bằng hông và nắm vào một điểm tựa bằng một tay.
Nhón gót chân và đẩy đầu gối về phía trước trong khi hông vẫn giữ trên gót chân.
Hạ thấp người cho đến khi bạn cảm thấy cơ đùi trước được kéo giãn mạnh, giữ thân người và đùi trên một đường thẳng.
Đẩy người trở lại vị trí đứng bằng lực từ mặt trước của đùi.' WHERE id = 5114 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Tuck Front Lever Row on Rings', instructions_vi = 'Giữ tư thế Tuck Front Lever dưới vòng treo, bạn kéo cơ thể về phía vòng trong khi giữ lưng phẳng và hông ngang bằng. Bài tập này kết hợp giữa sức căng của tư thế lever và động tác kéo rowing, giúp xây dựng sức mạnh cho các bài tập Front Lever.', execution_steps_vi = 'Treo người dưới vòng và kéo vào tư thế Tuck Front Lever với đầu gối co về phía ngực.
Giữ lưng phẳng và hông ở độ cao ngang vai.
Kéo ngực về phía vòng mà không để hông bị hạ thấp.
Hạ người trở lại tư thế tuck và lặp lại.' WHERE id = 5115 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Band Pull-Apart', instructions_vi = 'Cầm dây kháng lực ở độ cao ngang vai với cánh tay duỗi thẳng, bạn kéo hai tay ra xa nhau cho đến khi dây chạm vào ngực, ép chặt xương bả vai. Đây là bài tập cơ bản để cải thiện tư thế và khởi động.', execution_steps_vi = 'Cầm dây kháng lực phía trước mặt ở độ cao ngang vai với cánh tay duỗi thẳng.
Kéo hai tay ra xa nhau về phía ngực, giữ cánh tay ở độ cao ngang vai.
Ép chặt xương bả vai lại với nhau ở điểm cuối.
Trở lại vị trí bắt đầu một cách chậm rãi, không để dây bật ngược lại.' WHERE id = 5116 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Advanced Shrimp Squat', instructions_vi = 'Một bài tập squat một chân trong đó bàn chân sau được giữ phía sau và đầu gối hạ xuống gần sàn, đòi hỏi sự thăng bằng, sức mạnh cơ đùi trước và khả năng kiểm soát hông. Đây là biến thể nâng cao hơn so với bài shrimp squat cơ bản.', execution_steps_vi = 'Đứng trên một chân và dùng tay cùng bên nắm lấy cổ chân còn lại ở phía sau.
Hạ đầu gối chân sau xuống gần sàn trong khi đầu gối chân trụ di chuyển về phía trước.
Chạm nhẹ đầu gối chân sau xuống sàn, giữ ngực thẳng.
Dùng lực chân trụ đẩy người trở về tư thế đứng thẳng.' WHERE id = 5117 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Russian Dip', instructions_vi = 'Một biến thể của bài chống xà (dips) có kết hợp xoay người: khi hạ thấp cơ thể, bạn đẩy vai về phía trước và xoay cổ tay để cơ thể di chuyển ra phía sau rồi ra phía trước thanh xà, kết thúc ở tư thế chống tay. Bài tập này đòi hỏi sức mạnh, độ linh hoạt và khả năng kiểm soát.', execution_steps_vi = 'Bắt đầu ở tư thế chống tay trên xà với hai tay duỗi thẳng.
Khi hạ người xuống, nghiêng vai về phía trước và để khuỷu tay hướng ra sau.
Xoay cổ tay để cơ thể di chuyển ra phía sau bàn tay, sau đó đưa người về phía trước.
Đẩy người lên tư thế chống tay, thực hiện ngược lại quá trình xoay.' WHERE id = 5118 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Plank Jack', instructions_vi = 'Từ tư thế high plank, bạn bật nhảy hai chân ra ngoài và thu vào giống như động tác jumping jack trong khi vai và thân người giữ nguyên. Bài tập này kết hợp việc gồng cơ lõi với cường độ tim mạch nhanh và khả năng dạng hông.', execution_steps_vi = 'Thiết lập tư thế high plank với hai chân khép sát và vai nằm ngay trên cổ tay.
Bật nhảy hai chân ra rộng, sau đó bật nhảy thu chân về vị trí cũ.
Giữ hông cân bằng và không để thân người bị nảy lên xuống.
Tiếp tục thực hiện với nhịp độ ổn định trong suốt hiệp tập.' WHERE id = 5119 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Jumping Lunge', instructions_vi = 'Một bài tập split squat bùng nổ thành cú nhảy và tiếp đất ở tư thế ngược lại, giúp rèn luyện sức mạnh đơn chi và thể lực. Việc tiếp đất liên tục khiến khả năng kiểm soát đầu gối trở thành kỹ năng then chốt.', execution_steps_vi = 'Bắt đầu ở tư thế split stance với đầu gối trước gập và ngực thẳng.
Hạ thấp người vào tư thế lunge và vung tay ra sau.
Nhảy lên, đổi chân trên không và tiếp đất nhẹ nhàng ở tư thế lunge ngược lại.
Hấp thụ lực khi tiếp đất và nhảy tiếp ngay mà không dừng lại.' WHERE id = 5120 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Staggered Hand Push-up', instructions_vi = 'Biến thể chống đẩy với một tay đặt phía trước và tay kia đặt phía sau, giúp dồn nhiều trọng lượng hơn vào cánh tay phía sau và thử thách cơ lõi trong việc chống lại sự xoay người. Đây là bài tập bổ trợ để xây dựng sức mạnh cho bài chống đẩy một tay.', execution_steps_vi = 'Đặt một bàn tay phía trước vai một khoảng bằng lòng bàn tay và tay kia đặt phía sau một khoảng tương tự, rộng hơn khung sườn một chút.
Gồng chặt cơ thể để hông và vai luôn giữ cân bằng song song với sàn.
Hạ thấp ngực xuống giữa hai tay cho đến khi cách sàn khoảng 1 inch (2.5 cm).
Đẩy người lên đều, sau đó đổi vị trí tay cho hiệp tiếp theo.' WHERE id = 5121 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Deep Lunge', instructions_vi = 'Bài tập bước kiễng (lunge) với độ sâu đủ để đầu gối chân sau gần chạm sàn, giúp xây dựng sức mạnh thông qua biên độ chuyển động lớn và kéo giãn cơ gập hông của chân sau. Đây là nền tảng chậm và có kiểm soát cho mọi biến thể lunge.', execution_steps_vi = 'Bước một chân về phía trước với tư thế sải chân dài, gót chân sau nhấc lên.
Hạ thấp người cho đến khi đầu gối chân sau lơ lửng ngay trên sàn.
Giữ đầu gối chân trước thẳng hàng với cổ chân và thân người thẳng đứng.
Dùng lực bàn chân trước đẩy người lên để trở về vị trí ban đầu.' WHERE id = 5122 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Split Squat', instructions_vi = 'Một dạng lunge tại chỗ với hai chân đã tách sẵn, hạ thấp người xuống và đẩy lên mà không cần bước chân. Vì tư thế không thay đổi, bài tập này dễ học hơn lunge và giúp xây dựng sức mạnh đơn chân một cách an toàn.', execution_steps_vi = 'Bước một chân về phía trước và chân kia về phía sau vào tư thế tách chân thoải mái.
Hạ đầu gối chân sau về phía sàn trong khi giữ đầu gối chân trước thẳng hàng với giữa bàn chân.
Hạ xuống cho đến khi đùi trước gần như song song với sàn hoặc xa nhất có thể trong tầm kiểm soát.
Dùng lực bàn chân trước đẩy người trở về vị trí bắt đầu, sau đó đổi chân sau khi kết thúc hiệp.' WHERE id = 5123 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Lateral Lunge', instructions_vi = 'Bài tập bước kiễng sang ngang giúp kéo giãn cơ khép của chân duỗi thẳng trong khi chân gập hoạt động như một bài squat đơn chân. Bài tập này rèn luyện sức mạnh trên mặt phẳng đứng ngang mà hầu hết các bài lunge tiến về phía trước đều bỏ qua.', execution_steps_vi = 'Đứng với hai chân rộng hơn vai và các ngón chân hướng về phía trước.
Dồn trọng tâm hông sang chân phải và gập đầu gối đó trong khi chân trái giữ thẳng.
Đẩy hông ra sau cho đến khi đùi phải gần song song với sàn, giữ bàn chân phải phẳng trên sàn.
Dùng lực chân phải đẩy người trở về trung tâm và lặp lại với bên trái.' WHERE id = 5124 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'One-Arm Toes-to-Bar', instructions_vi = 'Treo người bằng một tay, bạn nâng mũi chân chạm xà trong khi tay còn lại giúp giữ thăng bằng, điều này tạo áp lực lên cơ lõi và lực nắm tay lớn hơn nhiều so với phiên bản hai tay. Đây là một kỹ năng treo người trình độ cao, đồng thời là bài tập bổ trợ cơ lõi hiệu quả.', execution_steps_vi = 'Treo người bằng một tay với vai chủ động và tay còn lại đưa ra ngoài để giữ thăng bằng.
Siết chặt cơ bụng và nâng hai chân lên với đầu gối thẳng.
Đưa mũi chân về phía xà mà không tạo đà vung người.
Hạ chân xuống có kiểm soát và đổi tay giữa các hiệp.' WHERE id = 5125 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Single-Leg Romanian Deadlift', instructions_vi = 'Giữ thăng bằng trên một chân, bạn gập người về phía trước trong khi chân còn lại duỗi ra sau cho đến khi thân người và chân tạo thành một đường thẳng. Bài tập này giúp xây dựng sức mạnh cơ gân kheo và cơ mông, đồng thời rèn luyện cổ chân và hông để giữ cơ thể ổn định.', execution_steps_vi = 'Đứng trên chân trái với đầu gối hơi chùng và hai tay buông thõng phía trước.
Gập người tại hông, để chân phải duỗi ra sau và thân người nghiêng về phía trước.
Dừng lại khi thân người gần song song với sàn hoặc khi cơ gân kheo đạt giới hạn, giữ hông cân bằng.
Siết cơ mông trái để trở về tư thế đứng thẳng, sau đó đổi chân.' WHERE id = 5126 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Hanging Side Plank', instructions_vi = 'Treo người trên xà, bạn giữ cơ thể trong tư thế side plank với hông xếp chồng lên nhau, giúp rèn luyện cơ liên sườn và lực nắm tay cùng lúc. Đây là bài tập giữ cơ lõi theo phương ngang đòi hỏi cao, giúp phát hiện bất kỳ sự mất kiểm soát nào trong độ căng của cơ thể.', execution_steps_vi = 'Treo người trên xà bằng cả hai tay với vai chủ động.
Xoay hông để cơ thể hướng sang một bên và nâng hai chân lên ngang tầm hông.
Xếp chồng vai và hông, giữ cơ thể thẳng.
Giữ tư thế trong thời gian mục tiêu, sau đó đổi bên.' WHERE id = 5127 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Knee-Support Side Plank', instructions_vi = 'Tư thế side plank với đầu gối dưới chạm sàn, giúp rút ngắn đòn bẩy và làm cho bài tập dễ thực hiện hơn trong khi vẫn rèn luyện cơ liên sườn và các cơ ổn định hông. Đây là bài tập nhập môn tiêu chuẩn cho các bài tập cơ lõi theo phương ngang.', execution_steps_vi = 'Nằm nghiêng một bên với khuỷu tay đặt dưới vai và đầu gối gập lại.
Nâng hông lên sao cho cơ thể tạo thành một đường thẳng từ đầu đến đầu gối.
Xếp chồng vai và siết chặt cơ mông.
Giữ tư thế trong thời gian mục tiêu rồi lặp lại ở bên còn lại.' WHERE id = 5128 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Single-Leg Glute Bridge', instructions_vi = 'Bài tập cầu mông thực hiện với một chân đặt trên sàn và chân kia duỗi thẳng, giúp tăng gấp đôi tải trọng lên khớp hông đang hoạt động và tạo thêm yêu cầu chống xoay cho cơ lõi. Đây là bước nâng cao trực tiếp từ phiên bản hai chân.', execution_steps_vi = 'Nằm ngửa với bàn chân trái đặt trên sàn và chân phải duỗi thẳng khỏi mặt đất.
Nhấn gót chân trái xuống và nâng hông lên cho đến khi cơ thể tạo thành một đường thẳng từ đầu gối đến vai.
Gồng cơ mông trái trong một giây ở vị trí cao nhất mà không để khung chậu bị nghiêng.
Hạ người xuống chậm rãi và hoàn thành tất cả số lần lặp trước khi đổi bên.' WHERE id = 5129 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Sumo Squat Pulse', instructions_vi = 'Bài tập squat với tư thế chân rộng, giữ ở nửa dưới của phạm vi chuyển động với các nhịp nhấp ngắn, tạo ra áp lực liên tục lên cơ đùi trước, cơ mông và cơ đùi trong. Đây là bài tập kết thúc buổi tập chân giúp tăng cường trao đổi chất mà không cần dụng cụ.', execution_steps_vi = 'Đứng với tư thế chân rộng, mũi chân hướng ra ngoài khoảng 30 độ.
Hạ người xuống tư thế squat cho đến khi đùi gần song song với sàn, giữ ngực thẳng.
Nhấp lên và xuống một vài inch mà không duỗi thẳng chân hoàn toàn.
Kết thúc bằng một lần lặp chậm để đứng thẳng hoàn toàn sau khi thực hiện các nhịp nhấp.' WHERE id = 5130 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Quadruped Hip Extension', instructions_vi = 'Từ tư thế quỳ chống tay, bạn nâng một chân gập cho đến khi đùi thẳng hàng với thân người, giúp cô lập cơ mông trong khi cơ lõi giữ cho khung chậu cân bằng. Đây là bài tập kích hoạt nhẹ nhàng được sử dụng trước khi squat hoặc chạy bộ.', execution_steps_vi = 'Quỳ trên cả hai tay và đầu gối với tay đặt dưới vai và đầu gối đặt dưới hông.
Giữ đầu gối phải gập một góc 90 độ và nâng chân lên cho đến khi đùi ngang bằng với thân người.
Gồng cơ mông phải ở vị trí cao nhất mà không làm võng lưng dưới.
Hạ chân xuống có kiểm soát và lặp lại trước khi đổi chân.' WHERE id = 5131 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Hollow Rock', instructions_vi = 'Từ tư thế giữ hollow body, bạn đung đưa qua lại trên lưng dưới, duy trì cùng một hình dạng cơ thể đã gồng cứng trong suốt quá trình. Bài tập này xây dựng khả năng chuyển đổi lực căng được sử dụng trong các bài tập handstand, lever và nhào lộn.', execution_steps_vi = 'Nằm ngửa và ấn lưng dưới xuống sàn trong khi nâng xương bả vai và chân lên.
Đặt tay qua đầu và giữ xương sườn hạ thấp để khóa chặt hình dạng hollow.
Đung đưa ra sau để vai lăn về phía sàn, sau đó đung đưa ra trước để hông nâng lên.
Giữ hình dạng cơ thể giống hệt nhau trong mỗi lần đung đưa và dừng lại khi lưng dưới bắt đầu võng.' WHERE id = 5133 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Reverse Crunch', instructions_vi = 'Nằm ngửa, bạn cuộn xương chậu về phía xương sườn bằng cách đưa đầu gối qua ngực, tập trung vào cơ bụng dưới thay vì cơ gập hông. Đây là một phương án thay thế nhẹ nhàng hơn cho bài leg raise đối với cột sống thắt lưng.', execution_steps_vi = 'Nằm ngửa với đầu gối gập 90 độ và hai tay đặt dọc theo cơ thể.
Thở ra và cuộn xương chậu lên sao cho đầu gối hướng về phía ngực và lưng dưới nhấc nhẹ khỏi sàn.
Dừng lại khi xương chậu đã được cuộn, sau đó hạ xuống chậm rãi cho đến khi lưng phẳng trở lại.
Giữ chuyển động nhỏ và có kiểm soát thay vì vung chân.' WHERE id = 5134 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Windshield Wipers', instructions_vi = 'Từ tư thế hollow hold với hai chân nâng cao, bạn xoay cả hai chân sang hai bên như cần gạt nước trong khi giữ cố định vai và tay. Bài tập này xây dựng sức mạnh cơ lõi xoay và khả năng kiểm soát hông.', execution_steps_vi = 'Nằm ngửa và thiết lập tư thế hollow với hai chân nâng cao và hai tay dang rộng.
Ấn vai xuống sàn và xoay cả hai chân sang một bên.
Trở về vị trí trung tâm và xoay sang bên còn lại mà không hạ chân xuống.
Giữ lưng dưới áp sát sàn trong suốt hiệp tập.' WHERE id = 5135 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'World''s Greatest Stretch', instructions_vi = 'Một động tác lunge sâu với hai tay đặt trên sàn, theo sau là xoay khuỷu tay chạm mu bàn chân và vươn tay lên trời, tác động vào cơ gập hông, cơ gân kheo và cột sống ngực trong một chuỗi chuyển động. Đây là bài tập khởi động linh hoạt cơ bản trước khi tập luyện.', execution_steps_vi = 'Bước vào tư thế lunge dài với chân phải phía trước và đặt cả hai tay vào phía trong bàn chân phải.
Đưa khuỷu tay phải về phía mu bàn chân để mở hông, sau đó xoay người và vươn tay phải lên cao.
Giữ tư thế vươn tay trong một nhịp thở, sau đó hạ tay xuống.
Đẩy hông ra sau để duỗi thẳng chân trước trong chốc lát, sau đó bước chân và lặp lại ở bên còn lại.' WHERE id = 5136 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Bottom Push-up Hold', instructions_vi = 'Bạn hạ người xuống vị trí thấp nhất của bài chống đẩy và giữ tại đó, giữ ngực cách sàn vài centimet. Bài tập này xây dựng sức mạnh ở phạm vi khó nhất và rèn luyện cơ lõi để giữ vững cơ thể dưới áp lực.', execution_steps_vi = 'Thiết lập tư thế chống đẩy với hai tay đặt dưới vai.
Hạ người cho đến khi ngực ngay sát sàn và khuỷu tay tạo một góc khoảng 45 độ so với xương sườn.
Giữ tư thế đó với cơ thể tạo thành một đường thẳng.
Đẩy người trở lại vị trí ban đầu khi kết thúc thời gian giữ.' WHERE id = 5137 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Thoracic Rotation', instructions_vi = 'Ở tư thế quỳ chống tay, một tay đặt sau đầu, bạn xoay khuỷu tay về phía cánh tay còn lại rồi mở rộng hướng lên trần nhà, giúp phục hồi khả năng xoay của cột sống ngực. Khả năng xoay cột sống ngực tốt hơn sẽ giúp giảm áp lực cho lưng dưới và vai.', execution_steps_vi = 'Bắt đầu ở tư thế quỳ chống tay với tay trái đặt sau đầu.
Thở ra và xoay khuỷu tay trái xuống phía cổ tay phải.
Hít vào và xoay người mở rộng, hướng khuỷu tay lên trần nhà và mắt nhìn theo.
Thực hiện chậm rãi trong suốt hiệp, sau đó đổi bên.' WHERE id = 5138 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Arch Body Hold', instructions_vi = 'Nằm sấp với tay và chân nâng lên, bạn giữ tư thế uốn cong lưng giúp tác động vào cơ dựng sống và cơ mông. Đây là bài tập giữ tư thế tĩnh nhưng hiệu quả cho chuỗi cơ sau, đôi khi được gọi là tư thế siêu nhân (superman hold).', execution_steps_vi = 'Nằm sấp với hai tay duỗi thẳng qua đầu.
Nâng ngực, tay và chân rời khỏi sàn cùng một lúc.
Vươn dài các ngón tay và ngón chân rồi giữ tư thế.
Hạ người xuống từ từ khi kết thúc thời gian giữ.' WHERE id = 5139 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Child''s Pose Reach', instructions_vi = 'Quỳ với hông đẩy ra sau và hai tay duỗi thẳng về phía trước, bạn hít thở sâu vào vùng lưng trong khi kéo giãn cơ lats và lưng dưới. Di chuyển hai tay sang một bên sẽ giúp tăng cường độ giãn cho phần cơ liên sườn.', execution_steps_vi = 'Quỳ với hai ngón cái chạm nhau và hai đầu gối mở rộng, sau đó ngồi lùi hông về phía gót chân.
Di chuyển hai tay về phía trước và đặt trán xuống sàn.
Hít thở sâu vào vùng xương sườn phía sau trong 30 giây, để xương bả vai tách rộng ra.
Di chuyển hai tay sang một bên trong vài nhịp thở, sau đó đổi sang bên còn lại.' WHERE id = 5140 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Forearm Support Leg Raise', instructions_vi = 'Trong tư thế plank cẳng tay, bạn nâng nhẹ cả hai chân và nhấc từng chân một, hoặc nâng cả hai cùng lúc, giữ cho hông cân bằng. Bài tập này kết hợp giữa tư thế plank chống duỗi lưng và bài tập cơ gập hông.', execution_steps_vi = 'Thiết lập tư thế plank cẳng tay với khuỷu tay đặt dưới vai và hai chân khép lại.
Gồng cơ bụng và giữ hông ngang bằng với vai.
Nâng cả hai chân lên vài centimet và nhấc một chân cao hơn.
Hạ chân xuống và đổi bên, không để hông bị võng xuống.' WHERE id = 5141 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Wall Calf Stretch', instructions_vi = 'Đứng với hai tay đặt trên tường và một chân lùi về sau với gót chân chạm đất, bạn giữ tư thế căng cơ bắp chân với đầu gối thẳng, sau đó gập đầu gối để tác động sâu hơn vào cơ dép (soleus). Bài tập này giúp chuẩn bị cho cổ chân khi thực hiện squat và chạy bộ.', execution_steps_vi = 'Đặt hai tay lên tường và bước chân phải ra sau với gót chân chạm đất.
Giữ đầu gối chân sau thẳng và nghiêng người về phía tường cho đến khi bạn cảm thấy cơ bắp chân được kéo căng.
Giữ trong 30 giây, sau đó gập nhẹ đầu gối chân sau và tiếp tục giữ để tác động vào cơ dép.
Đổi chân.' WHERE id = 5142 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Scapular Wall Slide', instructions_vi = 'Với lưng tựa vào tường và hai tay ở tư thế khung thành, bạn trượt tay lên cao trong khi giữ cổ tay và khuỷu tay tiếp xúc với tường. Bài tập này rèn luyện khả năng xoay lên của xương bả vai và là một bài tập khởi động cũng như chỉnh tư thế phổ biến.', execution_steps_vi = 'Đứng tựa lưng vào tường, hạ thấp xương sườn và để đầu chạm nhẹ vào tường.
Gập khuỷu tay một góc 90 độ sao cho mu bàn tay và khuỷu tay chạm vào tường.
Trượt tay lên xuống chậm rãi trong khi vẫn duy trì điểm tiếp xúc với tường.
Dừng lại trước khi phần lưng dưới bị võng ra khỏi tường.' WHERE id = 5143 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Reverse Plank Hold', instructions_vi = 'Ngồi với hai chân duỗi thẳng và hai tay đặt phía sau, bạn nâng hông lên cho đến khi cơ thể tạo thành một đường thẳng, giữ tư thế như mặt bàn. Bài tập này giúp mở rộng phần thân trước trong khi cơ mông và cơ gân kheo hoạt động đẳng trường.', execution_steps_vi = 'Ngồi với hai chân duỗi thẳng, hai tay đặt sau hông hướng về phía trước và các ngón tay xòe rộng.
Dùng lực từ bàn tay và gót chân để nâng hông lên cho đến khi cơ thể thẳng hàng.
Siết chặt cơ mông và giữ trong 30 giây với ngực mở rộng.
Hạ hông xuống có kiểm soát và nghỉ ngơi.' WHERE id = 5144 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Pigeon Stretch Hold', instructions_vi = 'Với một chân gập phía trước và chân kia duỗi ra sau, bạn giữ tư thế căng cơ xoay ngoài hông sâu, thả lỏng phần hông trước xuống sàn. Đây là bài tập mở hông được sử dụng rộng rãi sau khi tập squat, chạy bộ hoặc ngồi lâu.', execution_steps_vi = 'Từ tư thế quỳ chống tay và đầu gối, đưa đầu gối phải về phía trước và đặt cẳng chân phải ngang qua cơ thể.
Duỗi chân trái ra sau và giữ hông cân bằng hướng xuống sàn.
Kê đệm dưới hông phải nếu cần và gập thân người về phía trước.
Giữ trong 30 giây với nhịp thở chậm, sau đó đổi bên.' WHERE id = 5145 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Box Jump', instructions_vi = 'Bằng cách nhảy lên một chiếc hộp chắc chắn và bước xuống, bạn xây dựng sức mạnh thân dưới với cú tiếp đất dễ kiểm soát. Chiều cao của hộp cho phép bạn rèn luyện khả năng bùng nổ mà không bị tác động mạnh như khi tiếp đất trên sàn.', execution_steps_vi = 'Đứng cách một chiếc hộp chắc chắn một khoảng ngắn với hai chân rộng bằng hông.
Đánh tay ra sau và hạ người xuống tư thế squat 1/4.
Nhảy lên hộp, tiếp đất bằng cả hai bàn chân phẳng và đầu gối hơi chùng.
Đứng thẳng, sau đó bước xuống và lặp lại.' WHERE id = 5146 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Seated Forward Fold Hold', instructions_vi = 'Ở tư thế ngồi với hai chân duỗi thẳng, bạn gập người về phía trước qua hai chân và giữ tư thế, giúp kéo giãn cơ gân kheo và lưng dưới. Đây là bài tập giãn cơ nền tảng cho bất kỳ ai thường xuyên phải ngồi nhiều.', execution_steps_vi = 'Ngồi với hai chân duỗi thẳng và bàn chân hướng lên trần nhà.
Giữ cột sống thẳng, sau đó gập người từ hông với hai tay vươn về phía bàn chân.
Giữ tư thế trong 30 giây trong khi giữ lưng dài nhất có thể.
Từ từ nâng người lên và gập đầu gối để thoát thế.' WHERE id = 5147 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Doorway Chest Stretch Hold', instructions_vi = 'Đặt cẳng tay lên khung cửa và bước về phía trước, bạn giữ tư thế để kéo giãn vùng ngực và mặt trước của vai. Bài tập này giúp khắc phục tư thế vai gù và chuẩn bị cho các bài tập đẩy.', execution_steps_vi = 'Đặt cẳng tay phải lên khung cửa với khuỷu tay ngang tầm vai.
Bước chân phải về phía trước cho đến khi bạn cảm thấy căng ở vùng ngực.
Giữ tư thế trong 30 giây trong khi giữ khung sườn không bị đẩy ra.
Đổi bên và lặp lại.' WHERE id = 5148 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Overhead Triceps Stretch Hold', instructions_vi = 'Vươn một tay qua đầu và gập khuỷu tay để bàn tay hạ xuống sau đầu, bạn giữ tư thế để kéo giãn dọc theo mặt sau của cánh tay và cơ lats. Đây là bài tập phục hồi nhanh sau các bài tập đẩy hoặc kéo.', execution_steps_vi = 'Vươn tay phải qua đầu và gập khuỷu tay để bàn tay hạ xuống sau đầu.
Dùng tay trái kéo nhẹ khuỷu tay phải ra sau và xuống dưới.
Giữ khung sườn ổn định và giữ tư thế trong 30 giây.
Đổi tay và lặp lại.' WHERE id = 5149 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Hollow Side Body Hold', instructions_vi = 'Nằm nghiêng với hai tay duỗi qua đầu, bạn nâng vai và chân lên trong khi giữ khung sườn ép xuống, giúp rèn luyện cơ liên sườn và khả năng kiểm soát thân người theo phương ngang. Đây là biến thể nằm nghiêng của bài tập hollow body hold.', execution_steps_vi = 'Nằm nghiêng trên sàn với hai tay duỗi thẳng qua đầu và hai chân xếp chồng lên nhau.
Ép phần khung sườn phía dưới xuống sàn và nâng nhẹ vai cùng chân lên.
Duỗi dài các ngón tay và giữ nguyên tư thế.
Hạ người xuống chậm rãi khi kết thúc thời gian giữ và đổi bên.' WHERE id = 5150 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Lying Alternating Leg Raise', instructions_vi = 'Nằm ngửa với phần lưng dưới ép nhẹ xuống sàn, bạn nâng từng chân một, giúp rèn luyện các nhóm cơ bụng sâu trong khi khung chậu vẫn giữ ổn định. Việc luân phiên từng chân làm tăng yêu cầu kiểm soát khung chậu cho bài tập này.', execution_steps_vi = 'Nằm ngửa với hai tay đặt cạnh hông và hai đầu gối gập lại.
Ép phần lưng dưới xuống sàn và gồng cơ bụng.
Nâng một chân lên khoảng 60 độ trong khi khung chậu giữ nguyên không di chuyển.
Hạ chân xuống và lặp lại với chân còn lại.' WHERE id = 5151 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Wide Pull-up', instructions_vi = 'Một biến thể kéo xà với khoảng cách hai tay rộng hơn vai, giúp chuyển trọng tâm tác động vào cơ lats và phần lưng trên. Bài tập này đánh đổi một phần biên độ chuyển động để tập trung phát triển độ rộng của lưng.', execution_steps_vi = 'Đu người trên xà với hai tay rộng hơn vai và lòng bàn tay hướng về phía trước.
Hạ xương bả vai xuống và kéo ngực về phía thanh xà.
Đẩy khuỷu tay xuống và ra ngoài, giữ cho khung sườn không bị vồng lên.
Hạ người xuống tư thế treo hoàn toàn và lặp lại.' WHERE id = 5152 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Skater Bound', instructions_vi = 'Thực hiện các cú nhảy ngang từ chân này sang chân kia, tiếp đất bằng một chân và vung chân còn lại ra phía sau, giống như vận động viên trượt băng tốc độ. Bài tập này rèn luyện sức mạnh ngang, khả năng kiểm soát khi tiếp đất bằng một chân và sự ổn định của khớp hông.', execution_steps_vi = 'Bắt đầu trên chân phải với đầu gối hơi gập.
Dùng lực đẩy người và nhảy sang trái, vung chân phải ra phía sau.
Tiếp đất nhẹ nhàng bằng chân trái và hấp thụ lực tác động thông qua khớp hông.
Ngay lập tức nhảy ngược lại sang phải, duy trì nhịp độ.' WHERE id = 5153 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Half Pull-up', instructions_vi = 'Bạn chỉ kéo người lên đến nửa chặng đường, khuỷu tay tạo một góc khoảng 90 độ trước khi hạ xuống, giúp xây dựng sức mạnh cho nửa đầu của phạm vi chuyển động trong bài kéo xà. Đây là bài tập kiên trì cho bất kỳ ai chưa thể thực hiện trọn vẹn một lần lặp.', execution_steps_vi = 'Treo người trên xà với lòng bàn tay hướng về phía trước và kích hoạt cơ vai.
Kéo người lên cho đến khi khuỷu tay tạo một góc khoảng 90 độ.
Dừng lại và gồng cơ lats mà không đung đưa người.
Hạ người xuống hoàn toàn về tư thế treo người và lặp lại.' WHERE id = 5154 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Shrug-in Dip Support', instructions_vi = 'Khi đang giữ tư thế chống xà với cánh tay thẳng, bạn thả lỏng vai hướng về phía tai rồi ép vai xuống, giúp tập luyện các cơ hạ xương bả vai. Đây là bài tập nền tảng để có tư thế chống xà và giữ người ổn định.', execution_steps_vi = 'Chống người trên xà kép với cánh tay thẳng.
Để vai nhô lên hướng về phía tai mà không gập khuỷu tay.
Ép vai xuống và ra xa khỏi tai.
Giữ tư thế ép vai trong một giây và lặp lại.' WHERE id = 5155 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Split Squat Jump', instructions_vi = 'Nhảy từ tư thế bước kiễng và đổi chân trên không trung, tiếp đất nhẹ nhàng ở tư thế bước kiễng ngược lại. Đây là bài tập plyometric cường độ cao đòi hỏi sự kiểm soát khớp gối và khớp hông khi cơ thể đang mệt mỏi.', execution_steps_vi = 'Bắt đầu ở tư thế split squat với đùi trước gần song song với mặt đất và thân người thẳng.
Bật nhảy mạnh lên, dùng lực từ bàn chân trước và đổi chân trên không trung.
Tiếp đất nhẹ nhàng ở tư thế split squat ngược lại với đầu gối hơi gập.
Tiếp tục đổi chân cho đến hết hiệp, giữ cho cú tiếp đất thật êm.' WHERE id = 5156 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dip Side Plank', instructions_vi = 'Giữ thăng bằng nghiêng trên xà, bạn hạ người xuống thực hiện chống xà bằng một tay trong khi cơ thể giữ đường thẳng như tư thế side plank, sau đó đẩy người lên lại. Đây là bài tập chống xà bất đối xứng đòi hỏi sự ổn định của khớp vai và khả năng kiểm soát cơ lõi theo phương ngang.', execution_steps_vi = 'Chống người trên xà và dồn trọng lượng vào một tay, xoay người sang một bên.
Hạ người xuống thực hiện chống xà bằng tay đang tập trong khi tay kia giữ gần như thẳng.
Giữ hông thẳng hàng và mở rộng ngực.
Đẩy người trở lại tư thế chống xà và lặp lại trước khi đổi bên.' WHERE id = 5157 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dip L-Sit', instructions_vi = 'Giữ tư thế L-sit trong khi duy trì vị trí thấp của động tác chống xà (dip) trên thanh xà, bạn kết hợp việc tạo áp lực lên cơ ngực và cơ tay sau với sự nén cơ lõi. Đây là một bài tập giữ tư thế đòi hỏi sức mạnh, sẽ trừng phạt bất kỳ sự mất ổn định nào của khớp vai.', execution_steps_vi = 'Nhấn tay vào thanh xà để tạo tư thế hỗ trợ và nâng chân lên thành tư thế L-sit.
Giữ nguyên tư thế L-sit và gập khuỷu tay để hạ người xuống vài centimet.
Giữ ở vị trí thấp với ngực hướng lên và xương sườn thu vào.
Nhấn tay để trở về tư thế hỗ trợ ban đầu khi kết thúc thời gian giữ.' WHERE id = 5158 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Kipping Pull-up', instructions_vi = 'Một biến thể của bài kéo xà sử dụng nhịp điệu vung hông và lực đẩy-kéo của vai để đưa cằm qua xà, đánh đổi sức mạnh thuần túy lấy tốc độ. Đây là bài tập cơ bản trong CrossFit, đòi hỏi bạn phải thực hiện tốt bài kéo xà chuẩn (strict pull-up) trước.', execution_steps_vi = 'Treo người trên xà và tạo nhịp vung người từ tư thế hollow sang arch với hông là điểm dẫn.
Khi hông vung về phía trước, đẩy nhẹ người ra xa khỏi thanh xà.
Kéo cằm qua xà khi nhịp vung quay trở lại, tận dụng đà của cơ thể.
Tiếp tục duy trì nhịp điệu cho cả hiệp, giữ cho chuyển động vung được kiểm soát.' WHERE id = 5159 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'L-Hang on Bar', instructions_vi = 'Treo người trên xà với hai chân duỗi thẳng tạo thành góc 90 độ, bạn giữ tư thế hình chữ L, đòi hỏi cả khả năng nén cơ hông mạnh mẽ và lực nắm tay chắc chắn. Đây là bài tập tương đương với L-sit nhưng ở tư thế treo.', execution_steps_vi = 'Nắm thanh xà và treo người với vai hạ thấp, không chạm tai, hai chân khép sát.
Nâng chân lên ngang tầm hông với đầu gối duỗi thẳng.
Giữ trong 15 giây với mũi chân duỗi thẳng và lưng dưới không bị võng.
Hạ chân xuống từ từ và thả lỏng vai.' WHERE id = 5160 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'L-Sit on Rings', instructions_vi = 'Động tác L-sit thực hiện trên vòng treo với vòng xoay ra ngoài, nơi sự mất ổn định của điểm tựa đòi hỏi sự kiểm soát liên tục của vai và cơ lõi bên cạnh việc nâng chân. Đây là một bài tập giữ tư thế đòi hỏi sức mạnh nghiêm túc trên vòng treo.', execution_steps_vi = 'Nhấn tay vào vòng treo để tạo tư thế hỗ trợ với vòng xoay ra ngoài và cánh tay thẳng.
Nâng chân lên ngang tầm hông với đầu gối duỗi thẳng và mũi chân duỗi.
Giữ trong 10 giây trong khi giữ vòng treo gần sát cơ thể.
Hạ chân xuống và bước xuống khỏi vòng.' WHERE id = 5161 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Ring Row', instructions_vi = 'Treo người dưới vòng thể lực được chỉnh ở độ cao ngang hông với bàn chân hướng về phía trước, bạn kéo ngực chạm vào vòng, giữ cơ thể trên một đường thẳng. Đây là bài tập kéo ngang dễ tiếp cận, có thể điều chỉnh độ khó bằng cách bước bàn chân lên trước hoặc lùi về sau.', execution_steps_vi = 'Điều chỉnh vòng thể lực ở độ cao ngang hông và nắm lấy vòng, bước bàn chân về phía trước sao cho cơ thể ngả ra sau.
Giữ thẳng cơ thể từ đầu đến gót chân và đặt gót chân trên sàn.
Kéo ngực chạm vào vòng, siết chặt xương bả vai lại với nhau.
Hạ xuống có kiểm soát cho đến khi tay duỗi thẳng.' WHERE id = 5162 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Ring Dip', instructions_vi = 'Động tác chống xà kép thực hiện trên vòng thể lực với phần vòng quay ra ngoài ở điểm trên cùng, nơi điểm tựa chuyển động buộc vai và cơ lõi phải ổn định trong suốt biên độ chuyển động. Đây là bài tập xây dựng sức mạnh thân trên kinh điển trên vòng thể lực.', execution_steps_vi = 'Vào tư thế giữ người trên vòng với vòng quay ra ngoài và tay khóa cứng.
Hạ xuống bằng cách gập khuỷu tay trong khi giữ chúng áp sát mạn sườn và vòng ở hai bên.
Xuống thấp cho đến khi bắp tay song song với mặt đất, tùy theo biên độ của vai.
Đẩy người lên lại tư thế giữ và xoay vòng ra ngoài ở điểm trên cùng.' WHERE id = 5163 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Skin the Cat', instructions_vi = 'Treo người trong tư thế co gối, bạn xoay cơ thể ngược ra sau qua tư thế lộn ngược để vào tư thế treo người kiểu Đức (German hang), sau đó quay trở lại, đưa vai qua một biên độ lớn dưới trọng lượng cơ thể. Đây là bài tập nền tảng phát triển sức mạnh và độ linh hoạt trên vòng thể lực.', execution_steps_vi = 'Treo người trên vòng và co đầu gối về phía ngực.
Kéo đầu gối luồn qua hai tay và xoay ngược ra sau cho đến khi bạn ở tư thế lộn ngược.
Tiếp tục di chuyển chậm vào tư thế treo người kiểu Đức với tay duỗi thẳng phía sau bạn.
Giữ trong giây lát, sau đó đảo ngược lộ trình để trở lại tư thế treo người ban đầu.' WHERE id = 5164 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Chest-to-Bar Pull-up', instructions_vi = 'Một bài kéo xà nghiêm ngặt được kéo cho đến khi ngực chạm vào xà, đòi hỏi biên độ kéo dài và khả năng co cơ bả vai mạnh mẽ. Đây là kỹ năng nền tảng cho động tác muscle-up.', execution_steps_vi = 'Treo người từ xà kép với vai kích hoạt.
Kéo khuỷu tay xuống và ra sau, hướng ngực về phía xà.
Chạm ngực vào xà mà không ngả người ra sau quá mức.
Hạ xuống có kiểm soát về tư thế treo người hoàn toàn.' WHERE id = 5165 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Hips-to-Bar Pull-up', instructions_vi = 'Bạn kéo người lên cho đến khi hông chạm tới thanh xà, vượt ra ngoài biên độ thông thường từ ngực chạm xà và đòi hỏi một lực kéo mạnh mẽ toàn thân. Bài tập này xây dựng sức mạnh phần trên của động tác kéo xà và chuẩn bị cho giai đoạn chuyển đổi trong bài muscle-up.', execution_steps_vi = 'Đu người trên thanh xà kép với phần vai được hạ xuống.
Kéo khuỷu tay xuống và ra sau, đồng thời giữ xương sườn khép.
Tiếp tục kéo cho đến khi hông vươn lên hướng về phía thanh xà.
Hạ xuống có kiểm soát về tư thế đu người hoàn toàn và lặp lại.' WHERE id = 5166 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Weighted Pull-up', instructions_vi = 'Bài kéo xà với trọng lượng bổ sung từ đai tạ, tạ đơn hoặc áo tạ, giúp xây dựng sức mạnh kéo thô khi các lần lặp với trọng lượng cơ thể đã trở nên dễ dàng. Nó biến một động tác cơ bản thành bài tập tăng tiến sức mạnh.', execution_steps_vi = 'Đeo đai tạ, áo tạ hoặc kẹp tạ đơn giữa hai bàn chân và đu người trên xà.
Cố định vai xuống và thu xương sườn vào trong.
Kéo ngực hướng về phía thanh xà mà không vung cơ thể.
Hạ xuống tư thế đu người hoàn toàn và lặp lại, chỉ tăng tạ khi các lần lặp đã chuẩn kỹ thuật.' WHERE id = 5167 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Band Overhead Press', instructions_vi = 'Đứng lên dây kháng lực với tay cầm ở ngang vai, bạn đẩy qua đầu chống lại độ căng ngày càng tăng, rèn luyện cơ vai và cơ tay sau trong khi cơ lõi chống lại lực kéo. Đây là sự thay thế thân thiện với khớp so với việc đẩy tạ đơn.', execution_steps_vi = 'Đứng lên dây kháng lực với hai chân rộng bằng hông và tay cầm ở ngang vai, lòng bàn tay hướng về phía trước.
Gồng cơ lõi và đẩy hai tay qua đầu cho đến khi cánh tay thẳng.
Giữ xương sườn khép và tránh võng phần thắt lưng.
Hạ xuống chậm rãi cho đến khi tay trở về vị trí ngang vai.' WHERE id = 5168 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dumbbell Goblet Squat', instructions_vi = 'Giữ một quả tạ đơn trước ngực, bạn ngồi xổm xuống giữa hai đầu gối, sử dụng trọng lượng như một vật đối trọng để đạt độ sâu với phần thân trên thẳng đứng. Đây là công cụ giảng dạy tốt nhất cho mẫu vận động ngồi xổm.', execution_steps_vi = 'Giữ một quả tạ đơn theo chiều dọc trước ngực bằng cả hai tay đỡ lấy phần đầu trên của tạ.
Đứng với hai bàn chân rộng bằng vai và các ngón chân hơi hướng ra ngoài.
Ngồi xổm xuống giữa hai hông cho đến khi đùi song song với mặt đất hoặc thấp hơn, giữ ngực ngẩng cao.
Dùng lực đẩy qua toàn bộ bàn chân để đứng lên, siết chặt cơ mông.' WHERE id = 5169 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dumbbell Row', instructions_vi = 'Gập người về phía trước với một tay chống đỡ, bạn kéo tạ đơn về phía xương sườn, tập luyện cho cơ lats và lưng trên từng bên một. Đây là một trong những bài tập lưng dễ tiếp cận nhất.', execution_steps_vi = 'Đặt tay trái lên ghế băng và gập người về phía trước với bàn chân phải đặt trên sàn.
Cầm tạ đơn bằng tay phải với cánh tay thả thẳng xuống.
Kéo tạ đơn về phía xương sườn, dẫn động bằng khuỷu tay.
Hạ xuống từ từ cho đến khi cánh tay thẳng và lặp lại trước khi đổi bên.' WHERE id = 5171 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Sitting Band Row', instructions_vi = 'Ngồi với dây kháng lực quấn quanh bàn chân, bạn kéo tay cầm về phía xương sườn, tập luyện cho lưng với lực căng liên tục và không có tải trọng lên cột sống. Đây là một bài kéo thân thiện cho việc tập luyện tại nhà.', execution_steps_vi = 'Ngồi thẳng người với hai chân duỗi thẳng và vòng dây kháng lực quanh bàn chân.
Giữ các đầu dây với hai cánh tay thẳng và vai hạ xuống.
Kéo tay cầm về phía xương sườn, siết chặt hai xương bả vai.
Trở lại từ từ với cánh tay thẳng và lặp lại.' WHERE id = 5172 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Band Front Raise', instructions_vi = 'Đứng lên dây kháng lực, bạn nâng thẳng hai tay ra phía trước đến chiều cao ngang vai, tác động vào cơ vai trước với lực căng liên tục. Đây là một bài tập cô lập vai đơn giản cũng đòi hỏi một phần thân ổn định.', execution_steps_vi = 'Đứng lên phần giữa của dây kháng lực và cầm các đầu dây ở phía trước đùi.
Giữ khuỷu tay hơi gập và hạ xương sườn xuống.
Nâng hai tay về phía trước đến chiều cao ngang vai mà không vung người.
Hạ xuống từ từ và lặp lại.' WHERE id = 5173 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Banded Rear Delt Fly', instructions_vi = 'Với dây kháng lực giữ trước mặt, bạn mở rộng hai tay và siết chặt xương bả vai, nhắm vào cơ vai sau và lưng giữa. Đây là một bài tập đối trọng có giá trị cho tất cả các động tác đẩy trong kế hoạch tập calisthenics.', execution_steps_vi = 'Giữ dây kháng lực bằng cả hai tay trước ngực, hai tay thẳng.
Giữ xương sườn hạ xuống và khuỷu tay khóa nhẹ.
Mở rộng hai tay cho đến khi chúng thẳng hàng với thân người.
Siết chặt xương bả vai, trở về từ từ và lặp lại.' WHERE id = 5174 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Australian Row on Parallel Bars', instructions_vi = 'Đu người dưới xà kép với gót chân đặt trên sàn, bạn kéo ngực hướng về phía thanh xà trong khi giữ thẳng cơ thể. Đây là bài kéo ngang giúp xây dựng cơ lưng trước khi thực hiện các bài kéo dọc.', execution_steps_vi = 'Nằm dưới xà kép và nắm lấy thanh xà với lòng bàn tay hướng về phía bạn.
Đặt gót chân trên sàn và giữ cơ thể thành một đường thẳng.
K kéo ngực về phía thanh xà, siết chặt xương bả vai lại với nhau.
Hạ xuống chậm rãi cho đến khi tay duỗi thẳng.' WHERE id = 5175 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Chest Fly on Bench', instructions_vi = 'Nằm trên ghế phẳng với tạ đơn nhẹ ở phía trên ngực và khuỷu tay hơi gập, bạn mở rộng hai tay sang hai bên rồi đưa chúng trở lại với nhau, giúp cô lập cơ ngực và tăng độ giãn cơ. Bài này bổ trợ rất tốt cho các bài đẩy.', execution_steps_vi = 'Nằm trên ghế với mỗi tay cầm một quả tạ đơn ở phía trên ngực, lòng bàn tay hướng vào nhau.
Giữ khuỷu tay hơi gập và mở rộng hai tay sang hai bên cho đến khi bạn cảm thấy cơ ngực được kéo giãn.
Đưa hai tay trở lại với nhau ở phía trên ngực, siết chặt cơ ngực.
Hạ xuống chậm rãi ở mỗi lần lặp.' WHERE id = 5176 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Bench Bulgarian Split Squat', instructions_vi = 'Với bàn chân sau đặt cao lên ghế, bạn thực hiện ngồi xổm trên chân trước, giúp tăng cả biên độ chuyển động lẫn tải trọng so với bài bước kiễng thông thường. Đây là một trong những bài tập phát triển chân đơn hiệu quả nhất.', execution_steps_vi = 'Đứng cách ghế khoảng một hoặc hai bước chân và đặt mu bàn chân sau lên ghế.
Giữ phần lớn trọng lượng dồn vào chân trước và thân người thẳng đứng.
Hạ người xuống cho đến khi đùi trước gần song song với mặt đất, giữ đầu gối trước thẳng hàng với phần giữa bàn chân.
Dùng lực đẩy từ gót chân trước để đứng lên và lặp lại, sau đó đổi chân.' WHERE id = 5177 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dumbbell Seated Overhead Press', instructions_vi = 'Ngồi ghế với một quả tạ đơn ở mỗi tay, bạn đẩy tạ qua đầu, giúp xây dựng sức mạnh vai với điểm tựa ổn định hơn đôi chút so với tư thế đứng. Tạ đơn cũng cho phép từng bên cơ thể hoạt động độc lập.', execution_steps_vi = 'Ngồi trên ghế có điểm tựa lưng và giữ một quả tate đơn ở mỗi bên vai.
Siết chặt cơ bụng và giữ lồng ngực thu xuống.
Đẩy tạ đơn qua đầu cho đến khi tay duỗi thẳng.
Hạ tạ xuống vai có kiểm soát và lặp lại.' WHERE id = 5178 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dumbbell Pullover', instructions_vi = 'Nằm ngửa trên ghế tập với một quả tạ đơn giữ phía trên ngực, bạn hạ tạ ra sau đầu rồi kéo về vị trí cũ, giúp kéo giãn cơ ngực và cơ lats qua biên độ chuyển động rộng. Đây là bài tập lai kết hợp giữa tính di động và sức mạnh thân trên rất hữu ích.', execution_steps_vi = 'Lie on a bench holding one dumbbell over the chest with both hands.
Keep a soft bend in the elbows.
Lower the dumbbell back over the head until you feel the ribs lift slightly.
Pull it back over the chest and repeat.' WHERE id = 5179 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dip Bottom Hold', instructions_vi = 'Bạn hạ người xuống điểm thấp nhất của động tác chống xà và giữ nguyên tư thế, với khuỷu tay gập và vai nằm ngay phía trên khuỷu tay, giúp xây dựng sức mạnh đúng tại điểm khó nhất của bài chống xà. Tư thế dừng này sẽ làm lộ rõ các giới hạn về độ linh hoạt của vai trước khi bạn thêm số lần lặp.', execution_steps_vi = 'Press into a support on the bars and lower under control until the upper arms are parallel to the floor.
Keep the shoulders from rolling forward and the chest lifted.
Hold for 15 seconds while breathing steadily.
Press back up to support, or step off onto a box.' WHERE id = 5180 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dumbbell Overhead Squat', instructions_vi = 'Giữ một quả tạ đơn qua đầu bằng cả hai tay, bạn thực hiện động tác ngồi xổm trong khi giữ trọng lượng tạ thẳng hàng trên phần giữa bàn chân, đòi hỏi tính di động của vai và độ cứng cáp của cơ lõi. Bài tập này sẽ vạch trần mọi điểm yếu trong tư thế ngồi xổm.', execution_steps_vi = 'Press one dumbbell overhead with the arms straight and the ribs down.
Set the feet shoulder-width with the toes slightly out.
Squat down keeping the dumbbell over the mid-foot and the torso upright.
Stand up without letting the arms drift forward.' WHERE id = 5181 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Reverse Hyperextension', instructions_vi = 'Nằm sấp trên ghế tập với phần hông ở mép ghế, bạn nhấc chân ra phía sau, giúp tác động vào cơ mông và cơ gân kheo với lực tác động lên cột sống ít hơn so com với bài duỗi lưng. Đây là một bài tập xây dựng chuỗi cơ sau rất vững chắc.', execution_steps_vi = 'Lie face down on a bench with the hips at the edge and hold the bench.
Let the legs hang down with the knees straight.
Squeeze the glutes and lift the legs until they are level with the hips.
Lower slowly and repeat without bouncing.' WHERE id = 5182 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Back Extension', instructions_vi = 'Gập người trên ghế tạ với phần hông được hỗ trợ, bạn nâng thân người lên tạo thành một đường thẳng, giúp tăng cường cơ duỗi cột sống, cơ mông và cơ gân kheo. Đây là cách trực tiếp để xây dựng chuỗi cơ sau hỗ trợ cho mọi chuyển động gập người.', execution_steps_vi = 'Điều chỉnh đệm tựa nằm dưới hông và móc bàn chân hoặc cơ bắp chân vào điểm tựa.
Khoanh tay trước ngực và bắt đầu với tư thế thân người gập xuống.
Nâng thân người lên cho đến khi tạo thành một đường thẳng với chân.
Hạ xuống có kiểm soát và lặp lại mà không ngả lưng quá đà.' WHERE id = 5183 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Bench Reverse Hyperextension', instructions_vi = 'Nằm sấp trên ghế tạ với phần hông ở mép ghế và thả lỏng chân, bạn nâng chân lên ngang tầm hông, tác động vào cơ mông, cơ gân kheo và cơ duỗi cột sống. Đây là một bài tập chuỗi cơ sau nhẹ nhàng giúp giảm tải trọng nặng cho phần lưng dưới.', execution_steps_vi = 'Nằm sấp trên ghế tạ với phần hông nằm ngay mép ghế và tay bám lấy phần đầu ghế phía trước.
Giữ hai chân sát nhau và gập nhẹ ở gối.
Siết chặt cơ mông và nâng chân lên cho đến khi ngang bằng với thân người.
Hạ xuống từ từ mà không vung vẩy đà.' WHERE id = 5184 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Downward Dog Hold', instructions_vi = 'Tư thế giữ hình chữ V ngược kéo dài giúp kéo giãn cơ gân kheo và cơ bắp chân đồng thời chịu lực cho vai ở một vị trí ổn định. Bài tập này đồng thời đóng vai trò là một tư thế phục hồi chủ động.', execution_steps_vi = 'Bắt đầu ở tư thế quỳ bằng hai tay và đầu gối với cổ tay nằm ngay dưới vai.
Nâng hông lên và ra sau cho đến khi cơ thể tạo thành hình chữ V ngược.
Đẩy sàn nhà ra xa qua cả hai bàn tay và thả lỏng gót chân hướng xuống sàn.
Giữ nguyên tư thế trong khi giữ cột sống thẳng và hai tai nằm giữa hai bắp tay.' WHERE id = 5185 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Nordic Curl Negative (Partner or Anchor)', instructions_vi = 'Một bài tập cơ gân kheo dạng ly tâm, trong đó bạn hạ thân người xuống từ từ với cổ chân được cố định. Đây là một trong những công cụ phòng ngừa chấn thương cơ gân kheo hiệu quả nhất nhưng đòi hỏi sự kiên nhẫn.', execution_steps_vi = 'Quỳ gối trên đệm lót với cổ chân được cố định dưới chân của bạn tập hoặc đồ vật nặng.
Giữ hông duỗi thẳng và cơ thể tạo thành một đường thẳng từ đầu gối đến đầu.
Ḥạ thân người xuống chậm nhất có thể trong khả năng kiểm soát, dùng cơ gân kheo để chống lại trọng lực.
Đỡ bằng tay và đẩy người trở lại vị trí bắt đầu, hoặc dùng dây kháng lực để hỗ trợ nhịp kéo lên.' WHERE id = 5186 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'High Knees (March to Jog)', instructions_vi = 'Một bài tập bước tại chỗ tác động thấp, có thể chuyển thành chạy nâng cao đùi khi thể lực cải thiện. Bài tập này giúp tăng nhịp tim và làm ấm cơ gập hông và cơ bắp chân.', execution_steps_vi = 'Đứng thẳng với đầu gập nhẹ và hai tay gập một góc chín mươi độ.
Đưa một đầu gối lên cao bằng hông trong khi tay đối diện vung về phía trước.
Luân phiên theo nhịp điệu với tốc độ bạn có thể duy trì trong khi hít thở bằng mũi.
Tiếp đất nhẹ nhàng bằng cả bàn chân ở mỗi bước.' WHERE id = 5187 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Single-Leg Calf Raise (Wall Supported)', instructions_vi = 'Bài tập kiễng bắp chân một chân với sự hỗ trợ của các đầu ngón tay trên tường để giữ thăng bằng. Tải trọng trên một chân giúp xây dựng sức bền cơ bắp chân, hỗ trợ cho việc chạy và nhảy.', execution_steps_vi = 'Đứng bằng một chân với các đầu ngón tay chạm tường và chân còn lại nhấc lên.
Kiễng lên phần mũi bàn chân cao nhất có thể.
Giữ lại ở đỉnh điểm và hạ xuống từ từ cho đến khi gót chân cách sàn một khoảng rất nhỏ.
Hoàn thành tất cả các lần lặp ở một bên trước khi đổi bên.' WHERE id = 5188 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Sphinx Hold', instructions_vi = 'Một bài tập giữ tư thế duỗi người nằm sấp nhẹ nhàng dựa trên cẳng tay. Nó giúp chống lại tư thế gù lưng và mở rộng phần trước của hông.', execution_steps_vi = 'Nằm sấp với khuỷu tay đặt dưới vai và cẳng tay phẳng trên sàn.
Ấn cẳng tay xuống sàn để nâng ngực lên.
Giữ hông và chân thả lỏng trên sàn, đồng thời giữ vai cách xa tai.
Giữ nguyên tư thế trong khi hít thở sâu bằng bụng.' WHERE id = 5189 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Side Plank with Hip Dip', instructions_vi = 'Tư thế plank nghiêng kết hợp hạ hông có kiểm soát xuống sàn rồi nâng lên lại. Bài tập này bổ sung chuyển động cho bài tập tĩnh cổ điển và xây dựng sức bền cơ lõi bên.', execution_steps_vi = 'Nằm nghiêng người chống trên cẳng tay với khuỷu tay đặt dưới vai.
Chồng hai bàn chân lên nhau và nâng hông lên thành tư thế plank nghiêng.
Hạ hông xuống vài cm hướng về phía sàn.
Ấn hông trở lại lên trên và lặp lại, sau đó đổi bên.' WHERE id = 5191 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'L-Sit Pull-up', instructions_vi = 'Một bài kéo xà nghiêm ngặt được thực hiện trong khi giữ chân ở tư thế chữ L. Bài tập này kết hợp sức mạnh kéo với khả năng nén và kiểm soát cơ lõi của tư thế L-sit.', execution_steps_vi = 'Đu người trên xà và nâng chân lên tạo thành góc 90 độ (chữ L) với mũi chân duỗi thẳng.
Giữ chân ở vị trí cao trong khi kéo ngực về phía thanh xà.
Dừng lại ở điểm cao nhất mà không để chân bị hạ xuống.
Hạ người xuống chậm rãi và thiết lập lại tư thế L-sit trước khi thực hiện lần lặp tiếp theo.' WHERE id = 5192 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Korean Dip', instructions_vi = 'Một bài chống xà rất sâu, thường được thực hiện trên xà kép với chân đặt phía sau và cơ thể hạ thấp xuống dưới mức tay. Bài tập này đòi hỏi sự linh hoạt tuyệt vời của khớp vai.', execution_steps_vi = 'Đẩy người lên trên xà với chân đặt phía sau bạn.
Hạ người xuống chậm rãi vượt quá góc 90 độ của khuỷu tay, chỉ hạ đến mức vai cho phép.
Giữ ngực hướng lên và khuỷu tay hướng ra sau.
Đẩy người lên mà không vung chân.' WHERE id = 5193 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dip Bar Knee Raise', instructions_vi = 'Bài tập nâng đầu gối trên xà kép, nơi cánh tay giữ cơ thể ổn định và cơ bụng thực hiện nâng đầu gối. Bài tập này xây dựng sức mạnh nén cho các tư thế L-sit và lever.', execution_steps_vi = 'Giữ cơ thể trên xà kép với cánh tay thẳng và vai ép xuống.
Nâng cả hai đầu gối về phía ngực mà không ngả người ra sau.
Dừng lại khi đầu gối ở vị trí cao và xương chậu được cuộn vào.
Hạ chân xuống chậm rãi và lặp lại mà không vung chân.' WHERE id = 5194 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Weighted Dip', instructions_vi = 'Bài tập chống xà kép với tải trọng bổ sung từ đai tạ, áo tạ hoặc quả tạ đơn kẹp giữa hai bàn chân. Bài tập này giúp xây dựng sức mạnh đẩy khi các bài chống xà bằng trọng lượng cơ thể đã trở nên dễ dàng.', execution_steps_vi = 'Thêm mức tạ mà bạn có thể kiểm soát cho số lần lặp quy định và đẩy người lên vị trí cao nhất.
Hạ người xuống cho đến khi cánh tay trên song song với sàn.
Giữ khuỷu tay gần sát cơ thể và ngực hơi hướng về phía trước.
Đẩy người lên mạnh mẽ mà không vung tạ bổ sung.' WHERE id = 5195 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Band Pull-Apart Isometric Hold', instructions_vi = 'Một dây kháng lực được giữ ở độ cao ngang vai và kéo dãn sang hai bên cho đến khi hai tay dang rộng, sau đó giữ nguyên tư thế đó. Điểm cuối phạm vi chuyển động tĩnh giúp huấn luyện các cơ tư thế luôn được kích hoạt.', execution_steps_vi = 'Giữ dây kháng lực ở khoảng cách rộng bằng vai bằng cả hai tay, hai tay duỗi thẳng phía trước.
Kéo dãn dây ra cho đến khi chạm ngực và hai xương bả vai siết chặt vào nhau.
Giữ thẳng tay và hạ thấp xương sườn trong khi duy trì lực căng.
Thả lỏng từ từ sau thời gian giữ quy định thay vì để dây bật ngược lại.' WHERE id = 5196 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dumbbell Bench Press', instructions_vi = 'Bài tập đẩy tạ đơn trên ghế phẳng, cho phép quỹ đạo cổ tay và vai tự nhiên hơn so với thanh đòn và tác động độc lập vào từng bên cơ thể.', execution_steps_vi = 'Nằm ngửa trên ghế với bàn chân đặt vững trên sàn và tạ đơn ở mức ngực.
Đẩy tạ thẳng lên trên ngực mà không để chúng va vào nhau.
Hạ tạ xuống cho đến khi bắp tay song song với mặt ghế.
Đẩy ngược lên và giữ xương bả vai áp chặt vào ghế.' WHERE id = 5197 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Boat Pose Hold', instructions_vi = 'Tư thế giữ hình chữ V khi ngồi với chân nâng lên và ngực ngẩng cao. Nó xây dựng sức bền cơ gập hông và cơ bụng nền tảng cho hầu hết các kỹ năng ở tư thế ngồi.', execution_steps_vi = 'Ngồi gập gối và ngả người về phía sau một chút.
Nâng chân lên cho đến khi cẳng chân song song với sàn nhà.
Duỗi thẳng chân hết mức có thể trong khi vẫn giữ lưng thẳng dài.
Giữ tư thế với ngực ngẩng cao và vai thả lỏng.' WHERE id = 5198 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Curtsy Lunge Hold', instructions_vi = 'Điểm thấp nhất của động tác bước kiễng chéo chân được giữ lại với bàn chân sau bắt chéo phía sau. Động tác này tải trọng lên cơ mông của chân trước đồng thời thử thách khả năng thăng bằng ở tư thế đứng hẹp.', execution_steps_vi = 'Đứng thẳng và bắt chéo bàn chân trái chếch ra phía sau chân phải.
Hạ người xuống tư thế lunge cho đến khi đùi trước làm việc tích cực.
Giữ tư thế với ngực ngẩng lên và đầu gối trước nằm trên bàn chân.
Nhấn qua gót chân trước để đứng lên và đổi bên.' WHERE id = 5199 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Duck Walk', instructions_vi = 'Một bài tập đi bộ ở tư thế ngồi xổm sâu giúp xây dựng sức bền cơ chân và cải thiện phạm vi chuyển động. Đây là bài tập điều hòa cơ thể hiệu quả cho cơ đùi trước và hông.', execution_steps_vi = 'Hạ người xuống tư thế ngồi xổm sâu với gót chân chạm đất.
Đi bộ về phía trước bằng những bước nhỏ trong khi giữ người ở vị trí thấp nhất có thể.
Giữ ngực thẳng và hai tay đưa ra phía trước để giữ thăng bằng.
Tiếp tục thực hiện theo khoảng cách quy định và đứng dậy từ từ khi kết thúc.' WHERE id = 5200 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Inchworm Walkout', instructions_vi = 'Bài tập di chuyển từ tư thế đứng sang tư thế plank và ngược lại. Nó giúp làm nóng cơ gân kheo, vai và cơ lõi trong một chuyển động liên tục.', execution_steps_vi = 'Đứng thẳng, gập người và đặt hai tay xuống sàn.
Di chuyển hai tay về phía trước cho đến khi đạt tư thế high plank.
Giữ tư thế plank trong một nhịp thở với hông giữ thẳng.
Di chuyển hai tay ngược trở lại và đứng thẳng dậy.' WHERE id = 5201 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Superman Raise', instructions_vi = 'Bài tập nâng tay và chân ở tư thế nằm sấp giúp tăng cường sức mạnh cho các cơ duỗi lưng và cơ mông. Nó giúp cân bằng lại sự co cơ do các hoạt động thường ngày gây ra.', execution_steps_vi = 'Nằm sấp với hai tay duỗi thẳng và hai chân thẳng.
Nâng tay, ngực và chân lên khỏi sàn vài centimet.
Siết chặt cơ mông và giữ cổ thẳng hàng với cột sống.
Giữ trong giây lát, hạ xuống từ từ và lặp lại.' WHERE id = 5202 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Clamshell Isometric Hold', instructions_vi = 'Tư thế vỏ sò được giữ mở ở điểm cao nhất với khung chậu cố định. Bài tập này giúp xây dựng sức bền cho các cơ dạng hông, giúp ngăn chặn tình trạng đầu gối bị đổ vào trong.', execution_steps_vi = 'Nằm nghiêng với đầu gối gập và hai gót chân chạm nhau.
Mở đầu gối phía trên trong khi giữ khung chậu cố định và thẳng hàng.
Giữ tư thế mở mà không để người bị đổ về phía sau.
Khép chân lại từ từ sau khi giữ và đổi bên.' WHERE id = 5203 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Skater Jump', instructions_vi = 'Một động tác bật ngang từ chân này sang chân kia với điểm chạm đất nhẹ nhàng. Nó giúp xây dựng sức mạnh và khả năng kiểm soát trên một chân ở mặt phẳng trán.', execution_steps_vi = 'Bắt đầu trên chân phải với một độ khuỵu nhẹ.
Đẩy người và nhảy ngang sang chân trái.
Tiếp đất nhẹ nhàng và hấp thu lực qua hông và đầu gối trái.
Giữ tư thế tiếp đất một chút, sau đó nhảy ngược lại.' WHERE id = 5204 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Couch Stretch Hold', instructions_vi = 'Một bài tập giãn cơ ở tư thế quỳ với một bàn chân đặt lên tường và đầu gối chạm sàn. Đây là động tác giãn cơ gập hông và cơ đùi trước rất mạnh mẽ cho những người ngồi nhiều.', execution_steps_vi = 'Quỳ với một đầu gối trên đệm sát tường và cẳng chân thẳng đứng áp vào tường.
Đặt bàn chân kia về phía trước với đầu gối cong.
Cuộn xương chậu nhẹ nhàng và nâng ngực lên.
Giữ nguyên trong khi giữ khung sườn hạ xuống, sau đó đổi bên.' WHERE id = 5205 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Pigeon Pose Hold', instructions_vi = 'Một bài tập mở hông ở tư thế ngồi với chân trước gập ngang và chân sau duỗi thẳng. Nó nhắm vào cơ mông và các cơ xoay hông sâu.', execution_steps_vi = 'Từ tư thế chống bốn điểm, đưa đầu gối phải về phía trước và đặt cẳng chân nằm ngang.
Trượt chân sau ra sau và hạ hông xuống.
Cân chỉnh hông thẳng hàng và giữ ngực vươn cao.
Giữ tư thế, sau đó đổi bên.' WHERE id = 5206 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Crow Pose Hold', instructions_vi = 'Một động tác thăng bằng trên tay có hỗ trợ với đầu gối đặt trên bắp tay trên và bàn chân nhấc lên. Nó giúp xây dựng sức mạnh cổ tay, khả năng thăng bằng và kiểm soát cơ lõi.', execution_steps_vi = 'Ngồi xổm xuống và đặt hai tay lên sàn trước mặt.
Đưa đầu gối lên cao tựa vào mặt sau của bắp tay trên.
Chuyển trọng tâm về phía trước cho đến khi bàn chân nhấc lên.
Giữ tư thế trong khi hướng tầm nhìn về phía trước và khủy tay hơi gập.' WHERE id = 5207 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Jumping Jack', instructions_vi = 'Một bài tập khởi động toàn thân cổ điển, trong đó hai chân bật dạng sang hai bên kết hợp hai tay vung qua đầu. Bài tập này giúp tăng nhịp tim nhanh chóng và vận động mọi khớp chính.', execution_steps_vi = 'Đứng thẳng với hai chân chụm vào nhau và hai tay đặt dọc theo thân người.
Bật nhảy dang rộng hai chân đồng thời vung hai tay qua đầu.
Bật nhảy trở về vị trí ban đầu với hai tay hạ xuống dọc theo thân người.
Giữ nhịp tiếp đất nhẹ nhàng, có độ đàn hồi trong suốt hiệp tập.' WHERE id = 5208 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Wall Sit March', instructions_vi = 'Một biến thể của bài tập ngồi áp tường (Wall Sit) trong đó bạn lần lượt nhấc từng chân lên thay vì giữ nguyên tĩnh. Bài tập này tăng cường sự phối hợp bên cạnh cảm giác đốt cháy cơ đùi trước theo dạng tĩnh.', execution_steps_vi = 'Trượt lưng xuống tường cho đến khi đầu gối gập một góc khoảng chín mươi độ.
Giữ lưng phẳng áp sát tường và đầu gối thẳng hàng với cổ chân.
Nhấc một bàn chân lên vài centimet, đặt xuống, sau đó nhấc chân còn lại.
Tiếp tục bước tại chỗ trong khoảng thời gian giữ tư thế được quy định.' WHERE id = 5209 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Glute Bridge March', instructions_vi = 'Một bài tập giữ tư thế cầu mông kết hợp nhấc đầu gối luân phiên. Bài tập này rèn luyện cơ mông để giữ hông cân bằng trong khi các chân chuyển động độc lập.', execution_steps_vi = 'Nằm ngửa và đẩy hông lên tư thế cầu mông với hai bàn chân đặt ngay dưới đầu gối.
Giữ tư thế cầu mông và nhấc một bàn chân cách mặt đất vài centimet.
Đặt xuống và nhấc chân kia lên, giữ cho phần hông luôn cân bằng.
Tiếp tục thực hiện động tác bước tại chỗ mà không để hông bị sà xuống.' WHERE id = 5210 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Plank Knee-to-Elbow', instructions_vi = 'Một tư thế plank cao trong đó đầu gối được kéo về phía khuỷu tay đối diện rồi đưa trở lại. Bài tập này bổ sung động tác gập bụng có kiểm soát vào bài tập plank chống uốn cong lưng.', execution_steps_vi = 'Bắt đầu ở tư thế plank cao với hai vai nằm thẳng trên cổ tay.
Kéo đầu gối phải hướng về phía khuỷu tay trái.
Đưa chân trở về vị trí cũ mà không làm hạ thấp hông.
Luân phiên đổi bên với tốc độ có chủ đích.' WHERE id = 5211 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Single-Leg Hop to Stick', instructions_vi = 'Động tác nhảy tiến về phía trước bằng một chân và giữ vững tư thế khi tiếp đất. Bài tập này rèn luyện sức mạnh đơn chân và khả năng kiểm soát ly tâm giúp bảo vệ đầu gối.', execution_steps_vi = 'Đứng trên một chân với đầu gối hơi gập.
Nhảy về phía trước và tiếp đất bằng chính chân đó.
Giữ chặt tư thế tiếp đất trong hai giây với đầu gối nằm thẳng hướng qua bàn chân.
Đặt lại tư thế và lặp lại, sau đó đổi chân.' WHERE id = 5212 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Tuck Jump', instructions_vi = 'Một cú nhảy thẳng đứng kéo đầu gối về phía ngực. Động tác này phát triển sức mạnh bùng nổ và yêu cầu kỹ thuật tiếp đất phải vững chắc trước tiên.', execution_steps_vi = 'Đứng hai chân rộng bằng vai và thực hiện tư thế ngồi xổm một phần tư.
Nhảy lên cao nhất có thể và thu đầu gối về phía ngực.
Duỗi thẳng chân và tiếp đất nhẹ nhàng bằng cả hai bàn chân.
Giảm chấn khi tiếp đất và thiết lập lại tư thế trước lần lặp tiếp theo.' WHERE id = 5213 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Sissy Squat', instructions_vi = 'Một bài tập ngồi xổm tập trung nhiều vào cơ đùi trước, nơi gót chân nhấc lên và đầu gối di chuyển về phía trước trong khi hông giữ nguyên tư thế duỗi. Bài tập này cô lập cơ đùi trước nhưng đòi hỏi đầu gối phải khỏe mạnh.', execution_steps_vi = 'Đứng thẳng, giữ một vật hỗ trợ và nhấc người lên bằng phần mũi bàn chân.
Để đầu gối gập về phía trước trong khi thân người ngả ra sau theo một đường thẳng.
Hạ xuống chỉ đến mức cơ đùi trước có thể kiểm soát.
Ấn mạnh qua các ngón chân để trở lại tư thế đứng.' WHERE id = 5214 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Tempo Push-up (3-1-3)', instructions_vi = 'Một bài tập chống đẩy được thực hiện với pha hạ người trong ba giây, dừng lại một giây ở điểm thấp nhất và ba giây đẩy lên. Bài tập này xây dựng thời gian chịu lực và dạy cách kiểm soát ở mọi góc độ khớp.', execution_steps_vi = 'Đặt tay rộng hơn vai một chút, các ngón tay xòe rộng và khuỷu tay đặt thẳng hàng trên cổ tay.
Hạ ngực xuống trong ba nhịp đếm chậm cho đến khi lơ lửng ngay sát sàn nhà.
Dừng lại một nhịp với phần xương sườn hạ thấp và toàn bộ cơ thể giữ nguyên.
Đẩy người lên trong ba nhịp đếm và kết thúc bằng cách đẩy sàn ra xa mà không để hông bị võng xuống.' WHERE id = 5215 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Tempo Bodyweight Squat (4-2-1)', instructions_vi = 'Bài tập ngồi xổm với nhịp chậm: hạ người trong 4 giây, giữ 2 giây ở điểm thấp nhất và đứng lên trong 1 giây có kiểm soát. Pha ly tâm kéo dài giúp xây dựng sức bền cho chân và sự vững chãi ở tư thế đáy.', execution_steps_vi = 'Đứng hai chân rộng bằng vai và mũi chân hướng ra ngoài một chút.
Hạ người trong bốn nhịp, đẩy hông ra sau và giữ toàn bộ bàn chân bám chặt trên sàn.
Giữ ở tư thế thấp nhất trong hai nhịp với ngực mở cao và đầu gối hướng theo hướng mũi chân.
Đẩy người lên trong một giây mượt mà và siết chặt cơ mông ở đỉnh điểm mà không khóa cứng khớp gối.' WHERE id = 5216 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Chin Tuck & Wall Angel', instructions_vi = 'Một bài tập cải thiện tư thế kết hợp thu cằm và trượt tay chậm trên tường. Bài tập này giúp mở ngực và rèn luyện các cơ lưng giữa giúp giữ vai ra sau.', execution_steps_vi = 'Đứng quay lưng vào tường, gót chân cách tường vài centimet và hạ lồng ngực xuống.
Thu cằm nhẹ nhàng như thể tạo cằm đôi và giữ nguyên vị trí đó.
Trượt cả hai tay lên tường thành hình chữ Y rồi hạ xuống thành hình chữ W trong khi vẫn giữ cổ tay và khuỷu tay chạm tường.
Di chuyển chậm rãi qua mười nhịp trượt và giữ cho phần thắt lưng không bị võng ra khỏi tường.' WHERE id = 5217 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Hip Hinge Drill (Wall Touch)', instructions_vi = 'Bài tập rèn luyện kỹ thuật gập hông bằng cách chạm hông vào bức tường phía sau bạn. Đây là nền tảng cho các bài deadlift, vung tạ ấm và cúi người an toàn.', execution_steps_vi = 'Đứng quay lưng về phía tường, cách khoảng 30 cm với hai chân rộng bằng hông và đầu gối hơi chùng.
Đẩy hông ra sau cho đến khi chạm nhẹ vào tường trong khi ngực vẫn giữ ngẩng cao.
Cảm nhận sự căng ở cơ gân kheo và dồn trọng lượng vào giữa bàn chân.
Đẩy hông về phía trước để đứng thẳng và siết cơ mông ở cuối mỗi lần lặp.' WHERE id = 5218 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Spiderman Crawl', instructions_vi = 'Kiểu trườn thấp trong đó mỗi bước di chuyển đưa một bàn chân ra bên ngoài bàn tay cùng phía. Bài tập này liên kết tính cơ động của hông với độ ổn định của vai và sức căng cơ lõi liên tục.', execution_steps_vi = 'Bắt đầu ở tư thế high plank với vai nằm trên cổ tay.
Đặt bàn chân phải ra bên ngoài bàn tay phải và giữ tư thế thấp trong một nhịp.
Vươn tay phải về phía trước và bước chân trái lên.
Đổi bên liên tục trong khi giữ hông thấp và lưng phẳng.' WHERE id = 5219 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Quadruped Bird Dog Hold', instructions_vi = 'Một bài tập giữ tư thế chống xoay ở tư thế bò, với tay và chân đối diện duỗi thẳng. Bài tập này rèn luyện các cơ lõi sâu giúp giữ cột sống ổn định trong khi các chi di chuyển.', execution_steps_vi = 'Bắt đầu ở tư thế bò với cổ tay đặt dưới vai và đầu gối đặt dưới hông.
Duỗi tay phải về phía trước và chân trái ra sau cho đến khi cả hai song song với sàn.
Giữ tư thế mà không để hông bị xoay hoặc lưng dưới bị võng.
Đổi bên sau khi hoàn thành thời gian giữ và giữ cổ thẳng.' WHERE id = 5220 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Alternating Heel Tap', instructions_vi = 'Một bài tập cơ lõi ở tư thế nằm ngửa, trong đó từng gót chân chạm sàn trong khi lưng dưới vẫn áp sát xuống đất. Bài tập này giúp kiểm soát khung sườn và xương chậu trước khi thực hiện các bài tập cơ lõi khó hơn.', execution_steps_vi = 'Nằm ngửa với đầu gối gập và bàn chân đặt phẳng trên sàn.
Ấn nhẹ lưng dưới xuống sàn và giữ khung sườn hạ thấp.
Trượt một gót chân ra ngoài cho đến khi chạm sàn, sau đó thu về.
Luân phiên các bên một cách chậm rãi mà không để lưng bị cong.' WHERE id = 5221 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Standing Band-Free Good Morning', instructions_vi = 'Một biến thể gập hông (hip-hinge) bằng trọng lượng cơ thể với hai tay đặt sau đầu, giúp định hình chuỗi cơ sau mà không cần tạ. Bài tập này củng cố kỹ thuật gập hông sau khi đã tập với tường.', execution_steps_vi = 'Đứng thẳng với hai chân rộng bằng hông và hai tay đặt nhẹ sau đầu.
Đẩy hông ra sau trong khi giữ ngực hướng lên và ống chân gần như thẳng đứng.
Dừng lại khi thân người tạo một góc khoảng 45 độ và bạn cảm nhận được cơ gân kheo căng ra.
Siết cơ mông để trở về tư thế đứng mà không làm võng lưng dưới.' WHERE id = 5222 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Single-Leg Hip Hinge to Knee Drive', instructions_vi = 'Một bài tập thăng bằng kết hợp giữa gập hông một chân và nâng đầu gối trên cùng một chân đó. Bài tập này rèn luyện khả năng kiểm soát cơ gân kheo và duỗi hông trong một chuyển động liên tục.', execution_steps_vi = 'Đứng trên một chân với đầu gối hơi khuỵu.
Gập người về phía trước, đưa hai tay hướng về phía sàn trong khi chân còn lại duỗi ra sau.
Trở về tư thế đứng và nâng đầu gối chân tự do lên cao bằng hông.
Hoàn thành tất cả số lần lặp ở một bên trước khi đổi bên.' WHERE id = 5223 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Single-Leg Balance Hold (Eyes Closed Progression)', instructions_vi = 'Một bài tập giữ thăng bằng một chân bắt đầu bằng mắt mở và tiến bộ lên mắt nhắm. Nó rèn luyện khả năng cảm thụ bản thể của cổ chân và giảm nguy cơ ngã.', execution_steps_vi = 'Đứng gần tường hoặc quầy với hai chân chụm vào nhau và chuyển trọng lượng sang một chân.
Bệnh nhẹ đầu gối được nhấc lên và để lơ lửng mà không chạm vào chân kia.
Giữ tư thế với đầu gối hơi chùng và hông trung lập trong thời gian quy định.
Tiến bộ bằng cách nhắm mắt hoặc đứng trên một chiếc khăn được gấp lại khi việc mở mắt đã trở nên dễ dàng.' WHERE id = 5224 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Slow Mountain Climber (Knee to Elbow)', instructions_vi = 'Một bài leo núi kiểm soát trong đó đầu gối được kéo về phía khuỷu tay đối diện mà không vội vã. Nó xây dựng sức bền cơ gập hông trong khi giữ cho tư thế plank ổn định.', execution_steps_vi = 'Bắt đầu ở tư thế high plank với vai nằm thẳng hàng trên cổ tay.
Kéo đầu gối phải chậm rãi về phía khuỷu tay trái.
Đưa chân trở lại và lặp lại ở phía bên kia trong khi giữ hông thấp.
Tiếp tục đổi bên với nhịp độ có chủ đích thay vì chạy nước rút.' WHERE id = 5225 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Standing Fire Hydrant', instructions_vi = 'Một bài dang hông khi đứng trong đó đầu gối co lại nâng sang một bên. Nó tác động lực lên cơ mông nhỡ qua một biên độ chuyển động lớn hơn phiên bản nằm.', execution_steps_vi = 'Đứng trên một chân với đầu gối hơi chùng và bám vào tường để giữ thăng bằng.
Giữ đầu gối chân kia co ở góc chín mươi độ.
Nâng đầu gối đó sang một bên mà không nghiêng thân người.
Hạ xuống chậm rãi và lặp lại, sau đó đổi bên.' WHERE id = 5226 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Supine Hamstring Stretch Hold', instructions_vi = 'Một bài kéo giãn cơ gân kheo ở tư thế nằm sử dụng khăn hoặc tay ôm lấy đùi. Đây là một động tác giữ thả lỏng an toàn sau khi tập luyện phần thân dưới.', execution_steps_vi = 'Nằm ngửa với cả hai đầu gối co lại.
Kéo một đầu gối về phía ngực và vòng khăn quanh đùi hoặc giữ phía sau đầu gối.
Từ từ duỗi thẳng chân hướng lên trần nhà cho đến khi bạn cảm thấy cơ gân kheo được kéo giãn nhẹ nhàng.
Giữ tư thế trong khi giữ chân kia thả lỏng trên sàn và phần lưng dưới phẳng.' WHERE id = 5228 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Squat Hold (Giữ tư thế ngồi xổm không ghế)', instructions_vi = 'Một bài tập giữ tư thế tĩnh ở vị trí thấp nhất của động tác squat bằng trọng lượng cơ thể. Bài tập này giúp xây dựng sức bền cho đôi chân và tạo sự thoải mái ở biên độ chuyển động sâu, hỗ trợ cho mọi kỹ năng thân dưới.', execution_steps_vi = 'Đứng với hai chân rộng bằng vai và hạ người xuống tư thế squat hoàn toàn.
Để hông hạ thấp nhất có thể trong khi vẫn giữ gót chân chạm sàn.
Giữ tư thế ở vị trí thấp nhất với ngực hướng lên và hai tay chắp trước ngực.
Đứng thẳng người lên khi kết thúc thời gian giữ, tránh việc thả lỏng đột ngột.' WHERE id = 5229 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Wall Hollow Hold', instructions_vi = 'Một bài tập giữ tư thế hollow-body với phần lưng dưới ép sát vào tường để tạo phản hồi cảm giác. Bài tập này xây dựng mô hình gồng cơ cần thiết cho tất cả các kỹ năng cơ lõi sau này.', execution_steps_vi = 'Nằm ngửa hướng lưng vào tường, gót chân và lưng dưới chạm tường.
Nhấc xương bả vai và chân lên khỏi sàn một chút.
Ép chặt lưng dưới vào tường và giữ cho phần xương sườn không bị đẩy lên.
Giữ tư thế với hai tay đặt dọc theo thân người hoặc đưa qua đầu nếu bạn vẫn giữ được lưng phẳng.' WHERE id = 5230 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Standing Hamstring Sweep & Reach', instructions_vi = 'Một bài khởi động động tác quét chân thẳng về phía trước kết hợp với vươn tay chạm mũi chân. Bài tập này chuẩn bị cho cơ gân kheo sẵn sàng cho việc chạy hoặc nhảy mà không cần giữ tư thế tĩnh.', execution_steps_vi = 'Đứng thẳng và bước một gót chân về phía trước với mũi chân hướng lên.
Gập người tại hông và vươn cả hai tay về phía bàn chân trước.
Quét hai tay ra sau khi chân trước thu về, giống như một con lắc.
Đổi chân luân phiên cho mỗi hiệp và giữ chuyển động mượt mà thay vì giật cục.' WHERE id = 5231 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Burpee Broad Jump Combo', instructions_vi = 'Một tổ hợp rèn luyện thể chất toàn thân kết hợp giữa Burpee và nhảy xa về phía trước. Bài tập này có cường độ cao, nhanh và đòi hỏi khả năng kiểm soát khi tiếp đất tốt.', execution_steps_vi = 'Thực hiện tư thế Burpee, ngực chạm sàn và hai chân duỗi ra sau.
Bật người đứng dậy nhanh chóng.
Ngay lập tức nhảy xa về phía trước hết mức có thể, tiếp đất với đầu gối hơi khuỵu.
Quay người lại và lặp lại, giảm chấn cho mỗi lần tiếp đất thông qua hông và đầu gối.' WHERE id = 5232 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Tabletop Reverse Plank Hold', instructions_vi = 'Một bài tập giữ tư thế từ ngồi đến hình bàn với tay đặt sau lưng và hông nâng lên. Động tác này giúp mở phần trước của cơ thể và kích hoạt cơ mông cùng cơ gân kheo theo dạng đẳng trường.', execution_steps_vi = 'Ngồi với đầu gối gập, bàn chân đặt phẳng trên sàn và tay đặt sau hông với các ngón tay hướng về phía trước.
Ấn mạnh lòng bàn tay và bàn chân xuống sàn để nâng hông lên cao bằng vai.
Sết chặt cơ mông và giữ ngực mở.
Giữ nguyên tư thế với cổ thư giãn và hông được nâng cao.' WHERE id = 5233 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Standing Side Bend Hold', instructions_vi = 'Một động tác vươn người sang một bên và giữ ở biên độ cuối với một tay vơ lên cao qua đầu. Động tác này giúp kéo giãn phần thân bên và duy trì sự linh hoạt cho cột sống giữa các ngày tập luyện.', execution_steps_vi = 'Đứng thẳng với một tay giơ lên cao qua đầu.
Vươn người sang phía đối diện và giữ hình dáng cong như lưỡi liềm.
Giữ hông thẳng cố định thay vì đẩy hông sang hai bên.
Giữ tư thế, hít thở đều và đổi bên.' WHERE id = 5234 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Crab Reach Hold', instructions_vi = 'Một tư thế cua (crab) được giữ với một tay với qua đầu. Động tác này giúp mở rộng ngực và thử thách sức bền của cơ mông cùng vai cùng một lúc.', execution_steps_vi = 'Ngồi với tay đặt sau lưng, đầu gối gập và bàn chân đặt phẳng trên sàn.
Nâng hông lên vào tư thế cua.
Vươn một tay qua đầu trong khi vẫn giữ hông ở mức cao.
Giữ tư thế, hạ tay về vị trí cũ và đổi bên.' WHERE id = 5235 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Side Plank Thread the Needle', instructions_vi = 'Một biến thể plank nghiêng luồn tay phía trên xuống dưới cơ thể rồi mở rộng tay hướng lên trần nhà. Động tác này kết hợp việc tập cơ lõi theo phương ngang với việc xoay cột sống ngực.', execution_steps_vi = 'Vào tư thế plank nghiêng trên cẳng tay với khuỷu tay đặt dưới vai và hai bàn chân chồng lên nhau.
Nâng hông lên thành tư thế plank nghiêng.
Luồn cánh tay phía trên xuống dưới cơ thể và xoay ngực hướng xuống dưới.
Mở tay trở lại hướng lên trần nhà và lặp lại trước khi đổi bên.' WHERE id = 5236 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Negative Pull-up (Eccentric)', instructions_vi = 'Một bài kéo xà được điều chỉnh về pha hạ người: bạn bắt đầu ở điểm cao nhất và hạ xuống chậm nhất có thể. Bài tập này xây dựng sức mạnh kéo cho lần lặp hoàn chỉnh đầu tiên của bạn mà không cần dùng dây kháng lực.', execution_steps_vi = 'Nhảy hoặc bước lên sao cho cằm vượt qua thanh xà với khuỷu tay gập.
Giữ ở đỉnh trong khoảnh khắc với xương bả vai được kéo xuống.
Hạ người xuống trong từ ba đến năm giây cho đến khi tay thẳng.
Bước xuống, nghỉ ngơi ngắn và lặp lại trong khi việc hạ người vẫn được kiểm soát.' WHERE id = 5237 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Typewriter Pull-up', instructions_vi = 'Một bài kéo xà dừng lại ở đỉnh và dịch chuyển qua lại dọc theo thanh xà giống như máy đánh chữ. Bài tập này xây dựng khả năng kiểm soát kéo đơn phương ở điểm khó nhất của biên độ chuyển động.', execution_steps_vi = 'Kéo người lên cho đến khi cằm vượt qua thanh xà.
Dịch ngực về phía một bên tay trong khi tay kia duỗi thẳng.
Trở về giữa và dịch sang phía bên kia.
Hạ người xuống tư thế treo hoàn toàn sau cả hai lần dịch chuyển.' WHERE id = 5238 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Archer Chin-up', instructions_vi = 'Một bài kéo xà nắm ngửa trong đó một tay gập lại trong khi tay kia duỗi thẳng sang một bên. Tay gập làm phần lớn công việc, làm lộ rõ các khoảng trống về sức mạnh giữa hai bên cơ thể.', execution_steps_vi = 'Treo người với tay nắm ngửa rộng hơn vai một chút.
Kéo về phía một bên tay trong khi tay kia duỗi thẳng.
Giữ ngực nâng lên và vai của tay duỗi thẳng được kích hoạt.
Hạ người xuống hoàn toàn và đổi tay làm việc.' WHERE id = 5239 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Mixed-Grip Pull-up', instructions_vi = 'Một bài kéo xà với một lòng bàn tay hướng về phía bạn và tay kia hướng ra xa. Bài tập này phân bổ tải trọng giữa chin-up tập trung vào cơ bắp tay trước và pull-up tập trung vào cơ lats.', execution_steps_vi = 'Nắm thanh xà bằng tay trái nắm sấp và tay phải nắm ngửa.
Treo người với vai hoạt động, không bị nhún hoàn toàn lên sát tai.
Kéo ngực về phía thanh xà trong khi giữ khuỷu tay hướng xuống dưới.
Hạ người xuống hoàn toàn, sau đó đổi tay cho hiệp tiếp theo.' WHERE id = 5240 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Straight Bar Dip', instructions_vi = 'Động tác chống xà thực hiện trên một thanh xà thẳng thay vì xà kép, đòi hỏi sự ổn định vai cao hơn và người ngả về phía trước một chút.', execution_steps_vi = 'Nắm lấy một thanh xà thẳng với khoảng cách hai tay rộng bằng vai và đẩy lên tư thế cao nhất.
Ngả thân người về phía trước một chút khi bạn hạ xuống cho đến khi khuỷu tay vượt quá góc chín mươi độ.
Giữ thanh xà sát cơ thể và hạ vai xuống xa tai.
Đẩy người trở lại tư thế duỗi thẳng tay mà không nhún người lấy đà.' WHERE id = 5241 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dip Bar Support Swing', instructions_vi = 'Tư thế giữ người nhẹ nhàng trên xà kép kết hợp vung chân nhỏ có kiểm soát. Động tác này rèn luyện khả năng hạ xương bả vai và kiểm soát cơ thể trước khi tập chống xà.', execution_steps_vi = 'Đẩy người lên xà với tay duỗi thẳng khóa khớp và vai hạ xuống xa tai.
Thả lỏng chân thẳng và nhẹ nhàng vung chân ra trước và ra sau.
Giữ thân người cố định trong khi chân di chuyển.
Giữ tư thế chống trong thời gian quy định ở cuối cú vung chân.' WHERE id = 5242 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Neutral-Grip Pull-up', instructions_vi = 'Động tác kéo xà với lòng bàn tay hướng vào nhau trên một cặp thanh song song. Kiểu cầm tay trung tính thường là tư thế kéo thân thiện nhất với vai.', execution_steps_vi = 'Nắm lấy hai thanh xà với lòng bàn tay hướng vào nhau và treo người với xương bả vai hoạt động.
Kéo ngực về phía các thanh xà trong khi giữ khuỷu tay sát thân người.
Dừng lại khi ngực chạm đến độ cao của tay.
Hạ xuống tư thế treo người hoàn toàn trong tầm kiểm soát.' WHERE id = 5243 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Parallel Bar Hang Hold', instructions_vi = 'Tư thế treo người thụ động trên một cặp thanh song song theo kiểu giữ trong hai phút với kiểu cầm tay trung tính. Động tác này giúp giải nén khớp vai và xây dựng sức bền lực bóp tay.', execution_steps_vi = 'Nắm lấy cả hai thanh xà với lòng bàn tay hướng vào nhau và nhấc chân rời khỏi mặt đất.
Thả lỏng vai vào tư thế treo người dài trong khi giữ lồng ngực hướng xuống.
Giữ chân đứng yên và tay nắm chắc nhưng không đến mức trắng đốt ngón tay.
Giữ trong thời gian quy định và bước xuống cẩn thận.' WHERE id = 5244 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Feet-Elevated Parallel Bar Row', instructions_vi = 'Động tác kéo người ngược với chân đặt lên bục và tay nắm xà kép, sao cho cơ thể gần như nằm ngang. Bài tập này xây dựng sức mạnh phần giữa lưng hỗ trợ cho động tác kéo xà.', execution_steps_vi = 'Đặt thanh xà ở độ tuổi ngang hông và gác gót chân lên bục.
Treo người bên dưới với kiểu cầm tay trung tính và cơ thể thẳng hàng.
Kéo ngực chạm xà, siết chặt xương bả vai.
Hạ người xuống đến khi tay thẳng mà không làm võng hông.' WHERE id = 5245 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Parallel Bar Skin the Cat', instructions_vi = 'Động tác treo người gập gối ngược có kiểm soát trên xà kép, trong đó chân luồn qua tay. Bài tập này phát triển khả năng duỗi vai và tính linh hoạt cần thiết cho các động tác lever.', execution_steps_vi = 'Treo người trên xà và co gối sát ngực.
Nâng hông và luồn chân qua tay để vào tư thế gập người ngược.
Từ từ hạ thấp xuống tư thế German hang hết mức có thể.
Đảo ngược quỹ đạo chuyển động để trở về tư thế treo người ban đầu.' WHERE id = 5246 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Ring Push-up', instructions_vi = 'Động tác chống đẩy với hai tay đặt trên vòng thể dục không ổn định, buộc các cơ ổn định vai phải hoạt động trong suốt mỗi lần lặp.', execution_steps_vi = 'Chỉnh vòng ở vị trí thấp và nắm lấy chúng với lòng bàn tay hướng vào nhau hoặc xo ra ngoài.
Bắt đầu ở tư thế plank với vòng nằm ngay dưới vai.
Hạ ngực xuống giữa hai vòng với khuỷu tay ép sát ra sau.
Đẩy người lên trong khi giữ vòng ổn định.' WHERE id = 5248 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Ring Pull-up', instructions_vi = 'Động tác kéo xà trên vòng thể dục, cho phép vòng xoay tự do và đòi hỏi sự ổn định vai cao hơn so với thanh xà cố định. Kiểu cầm tay trung tính thường ít gây áp lực cho khuỷu tay hơn.', execution_steps_vi = 'Treo người trên vòng với kiểu cầm tay trung tính và xương bả vai kích hoạt.
Kéo vòng về phía ngực đồng thời giữ chúng sát cơ thể.
Dừng lại ở đỉnh động tác mà không để hai vòng trôi dạt ra xa nhau.
Hạ xuống tư thế treo người hoàn toàn trong tầm kiểm soát.' WHERE id = 5249 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Ring Turn-Out Support Hold', instructions_vi = 'Một bài giữ tư thế chống trên vòng体操 với hai tay thẳng và vòng xoay hướng ra ngoài. Bài tập này xây dựng sự ổn định cho khớp vai mà mọi kỹ năng trên vòng đều phụ thuộc vào.', execution_steps_vi = 'Press up on the rings with the arms straight and the shoulders down.
Turn the rings outward so the palms face forward.
Squeeze the glutes and keep the ribs down.
Hold, then turn the rings back before lowering.' WHERE id = 5250 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Ring Face Pull Isometric Hold', instructions_vi = 'Bài tập kéo mặt trên vòng体操 được giữ ở biên độ cuối với hai tay dang rộng và lòng bàn tay ngửa lên. Nó xây dựng sức bền cho các cơ xoay ngoài giúp bảo vệ khớp vai.', execution_steps_vi = 'Hold the rings at eye height with the arms straight.
Pull the rings toward the forehead and spread the hands apart.
Hold with the shoulder blades squeezed and the palms turning toward the ceiling.
Return slowly after the hold.' WHERE id = 5251 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Ring Hamstring Curl', instructions_vi = 'Bài tập cầu mông kết hợp cuộn chân với gót chân đặt trong vòng体操 trên bề mặt nhẵn. Đây là bài tập tăng cường sức mạnh cơ gân kheo thân thiện với khớp và cũng rèn luyện cơ mông.', execution_steps_vi = 'Lie on your back with the heels in the rings and the arms by your sides.
Bridge the hips up with the feet under the knees.
Slide the heels away while the hips stay lifted.
Pull the heels back toward the glutes and lower the hips.' WHERE id = 5252 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Banded Upright Row', instructions_vi = 'Bài tập kéo thẳng đứng với dây kháng lực dưới bàn chân, kéo tay lên ngực với khuỷu tay giữ cao. Bài tập này rèn luyện cơ vai giữa và phần lưng trên.', execution_steps_vi = 'Stand on the middle of the band with both feet and hold the ends in front of the thighs.
Pull the hands up along the body toward the chest.
Keep the elbows above the wrists and the shoulders relaxed.
Lower slowly without letting the band snap back.' WHERE id = 5253 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Banded Lateral Walk', instructions_vi = 'Động tác bước ngang với dây kháng lực vòng qua đầu gối hoặc cổ chân. Bài tập này nhắm vào các cơ dạng hông có nhiệm vụ ổn định đầu gối.', execution_steps_vi = 'Vòng dây kháng lực ngay phía trên đầu gối và đứng ở tư thế ngồi xổm một phần tư.
Bước sang ngang một cách có kiểm soát, giữ cho dây luôn căng.
Bước chân còn lại theo sau mà không để đầu gối chụm vào nhau.
Tiếp tục di chuyển theo khoảng cách đã định cho mỗi hướng.' WHERE id = 5254 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Banded Pallof Press', instructions_vi = 'Bài tập đẩy chống xoay với dây kháng lực được cố định ở ngang ngực về một bên. Bạn đẩy tay thẳng ra phía trước trong khi chống lại lực kéo của dây.', execution_steps_vi = 'Đứng quay ngang với điểm cố định, dây ở độ cao ngang ngực và hai tay đặt trước xương ức.
Đẩy thẳng hai tay ra phía trước ngực.
Giữ tư thế trong một nhịp mà không để phần thân trên xoay về phía điểm cố định.
Đưa tay trở lại ngực và lặp lại, sau đó đổi bên.' WHERE id = 5255 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Banded Hamstring Curl', instructions_vi = 'Động tác cuốn chân ở tư thế nằm sấp với dây kháng lực được cố định phía trước. Bài tập này cô lập cơ gân kheo mà không gây áp lực lên cột sống.', execution_steps_vi = 'Nằm sấp với dây vòng qua một bên cổ chân và được cố định ở vị trí thấp phía trước.
Giữ cho hông áp chặt xuống sàn.
Cuốn gót chân về phía cơ mông chống lại lực của dây.
Hạ xuống chậm rãi và hoàn thành tất cả số lần lặp trước khi đổi chân.' WHERE id = 5256 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dumbbell Single-Leg Deadlift', instructions_vi = 'Động tác gập hông một chân với một tạ đơn cầm ở tay đối diện. Bài tập này tác động lên cơ gân kheo qua một biên độ chuyển động lớn đồng thời đòi hỏi sự ổn định của hông.', execution_steps_vi = 'Đứng trên chân phải và cầm một tạ đơn ở tay trái.
Gập người về phía trước đồng thời duỗi thẳng chân trái ra sau, giữ cho hông cân đối.
Lower the dumbbell toward the floor with a flat back.
Trở về tư thế đứng thẳng và hoàn thành tất cả số lần lặp trước khi đổi bên.' WHERE id = 5257 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dumbbell Reverse Fly Isometric Hold', instructions_vi = 'Bài tập bay ngược với tạ đơn nhẹ, giữ ở độ cao ngang vai tại điểm cao nhất của biên độ chuyển động. Việc giữ tư thế này giúp xây dựng sức bền cho cơ vai sau và phần lưng giữa.', execution_steps_vi = 'Gập người về phía trước với lưng thẳng và hai tay cầm tạ đơn buông thõng.
Nâng hai tay sang ngang đến độ cao ngang vai với khuỷu tay hơi gập.
Giữ ở vị trí cao nhất mà không để tạ rơi xuống hoặc thân người nâng lên.
Hạ tạ xuống chậm rãi sau khi giữ và trở về tư thế gập người ban đầu.' WHERE id = 5258 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dumbbell Push Press', instructions_vi = 'Động tác đẩy tạ qua đầu kết hợp với lực đẩy từ chân thông qua một cú squat một phần tư. Đôi chân giúp hỗ trợ đẩy tạ nặng hơn và tăng cường yếu tố thể lực.', execution_steps_vi = 'Giữ tạ đơn ở ngang vai với khuỷu tay hơi hướng về phía trước.
Thực hiện hạ thấp trọng tâm vài centimet bằng cách gập đầu gối và hông.
Sử dụng lực đẩy từ chân để đẩy tạ qua đầu trong một chuyển động dứt khoát.
Hạ tạ về ngang vai và ổn định tư thế trước khi thực hiện lần lặp tiếp theo.' WHERE id = 5259 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dumbbell Farmer Carry Hold', instructions_vi = 'Bài tập giữ tạ ở tư thế đứng với mỗi tay cầm một quả tạ đơn. Bài tập này giúp xây dựng sức bền lực nắm và kiểm soát tư thế, đồng thời làm tăng nhịp tim một cách nhẹ nhàng.', execution_steps_vi = 'Đứng thẳng với mỗi tay cầm một quả tạ đơn đặt dọc theo cơ thể.
Hạ vai xuống và đẩy về phía sau, giữ khung sườn thẳng hàng với hông.
Đi bộ chậm tại chỗ hoặc giữ nguyên tư thế trong thời gian quy định.
Đặt tạ xuống bằng cách gập hông, không được cong lưng.' WHERE id = 5260 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Dumbbell Renegade Row', instructions_vi = 'Tư thế plank trên tạ đơn kết hợp với động tác chèo tạ luân phiên. Bài tập này kết hợp việc tập luyện cơ lõi chống xoay với động tác kéo một tay, đòi hỏi sự kiểm soát hông rất cao.', execution_steps_vi = 'Thiết lập tư thế plank với mỗi tay đặt trên một quả tạ đơn và hai chân mở rộng.
Chèo một quả tạ lên phía hông trong khi giữ cho hông cân bằng.
Hạ tạ xuống và thực hiện chèo với bên còn lại.
Giữ cơ lõi gồng chặt trong suốt mỗi lần lặp.' WHERE id = 5261 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Kéo tạ đơn một tay trên ghế', instructions_vi = 'Bài tập kéo tạ một tay tựa trên ghế, giúp bạn kéo mức tạ nặng với cột sống ổn định và phạm vi chuyển động lớn.', execution_steps_vi = 'Đặt một đầu gối và một tay lên ghế, chân còn lại đặt trên sàn.
Cầm tạ đơn với cánh tay thả thẳng xuống.
Kéo tạ đơn về phía hông, giữ khuỷu tay áp sát người.
Hạ tạ xuống hoàn toàn và hoàn thành đủ số lần lặp trước khi đổi bên.' WHERE id = 5262 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Bước lên ghế', instructions_vi = 'Động tác bước lên ghế hoặc ghế tựa chắc chắn, phát lực bằng một chân. Bài tập giúp phát triển sức mạnh đơn chân và độ ổn định của hông khi đi cầu thang và chạy bộ.', execution_steps_vi = 'Đặt toàn bộ một bàn chân lên ghế với đầu gối nằm ngay phía trên cổ chân.
Đạp mạnh qua bàn chân đó để đứng thẳng trên ghế.
Chậm rãi bước xuống với chính chân đó dẫn đầu.
Hoàn thành tất cả số lần lặp rồi đổi bên.' WHERE id = 5263 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Đẩy tạ đơn ghế dốc lên', instructions_vi = 'Động tác đẩy tạ đơn trên ghế dốc lên tập trung vào ngực trên và vai trước. Bài tập này bù đắp khoảng trống mà bài đẩy ngực bằng để lại.', execution_steps_vi = 'Điều chỉnh ghế dốc khoảng 30 độ và nằm tựa lưng với tạ đơn ở ngang ngực.
Đẩy tạ lên và hơi chếch về phía sau trên xương đòn.
Hạ tạ chậm rãi cho đến khi cảm thấy ngực được căng dãn.
Giữ hai xương bả vai khép lại trong suốt quá trình thực hiện.' WHERE id = 5264 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Giữ tư thế Hip Thrust trên ghế', instructions_vi = 'Động tác hip thrust giữ ở đỉnh với cơ mông siết chặt hoàn toàn và lưng tựa trên ghế. Việc giữ tư thế giúp xây dựng sức bền cơ mông, hỗ trợ hiệu quả cho việc chạy bộ và nâng tạ.', execution_steps_vi = 'Ngồi tựa lưng trên vào ghế và đặt bàn chân phẳng trên sàn ngay dưới đầu gối.
Đẩy hông lên cho đến khi thân người song song với đùi.
Giữ ở vị trí cao nhất với cơ mông siết chặt và xương sườn hạ xuống.
Hạ người xuống từ từ sau khi giữ xong thay vì thả rơi tự do.' WHERE id = 5265 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Cossack Squat Hold', instructions_vi = 'Điểm thấp nhất của động tác ngồi xổm một bên sâu, giữ trên một chân trong khi chân kia duỗi thẳng với các ngón chân hướng lên. Đây là một bài tập tuyệt vời để phát triển cơ khép và tăng độ linh hoạt của hông.', execution_steps_vi = 'Đứng dang rộng chân và chuyển trọng lượng sang chân phải, khuỵu xuống thật sâu.
Duỗi thẳng chân trái với các ngón chân hướng lên trên.
Giữ ở tư thế thấp nhất với ngực ngẩng cao và gót chân phải chạm đất.
Đẩy người trở lại vị trí trung tâm sau khi giữ và đổi bên.' WHERE id = 5266 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Single-Leg Romanian Deadlift Reach', instructions_vi = 'Động tác gập người một chân với tay với xuống sàn. Bài tập này rèn luyện khả năng thăng bằng, kiểm soát cơ gân kheo và sự ổn định của hông cùng một lúc.', execution_steps_vi = 'Đứng trên một chân với đầu gối hơi chùng.
Gập người về phía trước và đưa cả hai tay với xuống sàn trong khi chân không trụ duỗi thẳng ra phía sau.
Giữ hông cân bằng và lưng phẳng.
Trở về tư thế đứng và hoàn thành tất cả số lần lặp trước khi đổi bên.' WHERE id = 5267 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Lateral Bear Crawl', instructions_vi = 'Động tác bò kiểu gấu di chuyển sang ngang thay vì tiến về phía trước. Kiểu di chuyển ngang này thách thức cơ hông và cơ vai theo cách mà việc bò tiến về phía trước không làm được.', execution_steps_vi = 'Bắt đầu ở tư thế bò với đầu gối nhấc nhẹ khỏi mặt sàn.
Di chuyển tay phải và bàn chân phải sang ngang cùng một lúc.
Tiếp theo với tay trái và bàn chân trái, giữ hông ở mức thấp.
Bò theo một hướng trong suốt hiệp tập, sau đó đảo ngược lại.' WHERE id = 5268 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Half-Kneeling Hip Flexor Stretch', instructions_vi = 'Động tác giãn cơ quỳ gối nhẹ nhàng giúp kéo dài cơ gập hông của chân phía sau. Đây là bài tập bù đắp hàng ngày rất tốt cho việc ngồi lâu.', execution_steps_vi = 'Quỳ một gối với bàn chân còn lại đặt phía trước và cả hai đầu gối gập một góc chín mươi độ.
Cuộn xương chậu về phía trước và siết chặt cơ mông của chân sau.
Đẩy hông về phía trước một chút cho đến khi bạn cảm thấy phần trước của hông chân sau được kéo giãn.
Giữ tư thế và hít thở đều, sau đó đổi bên.' WHERE id = 5270 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Shoulder Stand Hold (có hỗ trợ)', instructions_vi = 'Tư thế giữ thăng bằng đảo ngược với trọng lượng cơ thể dồn lên phần lưng trên và hai tay đỡ lấy phần lưng dưới. Đây là một bài tập đảo ngược nhẹ nhàng giúp kéo giãn cơ vai.', execution_steps_vi = 'Nằm ngửa và đưa hai đầu gối về phía ngực.
Cuộn hông lên cao và đặt hai tay vào phần lưng dưới.
Nâng hai chân hướng lên trần nhà và xếp chồng hông thẳng hàng với vai.
Giữ tư thế với cổ thả lỏng rồi hạ xuống từ từ.' WHERE id = 5271 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Half-Split Hold', instructions_vi = 'Bài tập kéo giãn cơ gân kheo ở tư thế quỳ với chân trước duỗi thẳng và gót chân chạm sàn. Bài tập này tác động vào cơ gân kheo của chân trước trong khi hông sau vẫn giữ ở trạng thái duỗi.', execution_steps_vi = 'Quỳ với một chân đưa về phía trước và gót chân đặt trên sàn.
Giữ đầu gối chân sau nằm dưới hông và giữ hông cân bằng.
Gập người về phía trước qua chân duỗi thẳng với cột sống giữ thẳng.
Giữ tư thế, hít thở đều, sau đó đổi bên.' WHERE id = 5272 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Seated Spinal Wave', instructions_vi = 'Bài tập vận động cột sống ở tư thế ngồi, thực hiện cuộn cột sống từ xương cụt lên đến cổ và ngược lại. Bài tập giúp khôi phục khả năng chuyển động từng đốt sống sau thời gian dài ngồi làm việc.', execution_steps_vi = 'Ngồi xếp bằng với hai tay đặt trên đầu gối.
Thở ra và cuộn tròn cột sống từng đốt một, thu cằm lại cuối cùng.
Hít vào và làm ngược lại, xếp chồng cột sống từ xương chậu lên trên.
Tiếp tục thực hiện chậm rãi trong suốt hiệp tập.' WHERE id = 5273 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Butt Kick Run in Place', instructions_vi = 'Bài tập chạy tại chỗ nhẹ nhàng với gót chân hướng về phía cơ mông. Bài tập này giúp làm nóng cơ gân kheo và cơ bắp chân, là một lựa chọn cardio kỹ thuật thấp.', execution_steps_vi = 'Đứng thẳng với hai tay gập lại và cơ lõi gồng nhẹ.
Chạy tại chỗ và đá một gót chân về phía cơ mông.
Luân phiên nhanh chóng nhưng giữ cho bước tiếp đất thật êm.
Giữ ngực hướng lên và vai thả lỏng.' WHERE id = 5275 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Standing Toe Touch to Overhead Reach', instructions_vi = 'Một động tác uyển chuyển kết hợp giữa gập người chạm ngón chân và với tay qua đầu. Nó giúp giải phóng toàn bộ chuỗi cơ phía sau trước khi tập luyện.', execution_steps_vi = 'Đứng với hai chân rộng bằng hông và hai tay giơ qua đầu.
Gập người từ hông và với tay về phía các ngón chân, gập đầu gối nếu cần thiết.
Cuộn người lên từng đốt sống một và với tay qua đầu lần nữa.
Lặp lại chậm rãi và giữ cho chuyển động liên tục.' WHERE id = 5276 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Broad Jump', instructions_vi = 'Một cú bật nhảy ngang bằng hai chân để lấy khoảng cách. Nó rèn luyện sức mạnh bộc phát theo chiều ngang và chuỗi chuyển động từ gập hông đến duỗi hông.', execution_steps_vi = 'Đứng với hai chân rộng bằng vai và vung tay ra sau khi gập hông.
Vung tay về phía trước và bật nhảy xa nhất có thể.
Tiếp đất bằng cả hai chân với đầu gối gập và ngực ngẩng cao.
Bước về vị trí xuất phát, ổn định lại tư thế và lặp lại.' WHERE id = 5278 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Single-Leg Wall Sit Hold', instructions_vi = 'Tư thế dựa lưng vào tường trên một chân với chân còn lại nhấc lên. Nó làm tăng gấp đôi tải trọng lên cơ đùi trước đang hoạt động và thử thách sự ổn định của hông khi mỏi.', execution_steps_vi = 'Trượt xuống tường cho đến khi đầu gối chân trụ tạo thành góc chín mươi độ.
Nhấc bàn chân kia cách sàn vài cm.
Giữ lưng phẳng và đầu gối chân trụ nằm ngay trên cổ chân.
Giữ tư thế, sau đó hạ chân xuống và đổi bên.' WHERE id = 5279 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Seated Pike Compression Hold', instructions_vi = 'Tư thế giữ mình ở tư thế gập duỗi chân ngồi với hai chân nhấc lên và tay với về phía ngón chân. Nó xây dựng khả năng ép cơ chủ động cần thiết cho các động tác L-sit và V-sit.', execution_steps_vi = 'Ngồi với hai chân duỗi thẳng phía trước.
Nhấc cả hai gót chân khỏi sàn trong khi giữ ngực ngẩng cao.
Đưa tay với về phía các ngón chân và kéo chân lại gần hơn.
Giữ tư thế trong khi ấn đùi xuống.' WHERE id = 5281 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Plyo Lunge', instructions_vi = 'Một bài tập bước kiễng bật nhảy liên tục với ít thời gian dừng hơn so với bài split squat jump. Động tác này giúp duy trì nhịp tim cao và xây dựng sức mạnh bùng nổ cho chân.', execution_steps_vi = 'Bắt đầu ở tư thế bước kiễng với đầu gối trước gập lại.
Bật nhảy và đổi chân, tiếp đất ở tư thế bước kiễng ngược lại.
Giữ thân người thẳng đứng và tiếp đất nhẹ nhàng.
Tiếp tục thực hiện nhịp nhàng theo số lần quy định.' WHERE id = 5282 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
UPDATE exercises SET name_vi = 'Clap Push-up', instructions_vi = 'Một bài chống đẩy bùng nổ trong đó tay rời khỏi sàn và vỗ vào nhau. Bài tập này phát triển sức mạnh phần thân trên và đòi hỏi nền tảng chống đẩy vững chắc.', execution_steps_vi = 'Bắt đầu ở tư thế plank cao với hai tay đặt dưới vai.
Hạ người xuống thành động tác chống đẩy và đẩy lên thật bùng nổ.
Vỗ hai tay vào nhau ở điểm cao nhất của cú bật.
Tiếp đất với khuỷu tay hơi chùng và ổn định lại trước lần lặp tiếp theo.' WHERE id = 5283 AND (name_vi IS NULL OR name_vi = '' OR instructions_vi IS NULL OR instructions_vi = '' OR execution_steps_vi IS NULL OR execution_steps_vi = '');
