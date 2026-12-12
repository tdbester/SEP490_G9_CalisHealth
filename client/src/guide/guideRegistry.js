/**
 * Khai báo toàn bộ tour hướng dẫn.
 *
 * Mỗi tour gồm:
 *   - `route`:     màn hình gắn với tour
 *   - `aliases`:   các URL khác cùng màn (vd /library/favorites và /favorites)
 *   - `autoStart`: tự mở lần đầu người dùng vào màn này
 *   - `steps`:     danh sách bước, mỗi bước có
 *       · `target`:    giá trị thuộc tính `data-guide` trên phần tử cần làm sáng
 *       · `key`:       khoá i18n trong namespace `guide`
 *       · `placement`: card đặt ở đâu so với target (mặc định "bottom")
 *
 * Thêm bước mới: thêm `data-guide="..."` vào JSX rồi khai báo ở đây, cuối cùng
 * thêm nội dung vào guide.js của cả `en` và `vi`. Script `npm run test:guide`
 * sẽ báo nếu registry và code lệch nhau.
 */

const defineTour = (route, steps, extra = {}) => ({ route, steps, autoStart: true, ...extra });

export const TOURS = {
  // ── MEMBER ────────────────────────────────────────────────────────────────
  /**
   * Tour chính ở dashboard. Tự mở lần đầu member vào dashboard — kể cả khi
   * member bỏ qua survey onboarding (không có cờ pending từ màn kết quả).
   */
  "member-onboarding": defineTour("/", [
    { target: "dashboard-plan", key: "dashboardPlan", placement: "bottom" },
    { target: "dashboard-explore", key: "dashboardExplore", placement: "top" },
    { target: "dashboard-progress", key: "dashboardProgress", placement: "top" },
    { target: "nav-library", key: "navLibrary", placement: "right" },
    { target: "nav-tracking", key: "navTracking", placement: "right" },
    { target: "topbar-streak", key: "topbarStreak", placement: "bottom" },
    { target: "topbar-avatar", key: "topbarAvatar", placement: "bottom" },
  ]),

  "member-library": defineTour("/library", [
    { target: "library-header", key: "libraryHeader", placement: "bottom" },
    { target: "library-exercises", key: "libraryExercises", placement: "top" },
    { target: "library-workouts", key: "libraryWorkouts", placement: "top" },
    { target: "nav-favorites", key: "navFavorites", placement: "right" },
  ]),

  "member-plan": defineTour("/plan", [
    { target: "plan-header", key: "planHeader", placement: "bottom" },
    { target: "plan-workout", key: "planWorkout", placement: "top" },
    { target: "plan-start", key: "planStart", placement: "top" },
  ]),

  "member-tracking": defineTour("/tracking", [
    { target: "tracking-hero", key: "trackingHero", placement: "bottom" },
    { target: "tracking-metrics", key: "trackingMetrics", placement: "top" },
    { target: "tracking-bmi", key: "trackingBmi", placement: "top" },
    { target: "tracking-history", key: "trackingHistory", placement: "top" },
  ]),

  "member-pose": defineTour("/session/tracking", [
    { target: "pose-stage", key: "poseStage", placement: "right" },
    { target: "pose-panel", key: "posePanel", placement: "left" },
    { target: "pose-demo", key: "poseDemo", placement: "left" },
  ]),

  "member-leaderboard": defineTour("/leaderboard", [
    { target: "leaderboard-hero", key: "leaderboardHero", placement: "bottom" },
    { target: "leaderboard-podium", key: "leaderboardPodium", placement: "bottom" },
    { target: "leaderboard-filter", key: "leaderboardFilter", placement: "bottom" },
    { target: "leaderboard-table", key: "leaderboardTable", placement: "top" },
  ]),

  "member-favorites": defineTour(
    "/library/favorites",
    [
      { target: "favorites-header", key: "favoritesHeader", placement: "bottom" },
      { target: "favorites-tabs", key: "favoritesTabs", placement: "bottom" },
      { target: "favorites-list", key: "favoritesList", placement: "top" },
    ],
    { aliases: ["/favorites"] },
  ),

  "member-feedback": defineTour(
    "/library/feedback",
    [
      { target: "feedback-header", key: "feedbackHeader", placement: "bottom" },
      { target: "feedback-tabs", key: "feedbackTabs", placement: "bottom" },
      { target: "feedback-list", key: "feedbackList", placement: "top" },
    ],
    { aliases: ["/feedback"] },
  ),

  "member-streak": defineTour("/day-streak", [
    { target: "streak-header", key: "streakHeader", placement: "bottom" },
    { target: "streak-calendar", key: "streakCalendar", placement: "bottom" },
    { target: "streak-stats", key: "streakStats", placement: "left" },
  ]),

  // ── CONTENT MANAGER ───────────────────────────────────────────────────────
  "cm-dashboard": defineTour("/content/dashboard", [
    { target: "cm-dashboard-header", key: "cmDashboardHeader", placement: "bottom" },
    { target: "cm-dashboard-cards", key: "cmDashboardCards", placement: "top" },
    { target: "nav-cm-exercises", key: "cmNavExercises", placement: "right" },
    { target: "nav-cm-templates", key: "cmNavTemplates", placement: "right" },
    { target: "nav-cm-feedback", key: "cmNavFeedback", placement: "right" },
  ]),

  "cm-exercises": defineTour("/content/exercises", [
    { target: "cm-exercises-header", key: "cmExercisesHeader", placement: "bottom" },
    { target: "cm-exercises-list", key: "cmExercisesList", placement: "top" },
  ]),

  "cm-templates": defineTour("/content/daily-training-plans", [
    { target: "cm-templates-header", key: "cmTemplatesHeader", placement: "bottom" },
    { target: "cm-templates-list", key: "cmTemplatesList", placement: "top" },
  ]),

  "cm-rhythm-rules": defineTour("/content/weekly-rhythm-rules", [
    { target: "cm-rhythm-header", key: "cmRhythmHeader", placement: "bottom" },
    { target: "cm-rhythm-list", key: "cmRhythmList", placement: "top" },
  ]),

  "cm-equipment": defineTour("/content/equipment-substitutions", [
    { target: "cm-equipment-header", key: "cmEquipmentHeader", placement: "bottom" },
    { target: "cm-equipment-list", key: "cmEquipmentList", placement: "top" },
  ]),

  "cm-progression": defineTour("/content/progression-rules", [
    { target: "cm-progression-header", key: "cmProgressionHeader", placement: "bottom" },
    { target: "cm-progression-list", key: "cmProgressionList", placement: "top" },
  ]),

  "cm-level-criteria": defineTour("/content/benchmark-criteria", [
    { target: "cm-levels-header", key: "cmLevelsHeader", placement: "bottom" },
    { target: "cm-levels-list", key: "cmLevelsList", placement: "top" },
  ]),

  "cm-feedback": defineTour("/content/feedback", [
    { target: "cm-feedback-header", key: "cmFeedbackHeader", placement: "bottom" },
    { target: "cm-feedback-list", key: "cmFeedbackList", placement: "top" },
  ]),

  // ── ADMIN ─────────────────────────────────────────────────────────────────
  "admin-dashboard": defineTour("/admin/dashboard", [
    { target: "admin-dashboard-stats", key: "adminDashboardStats", placement: "bottom" },
    { target: "admin-dashboard-trend", key: "adminDashboardTrend", placement: "bottom" },
    { target: "nav-admin-users", key: "adminNavUsers", placement: "right" },
    { target: "nav-admin-storage", key: "adminNavStorage", placement: "right" },
    { target: "nav-admin-maintenance", key: "adminNavMaintenance", placement: "right" },
  ]),

  "admin-users": defineTour("/admin/users", [
    { target: "admin-users-header", key: "adminUsersHeader", placement: "bottom" },
    { target: "admin-users-list", key: "adminUsersList", placement: "top" },
  ]),

  "admin-surveys": defineTour("/admin/surveys", [
    { target: "admin-surveys-header", key: "adminSurveysHeader", placement: "bottom" },
    { target: "admin-surveys-list", key: "adminSurveysList", placement: "top" },
  ]),

  "admin-notifications": defineTour("/admin/notifications", [
    { target: "admin-notifications-header", key: "adminNotificationsHeader", placement: "bottom" },
    { target: "admin-notifications-list", key: "adminNotificationsList", placement: "top" },
  ]),

  "admin-storage": defineTour("/admin/storage", [
    { target: "admin-storage-header", key: "adminStorageHeader", placement: "bottom" },
    { target: "admin-storage-tabs", key: "adminStorageTabs", placement: "bottom" },
  ]),

  "admin-maintenance": defineTour("/admin/maintenance", [
    { target: "admin-maintenance-header", key: "adminMaintenanceHeader", placement: "bottom" },
    { target: "admin-maintenance-list", key: "adminMaintenanceList", placement: "top" },
  ]),

  "admin-feedback": defineTour("/admin/feedback", [
    { target: "admin-feedback-header", key: "adminFeedbackHeader", placement: "bottom" },
    { target: "admin-feedback-list", key: "adminFeedbackList", placement: "top" },
  ]),
};

