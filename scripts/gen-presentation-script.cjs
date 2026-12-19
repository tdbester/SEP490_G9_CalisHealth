/* Generate the revised Vietnamese presentation script (.docx) */
const path = require('path');
const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
} = require('docx');

const OUT = process.argv[2] || 'E:\\CalisHealth_Script_Thuyet_Trinh_VI.docx';

const blocks = [];
const H1 = (t) => blocks.push({ type: 'h1', text: t });
const H2 = (t) => blocks.push({ type: 'h2', text: t });
const P = (t) => blocks.push({ type: 'p', text: t });
const META = (t) => blocks.push({ type: 'meta', text: t });
const IT = (t) => blocks.push({ type: 'italic', text: t });
const B = (t) => blocks.push({ type: 'bullet', text: t });

/* ---------- Mở đầu ---------- */
H1('CalisHealth – Script thuyết trình');
META('Nền tảng huấn luyện Calisthenics chuyên biệt – Capstone Project, Trường Đại học FPT');
META('Giảng viên hướng dẫn: Mr. Bui Ngoc Anh  |  Thành viên: Nguyen Thai Duong, Ha Le Vinh, Nguyen Duc Binh, Nguyen Huu Hoang Anh');

H2('Mạch kể chuyện xuyên suốt');
P('Toàn bộ bài trình bày được viết như một câu chuyện liền mạch, xoay quanh một câu hỏi mở đầu: “Làm sao một người tự tập Calisthenics biết mình đang tập đúng và đang tiến bộ?”. Mỗi phần trả lời một bước của câu hỏi đó:');
B('Vấn đề (slide 3–4): thị trường lớn nhưng người tự tập thiếu hướng dẫn, thiếu cấu trúc và dễ tập sai.');
B('Giải pháp (slide 5–8): công nghệ nào giải quyết vấn đề nào, và hệ thống được tổ chức ra sao.');
B('Con người (slide 9–11): Content Manager lo nội dung, Admin lo vận hành, Member là người hưởng lợi.');
B('Hành trình sử dụng (slide 12–15): từ khảo sát đầu vào, thư viện, nội dung cộng đồng, đến tập luyện với AI.');
B('Giá trị và giới hạn (slide 16–18): khác biệt so với sản phẩm hiện có, hạn chế, và quay lại câu hỏi mở đầu.');

H2('Cách dùng script');
B('Mỗi slide gồm: thời gian gợi ý, trọng tâm hiển thị, lời thuyết trình, câu chuyển slide (in nghiêng) và gợi ý thao tác chỉ tay. Câu chuyển slide nối slide đó với slide kế tiếp, hãy nói rõ câu này để bài nghe liền mạch.');
B('Tổng thời gian khoảng 23–25 phút. Nếu cần rút ngắn, giảm slide 7, 8 và 16 bằng cách tóm ý thay vì liệt kê.');
B('Không cần học thuộc từng chữ. Hãy nhớ cấu trúc và các từ nối giữa các ý.');
B('Nếu thuyết trình theo nhóm, nên chia: Vấn đề (3–4), Giải pháp (5–8), Actor (9–11), Luồng nghiệp vụ (12–15), Kết (16–18). Người nói sau cần nhắc lại câu chuyển slide của người trước để giữ mạch.');

/* ---------- Slide 1 ---------- */
H1('Slide 1 – Trang bìa – CalisHealth');
META('Thời gian gợi ý: ≈ 45 giây');
META('Trọng tâm trên slide: Logo CalisHealth, tên đề tài, thành viên, giảng viên hướng dẫn');
P('Kính chào thầy Bùi Ngọc Anh và toàn thể hội đồng. Chúng em là nhóm CalisHealth đến từ Trường Đại học FPT, gồm bốn thành viên: Nguyen Thai Duong, Ha Le Vinh, Nguyen Duc Binh và Nguyen Huu Hoang Anh. Hôm nay, dưới sự hướng dẫn của thầy Bùi Ngọc Anh, chúng em xin trình bày đề tài capstone: nền tảng huấn luyện Calisthenics chuyên biệt.');
P('Trước khi đi vào nội dung, chúng em xin mở đầu bằng một tình huống rất quen thuộc. Calisthenics, tức là tập thể lực bằng chính trọng lượng cơ thể như hít xà, chống đẩy hay trồng chuối như trên hình, đang ngày càng phổ biến vì không cần phòng tập, không tốn nhiều chi phí. Nhưng hãy thử hình dung một bạn sinh viên bắt đầu tập: bạn mở YouTube, xem một video, rồi tự tập theo. Câu hỏi là: làm sao bạn biết mình đang tập đúng, và tập như vậy có đưa mình tiến bộ không? Đó chính là câu hỏi đã dẫn chúng em đến với CalisHealth.');
IT('Chuyển slide: Để thấy câu hỏi này lớn đến mức nào, chúng em xin đi qua bài trình bày theo một mạch rõ ràng, như trong mục lục tiếp theo.');
IT('Gợi ý thao tác: Chỉ vào ba hình người tập (hít xà, chống đẩy, trồng chuối) khi nhắc đến Calisthenics.');

