/**
 * Khai báo toàn bộ tour hướng dẫn.
 *
 * Mỗi bước gồm:
 *   - `route`:   màn hình phải đang mở để bước này có nghĩa
 *   - `target`:  giá trị thuộc tính `data-guide` trên phần tử cần làm sáng
 *   - `key`:     khoá i18n trong namespace `guide` (xem i18n/locales/en|vi/guide.js)
 *   - `placement`: card nội dung đặt ở đâu so với target (mặc định "bottom")
 *
 * Thêm bước mới: thêm `data-guide="..."` vào JSX rồi khai báo ở đây, cuối cùng
 * thêm nội dung vào guide.js của cả `en` và `vi`. Script `npm run test:guide`
 * sẽ báo nếu registry và code lệch nhau.
 */

export const TOURS = {
  /**
   * Tour chính ở dashboard. Tự mở lần đầu member vào dashboard — kể cả khi
   * member bỏ qua survey onboarding (không có cờ pending từ màn kết quả).
   * Cờ pending vẫn được đặt sau khi hoàn thành / bỏ qua survey để tour mở
   * ngay cả khi member đã từng thấy tour bị huỷ vì thiếu dữ liệu.
   */
  "member-onboarding": {
    namespace: "member",
    autoStart: true,
    route: "/",
  },

  /** Tour theo ngữ cảnh: mở lần đầu member vào Thư viện. */
  "member-library": {
    namespace: "member",
    autoStart: true,
    route: "/library",
  },

  /** Tour theo ngữ cảnh: mở lần đầu member vào kế hoạch tập hôm nay. */
  "member-plan": {
    namespace: "member",
    autoStart: true,
    route: "/plan",
  },

  /** Tour theo ngữ cảnh: mở lần đầu member vào màn Theo dõi sức khỏe. */
  "member-tracking": {
    namespace: "member",
    autoStart: true,
    route: "/tracking",
  },

  /** Tour theo ngữ cảnh: mở lần đầu member vào màn tập với camera. */
  "member-pose": {
    namespace: "member",
    autoStart: true,
    route: "/session/tracking",
  },
};

/** Các bước của từng tour, tách khỏi metadata để dễ đọc. */
const STEPS = {
  "member-onboarding": [
    { route: "/", target: "dashboard-plan", key: "dashboardPlan", placement: "bottom" },
    { route: "/", target: "dashboard-explore", key: "dashboardExplore", placement: "top" },
    { route: "/", target: "dashboard-progress", key: "dashboardProgress", placement: "top" },
    { route: "/", target: "nav-library", key: "navLibrary", placement: "right" },
    { route: "/", target: "nav-tracking", key: "navTracking", placement: "right" },
    { route: "/", target: "topbar-streak", key: "topbarStreak", placement: "bottom" },
    { route: "/", target: "topbar-avatar", key: "topbarAvatar", placement: "bottom" },
  ],
  "member-library": [
    { route: "/library", target: "library-header", key: "libraryHeader", placement: "bottom" },
    { route: "/library", target: "library-exercises", key: "libraryExercises", placement: "top" },
    { route: "/library", target: "library-workouts", key: "libraryWorkouts", placement: "top" },
    { route: "/library", target: "nav-favorites", key: "navFavorites", placement: "right" },
  ],
  "member-plan": [
    { route: "/plan", target: "plan-header", key: "planHeader", placement: "bottom" },
    { route: "/plan", target: "plan-workout", key: "planWorkout", placement: "top" },
    { route: "/plan", target: "plan-start", key: "planStart", placement: "top" },
  ],
  "member-tracking": [
    { route: "/tracking", target: "tracking-hero", key: "trackingHero", placement: "bottom" },
    { route: "/tracking", target: "tracking-metrics", key: "trackingMetrics", placement: "top" },
    { route: "/tracking", target: "tracking-bmi", key: "trackingBmi", placement: "top" },
    { route: "/tracking", target: "tracking-history", key: "trackingHistory", placement: "top" },
  ],
  "member-pose": [
    { route: "/session/tracking", target: "pose-stage", key: "poseStage", placement: "right" },
    { route: "/session/tracking", target: "pose-panel", key: "posePanel", placement: "left" },
    { route: "/session/tracking", target: "pose-demo", key: "poseDemo", placement: "left" },
  ],
};

/** Tour gắn với route hiện tại (để nút hướng dẫn trên Topbar biết phải mở tour nào). */
export function tourForRoute(route) {
  return Object.entries(TOURS).find(([, tour]) => tour.route === route)?.[0] ?? null;
}

/** Danh sách bước của một tour (rỗng nếu tour không tồn tại). */
export function tourSteps(tourId) {
  return STEPS[tourId] ?? [];
}

/** Toàn bộ target đang được khai báo — script kiểm tra dùng để đối chiếu code. */
export function declaredTargets() {
  return Object.values(STEPS)
    .flat()
    .map((step) => step.target);
}
