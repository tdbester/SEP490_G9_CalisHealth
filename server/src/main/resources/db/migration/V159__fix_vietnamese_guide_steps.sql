-- V159: Sua huong dan tieng Viet cua thu vien bai tap.
--
-- HAI LOI DUOC SUA:
--  1. Bai co execution_steps_vi nhung bi GOP nhieu buoc thanh 1 doan
--     (EN 4 buoc, VI 1 dong) -> tach lai dung so buoc theo ban tieng Anh.
--     Noi dung chu giu nguyen ban dich da co, chi chen lai ngat dong.
--  2. Bai chua co ban dich VI -> bo sung execution_steps_vi + name_vi.
--
-- Khong dung toi cot tieng Anh (nguon su that).
-- Loai tru EX_5719..EX_5736: du lieu rac "__MEDIA_TMP_*" (huong dan chi la "tmp"),
-- can don o mot migration rieng chu khong dich.
--
-- Rollback:
--   * Phan tach dong: khoi phuc chuoi 1 dong cu (xem file backup truoc khi chay)
--     hoac UPDATE ... SET execution_steps_vi = REPLACE(execution_steps_vi, '\n', ' ')
--   * Phan bo sung: UPDATE exercises SET execution_steps_vi = NULL, name_vi = NULL
--     WHERE code IN ('CU_316','MEM_051',...);
--
-- ===========================================================================
-- 1) TACH LAI CAC BUOC CHO BAI DA CO BAN DICH
-- ===========================================================================