/* ---------- Slide 2 ---------- */
H1('Slide 2 – Mục lục');
META('Thời gian gợi ý: ≈ 30 giây');
META('Trọng tâm trên slide: Mười mục chia hai cột');
P('Bài trình bày của chúng em đi theo một mạch từ vấn đề đến giải pháp. Đầu tiên, ở mục một và hai, chúng em nói về vấn đề: cơ hội thị trường và những nhu cầu chưa được đáp ứng. Tiếp đó, ở mục ba đến năm, chúng em trả lời câu hỏi: để giải quyết các vấn đề đó, chúng em dùng công nghệ gì, hệ thống được tổ chức ra sao và làm việc theo quy trình nào.');
P('Sang cột bên phải, từ mục sáu đến tám, chúng em đi vào sản phẩm: hệ thống phục vụ những ai, từng người làm được gì và các luồng nghiệp vụ chính hoạt động như thế nào. Cuối cùng, mục chín và mười, chúng em so sánh CalisHealth với các sản phẩm hiện có và thẳng thắn nêu những hạn chế còn lại.');
IT('Chuyển slide: Chúng ta bắt đầu từ điểm xuất phát: vì sao thị trường cần một nền tảng như CalisHealth.');
IT('Gợi ý thao tác: Lướt tay từ cột trái (1–5) sang cột phải (6–10).');

/* ---------- Slide 3 ---------- */
H1('Slide 3 – Cơ hội thị trường');
META('Thời gian gợi ý: ≈ 1 phút 30 giây');
META('Trọng tâm trên slide: Bốn khối: khoảng trống thị trường, nhu cầu tăng, cơ hội thị trường số, hành vi tập luyện hiện nay');
P('Quay lại câu hỏi ban đầu, chúng em bắt đầu bằng khoảng trống của thị trường, ở khối số một. Calisthenics có hai mặt trái ngược nhau. Một mặt, nó rất rẻ và linh hoạt, bạn có thể tập ở bất cứ đâu. Nhưng mặt khác, chính vì tự tập nên hướng dẫn rất hạn chế, và khi thiếu người hướng dẫn thì nguy cơ sai tư thế là có thật. Khoảng trống giữa hai mặt này chính là cơ hội cho một nền tảng hỗ trợ tập luyện có cấu trúc.');
P('Khoảng trống đó có đáng để lấp không? Khối số hai cho thấy nhu cầu là rất lớn. Theo Tổ chức Y tế Thế giới năm 2024, 31% người trưởng thành trên toàn cầu không vận động đủ. Ở Việt Nam, theo Báo Thanh Niên năm 2025, con số này là 25%, tức là cứ bốn người thì có một người chưa đủ vận động. Đây là một lượng lớn người có nhu cầu vận động nhưng chưa được đáp ứng.');
P('Vậy họ có sẵn sàng tập qua công nghệ không? Khối số ba trả lời: thị trường ứng dụng thể dục toàn cầu dự kiến đạt khoảng 3,5 tỷ đô la Mỹ vào năm 2025, với tốc độ tăng trưởng kép hằng năm khoảng 21% trong giai đoạn 2025 đến 2034, theo IMARC. Riêng Việt Nam đã có 79,8 triệu người dùng internet theo Kemp năm 2025, nghĩa là hạ tầng số đã sẵn sàng.');
P('Và khối số bốn cho thấy người dùng đã quen tập qua kênh số. Trong khảo sát 1.406 người của Q&Me, 31% xem video thể dục trực tuyến, 57% tập theo các bài học, và 28% dùng ứng dụng thể dục. Điều đáng chú ý là họ chủ yếu dùng video và bài tập chung chung, chứ chưa có công cụ nào đi cùng họ suốt quá trình tập.');
P('Từ bốn khối này, chúng em rút ra cơ hội của CalisHealth ở dải màu xanh phía dưới: chuyển từ chỗ chỉ có quyền truy cập bài tập sang tập luyện có cấu trúc, với ba điểm cốt lõi là hướng dẫn cá nhân hóa, thực hiện động tác đúng và phát triển kỹ năng theo từng bước. Ba ý này sẽ xuất hiện lại xuyên suốt bài trình bày.');
IT('Chuyển slide: Cơ hội đã rõ. Nhưng để thiết kế đúng sản phẩm, chúng em cần hiểu cụ thể người học đang gặp khó khăn ở đâu khi tự tập.');
IT('Gợi ý thao tác: Chỉ từng con số khi đọc; ở dải cuối, đọc chậm ba từ khóa.');

/* ---------- Slide 4 ---------- */
H1('Slide 4 – Nhu cầu chưa được đáp ứng và vấn đề cốt lõi');
META('Thời gian gợi ý: ≈ 1 phút 30 giây');
META('Trọng tâm trên slide: Cách tập hiện nay, nhu cầu chưa đáp ứng, sơ đồ hành trình của người học với ba vấn đề');
P('Ở góc trên bên trái là cách người học đang tập hiện nay: xem video, dùng ứng dụng thể dục và ghi nhật ký tập luyện. Ba công cụ này tồn tại tách rời nhau, nên hạn chế lớn nhất là không có phản hồi nào được tích hợp. Từ đó, chúng em xác định bốn nhu cầu chưa được đáp ứng ở khung bên phải: hướng dẫn cá nhân hóa, phản hồi về tư thế, lộ trình tiến bộ có cấu trúc, và khả năng nhìn thấy tiến độ của chính mình.');
P('Để hiểu vì sao các nhu cầu này bị bỏ trống, chúng em vẽ lại hành trình của một sinh viên tự tập, ở sơ đồ phía dưới, và đi theo từng mũi tên. Bạn sinh viên bắt đầu bằng việc tìm hướng dẫn trên YouTube hoặc các nguồn trực tuyến. Sau đó bạn tự diễn giải những hướng dẫn đó, tự lên kế hoạch trong ghi chú hoặc ứng dụng, rồi cuối cùng tự thực hiện bài tập.');
P('Và ở mỗi chặng, một vấn đề xuất hiện. Ở chặng tìm tài liệu là vấn đề một: nguồn tài nguyên hạn chế. Nội dung rời rạc, và hầu hết không được thiết kế cho lộ trình tiến bộ của Calisthenics. Ở chặng lên kế hoạch là vấn đề hai: thiếu cấu trúc. Người mới rất khó biến những hướng dẫn chung thành một kế hoạch hiệu quả. Và ở chặng thực hiện là vấn đề ba: tập luyện không đúng. Đó có thể là sai kỹ thuật, thiếu kỹ năng nền tảng, hoặc chọn bài tập không phù hợp với trình độ. Ba vấn đề này nối tiếp và làm nặng thêm nhau.');
P('Kết quả, như khung đỏ bên phải, là tiến bộ chậm hơn, nguy cơ chấn thương cao hơn và mất động lực. Đây là điều chúng em muốn tránh cho người dùng của CalisHealth.');
IT('Chuyển slide: Vậy chúng em đã chọn những công nghệ nào để giải quyết lần lượt ba vấn đề này? Mời thầy cô xem slide tiếp theo.');
IT('Gợi ý thao tác: Đi theo mũi tên: Student → Online resources → Self-planning → Workout execution → Resulting impact; chỉ vào khung nét đứt dưới mỗi chặng khi nêu từng vấn đề.');

