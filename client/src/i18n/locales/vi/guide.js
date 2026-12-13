/**
 * Nội dung hướng dẫn sử dụng (tour).
 *
 * Mỗi bước trong `guideRegistry.js` có `key` tương ứng một khoá ở đây, gồm
 * `title` và `body`. Câu ngắn, mỗi bước chỉ nói một việc.
 */
export default {
  common: {
    stepOf: "Bước {{current}}/{{total}}",
    skip: "Bỏ qua",
    back: "Quay lại",
    next: "Tiếp",
    done: "Xong",
  },

  // ── Tour chính: ngay sau khi hoàn thành survey ──────────────
  dashboardPlan: {
    title: "Kế hoạch tập hôm nay",
    body: "Buổi tập được xếp riêng cho bạn dựa trên kết quả khảo sát. Bấm nút này để bắt đầu tập ngay.",
  },
  dashboardExplore: {
    title: "Khám phá bài tập",
    body: "Chọn nhóm cơ bạn muốn luyện để xem các bài tập và buổi tập phù hợp.",
  },
  dashboardProgress: {
    title: "Tiến độ của bạn",
    body: "Sức khỏe, cộng đồng và bài tập yêu thích được tổng hợp ở đây để bạn thấy mình đang đi đến đâu.",
  },
  navLibrary: {
    title: "Thư viện",
    body: "Nơi chứa toàn bộ bài tập: hệ thống, cộng đồng và bài do chính bạn tạo.",
  },
  navTracking: {
    title: "Theo dõi",
    body: "Xem điểm thể lực, chỉ số cơ thể, BMI và lịch sử những buổi tập đã hoàn thành.",
  },
  topbarStreak: {
    title: "Chuỗi ngày tập",
    body: "Con số này tăng mỗi ngày bạn tập. Duy trì chuỗi để tạo thói quen.",
  },
  topbarAvatar: {
    title: "Tài khoản của bạn",
    body: "Vào đây để cập nhật hồ sơ, đổi ngôn ngữ hoặc xem lại hướng dẫn này bất cứ lúc nào.",
  },

  // ── Tour theo ngữ cảnh: Thư viện ────────────────────────────
  libraryHeader: {
    title: "Thư viện bài tập",
    body: "Tổng hợp mọi bài tập bạn có thể dùng, chia theo nguồn để dễ tìm.",
  },
  libraryExercises: {
    title: "Bài tập",
    body: "Bài hệ thống do chuyên gia tạo, bài cộng đồng do thành viên chia sẻ, và bài cá nhân của bạn.",
  },
  libraryWorkouts: {
    title: "Buổi tập",
    body: "Các buổi tập trọn gói gồm nhiều bài liên tiếp. Chọn buổi có sẵn hoặc tự tạo của riêng bạn.",
  },
  navFavorites: {
    title: "Yêu thích",
    body: "Đánh dấu sao ở bất kỳ bài nào để lưu lại và mở nhanh từ đây.",
  },

  // ── Tour theo ngữ cảnh: Kế hoạch hôm nay ────────────────────
  planHeader: {
    title: "Kế hoạch của ngày",
    body: "Mỗi ngày có một buổi tập riêng, sắp theo lịch tuần bạn đã chọn.",
  },
  planWorkout: {
    title: "Buổi tập hôm nay",
    body: "Danh sách bài tập kèm số hiệp và thời gian nghỉ. Bạn có thể đổi bài khó hơn hoặc dễ hơn.",
  },
  planStart: {
    title: "Bắt đầu tập",
    body: "Bấm để vào màn tập. Camera sẽ theo dõi và đếm số lần cho bạn.",
  },

  // ── Tour theo ngữ cảnh: Theo dõi ────────────────────────────
  trackingHero: {
    title: "Điểm thể lực",
    body: "Điểm tổng hợp từ sức bền, sức mạnh và độ đều đặn. Điểm tăng khi bạn tập đều.",
  },
  trackingMetrics: {
    title: "Chỉ số cơ thể",
    body: "Cập nhật cân nặng và chiều cao để hệ thống tính BMI và theo dõi thay đổi.",
  },
  trackingBmi: {
    title: "BMI theo tháng",
    body: "Biểu đồ cho thấy cân nặng của bạn thay đổi thế nào qua từng tháng.",
  },
  trackingHistory: {
    title: "Lịch sử tập",
    body: "Mở ra để xem lại từng buổi tập: thời gian, số hiệp và điểm form.",
  },

  // ── Tour theo ngữ cảnh: Tập với camera ──────────────────────
  poseStage: {
    title: "Camera theo dõi",
    body: "Đứng lùi lại để toàn thân vào khung hình. Hệ thống đếm số lần và chấm điểm form theo thời gian thực.",
  },
  posePanel: {
    title: "Thông tin bài tập",
    body: "Số lần đếm, điểm tư thế và góc khớp hiện tại ở đây. Trong lúc hướng dẫn đang mở, đồng hồ và bộ đếm tạm dừng.",
  },
  poseDemo: {
    title: "Xem động tác mẫu",
    body: "Chưa chắc cách làm đúng? Bấm để xem video minh hoạ trước khi tập.",
  },

  // ── Bảng xếp hạng ───────────────────────────────────────────
  leaderboardHero: {
    title: "Bảng xếp hạng tuần",
    body: "Điểm được tính lại mỗi tuần, nên tuần nào cũng có cơ hội leo hạng.",
  },
  leaderboardPodium: {
    title: "Ba vị trí dẫn đầu",
    body: "Ba điểm cao nhất của tuần. Hạng của bạn tăng dần khi bạn tập đều.",
  },
  leaderboardFilter: {
    title: "Lọc theo trình độ",
    body: "Bạn thi đua với những thành viên cùng trình độ. Chọn trình độ khác để xem thử.",
  },
  leaderboardTable: {
    title: "Bảng đầy đủ",
    body: "Toàn bộ thành viên của trình độ này, kèm mức thay đổi so với tuần trước.",
  },

  // ── Yêu thích ───────────────────────────────────────────────
  favoritesHeader: {
    title: "Nội dung yêu thích",
    body: "Các bài tập và buổi tập bạn đánh dấu sao được gom ở đây để mở nhanh.",
  },
  favoritesTabs: {
    title: "Nội dung hệ thống và cộng đồng",
    body: "Chuyển qua lại giữa nội dung chính thức và nội dung do thành viên chia sẻ.",
  },
  favoritesList: {
    title: "Danh sách đã lưu",
    body: "Mở một mục để tập ngay, hoặc bỏ dấu sao để xoá khỏi danh sách.",
  },

  // ── Góp ý ───────────────────────────────────────────────────
  feedbackHeader: {
    title: "Góp ý & khiếu nại",
    body: "Báo lỗi hoặc đề xuất cải tiến. Đội ngũ trả lời ngay trong cùng một đơn.",
  },
  feedbackTabs: {
    title: "Lọc theo trạng thái",
    body: "Mỗi đơn được theo dõi từ lúc chờ xử lý đến khi xong, bạn luôn biết đơn mình đang ở đâu.",
  },
  feedbackList: {
    title: "Các đơn của bạn",
    body: "Mở một đơn để đọc trả lời của đội ngũ và bổ sung thêm thông tin.",
  },

  // ── Chuỗi ngày tập ──────────────────────────────────────────
  streakHeader: {
    title: "Chuỗi ngày tập của bạn",
    body: "Chuỗi đếm số ngày bạn tập liên tiếp không nghỉ.",
  },
  streakCalendar: {
    title: "Lịch tập luyện",
    body: "Ngày tô xanh là ngày bạn đã tập. Chọn một ngày để xem buổi tập hôm đó.",
  },
  streakStats: {
    title: "Các con số của chuỗi",
    body: "Chuỗi hiện tại, kỷ lục cá nhân và số buổi đã hoàn thành trong tháng này.",
  },

  // ── Content Manager ─────────────────────────────────────────
  cmDashboardHeader: {
    title: "Khu quản lý nội dung",
    body: "Đây là nơi tạo và duy trì nội dung huấn luyện mà thành viên nhìn thấy.",
  },
  cmDashboardCards: {
    title: "Các nhóm quản lý",
    body: "Mỗi thẻ mở một mảng: bài tập, kế hoạch tập, quy tắc và tiêu chí trình độ.",
  },
  cmNavExercises: {
    title: "Kho bài tập & buổi tập",
    body: "Duyệt, xuất bản và kiểm duyệt toàn bộ bài tập, buổi tập, kể cả bài thành viên gửi.",
  },
  cmNavTemplates: {
    title: "Kế hoạch tập theo ngày",
    body: "Xây kế hoạch từng ngày mà khảo sát sẽ gán cho mỗi trình độ.",
  },
  cmNavFeedback: {
    title: "Phản hồi của thành viên",
    body: "Đọc và trả lời các góp ý mà thành viên gửi về nội dung.",
  },
  cmExercisesHeader: {
    title: "Danh sách bài tập",
    body: "Lọc theo trình độ, nhóm cơ hoặc trạng thái để tìm đúng bài cần sửa.",
  },
  cmExercisesList: {
    title: "Bảng bài tập",
    body: "Mở một dòng để sửa, hoặc dùng các nút thao tác để xuất bản, ẩn hay kiểm duyệt.",
  },
  cmTemplatesHeader: {
    title: "Kế hoạch tập theo ngày",
    body: "Mỗi kế hoạch quy định thành viên tập gì vào từng ngày đã xếp.",
  },
  cmTemplatesList: {
    title: "Bảng kế hoạch",
    body: "Mở một kế hoạch để sắp các ngày, buổi tập và thứ tự các buổi.",
  },
  cmRhythmHeader: {
    title: "Nhịp tuần",
    body: "Quy tắc nhịp tuần quyết định mỗi trình độ tập bao nhiêu buổi một tuần.",
  },
  cmRhythmList: {
    title: "Bảng quy tắc",
    body: "Mỗi dòng ghép một trình độ với mục tiêu, số buổi, các thứ trong tuần và thời lượng.",
  },
  cmEquipmentHeader: {
    title: "Bài thay thế theo dụng cụ",
    body: "Quyết định bài nào thay cho bài nào khi thành viên thiếu dụng cụ.",
  },
  cmEquipmentList: {
    title: "Bảng bài thay thế",
    body: "Giữ các phương án luôn đúng để buổi tập không bị chặn vì thiếu dụng cụ.",
  },
  cmProgressionHeader: {
    title: "Quy tắc tiến bộ",
    body: "Quy tắc mở khoá bài khó hơn khi thành viên đạt yêu cầu của bài trước.",
  },
  cmProgressionList: {
    title: "Bảng quy tắc",
    body: "Mở cây bài tập để xem các bậc tiến bộ nối từ dễ đến khó thế nào.",
  },
  cmLevelsHeader: {
    title: "Tiêu chí trình độ",
    body: "Khoảng điểm và công thức quyết định một thành viên thuộc trình độ nào.",
  },
  cmLevelsList: {
    title: "Bảng tiêu chí",
    body: "Sửa một trình độ khi thang điểm hoặc bài tập tính điểm thay đổi.",
  },
  cmFeedbackHeader: {
    title: "Phản hồi của thành viên",
    body: "Mọi góp ý về nội dung huấn luyện đều được gửi về đây.",
  },
  cmFeedbackList: {
    title: "Bảng đơn góp ý",
    body: "Mở một đơn để trả lời thành viên và đổi trạng thái xử lý.",
  },

  // ── Admin ───────────────────────────────────────────────────
  adminDashboardStats: {
    title: "Tổng quan hệ thống",
    body: "Số tài khoản và bài tập hiện có trong CalisHealth.",
  },
  adminDashboardTrend: {
    title: "Xu hướng hoạt động",
    body: "Mức sử dụng hệ thống theo thời gian, giúp bạn nhận ra giai đoạn ít hoạt động.",
  },
  adminNavUsers: {
    title: "Người dùng",
    body: "Tạo tài khoản nhân sự và bật/tắt thành viên hoặc nhân sự.",
  },
  adminNavStorage: {
    title: "Lưu trữ",
    body: "Dung lượng, dọn tệp và giới hạn tải lên cho ảnh và video.",
  },
  adminNavMaintenance: {
    title: "Lịch bảo trì",
    body: "Lên lịch tạm ngưng và khoá từng phần của ứng dụng trong lúc bảo trì.",
  },
  adminUsersHeader: {
    title: "Quản lý người dùng",
    body: "Tìm theo tên hoặc email, lọc theo vai trò và trạng thái, rồi mở tài khoản để thao tác.",
  },
  adminUsersList: {
    title: "Bảng tài khoản",
    body: "Chọn nhiều dòng cùng lúc để bật hoặc tắt hàng loạt.",
  },
  adminSurveysHeader: {
    title: "Quản lý khảo sát",
    body: "Khảo sát onboarding được sửa ở đây, với cả bản tiếng Anh và tiếng Việt.",
  },
  adminSurveysList: {
    title: "Danh sách khảo sát",
    body: "Mở một khảo sát để sửa các bước, câu hỏi và lựa chọn trả lời.",
  },
  adminNotificationsHeader: {
    title: "Thông báo",
    body: "Gửi thông báo cho thành viên, nhóm nhân sự hoặc toàn hệ thống.",
  },
  adminNotificationsList: {
    title: "Bảng thông báo",
    body: "Cột trạng thái cho biết thông báo đang là nháp, đã hẹn giờ hay đã gửi.",
  },
  adminStorageHeader: {
    title: "Quản trị lưu trữ",
    body: "Theo dõi dung lượng thư viện ảnh/video đang dùng trước khi hết chỗ.",
  },
  adminStorageTabs: {
    title: "Các mục lưu trữ",
    body: "Dung lượng, dọn tệp và giới hạn tải lên nằm ở ba tab riêng.",
  },
  adminMaintenanceHeader: {
    title: "Lịch bảo trì",
    body: "Tạo khung giờ bảo trì và chọn phần nào của ứng dụng bị khoá trong lúc đó.",
  },
  adminMaintenanceList: {
    title: "Danh sách lịch",
    body: "Lịch đang chạy được đánh dấu là đến giờ; lịch đang hoạt động sẽ khoá các khu đã chọn.",
  },
  adminFeedbackHeader: {
    title: "Tổng hợp góp ý",
    body: "Toàn bộ góp ý của thành viên trong hệ thống, gom về một chỗ.",
  },
  adminFeedbackList: {
    title: "Bảng góp ý",
    body: "Lọc theo trạng thái hoặc danh mục, rồi mở một đơn để trả lời.",
  },
};