-- EX_243
UPDATE exercises SET execution_steps_vi = 'Đặt hai tay rộng hơn vai rõ rệt trên sàn, cổ tay thẳng hàng với khuỷu tay và các ngón xòe ra cho vững.
Duỗi chân ra sau, siết cơ lõi và mông, giữ thân thẳng từ đầu đến gót.
Gập khuỷu tay hạ ngực xuống gần sàn, giữ chuyển động có kiểm soát và tránh mở khuỷu quá rộng ra ngoài.
Ấn đều qua lòng bàn tay để trở về vị trí đầu, giữ thân ổn định và nhịp độ đều.' WHERE code = 'EX_243';
-- EX_244
UPDATE exercises SET execution_steps_vi = 'Vào tư thế plank cao hoặc chống đẩy quỳ gối, hai tay dưới vai, tay thẳng, cơ lõi siết, thân thẳng một đường.
Giữ khuỷu tay khóa, nhẹ nhàng để ngực hạ xuống một chút khi hai xương bả vai ép lại gần nhau.
Ấn sàn ra để hai xương bả vai tách ra, nâng lưng trên lên một chút mà không gập khuỷu tay, không nhún vai.
Trở về vị trí đầu có kiểm soát, giữ cổ trung tính và thở đều.' WHERE code = 'EX_244';
-- EX_246
UPDATE exercises SET execution_steps_vi = 'Đứng thẳng, hai chân rộng bằng hông, thả lỏng vai và giữ cổ dài, không nhún vai.
Bắt đầu xoay tay vòng nhỏ về phía trước, tăng dần biên độ trong giới hạn thoải mái, không đau.
Đổi chiều xoay ra sau, giữ chuyển động mượt và có kiểm soát.
Thêm xoay vai nhẹ, với tay chéo người hoặc với lên cao tùy sức, chuyển động liên tục và không ép vai.' WHERE code = 'EX_246';
-- EX_248
UPDATE exercises SET execution_steps_vi = 'Nắm xà chắc chắn rộng hơn vai một chút, lòng bàn tay hướng ra trước, ngón cái quấn quanh xà.
Treo người với tay thẳng, cơ lõi siết nhẹ, vai chủ động thay vì thả lỏng hoàn toàn.
Không gập khuỷu tay, kéo xương bả vai xuống và ép lại như thể đưa chúng về túi quần sau.
Hạ xương bả vai có kiểm soát về vị trí đầu, giữ thân ổn định và thở đều.' WHERE code = 'EX_248';
-- EX_251
UPDATE exercises SET execution_steps_vi = 'Nắm xà rộng khoảng bằng vai, lòng bàn tay hướng về phía thân, ngón cái quấn quanh xà.
Treo người với tay gần thẳng, cơ lõi siết nhẹ, vai gồng chứ không thả lỏng hoàn toàn.
Kéo ngực về phía xà bằng cách đưa khuỷu tay xuống và ra sau, giữ thân có kiểm soát, tránh đung đưa quá nhiều.
Hạ người có kiểm soát tới khi tay gần thẳng, giữ vai gồng và thở đều.' WHERE code = 'EX_251';
-- EX_252
UPDATE exercises SET execution_steps_vi = 'Nằm sấp trên thảm, chân duỗi, tay với ra trước, trán thả lỏng về phía sàn.
Siết nhẹ cơ lõi và giữ cổ trung tính bằng cách nhìn xuống thay vì ngẩng đầu cao.
Nâng ngực, tay và chân chỉ cao khỏi sàn một khoảng nhỏ, giữ chuyển động mượt và có kiểm soát.
Giữ tư thế theo thời gian quy định trong khi thở đều, rồi hạ xuống có kiểm soát và nghỉ trước khi lặp lại.' WHERE code = 'EX_252';
-- EX_253
UPDATE exercises SET execution_steps_vi = 'Đứng quay lưng về một chiếc hộp hoặc ghế chắc chắn, hai chân rộng bằng hông, mũi chân hơi chếch ra ngoài.
Siết cơ lõi, giữ ngực cao, đưa hông ra sau và xuống như thể ngồi lên mặt hộp.
Hạ xuống có kiểm soát tới khi hông chạm nhẹ hoặc tới mặt hộp, giữ gối thẳng hướng với mũi chân.
Đạp qua giữa bàn chân và gót để đứng lên, giữ thân ổn định và nhịp độ đều.' WHERE code = 'EX_253';
-- EX_255
UPDATE exercises SET execution_steps_vi = 'Đứng tựa lưng vào tường chắc chắn, hai chân rộng bằng hông và cách tường khoảng một tới hai gang chân.
Trượt lưng xuống tới khi gối gập ở góc thoải mái, lý tưởng là gần 90 độ nếu cơ thể cho phép, lưng áp phẳng vào tường.
Giữ gối thẳng trên mũi chân, dồn đều lực qua gót và giữa bàn chân, cơ lõi siết nhẹ.
Giữ tư thế theo thời gian quy định trong khi thở đều, sau đó đứng lên từ từ có kiểm soát.' WHERE code = 'EX_255';
-- EX_256
UPDATE exercises SET execution_steps_vi = 'Đứng thẳng, hai chân rộng bằng hông, cơ lõi siết, hai tay đặt lên hông hoặc buông hai bên để giữ thăng bằng.
Bước một chân tới trước với sải chân thoải mái, giữ thân thẳng đứng và bàn chân trước đặt phẳng trên sàn.
Hạ gối sau xuống gần sàn bằng cách gập cả hai gối, giữ gối trước thẳng hướng với mũi chân và thân ổn định.
Đạp qua gót chân trước để trở về vị trí đầu, rồi lặp lại với chân kia theo nhịp độ đều.' WHERE code = 'EX_256';
-- EX_277
UPDATE exercises SET execution_steps_vi = 'Treo trên xà với tay nắm sấp, rộng bằng vai hoặc hơn một chút, tay thẳng và vai gồng.
Siết cơ lõi, bắt chéo cổ chân, rồi kéo khuỷu tay xuống và ra sau, tăng tốc hết mức.
Kéo cho tới khi ngực trên tiến sát xà, giữ thân chặt và không đung đưa.
Hạ xuống có kiểm soát về tư thế treo thẳng và ổn định lại trước lần tiếp theo. Dừng hiệp khi tốc độ lên xà giảm.' WHERE code = 'EX_277';
-- EX_278
UPDATE exercises SET execution_steps_vi = 'Treo trên xà với cách nắm thường hoặc nắm lỏng (false grip), thân chặt và hơi khum.
Kéo bùng nổ theo đường hơi cong, kéo xà về phía ngực dưới hoặc bụng.
Xoay khuỷu tay qua xà nhanh và nghiêng ngực về trước để vào pha chuyển.
Đẩy ra tới khi khóa tay hoàn toàn ở tư thế dip, rồi hạ xuống có kiểm soát về tư thế treo. Bản strict không dùng kipping.' WHERE code = 'EX_278';
-- EX_279
UPDATE exercises SET execution_steps_vi = 'Treo trên xà với tay nắm sấp và tay duỗi thẳng hoàn toàn.
Kéo vai xuống và ra sau, rồi nâng hông và gối lên thành tư thế tuck chặt.
Nghiêng người ra sau tới khi lưng gần song song với sàn, ấn xà xuống về phía hông.
Giữ với khuỷu tay khóa và hông không võng, sau đó hạ từ từ. Dùng dây kháng lực nếu cần.' WHERE code = 'EX_279';
-- EX_280
UPDATE exercises SET execution_steps_vi = 'Bắt đầu ở tuck front lever vững với tay thẳng và vai hạ xuống.
Làm phẳng lưng để thân ngang với sàn, giữ gối gập khoảng 90 độ.
Mở hông nhẹ để gối di chuyển ra xa ngực mà không để hông võng.
Giữ tư thế lưng phẳng, sau đó trở về tuck và hạ xuống có kiểm soát.' WHERE code = 'EX_280';
-- EX_281
UPDATE exercises SET execution_steps_vi = 'Từ tư thế treo lộn ngược với gối co, giữ tay thẳng và nắm chắc xà.
Hạ người ra sau từ từ với khuỷu tay khóa cho tới khi hông ngang tầm vai và lưng ngang bằng.
Giữ tuck chặt và ấn xuống qua xà hoặc ring để ổn định.
Giữ tư thế, rồi co chặt hơn và xoay ngược lại theo đúng đường đó trước khi hạ chân xuống.' WHERE code = 'EX_281';
-- EX_284
UPDATE exercises SET execution_steps_vi = 'Bắt đầu ở plank cao với tay khóa và hai tay dưới vai.
Nghiêng người về trước tới khi vai vượt qua cổ tay, khum lưng trên nhẹ và ấn sàn ra.
Giữ khuỷu tay khóa, thân khum (hollow), mông và cơ lõi siết chặt.
Giữ theo thời gian mà không gập tay, sau đó trở về plank trung tính.' WHERE code = 'EX_284';
-- EX_285
UPDATE exercises SET execution_steps_vi = 'Ngồi xổm với hai tay trên sàn, rồi nghiêng người về trước và đặt gối lên cánh tay trên.
Dồn trọng lượng về trước tới khi bàn chân rời sàn và bạn thăng bằng trên hai tay (frog stand).
Với tuck planche, khóa tay, đẩy và hạ xương bả vai xuống, nâng hông lên ngang tầm vai với gối co.
Giữ theo thời gian, sau đó hạ xuống có kiểm soát. Khi mới tập, đặt thảm hoặc gối phía trước.' WHERE code = 'EX_285';
-- EX_286
UPDATE exercises SET execution_steps_vi = 'Bắt đầu ở tuck planche vững với tay khóa và vai đẩy ra trước.
Nghiêng người về trước thêm và làm phẳng lưng để thân ngang bằng, giữ gối gập.
Mở hông nhẹ để gối ra xa ngực mà không để hông hạ xuống.
Giữ tư thế lưng phẳng, sau đó trở về tuck và hạ xuống có kiểm soát.' WHERE code = 'EX_286';
-- EX_287
UPDATE exercises SET execution_steps_vi = 'Treo trên xà với tay nắm sấp, thân thẳng và vai gồng.
Siết cơ lõi và nâng gối về phía ngực, xoay xương chậu lên nhẹ.
Dừng một nhịp ở đỉnh mà không đung đưa hay kipping.
Hạ chân từ từ về tư thế treo thẳng và lặp lại.' WHERE code = 'EX_287';
-- EX_288
UPDATE exercises SET execution_steps_vi = 'Treo trên xà với tay nắm sấp chắc chắn, hai chân khép, mũi chân duỗi.
Siết cơ lõi và xoay xương chậu lên khi nâng hai chân thẳng, không đung đưa.
Nâng tới khi mũi chân tiến sát xà, giữ khuỷu tay thẳng và thân bất động.
Hạ xuống có kiểm soát về tư thế treo thẳng. Gập gối nếu chân thẳng quá khó.' WHERE code = 'EX_288';
-- EX_289
UPDATE exercises SET execution_steps_vi = 'Vào tư thế chống giữ trên xà song song, thanh đỡ hoặc sàn, đẩy vai xa khỏi tai.
Siết cơ lõi và nâng cả hai bàn chân khỏi sàn, kéo gối về phía ngực.
Giữ ngực cao, xương bả vai ép vào và tay khóa.
Giữ theo thời gian, sau đó hạ chân xuống. Nếu không nâng được cả hai chân, nâng từng chân một.' WHERE code = 'EX_289';
-- EX_291
UPDATE exercises SET execution_steps_vi = 'Nằm trên ghế hoặc sàn, nắm phía sau đầu, trọng lượng tựa trên lưng trên và vai.
Nâng hông và chân lên thành một đường thẳng đứng, giữ cơ thể cứng.
Hạ toàn thân xuống chậm như một khối, không gập ở hông, dừng lại ngay trên mặt sàn.
Nâng lên lại có kiểm soát. Bắt đầu với biến thể tuck hoặc nửa người và bài hạ âm (negative).' WHERE code = 'EX_291';
-- EX_292
UPDATE exercises SET execution_steps_vi = 'Đứng cách ghế một sải chân và đặt mu bàn chân sau lên ghế.
Giữ thân thẳng đứng, dồn trọng lượng vào giữa bàn chân trước.
Hạ xuống tới khi đùi trước gần song song với sàn, giữ gối trước thẳng trên mũi chân.
Đạp qua bàn chân trước để đứng lên, làm hết số lần với một chân rồi đổi bên.' WHERE code = 'EX_292';
-- EX_293
UPDATE exercises SET execution_steps_vi = 'Đứng trên một chân, gối chân kia gập và gót hướng về mông, có thể giữ bàn chân phía sau nếu muốn.
Đưa tay tự do ra trước để giữ thăng bằng và giữ bàn chân trụ phẳng trên sàn.
Hạ người từ từ tới khi gối sau chạm nhẹ hoặc gần chạm sàn.
Đạp qua bàn chân trụ để đứng lên, sau đó đổi chân. Vịn điểm tựa nếu cần.' WHERE code = 'EX_293';
-- EX_294
UPDATE exercises SET execution_steps_vi = 'Đứng trên một chân, chân kia nâng thẳng ra trước và hai tay đưa ra trước để giữ thăng bằng.
Ngồi xuống và hạ từ từ vào tư thế squat sâu trên chân trụ, giữ gót chân chạm sàn và chân kia rời sàn.
Giữ ngực cao và gối thẳng trên mũi chân suốt phần đáy.
Đạp qua cả bàn chân để đứng lên, sau đó đổi chân.' WHERE code = 'EX_294';
-- EX_295
UPDATE exercises SET execution_steps_vi = 'Đứng với hai chân rộng khoảng bằng vai, ngực cao và cơ lõi siết.
Ngồi xuống theo hướng ra sau và xuống dưới, đồng thời đưa tay ra sau.
Đạp qua bàn chân và bật lên bùng nổ, đưa tay về trước.
Tiếp đất nhẹ trên giữa bàn chân với gối hơi gập rồi chuyển ngay vào lần squat tiếp theo.' WHERE code = 'EX_295';
-- EX_296
UPDATE exercises SET execution_steps_vi = 'Đứng với hai chân rộng bằng vai, sau đó ngồi xổm và đặt hai tay lên sàn.
Bật hai chân ra sau vào plank cao, giữ cơ lõi siết và lưng phẳng.
Hạ xuống thành một lần chống đẩy (có thể bỏ qua nếu tư thế sai), rồi đẩy lên lại.
Bật hai chân về sát hai tay, sau đó bật lên bùng nổ với tay qua đầu và lặp lại.' WHERE code = 'EX_296';
-- EX_299
UPDATE exercises SET execution_steps_vi = 'Nằm sấp trên thảm, chân duỗi và hai tay với ra trước tạo hình chữ Y.
Giữ cổ thư giãn, trán hướng xuống sàn thay vì ngẩng đầu.
Nâng ngực, tay và chân lên khỏi sàn một chút trong khi ép hai xương bả vai lại với nhau.
Chuyển tay sang hình chữ T rồi chữ W, dừng một nhịp ở mỗi vị trí trước khi trở về vị trí đầu.' WHERE code = 'EX_299';
-- EX_300
UPDATE exercises SET execution_steps_vi = 'Nằm sấp trên thảm, hai tay duỗi ra trước, lòng bàn tay hướng xuống.
Đặt khuỷu tay rộng hơn vai một chút, giữ cổ dài và nhìn xuống sàn.
Ép hai xương bả vai lại và xuống dưới, nâng ngực lên vài centimet khỏi sàn.
Giữ một nhịp rồi hạ ngực xuống có kiểm soát và ổn định lại trước lần tiếp theo.' WHERE code = 'EX_300';
-- EX_301
UPDATE exercises SET execution_steps_vi = 'Nằm dưới một chiếc bàn chắc chắn hoặc xà thấp, nắm mép bàn phía trên bằng một tay, tay kia tựa vào điểm đỡ để giữ thăng bằng.
Bước chân về trước để thân thành một đường thẳng, vai xếp thẳng trên tay đang nắm.
Chỉ dùng tay đang làm việc kéo ngực về phía điểm đỡ, đưa khuỷu tay xuống và ra sau.
Hạ xuống có kiểm soát, sau đó đổi tay và làm hết hiệp với bên còn lại.' WHERE code = 'EX_301';
-- EX_302
UPDATE exercises SET execution_steps_vi = 'Nằm dưới một chiếc bàn chắc chắn hoặc xà thấp, nắm mép phía trên bằng cả hai tay đặt rộng.
Bước chân về trước cho thân thành một đường thẳng, rồi dịch người nhẹ về phía tay đang làm việc.
Kéo ngực về phía tay đang làm việc trong khi tay đối diện giữ duỗi và vươn dài.
Hạ xuống có kiểm soát, sau đó đổi bên và làm hết hiệp với tay còn lại.' WHERE code = 'EX_302';
-- EX_303
UPDATE exercises SET execution_steps_vi = 'Nằm sấp trên thảm, hai tay với ra trước tạo hình chữ Y và chân duỗi.
Giữ cổ thư giãn và chỉ nâng ngực, tay, chân lên khỏi sàn một chút.
Chuyển tay chậm sang hình chữ T và giữ trong một nhịp đếm chậm, giữ xương bả vai hoạt động.
Tiếp tục sang hình chữ W và giữ lại, sau đó hạ tất cả xuống có kiểm soát và nghỉ.' WHERE code = 'EX_303';
-- EX_304
UPDATE exercises SET execution_steps_vi = 'Đứng quay mặt vào tường, đặt hai tay trên sàn hơi trước bàn chân.
Bước chân về sau trong khi nâng hông lên thành tư thế pike cho tới khi thân tạo chữ V ngược, gót nhẹ và chân gần thẳng.
Đặt vai ngay trên cổ tay, siết mông và bụng, giữ hông cao.
Gập khuỷu tay hạ đỉnh đầu xuống gần sàn, rồi đẩy lên lại về tư thế pike ban đầu và giữ ở vị trí trên cùng.' WHERE code = 'EX_304';
-- EX_305
UPDATE exercises SET execution_steps_vi = 'Ngồi trên mép ghế, bậc thang hoặc ghế thấp và đặt hai tay lên bề mặt ngay ngoài hông.
Trượt hông ra khỏi mép, duỗi chân và chống người trên hai tay với vai hạ xuống và ra sau.
Gập khuỷu tay khoảng 90 độ và hạ hông xuống, giữ lưng sát ghế.
Ấn qua hai tay để duỗi thẳng tay và nâng hông lên lại mà không nhún vai.' WHERE code = 'EX_305';
-- EX_306
UPDATE exercises SET execution_steps_vi = 'Đứng với bàn chân trên sàn và hai lòng bàn tay áp phẳng xuống sàn ở khoảng cách một sải chân thoải mái, các ngón hướng về trước.
Bước chân về trước dần trong khi giữ chân thẳng và hông thấp, cho tới khi vai đi qua hai tay.
Ấn sàn ra, khóa khuỷu tay và siết mông và bụng để thân thành một đường thẳng từ đầu đến gót.
Giữ tư thế, sau đó bước chân về bằng những bước nhỏ để giảm tải cổ tay.' WHERE code = 'EX_306';
-- EX_307
UPDATE exercises SET execution_steps_vi = 'Nằm ngửa trên thảm, hai tay dọc hai bên và hai chân duỗi thẳng, khép lại.
Ấn nhẹ lưng dưới xuống sàn và xoay xương chậu để giữ cơ lõi siết.
Nâng cả hai chân thẳng lên khoảng 45 độ so với sàn mà không gập gối.
Hạ chân chậm về phía sàn, dừng ngay trước khi lưng dưới võng lên, rồi lặp lại mà không tạo đà.' WHERE code = 'EX_307';
-- EX_308
UPDATE exercises SET execution_steps_vi = 'Ngồi trên sàn, đặt hai tay phẳng bên hông, các ngón hướng về trước.
Ấn mạnh qua hai tay và nâng hông khỏi sàn, nghiêng người hơi về sau.
Kéo gối về phía ngực và giữ gối gập, nâng cả hai bàn chân rời khỏi sàn.
Giữ tư thế tuck với tay khóa và vai đẩy xuống xa khỏi tai, sau đó hạ hông xuống có kiểm soát.' WHERE code = 'EX_308';
-- EX_309
UPDATE exercises SET execution_steps_vi = 'Nằm sấp và đặt hai tay dưới vai, các ngón hơi xoay ra ngoài.
Bước chân lên về phía hai tay và nâng hông lên thành tư thế pike, dồn trọng lượng lên hai tay và mũi bàn chân.
Dịch vai về trước qua cổ tay, gập khuỷu tay nhẹ và khóa tay thẳng.
Siết mông và bụng để giữ thân cứng, sau đó giữ tư thế mà không để hông võng xuống.' WHERE code = 'EX_309';
-- EX_310
UPDATE exercises SET execution_steps_vi = 'Đứng quay lưng về ghế hoặc hộp và đặt hai tay trên sàn ở khoảng cách một sải chân thoải mái phía trước.
Đặt lần lượt từng bàn chân lên mặt ghế, bước chân vào cho tới khi hông gập cao.
Dịch vai về trước qua cổ tay, giữ chân thẳng và hông đẩy ra xa ngực.
Gập khuỷu tay hạ đầu xuống giữa hai tay, rồi đẩy lên lại về tư thế pike ban đầu và giữ ở vị trí trên cùng.' WHERE code = 'EX_310';