/* ---------- Slide 5 ---------- */
H1('Slide 5 – Công nghệ sử dụng');
META('Thời gian gợi ý: ≈ 1 phút');
META('Trọng tâm trên slide: Ngôn ngữ, framework, cơ sở dữ liệu và hàng dịch vụ bổ sung');
P('Với ba vấn đề vừa nêu, chúng em chọn công nghệ theo hướng vừa vững chắc cho một hệ thống web đầy đủ, vừa có thêm các dịch vụ chuyên biệt để giải quyết đúng vấn đề.');
P('Phần nền tảng gồm ba cột. Về ngôn ngữ, chúng em dùng JavaScript cho front-end và Java cho back-end. Về framework, đó là ReactJS cho giao diện và Spring cho phía máy chủ. Về cơ sở dữ liệu, chúng em dùng MySQL, kèm Flyway để quản lý migration, giúp cấu trúc dữ liệu luôn được ghi lại phiên bản và có thể tái tạo.');
P('Điểm làm nên đặc trưng của CalisHealth nằm ở hàng cuối, và mỗi công nghệ ở đây ứng với một vấn đề đã nêu. MediaPipe Pose phát hiện tư thế của cơ thể qua camera, để trả lời vấn đề tập sai kỹ thuật. Gemini cung cấp trò chuyện hỗ trợ, và vì lớp AI được trừu tượng hóa nên hệ thống có thể chuyển sang OpenAI chỉ bằng cấu hình khi cần. Cloudinary lưu trữ video và hình ảnh minh họa, giúp thư viện bài tập có nội dung trực quan và tập trung ở một chỗ.');
IT('Chuyển slide: Có công nghệ rồi, nhưng một hệ thống nhiều thành phần như vậy cần được xây dựng theo một quy trình hợp lý. Đó là nội dung của slide tiếp theo.');
IT("Gợi ý thao tác: Chỉ hàng 'More than that' khi nhắc MediaPipe, Gemini, Cloudinary và nối ngầm với ba vấn đề ở slide trước.");

/* ---------- Slide 6 ---------- */
H1('Slide 6 – Quy trình thực hiện dự án');
META('Thời gian gợi ý: ≈ 1 phút');
META('Trọng tâm trên slide: Sơ đồ mô hình Iterative Incremental');
P('Để xây dựng hệ thống, chúng em áp dụng mô hình lặp và tăng dần, tức Iterative Incremental Model. Chúng em bắt đầu bằng lập kế hoạch ban đầu. Sau đó mỗi vòng lặp đi qua các pha: lập kế hoạch, xác định yêu cầu, phân tích và thiết kế, triển khai, kiểm thử, rồi đánh giá. Kết quả đánh giá được đưa ngược lại vào kế hoạch của vòng tiếp theo. Khi đủ các tính năng, sản phẩm được triển khai.');
P('Chúng em chọn mô hình này vì CalisHealth có nhiều mô-đun khác nhau như khảo sát đầu vào, thư viện bài tập, theo dõi tư thế bằng AI và kiểm duyệt nội dung. Làm theo từng vòng giúp chúng em hoàn thành và kiểm thử từng phần sớm, nhận góp ý của thầy hướng dẫn, và điều chỉnh yêu cầu cho vòng sau, thay vì để đến cuối mới phát hiện sai sót.');
IT('Chuyển slide: Từ đây, chúng em xin chuyển sang phần sản phẩm. Câu hỏi đầu tiên: hệ thống này có những ai tham gia, và trao đổi gì với thế giới bên ngoài?');
IT('Gợi ý thao tác: Đi theo mũi tên quanh vòng ITERATE: Planning → Requirements → Analysis & design → Implementation → Testing → Evaluation.');