/** Danh sách bước của một tour (rỗng nếu tour không tồn tại). */
export function tourSteps(tourId) {
  const tour = TOURS[tourId];
  if (!tour) return [];
  // `route` khai báo một lần ở tour, nhưng mỗi bước cần biết route của mình để
  // GuideRunner chuyển màn khi bước đó thuộc màn khác.
  return tour.steps.map((step) => ({ route: tour.route, ...step }));
}

/** Các URL của một tour: route chính + alias. */
function routesOf(tour) {
  return [tour.route, ...(tour.aliases ?? [])];
}

/**
 * Tour gắn với URL hiện tại.
 *
 * `prefix: true` dùng cho nút "?" trên topbar: ở màn con như
 * `/content/daily-training-plans/ABC` vẫn mở tour của danh sách. Mặc định so
 * khớp chính xác để không tự bật tour danh sách ở màn tạo mới.
 */
export function tourForRoute(pathname, { prefix = false } = {}) {
  let best = null;
  let bestLength = -1;
  for (const [id, tour] of Object.entries(TOURS)) {
    for (const route of routesOf(tour)) {
      const matches = prefix
        ? pathname === route || pathname.startsWith(`${route}/`)
        : pathname === route;
      if (matches && route.length > bestLength) {
        best = id;
        bestLength = route.length;
      }
    }
  }
  return best;
}

/** Tour tự mở khi vào đúng màn này (khớp chính xác, chưa xem). */
export function autoTourForRoute(pathname) {
  return tourForRoute(pathname);
}

/** Toàn bộ target đang được khai báo — script kiểm tra dùng để đối chiếu code. */
export function declaredTargets() {
  return Object.values(TOURS)
    .flatMap((tour) => tour.steps)
    .map((step) => step.target);
}