-- ===========================================================================
-- 2) BO SUNG BAN DICH CHO BAI CON THIEU
-- ===========================================================================

-- CU_316 Bird Count (Bird Dog)
UPDATE exercises SET
    name_vi = 'Chó chim (Bird Dog)',
    execution_steps_vi = 'Bắt đầu ở tư thế bò bốn điểm tựa
Giơ chân trái và tay phải lên
Hạ xuống
Giơ chân phải và tay trái lên
Hạ xuống'
WHERE code = 'CU_316';

-- MEM_051 Hindu Push-up
UPDATE exercises SET
    name_vi = 'Chống đẩy Hindu',
    execution_steps_vi = 'Bắt đầu ở tư thế chó cúi mặt với hai chân rộng, hông cao và hai tay rộng bằng vai.
Gập khuỷu tay và đưa ngực về trước và xuống thấp, lướt sát sàn giữa hai tay.
Tiếp tục đưa người về trước và ấn lên thành tư thế rắn hổ mang ngửa, hông ngay trên sàn.
Đẩy hông về sau và lên để trở về tư thế chó cúi mặt trong một chuyển động mượt, rồi lặp lại.'
WHERE code = 'MEM_051';

-- MEM_052 Superman Push-up
UPDATE exercises SET
    name_vi = 'Chống đẩy siêu nhân',
    execution_steps_vi = 'Chỉ thử khi đã thành thạo chống đẩy vỗ tay. Bắt đầu ở plank cao với thân thẳng một đường.