/* ---------- Slide 7 ---------- */
H1('Slide 7 – Sơ đồ ngữ cảnh (Context Diagram)');
META('Thời gian gợi ý: ≈ 2 phút');
META('Trọng tâm trên slide: Hệ thống CalisHealth ở giữa; bốn actor bên trái; bốn hệ thống ngoài bên phải');
P('Đây là sơ đồ ngữ cảnh, cho thấy CalisHealth ở trung tâm, những ai tương tác với nó và dữ liệu nào đi vào, đi ra. Mũi tên liền là dữ liệu vào hệ thống, mũi tên đứt là dữ liệu từ hệ thống đưa ra.');
P('Bên trái là bốn nhóm người dùng nội bộ. Quan trọng nhất là Member, người học. Member đưa vào hệ thống thông tin sức khỏe, đáp án khảo sát, kết quả kiểm tra trình độ và video tập luyện. Đổi lại, họ nhận về kế hoạch tập được đề xuất, lịch tập theo tuần và tháng, phản hồi tư thế theo thời gian thực, số lần tập đã được xác thực, phân tích sức khỏe và bảng xếp hạng cộng đồng. Có thể thấy, đây là một vòng khép kín: người học đưa dữ liệu vào và nhận lại hướng dẫn cá nhân hóa.');
P('Phía sau trải nghiệm đó là hai vai trò quản lý. Content Manager đưa vào nội dung bài tập, tiêu chuẩn trình độ, quy tắc tiến bộ và các quyết định kiểm duyệt. Admin đưa vào các cấu hình vận hành như trạng thái tài khoản, bước khảo sát, lịch bảo trì và giới hạn lưu trữ, và nhận lại thống kê sử dụng cùng nhật ký hệ thống. Còn Guest là người chưa có tài khoản, chỉ có thể đăng ký và xem nội dung xem trước công khai.');
P('Bên phải là bốn hệ thống bên ngoài mà CalisHealth phụ thuộc, và chúng khớp chính xác với các công nghệ ở slide năm. Google MediaPipe Pose nhận khung hình từ camera và trả về các điểm mốc cơ thể cùng góc khớp. Gemini AI nhận ngữ cảnh bài tập và lỗi tư thế, rồi trả về câu trả lời và gợi ý chỉnh sửa. Cloudinary lưu video demo và hình ảnh, trả về đường dẫn. Và Email Server gửi thư xác minh và thông báo cho người dùng.');
IT('Chuyển slide: Sơ đồ này cho biết hệ thống nói chuyện với ai. Còn bên trong, hệ thống được tổ chức như thế nào để đáp ứng tất cả các luồng dữ liệu đó? Mời thầy cô xem kiến trúc tổng thể.');
IT('Gợi ý thao tác: Không đọc từng dòng. Mỗi actor chỉ nêu 2–3 ví dụ. Dùng tay phân tách bên trái (con người) và bên phải (dịch vụ ngoài).');

/* ---------- Slide 8 ---------- */
H1('Slide 8 – Kiến trúc tổng thể');
META('Thời gian gợi ý: ≈ 2 phút');
META('Trọng tâm trên slide: Ba tầng Client, Application, Data cùng nhóm External Services');
P('Kiến trúc của CalisHealth gồm ba tầng, và chúng em xin đi theo đường đi của một yêu cầu, từ lúc người dùng bấm trên giao diện đến lúc dữ liệu được lưu lại.');
P('Mọi thứ bắt đầu ở tầng Client. Đây là ứng dụng React một trang, xây bằng Vite và JavaScript, giao diện dùng TailwindCSS kết hợp bộ component MUI, và đã được đa ngôn ngữ Việt – Anh bằng i18next. Mã nguồn được chia theo features, pages, components, hooks, context, api, i18n và utils. Điểm đáng chú ý là MediaPipe Pose chạy ngay trên trình duyệt, nên việc nhận diện tư thế dùng trực tiếp camera của người dùng. Khi cần dữ liệu, lớp services dùng Axios để gọi lên máy chủ qua HTTPS với REST và JSON.');
P('Yêu cầu đó đi vào tầng Application, xây bằng Spring Boot 4.1.1 và Java 17. Trước tiên, nó đi qua JWT Security Filter để xác thực. Tiếp theo là Maintenance Enforcement Filter, chặn truy cập khi Admin đã đặt lịch bảo trì. Sau đó yêu cầu được chuyển cho Controller Layer, rồi đến Service Layer nơi xử lý nghiệp vụ. Service Layer truy vấn Repository Layer dùng Spring Data JPA, và dữ liệu được ánh xạ với các JPA entity ở Model Layer.');
P('Với các tính năng AI, chúng em xử lý khác đi. Service Layer không chờ trực tiếp, mà phát hành tác vụ sang một Async AI Pipeline. Pipeline này gửi yêu cầu LLM tới các nhà cung cấp AI, nhận phản hồi dạng JSON rồi lưu kết quả xuống cơ sở dữ liệu. Nhờ vậy, các lời gọi AI chậm không làm nghẽn yêu cầu của người dùng. Ở bên phải, các dịch vụ ngoài gồm Cloudinary làm CDN cho media, Gemini API, OpenAI API và máy chủ thư SMTP. Về phía AI, hệ thống chọn nhà cung cấp theo cấu hình: mặc định ưu tiên Gemini, và tự chuyển sang OpenAI nếu Gemini chưa sẵn sàng.');
P('Cuối cùng, ở tầng Data là cơ sở dữ liệu quan hệ MySQL, được truy cập qua JPA, và Flyway chịu trách nhiệm toàn bộ schema, để mọi thay đổi dữ liệu đều được kiểm soát qua migration.');
IT('Chuyển slide: Chúng ta đã thấy hệ thống được ghép lại như thế nào. Bây giờ, hãy nhìn vào con người sử dụng hệ thống, bắt đầu từ những người đứng sau nội dung và vận hành.');
IT('Gợi ý thao tác: Đi theo đường chính: Axios → JWT Filter → Maintenance Filter → Controller → Service → Repository → MySQL; sau đó chỉ Async AI Pipeline và các dịch vụ ngoài bên phải.');

