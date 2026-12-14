/**
 * In-app guide content (product tour).
 *
 * Every step in `guideRegistry.js` has a `key` that maps to one entry here with
 * a `title` and `body`. Keep each sentence short — one idea per step.
 */
export default {
  common: {
    stepOf: "Step {{current}} of {{total}}",
    skip: "Skip",
    back: "Back",
    next: "Next",
    done: "Done",
  },

  // ── Main tour: right after finishing the survey ─────────────
  dashboardPlan: {
    title: "Today's plan",
    body: "This workout was built from your survey answers. Press the button to start training.",
  },
  dashboardExplore: {
    title: "Explore exercises",
    body: "Pick a muscle group to see matching exercises and workouts.",
  },
  dashboardProgress: {
    title: "Your progress",
    body: "Health, community and favourite exercises are summarised here so you can see how far you have come.",
  },
  navLibrary: {
    title: "Library",
    body: "Everything you can train with: system exercises, community exercises and your own.",
  },
  navTracking: {
    title: "Tracking",
    body: "Check your fitness score, body metrics, BMI and the workouts you have finished.",
  },
  topbarStreak: {
    title: "Training streak",
    body: "This number grows every day you train. Keep the streak alive to build a habit.",
  },
  topbarAvatar: {
    title: "Your account",
    body: "Update your profile, switch language, or replay this guide any time from here.",
  },

  // ── Contextual tour: Library ────────────────────────────────
  libraryHeader: {
    title: "Exercise library",
    body: "Every exercise you can use, grouped by where it comes from.",
  },
  libraryExercises: {
    title: "Exercises",
    body: "System exercises from coaches, community exercises shared by members, and your own.",
  },
  libraryWorkouts: {
    title: "Workouts",
    body: "Complete sessions made of several exercises. Use one as-is or build your own.",
  },
  navFavorites: {
    title: "Favourites",
    body: "Star any exercise to save it and reopen it quickly from here.",
  },

  // ── Contextual tour: Today's plan ───────────────────────────
  planHeader: {
    title: "Plan of the day",
    body: "Each day gets its own workout, following the weekly rhythm you chose.",
  },
  planWorkout: {
    title: "Today's workout",
    body: "The exercise list with sets and rest times. You can swap any exercise for a harder or easier one.",
  },
  planStart: {
    title: "Start training",
    body: "Press to open the training screen. The camera will count your reps for you.",
  },

  // ── Contextual tour: Tracking ───────────────────────────────
  trackingHero: {
    title: "Fitness score",
    body: "A combined score from endurance, strength and consistency. It rises as you train regularly.",
  },
  trackingMetrics: {
    title: "Body metrics",
    body: "Keep your weight and height up to date so BMI and progress stay accurate.",
  },
  trackingBmi: {
    title: "BMI by month",
    body: "The chart shows how your weight has changed month by month.",
  },
  trackingHistory: {
    title: "Workout history",
    body: "Open it to review each session: duration, sets and form score.",
  },

  // ── Contextual tour: Camera tracking ────────────────────────
  poseStage: {
    title: "Camera tracking",
    body: "Step back so your whole body is in frame. Reps are counted and form is scored live.",
  },
  posePanel: {
    title: "Exercise details",
    body: "Your rep count, form score and current joint angle appear here. While the guide is open, the timer and counters pause.",
  },
  poseDemo: {
    title: "Watch the demo",
    body: "Not sure about the movement? Play the demo video before you start.",
  },

  // ── Leaderboard ─────────────────────────────────────────────
  leaderboardHero: {
    title: "Weekly leaderboard",
    body: "Scores reset every week, so everyone has a fresh chance to climb.",
  },
  leaderboardPodium: {
    title: "Top three",
    body: "The three highest scores of the week. Your rank updates as you train.",
  },
  leaderboardFilter: {
    title: "Filter by level",
    body: "You compete against members at your own fitness level. Pick another level to look around.",
  },
  leaderboardTable: {
    title: "Full ranking",
    body: "Every member of this level, plus how far each one moved compared with last week.",
  },

  // ── Favorites ───────────────────────────────────────────────
  favoritesHeader: {
    title: "Your favorites",
    body: "Exercises and workouts you starred are collected here for quick access.",
  },
  favoritesTabs: {
    title: "System and member content",
    body: "Switch between official content and items shared by other members.",
  },
  favoritesList: {
    title: "Saved items",
    body: "Open one to practise it, or remove the star to take it off the list.",
  },

  // ── Feedback ────────────────────────────────────────────────
  feedbackHeader: {
    title: "Feedback & complaints",
    body: "Report a problem or suggest an improvement. The team replies in the same thread.",
  },
  feedbackTabs: {
    title: "Filter by status",
    body: "Every report is tracked from pending to resolved, so you always know where yours stands.",
  },
  feedbackList: {
    title: "Your reports",
    body: "Open a report to read the reply from the team and add more details.",
  },

  // ── Day streak ──────────────────────────────────────────────
  streakHeader: {
    title: "Your day streak",
    body: "The streak counts how many days in a row you have trained.",
  },
  streakCalendar: {
    title: "Training calendar",
    body: "Green days are days you trained. Pick any day to see that session.",
  },
  streakStats: {
    title: "Streak numbers",
    body: "Current streak, personal best and how many sessions you completed this month.",
  },

  // ── Content Manager ─────────────────────────────────────────
  cmDashboardHeader: {
    title: "Content Manager area",
    body: "This is where the training content members see is created and maintained.",
  },
  cmDashboardCards: {
    title: "Management areas",
    body: "Each card opens one content area: exercises, training plans, rules and level criteria.",
  },
  cmNavExercises: {
    title: "Exercise & workout library",
    body: "Review, publish and moderate every exercise and workout, including member submissions.",
  },
  cmNavTemplates: {
    title: "Daily training plans",
    body: "Build the day-by-day plans the survey assigns to each member level.",
  },
  cmNavFeedback: {
    title: "Member feedback",
    body: "Read and answer the reports members send about content.",
  },
  cmExercisesHeader: {
    title: "Exercise list",
    body: "Filter by level, muscle group or status to find the exercise you need to edit.",
  },
  cmExercisesList: {
    title: "Exercise table",
    body: "Open a row to edit it, or use the actions to publish, hide or moderate.",
  },
  cmTemplatesHeader: {
    title: "Daily training plans",
    body: "Each plan defines what a member trains on every scheduled day.",
  },
  cmTemplatesList: {
    title: "Plan table",
    body: "Open a plan to arrange its days, workouts and order of sessions.",
  },
  cmRhythmHeader: {
    title: "Weekly rhythm rules",
    body: "Rhythm rules decide how many sessions per week a level trains.",
  },
  cmRhythmList: {
    title: "Rule table",
    body: "Each row pairs a level and a goal with its number of sessions, weekdays and duration.",
  },
  cmEquipmentHeader: {
    title: "Equipment substitutions",
    body: "Decide which exercise replaces another when a member lacks the equipment.",
  },
  cmEquipmentList: {
    title: "Substitution table",
    body: "Keep the alternatives up to date so no session gets blocked by missing gear.",
  },
  cmProgressionHeader: {
    title: "Progression rules",
    body: "Rules that unlock a harder exercise once a member meets the requirement.",
  },
  cmProgressionList: {
    title: "Rule table",
    body: "Open the exercise tree to see how progressions chain from easier to harder.",
  },
  cmLevelsHeader: {
    title: "Level criteria",
    body: "The score range and formula that place a member in each fitness level.",
  },
  cmLevelsList: {
    title: "Criteria table",
    body: "Edit a level whenever benchmarks or scored exercises change.",
  },
  cmFeedbackHeader: {
    title: "Member feedback",
    body: "Every report about the training content arrives here.",
  },
  cmFeedbackList: {
    title: "Report table",
    body: "Open a report to answer the member and change its status.",
  },

  // ── Admin ───────────────────────────────────────────────────
  adminDashboardStats: {
    title: "System totals",
    body: "Accounts and exercises currently stored in CalisHealth.",
  },
  adminDashboardTrend: {
    title: "Activity trend",
    body: "How much the system is used over time, so you can spot quiet periods.",
  },
  adminNavUsers: {
    title: "Users",
    body: "Create staff accounts and switch members or staff on and off.",
  },
  adminNavStorage: {
    title: "Storage",
    body: "Capacity, media cleanup and upload limits for photos and videos.",
  },
  adminNavMaintenance: {
    title: "Maintenance schedules",
    body: "Plan downtime and lock parts of the app while work is carried out.",
  },
  adminUsersHeader: {
    title: "User management",
    body: "Search by name or email, filter by role and status, then open an account to act on it.",
  },
  adminUsersList: {
    title: "Account table",
    body: "Select several rows at once to activate or deactivate them together.",
  },
  adminSurveysHeader: {
    title: "Survey management",
    body: "The onboarding survey is edited here, in both English and Vietnamese.",
  },
  adminSurveysList: {
    title: "Survey list",
    body: "Open a survey to change its steps, questions and answer options.",
  },
  adminNotificationsHeader: {
    title: "Notifications",
    body: "Send announcements to members, staff groups or everyone.",
  },
  adminNotificationsList: {
    title: "Notification table",
    body: "Status tells you whether a notification is a draft, scheduled or already sent.",
  },
  adminStorageHeader: {
    title: "Storage administration",
    body: "Watch how much space the media library uses before it runs out.",
  },
  adminStorageTabs: {
    title: "Storage sections",
    body: "Capacity, cleanup and upload limits each live in their own tab.",
  },
  adminMaintenanceHeader: {
    title: "Maintenance schedules",
    body: "Create a window and choose which parts of the app are locked during it.",
  },
  adminMaintenanceList: {
    title: "Schedule list",
    body: "A schedule marked as due is running now; active ones lock the selected areas.",
  },
  adminFeedbackHeader: {
    title: "Feedback overview",
    body: "All member feedback across the system, in one place.",
  },
  adminFeedbackList: {
    title: "Feedback table",
    body: "Filter by status or category, then open a report to reply.",
  },
};