Hạ ngực có kiểm soát xuống ngay trên sàn, khuỷu tay khoảng 45 độ so với thân.
Đẩy bùng nổ để tay và chân rời sàn, hai tay vươn ra trước, thân vẫn thẳng.
Tiếp đất nhẹ bằng tay trước và gập khuỷu để hấp thụ lực. Ổn định lại plank trước lần tiếp theo.'
WHERE code = 'MEM_052';

-- MEM_053 Korean Dip
UPDATE exercises SET
    name_vi = 'Dip Hàn Quốc',
    execution_steps_vi = 'Đặt xà ngang tầm hông. Đứng quay lưng vào xà, nắm xà phía sau rộng bằng vai và bước chân về trước.
Ấn lên cho tay thẳng với thân người phía trước xà và ngực mở.
Gập khuỷu tay và hạ xuống có kiểm soát tới khi cánh tay trên gần song song với sàn.
Ấn trở lại về tay thẳng. Dừng lại nếu phía trước vai đau.'
WHERE code = 'MEM_053';

-- MEM_054 Commando Pull-up
UPDATE exercises SET
    name_vi = 'Keo xà commando',
    execution_steps_vi = 'Treo trên xà với hai tay sát nhau, tay nọ trước tay kia, thân xoay nghiêng so với xà.
