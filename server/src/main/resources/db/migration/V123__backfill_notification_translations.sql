-- Backfill bản tiếng Việt cho các thông báo đã có trước khi thêm cột song ngữ.
--
-- V122 mới chỉ thêm cột title_vi/message_vi; các dòng cũ vẫn NULL nên member
-- chọn tiếng Việt vẫn đọc nội dung tiếng Anh. Ở đây dịch tay đúng những thông
-- báo đang có trong DB, khớp theo (id, title) để không ghi đè thông báo do
-- admin tạo sau này trùng tiêu đề.
--
-- Thông báo sinh ra từ nay về sau đã có sẵn bản dịch ngay khi tạo (các service
-- SystemNotificationService, MemberFeedbackService, MaintenanceScheduleService,
-- StorageUsageJob đều set titleVi/messageVi).

UPDATE notifications
SET title_vi = 'Bảo trì định kỳ: Nâng cấp cơ sở dữ liệu',
    message_vi = 'Ứng dụng thành viên sẽ không dùng được từ 18/10 02:00 đến 03:00 UTC trong khi chúng tôi nâng cấp cơ sở dữ liệu.'
WHERE id = 1
  AND title = 'Scheduled maintenance: Database upgrade'
  AND title_vi IS NULL;

UPDATE notifications
SET title_vi = 'Lộ trình kỹ năng mới: Front lever',
    message_vi = 'Theo lộ trình Front lever mới để xây dựng sức mạnh kéo tay thẳng từng bước một.'
WHERE id = 2
  AND title = 'New skill roadmap: Front lever'
  AND title_vi IS NULL;

UPDATE notifications
SET title_vi = 'Chào mừng đến với CalisHealth',
    message_vi = 'Hành trình của bạn bắt đầu từ đây. Khám phá các bài tập và tạo kế hoạch tập luyện phù hợp với bạn.'
WHERE id = 3
  AND title = 'Welcome to CalisHealth'
  AND title_vi IS NULL;

UPDATE notifications
SET title_vi = 'Thử thách tập luyện ngày lễ',
    message_vi = 'Tập ba ngày trong tuần này để nhận huy hiệu đặc biệt và giữ chuỗi ngày tập của bạn.'
WHERE id = 4
  AND title = 'Holiday training challenge'
  AND title_vi IS NULL;

UPDATE notifications
SET title_vi = 'Bài tập mới chờ duyệt',
    message_vi = 'Bài tập "Bird Dog" đang chờ kiểm duyệt.'
WHERE id = 5
  AND title = 'New exercise pending approval'
  AND title_vi IS NULL;

UPDATE notifications
SET title_vi = 'Bài tập đã được duyệt',
    message_vi = 'Bài tập "Bird Dog" bạn gửi đã được duyệt!'
WHERE id = 6
  AND title = 'Exercise submission approved'
  AND title_vi IS NULL;
