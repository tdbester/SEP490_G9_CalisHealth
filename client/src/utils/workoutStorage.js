/** Isolate workout state from previous logins, including expired sessions. */
const OWNER_KEY = "calishealth.workout.owner";
const LEGACY_PROGRESS_KEY = "calishealth.daily.plan.progress";

export function workoutStorageOwner() {
  try {
    const token = localStorage.getItem("token")?.trim();
    if (!token) return null;
    // Login always stores the authenticated email; never use a shared guest key.
    const user = JSON.parse(localStorage.getItem("user") || "null");
    return user?.email?.trim().toLowerCase() || null;
  } catch {
    return null;
  }
}

/** Keep preferences, but discard another member's in-flight sets and results. */
export function ensureWorkoutStorageOwner() {
  const owner = workoutStorageOwner();
  try {
    const previous = sessionStorage.getItem(OWNER_KEY);
    if (previous !== owner || !owner) {
      const keys = [];
      for (let index = 0; index < sessionStorage.length; index += 1) {
        const key = sessionStorage.key(index);
        if (key?.startsWith("calishealth.workout.") ||
            key?.startsWith("calishealth.tracking.") ||
            key === "calishealth.aiSupport.sessionId") keys.push(key);
      }
      keys.forEach((key) => sessionStorage.removeItem(key));
    }
    // The old key has no owner: it must never be migrated to the current user.
    sessionStorage.removeItem(LEGACY_PROGRESS_KEY);
    if (owner) sessionStorage.setItem(OWNER_KEY, owner);
    else sessionStorage.removeItem(OWNER_KEY);
  } catch {
    // Storage may be unavailable in private browsing.
  }
  return owner;
}