Kéo vai xuống và ra sau để bắt đầu, giữ cơ lõi siết.
Kéo lên tới khi đầu đi ngang qua cạnh xà, rồi hạ chậm về tư thế treo thẳng hoàn toàn.
Đổi bên đầu đi qua mỗi lần để hai bên làm việc đều nhau.'
WHERE code = 'MEM_054';

-- MEM_055 Typewriter Pull-up
UPDATE exercises SET
    name_vi = 'Keo xà kiểu máy đánh chữ',
    execution_steps_vi = 'Treo trên xà với tay nắm sấp rộng và vai gồng.
Kéo lên tới khi cằm vượt trên xà.
Giữ cằm trên xà, dịch người về một tay và để tay đối diện duỗi thẳng.
Trượt sang bên kia, rồi hạ xuống tư thế treo thẳng có kiểm soát.'
WHERE code = 'MEM_055';

-- MEM_056 Tuck Skin-the-Cat
UPDATE exercises SET
    name_vi = 'Skin-the-Cat gối co',
    execution_steps_vi = 'Treo trên xà với tay nắm sấp chắc chắn và co gối về phía ngực.
Kéo hông lên và xoay người ra sau, đưa gối qua giữa hai tay tới khi thân lộn ngược.
Hạ chân chậm về phía sàn thành tư thế treo Đức, trong biên độ vai thoải mái.
Làm ngược lại bằng cách kéo hông lên và xoay ra về tư thế treo đầu. Dùng thảm và dừng nếu vai bị kẹt.'
WHERE code = 'MEM_056';