/* ---------- Slide 9 ---------- */
H1('Slide 9 – Actor chính – Content Manager');
META('Thời gian gợi ý: ≈ 1 phút');
META('Trọng tâm trên slide: Content Manager ở giữa với sáu chức năng');
P('Chúng ta bắt đầu với Content Manager, người đảm bảo chất lượng chuyên môn của nền tảng. Nhớ lại vấn đề một và hai ở slide bốn, nội dung rời rạc và thiếu cấu trúc. Vai trò này sinh ra để giải quyết chính điều đó.');
P('Content Manager quản lý thư viện bài tập và buổi tập, nơi chứa nội dung chuẩn của hệ thống. Họ thiết lập tiêu chuẩn đánh giá trình độ Calisthenics, tức là bảng benchmark dùng để chấm bài kiểm tra đầu vào. Họ cấu hình các quy tắc tiến bộ, quyết định khi nào một bài tập nâng cao được mở khóa. Họ quản lý mẫu kế hoạch tập hằng ngày, duyệt các bài tập mà thành viên đóng góp ở mục pending moderation, và xử lý phản hồi từ người dùng.');
P('Có thể nói, Content Manager nắm phần kiến thức, giúp mọi hướng dẫn mà hệ thống đưa ra đều thống nhất và đáng tin.');
IT('Chuyển slide: Nếu Content Manager lo về nội dung, thì ai lo cho hệ thống vận hành ổn định? Đó là Admin.');
IT('Gợi ý thao tác: Chỉ lần lượt các biểu tượng theo chiều kim đồng hồ từ góc trên bên trái.');

/* ---------- Slide 10 ---------- */
H1('Slide 10 – Actor chính – Admin');
META('Thời gian gợi ý: ≈ 1 phút');
META('Trọng tâm trên slide: Admin ở giữa với bảy chức năng');
P('Admin là người giữ cho nền tảng vận hành an toàn và ổn định. Trong khi Content Manager quan tâm đến nội dung, Admin quan tâm đến người dùng và hệ thống.');
P('Admin quản lý tài khoản người dùng và nhật ký hoạt động để đảm bảo an ninh. Admin cấu hình các bước khảo sát đầu vào, nên có thể thay đổi cách hệ thống tìm hiểu người học mà không cần sửa mã nguồn. Admin quản lý thông báo gửi đến người dùng, và quản lý lịch bảo trì, đó chính là lịch mà Maintenance Enforcement Filter ở slide kiến trúc dựa vào để chặn truy cập. Ngoài ra, Admin giám sát kho lưu trữ media và hạ tầng, xử lý các phản hồi được chuyển lên, và theo dõi số liệu thống kê của cả nền tảng.');
IT('Chuyển slide: Cả hai vai trò này đều làm việc để phục vụ một đối tượng, chính là Member, người học. Hãy xem họ có thể làm gì trên CalisHealth.');
IT('Gợi ý thao tác: Khi nói đến lịch bảo trì, chỉ ngược lại ý Maintenance Filter ở slide 8.');

/* ---------- Slide 11 ---------- */
H1('Slide 11 – Actor chính – Member');
META('Thời gian gợi ý: ≈ 1 phút 30 giây');
META('Trọng tâm trên slide: Member ở giữa với mười chức năng');
P('Member là người dùng chính, và là người thực sự hưởng lợi từ những gì hai vai trò trước chuẩn bị. Các chức năng của Member có thể hiểu theo một hành trình bốn giai đoạn.');
P('Giai đoạn đầu là bắt đầu: Member làm khảo sát để hệ thống hiểu mình, từ đó xem trước kế hoạch tập luyện được đề xuất. Giai đoạn thứ hai là khám phá: Member duyệt thư viện nội dung, đánh dấu bài tập yêu thích, tự tạo bài tập và buổi tập cá nhân của riêng mình, và gửi phản hồi cho đội ngũ.');
P('Giai đoạn thứ ba là cốt lõi: Member tập cùng Camera AI, nơi MediaPipe theo dõi cơ thể, sau đó xem lại độ chính xác của buổi tập, và trò chuyện với AI hỗ trợ khi cần giải đáp. Giai đoạn cuối là theo dõi: Member xem mình tập đều đặn đến đâu và theo dõi sức khỏe, tiến độ qua các chỉ số.');
P('Bốn giai đoạn này tạo thành một vòng khép kín: lập kế hoạch, tập luyện, nhận phản hồi, theo dõi tiến độ. Đó cũng là điều chúng em còn thiếu ở cách tập rời rạc hiện nay.');
IT('Chuyển slide: Bây giờ, chúng em xin đi theo hành trình của một Member bằng bốn luồng nghiệp vụ chính, bắt đầu từ lúc họ đăng nhập lần đầu.');
IT('Gợi ý thao tác: Nhóm các biểu tượng theo nghĩa: khởi đầu, khám phá, tập luyện, theo dõi.');

