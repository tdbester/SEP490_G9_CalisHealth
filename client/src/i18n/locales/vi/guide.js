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
    body: "Nhóm cơ đang dùng, dụng cụ cần thiết và các lưu ý về tư thế hiện ở đây.",
  },
  poseDemo: {
    title: "Xem động tác mẫu",
    body: "Chưa chắc cách làm đúng? Bấm để xem video minh hoạ trước khi tập.",
  },
};