-- MEM_057 Hanging Windshield Wiper
UPDATE exercises SET
    name_vi = 'Gạt kính treo xà',
    execution_steps_vi = 'Treo trên xà với tay nắm sấp và nâng hai chân thẳng khép lại về phía xà.
Giữ vai ngang và tay thẳng, rồi xoay chân về một bên.
Hạ chân sang bên đó xa nhất trong khả năng kiểm soát mà không đung đưa.
Đưa chân về giữa và xoay sang bên kia. Một lần tính cả hai bên.'
WHERE code = 'MEM_057';

-- MEM_058 Reverse Nordic
UPDATE exercises SET
    name_vi = 'Nordic ngược',
    execution_steps_vi = 'Quỳ trên thảm mềm với gối rộng bằng hông và thân thẳng đứng, tay bắt chéo hoặc giơ ra trước.
Siết cơ mông và nghiêng người ra sau chậm, giữ đường thẳng từ gối tới đầu.
Chỉ ngả ra xa đến mức còn kiểm soát được, không ưỡn lưng dưới.
Dùng lực đùi kéo thân về lại tư thế thẳng đứng, rồi lặp lại.'
WHERE code = 'MEM_058';

-- MEM_059 Shrimp Squat
UPDATE exercises SET
    name_vi = 'Squat tôm',
    execution_steps_vi = 'Đứng trên một chân, gập gối chân kia và giữ bàn chân đó phía sau bằng tay cùng bên.