/* ---------- Slide 12 ---------- */
H1('Slide 12 – Luồng nghiệp vụ 1 – Khảo sát đầu vào và đề xuất bài tập');
META('Thời gian gợi ý: ≈ 1 phút 30 giây');
META('Trọng tâm trên slide: Bảy bước từ lần đăng nhập đầu đến kế hoạch tập luyện được đề xuất');
P('Luồng đầu tiên chính là khoảnh khắc người dùng gặp CalisHealth lần đầu, và cũng là nơi giá trị hướng dẫn cá nhân hóa được tạo ra.');
P('Khi Member đăng nhập lần đầu, họ trả lời các câu hỏi khảo sát, rồi làm bài kiểm tra trình độ. Hệ thống xác thực và lưu lại các câu trả lời. Đến đây, hệ thống bắt đầu làm việc: nó chấm điểm kết quả dựa trên bảng benchmark mà Content Manager đã cấu hình ở slide chín. Tiếp theo, hệ thống áp dụng các quy tắc, và cuối cùng sinh ra kế hoạch tập luyện được đề xuất.');
P('Nhờ vậy, người dùng không phải tự đoán mình nên bắt đầu từ đâu. Một người mới sẽ không bị đẩy vào kỹ năng quá khó, và một người đã có nền tảng cũng không mất thời gian với những động tác cơ bản. Điều này giải quyết trực tiếp vấn đề ba: chọn bài tập không phù hợp trình độ.');
IT('Chuyển slide: Khi đã có kế hoạch, người dùng sẽ muốn tìm hiểu kỹ từng bài tập trong đó. Đó là lúc thư viện bài tập vào cuộc.');
IT('Gợi ý thao tác: Hàng trên đi từ trái sang phải (1 đến 4), hàng dưới đi từ phải sang trái (5 đến 7).');

/* ---------- Slide 13 ---------- */
H1('Slide 13 – Luồng nghiệp vụ 2 – Thư viện bài tập và buổi tập của hệ thống');
META('Thời gian gợi ý: ≈ 1 phút 30 giây');
META('Trọng tâm trên slide: Sáu bước từ trang chủ đến bắt đầu buổi tập');
P('Luồng thứ hai bắt đầu khi Member muốn tự khám phá. Từ Trang chủ, họ vào Thư viện, rồi chọn nhóm bài tập của hệ thống, phân theo mục tiêu kỹ năng hoặc sức khỏe.');
P('Khi chọn một bài, họ vào trang chi tiết, nơi có video demo, hướng dẫn từng bước, hình minh họa giải phẫu và quy tắc số lần lặp hoặc thời gian giữ. Đây chính là nội dung có chuẩn mực mà vấn đề một đã nói là còn thiếu.');
P('Từ trang chi tiết, người dùng có thể mở cây bài tập Calisthenics. Cây này cho thấy bài tập đang xem nằm ở đâu trong lộ trình, nó đứng sau những bài nền tảng nào và mở ra những biến thể khó hơn nào, theo các quy tắc mở khóa. Chính điều này giúp giải quyết vấn đề thiếu kỹ năng nền tảng.');
P('Và khi đã sẵn sàng, người dùng bấm Start Workout để bắt đầu tập ngay. Thư viện không chỉ để đọc, mà nối thẳng vào buổi tập thực tế.');
IT('Chuyển slide: Thư viện hệ thống do Content Manager xây dựng. Nhưng một cộng đồng tập luyện thì cũng cần chỗ để chính thành viên đóng góp. Đó là luồng thứ ba.');
IT('Gợi ý thao tác: Trang chủ → Thư viện → Bài tập hệ thống → Trang chi tiết → Cây bài tập → Start Workout.');

/* ---------- Slide 14 ---------- */
H1('Slide 14 – Luồng nghiệp vụ 3 – Bài tập do thành viên đóng góp');
META('Thời gian gợi ý: ≈ 1 phút 30 giây');
META('Trọng tâm trên slide: Tạo bài tập cá nhân, quét nội dung, kiểm duyệt và chia sẻ');
P('Ở luồng thứ ba, Member không chỉ là người dùng mà còn có thể là người đóng góp. Từ Thư viện, họ vào danh sách bài tập do thành viên cung cấp và tạo một bài tập cá nhân.');
P('Nhưng khi nội dung được mở cho cộng đồng, chất lượng và sự an toàn trở thành vấn đề. Vì vậy, trước khi bài tập được chia sẻ, hệ thống kiểm tra hai lớp. Lớp thứ nhất là video tập luyện, được quét bằng MediaPipe: hệ thống xác nhận có người thực sự trong khung hình, có chuyển động, và độ dài video nằm trong khoảng hai đến một trăm tám mươi giây. Lớp thứ hai là bộ lọc nội dung nhạy cảm và thô tục cho tiêu đề, mô tả và hướng dẫn.');
P('Những bài cần xem xét sẽ nằm trong danh sách pending moderation, chính là chức năng của Content Manager mà chúng ta đã thấy ở slide chín. Content Manager duyệt và quyết định chấp nhận hay từ chối. Khi bài tập được chấp nhận, nó xuất hiện trong thư viện cộng đồng, và các thành viên khác có thể xem và sử dụng.');
P('Như vậy, thư viện có thể lớn lên cùng cộng đồng, trong khi kiểm duyệt vẫn giữ được chất lượng nội dung.');
IT('Chuyển slide: Cho đến đây, người dùng đã có kế hoạch và có nội dung. Còn bây giờ là phần quan trọng nhất: thực sự tập, và được hệ thống đánh giá.');
IT('Gợi ý thao tác: Trên slide, bước 5 xuất hiện hai lần (Scan Sensitive & Profane Content và Exercise accepted). Nói thành hai bước liên tiếp: quét trước, chấp nhận sau.');

