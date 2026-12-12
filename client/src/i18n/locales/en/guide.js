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
    body: "The muscles worked, equipment needed and form tips appear here.",
  },
  poseDemo: {
    title: "Watch the demo",
    body: "Not sure about the movement? Play the demo video before you start.",
  },
};