Hạ người chậm, nghiêng thân hơi về trước, tới khi gối sau chạm nhẹ sàn phía sau gót chân trụ.
Giữ bàn chân trụ phẳng và gối đi đúng hướng trên mũi chân.
Đạp qua chân trụ để đứng lên, rồi đổi chân.'
WHERE code = 'MEM_059';

-- MEM_060 Dragon Squat
UPDATE exercises SET
    name_vi = 'Squat rồng',
    execution_steps_vi = 'Đứng thẳng và dồn trọng lượng lên chân phải.
Bắt đầu ngồi về sau và xuống, bắt chéo chân trái ra sau chân phải.
Xoay thân và đặt tay trái xuống sàn để giữ thăng bằng trong khi chân trái duỗi ra sau.
Ấn qua chân phải để đứng lên lại, rồi lặp lại ở bên kia.'
WHERE code = 'MEM_060';

-- MEM_061 Sissy Squat
UPDATE exercises SET
    name_vi = 'Squat sissy',
    execution_steps_vi = 'Đứng với hai chân rộng bằng hông, một tay vịn tường hoặc cột để giữ thăng bằng.
Nhón lên trên mũi chân và đẩy gối về trước trong khi thân ngả ra sau.
Hạ xuống tới khi gối gập sâu, giữ đường thẳng từ gối tới đầu.
Ấn lên lại và lặp lại. Dừng nếu gối đau.'
WHERE code = 'MEM_061';