/* ---------- Slide 15 ---------- */
H1('Slide 15 – Luồng nghiệp vụ 4 – Tập luyện hằng ngày với AI theo dõi tư thế và chấm điểm');
META('Thời gian gợi ý: ≈ 2 phút');
META('Trọng tâm trên slide: Tám bước; tính năng cốt lõi của CalisHealth');
P('Đây là luồng quan trọng nhất của CalisHealth, nơi mọi thứ trước đó được kết nối lại.');
P('Mọi thứ bắt đầu từ nội dung chuẩn bị sẵn: Content Manager quản lý các mẫu kế hoạch tập luyện. Member bắt đầu kế hoạch tập hằng ngày từ các mẫu này, và có thể chỉnh lịch tập cho phù hợp thời gian của mình. Họ xem trước cả tuần, và mỗi ngày nhìn thấy thẻ buổi tập của hôm nay.');
P('Đến bước sáu là điểm nhấn của dự án. Member tập cùng MediaPipe. Camera ghi lại cơ thể, MediaPipe nhận diện các điểm mốc và góc khớp, từ đó hệ thống đếm số lần tập hợp lệ và chấm điểm tư thế. Trong lúc tập, khi một khớp lệch khỏi góc chuẩn, hệ thống báo ngay bằng gợi ý sửa tư thế và bằng giọng đọc, để người tập không phải rời mắt khỏi màn hình. Giữa các hiệp, đồng hồ đếm ngược thời gian nghỉ giúp nhịp tập được giữ đều. Đây là cách chúng em trả lời vấn đề tập sai kỹ thuật mà người tự tập thường không tự nhận ra.');
P('Sau buổi tập, ở bước bảy, Member nhận kết quả của ngày hôm nay và xem phần chỉnh sửa tư thế, kèm các gợi ý cải thiện. Nếu vẫn còn thắc mắc, ở bước tám, họ trò chuyện với AI hỗ trợ chạy bằng Gemini, và hệ thống có phương án dự phòng khi dịch vụ AI không khả dụng.');
P('Tóm lại, luồng này đáp ứng cả bốn nhu cầu chưa được đáp ứng mà chúng em nêu ở đầu: hướng dẫn cá nhân hóa, phản hồi tư thế, lộ trình có cấu trúc và khả năng nhìn thấy tiến độ.');
IT('Chuyển slide: Câu hỏi tự nhiên là: so với những sản phẩm đã có trên thị trường, CalisHealth khác ở điểm nào? Chúng em tổng hợp ở slide tiếp theo.');
IT('Gợi ý thao tác: Hàng trên 1 đến 4, hàng dưới từ phải sang trái 5 đến 8. Dành nhiều thời gian nhất cho bước 6 và 7.');

/* ---------- Slide 16 ---------- */
H1('Slide 16 – Các tính năng cải tiến');
META('Thời gian gợi ý: ≈ 2 phút');
META('Trọng tâm trên slide: Bảng so sánh: nhóm tính năng, thứ đã tham khảo từ sản phẩm hiện có, cải tiến của CalisHealth');
P('Bảng này so sánh CalisHealth với các sản phẩm hiện có. Cột giữa là những gì sản phẩm khác đã làm và chúng em tham khảo, cột phải là phần CalisHealth bổ sung. Chúng em xin gom mười bốn dòng thành ba thông điệp.');
P('Thông điệp thứ nhất: với các tính năng nền tảng, chúng em kế thừa rồi làm sâu hơn. Ví dụ, thư viện bài tập thông thường chỉ có video và hướng dẫn từng bước, chúng em thêm hình minh họa giải phẫu và quy tắc REPS hoặc HOLD. Việc lọc theo nhóm cơ và trình độ được mở rộng thành lọc theo chế độ, danh mục, mục tiêu, kỹ năng và trạng thái. Kế hoạch tập có ma trận kế hoạch, lịch chỉnh sửa được và theo dõi trạng thái. Nhật ký và biểu đồ được nâng lên thành phân tích và bách phân vị sức khỏe. Phần động lực có bảng xếp hạng hằng tuần và điểm sức khỏe, và bài tập khởi động được tổ chức thành các nhóm Push, Pull, Legs và Core.');
P('Thông điệp thứ hai, và quan trọng nhất: những tính năng mà các sản phẩm tham khảo chưa có, ở những dòng có dấu gạch giữa. Đó là đánh giá tư thế bằng MediaPipe cùng chấm điểm động tác, hướng dẫn chỉnh sửa sau buổi tập, cảnh báo rủi ro sức khỏe và chống chỉ định, hỏi đáp bằng Gemini có phương án dự phòng, và hệ thống quản trị với vai trò rõ ràng. Cùng với đó là quy tắc mở khóa có thể cấu hình cho cây kỹ năng, chia sẻ nội dung cộng đồng có kiểm duyệt, và quy trình khảo sát bốn bước với phân loại trình độ động, trong khi các sản phẩm khác chưa công khai quy trình đầu vào.');
P('Thông điệp thứ ba là chất lượng kỹ thuật: 129 migration được đánh phiên bản bằng Flyway, hơn 2.300 bài kiểm thử ở phía back-end, và bộ tài liệu OpenAPI tự sinh. Điều này cho thấy CalisHealth được xây dựng như một hệ thống có kiểm thử và bảo trì được, chứ không chỉ là giao diện mẫu.');
IT('Chuyển slide: Dù vậy, chúng em hiểu sản phẩm vẫn còn những giới hạn. Chúng em xin thẳng thắn trình bày ở slide tiếp theo.');
IT('Gợi ý thao tác: Không đọc hết 14 dòng. Dừng lâu ở các dòng có dấu gạch ở cột giữa, vì đó là điểm khác biệt thật sự.');

/* ---------- Slide 17 ---------- */
H1('Slide 17 – Hạn chế');
META('Thời gian gợi ý: ≈ 1 phút');
META('Trọng tâm trên slide: Sáu hạn chế trong lưới 2×3');
P('Hiện tại CalisHealth còn sáu hạn chế, và chúng em xin nhóm lại để thấy được hướng phát triển.');
P('Nhóm thứ nhất liên quan đến nội dung và quy mô. Thư viện bài tập còn nhỏ, đang dùng dữ liệu mẫu, và cần nội dung thật cùng video demo. Nền tảng hiện chạy như một ứng dụng demo nội bộ nên chưa có hệ thống thanh toán, và chỉ truy cập được qua web, chưa có ứng dụng di động.');
P('Nhóm thứ hai liên quan đến mức độ thông minh của huấn luyện. Kế hoạch hằng tuần chưa tự điều chỉnh theo tiến độ, tức là chưa có lập kế hoạch AI thích ứng. Trong lúc tập đã có cảnh báo tư thế tức thời và đếm số lần, nhưng phần phân tích sâu, chấm điểm và chỉnh sửa chi tiết vẫn được đưa ra sau buổi tập, chưa có huấn luyện viên ảo hội thoại theo thời gian thực. Và hệ thống mới có thông báo trong ứng dụng, chưa có thông báo đẩy ra thiết bị để nhắc lịch tập tự động.');
P('Những điều này cũng chính là hướng phát triển tiếp theo: mở rộng nội dung, thêm kế hoạch thích ứng, phản hồi theo thời gian thực, nhắc lịch tự động và ứng dụng di động.');
IT('Chuyển slide: Và đó cũng là điểm chúng em xin kết lại bài trình bày.');
IT('Gợi ý thao tác: Trình bày bình tĩnh, nhấn vào hướng phát triển ở câu cuối.');

/* ---------- Slide 18 ---------- */
H1('Slide 18 – Lời cảm ơn');
META('Thời gian gợi ý: ≈ 30 giây');
META('Trọng tâm trên slide: Slide kết');
P('Quay lại câu hỏi mở đầu: làm sao biết mình đang tập đúng? Chúng em xây dựng CalisHealth để người tự tập Calisthenics không còn phải tự mò mẫm. Từ khảo sát đầu vào, kế hoạch cá nhân hóa, thư viện có lộ trình đến AI theo dõi tư thế, hệ thống đưa họ từ chỗ chỉ có bài tập để tập, đến tập luyện có cấu trúc, đúng động tác và tiến bộ từng bước.');
P('Chúng em xin chân thành cảm ơn thầy Bùi Ngọc Anh và hội đồng đã lắng nghe. Chúng em rất sẵn lòng nhận câu hỏi và góp ý từ thầy cô.');
IT('Gợi ý thao tác: Giữ giao tiếp bằng mắt. Chuẩn bị trả lời: vì sao dùng pipeline AI bất đồng bộ, vì sao dùng cả Gemini và OpenAI, và cách chấm điểm tư thế hoạt động ra sao.');

/* ---------- Phụ lục ---------- */
H1('Phụ lục – Những điểm đã cập nhật theo hệ thống hiện tại');
B('Số liệu kỹ thuật: 129 migration Flyway và hơn 2.300 bài kiểm thử back-end (trước đây ghi “hơn 90 migration, 2.205 bài kiểm thử”).');
B('Tầng Client: giao diện dùng TailwindCSS cùng bộ component MUI, có đa ngôn ngữ Việt – Anh bằng i18next; mã nguồn chia theo features, pages, components, hooks, context, api, i18n, utils.');
B('Lớp AI: mặc định ưu tiên Gemini, có thể chuyển sang OpenAI bằng cấu hình (AI_PROVIDER), đúng với kiến trúc có cả Gemini API và OpenAI API.');
B('Luồng bài tập do thành viên đóng góp: ngoài bộ lọc văn bản nhạy cảm, video còn được quét bằng MediaPipe (có người trong khung hình, có chuyển động, độ dài 2–180 giây) trước khi Content Manager duyệt.');
B('Luồng tập luyện: bổ sung đồng hồ đếm ngược nghỉ giữa hiệp và gợi ý sửa tư thế bằng giọng đọc trong lúc tập.');
B('Hạn chế: nói chính xác là phản hồi trong lúc tập mới ở mức cảnh báo tư thế và đếm số lần; thông báo hiện có trong ứng dụng, chưa có thông báo đẩy ra thiết bị.');

/* ---------- Render ---------- */
const children = blocks.map((b) => {
  switch (b.type) {
    case 'h1':
      return new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 320, after: 120 }, children: [new TextRun({ text: b.text })] });
    case 'h2':
      return new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 100 }, children: [new TextRun({ text: b.text })] });
    case 'meta':
      return new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: b.text, bold: true, size: 21, color: '555555' })] });
    case 'italic':
      return new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: b.text, italics: true, size: 21, color: '666666' })] });
    case 'bullet':
      return new Paragraph({ bullet: { level: 0 }, spacing: { after: 60 }, children: [new TextRun({ text: b.text, size: 22 })] });
    default:
      return new Paragraph({ spacing: { after: 120 }, alignment: AlignmentType.JUSTIFIED, children: [new TextRun({ text: b.text, size: 22 })] });
  }
});

const doc = new Document({
  styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
  sections: [{ children }],
});

Packer.toBuffer(doc).then((buf) => {
  try {
    fs.writeFileSync(OUT, buf);
    console.log('Saved: ' + OUT);
  } catch (e) {
    const alt = OUT.replace(/\.docx$/, ' (2).docx');
    fs.writeFileSync(alt, buf);
    console.log('Target locked, saved instead: ' + alt);
  }
});