-- MEM_062 Shiko
UPDATE exercises SET
    name_vi = 'Shiko',
    execution_steps_vi = 'Đứng với hai chân rộng hơn vai, mũi chân hướng ra ngoài, và ngồi xuống thành tư thế nửa squat.
Dồn trọng lượng lên một chân trong khi giữ lưng thẳng.
Nâng chân kia sang ngang cao nhất trong khả năng kiểm soát mà vẫn thăng bằng.
Đặt chân xuống chắc chắn, trở về giữa và đổi bên.'
WHERE code = 'MEM_062';

-- MEM_063 Duck Walk
UPDATE exercises SET
    name_vi = 'Đi kiểu vịt',
    execution_steps_vi = 'Ngồi xổm thấp trong mức thoải mái với hai chân hơi hướng ra ngoài và ngực cao.
Giữ hông thấp và bước những bước nhỏ về trước.
Giữ gối thẳng hàng với mũi chân và lưng thẳng.
Đi trong thời gian quy định, rồi đứng lên từ từ.'
WHERE code = 'MEM_063';

-- MEM_064 Kip-up
UPDATE exercises SET
    name_vi = 'Đứng dậy bằng đà (Kip-up)',
    execution_steps_vi = 'Nằm trên thảm mềm, co gối về phía ngực và đặt hai tay cạnh đầu với các ngón hướng về phía chân.
Lăn ra sau để hông và chân qua đầu, rồi đá chân lên và về trước.
Đẩy hông về trước và ấn qua hai tay cùng lúc.
Tiếp đất bằng cả hai chân dưới người ở tư thế squat, rồi đứng lên. Tập động tác lăn chậm trước.'
WHERE code = 'MEM_064';

-- MEM_065 Squat to Forward Roll
UPDATE exercises SET
    name_vi = 'Squat rồi lăn về trước',
    execution_steps_vi = 'Ngồi xổm thấp trên thảm với hai tay đặt trên sàn phía trước bàn chân.
Cúi cằm và đẩy hông lên qua, lăn trên phần lưng trên khum tròn và không bao giờ lăn lên cổ.
Giữ gối co và thân tròn trong khi lăn.
Dùng đà để trở về tư thế squat và đứng lên.'
WHERE code = 'MEM_065';

-- MEM_066 Cartwheel
UPDATE exercises SET
    name_vi = 'Nhào lộn bánh xe',
    execution_steps_vi = 'Đứng nghiêng trên mặt phẳng mềm, rộng với hai tay giơ lên và bước vào tư thế lunge.
Đưa tay đầu tiên xuống sàn theo một đường thẳng và đá chân sau lên.
Đặt tay thứ hai xuống và để hai chân đi qua trong tư thế dạng rộng với tay thẳng.
Tiếp đất từng chân một vào tư thế lunge và đứng thẳng lên.'
WHERE code = 'MEM_066';

-- MEM_067 Candle Pose
UPDATE exercises SET
    name_vi = 'Tư thế ngọn nến',
    execution_steps_vi = 'Nằm ngửa trên thảm với hai tay dọc hai bên và hai chân khép lại.
Nâng chân qua đầu và nâng hông lên, đặt hai tay lên lưng dưới.
Duỗi chân về phía trần để thân thành một đường thẳng trên vai.
Giữ và thở, dồn trọng lượng lên vai chứ không lên cổ. Lăn xuống chậm. Tránh tập khi bị chấn thương cổ.'
WHERE code = 'MEM_067';
