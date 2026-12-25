import api, { getStoredAuthToken } from "./client";

export const getLibrarySummary = async () => {
  const response = await api.get("/library/summary");
  return response.data;
};

export const getLibraryOverview = async () => {
  const response = await api.get("/v1/library/overview");
  return response.data;
};

export const getMaintenanceServiceStatus = async (serviceKey) => {
  const response = await api.get("/public/maintenance/service-status", {
    params: { serviceKey },
  });
  return response.data;
};

/** Trạng thái khoá của TẤT CẢ khu vực (dùng để ẩn item sidebar / chặn route). */
export const getMaintenanceServiceStatuses = async () => {
  const response = await api.get("/public/maintenance/statuses");
  return response.data || {};
};

export const getExerciseCounts = async () => {
  const response = await api.get("/library/counts");
  return response.data;
};

export const getExercises = async (params = {}) => {
  const response = await api.get("/v1/library/exercises", { params });
  return response.data;
};

/** Danh mục MUSCLE GROUP của Library (bảng `muscle_groups`) kèm số bài thực tế. */
export const getMuscleGroups = async () => {
  const response = await api.get("/v1/library/muscle-groups");
  return response.data;
};

export const getMemberExercises = async (params = {}) => {
  const response = await api.get("/library/member-exercises", { params });
  return response.data;
};

export const getMemberExerciseList = async (params = {}) => {
  const response = await api.get("/v1/library/member-exercises", { params });
  return response.data;
};

/**
 * Tìm bài tập đã tồn tại theo tên (không phân biệt hoa thường, bỏ khoảng trắng thừa).
 *
 * Dùng để check phía client trước khi gửi form tạo bài tập: server trả 409 khi
 * trùng tên, nhưng báo lỗi ngay tại form giúp member không phải chờ round-trip.
 *
 * Kiểm tra cả 2 nguồn:
 *  - `/library/exercises`      : bài hệ thống + bài của chính member.
 *  - `/v1/library/member-exercises` (tab COMMUNITY): bài cộng đồng của các member khác.
 */
export const findExerciseByName = async (name) => {
  const target = String(name || "").trim().toLowerCase();
  if (!target) return null;

  try {
    const response = await api.get("/library/exercises", {
      params: { search: target, size: 100 },
    });
    const own = (response.data?.items || []).find(
      (item) => String(item?.name || "").trim().toLowerCase() === target,
    );
    if (own) return own;
  } catch {
    // Bỏ qua lỗi mạng: server vẫn kiểm tra lại và trả 409 nếu thực sự trùng.
  }

  try {
    const community = await api.get("/v1/library/member-exercises", {
      params: { tab: "COMMUNITY", search: target, page: 0, size: 100 },
    });
    const shared = (community.data?.content || []).find(
      (item) => String(item?.name || item?.title || "").trim().toLowerCase() === target,
    );
    if (shared) return shared;
  } catch {
    // Tương tự: để server là nguồn quyết định cuối cùng.
  }

  return null;
};

/**
 * Danh sách level của hệ thống (động). Level do Content Manager tạo/đổi tên trong
 * Level & Benchmark Criteria nên client không hard-code Beginner / Intermediate / Advanced.
 */
export const getFitnessLevels = async () => {
  const response = await api.get("/library/levels");
  return response.data || [];
};

const toPersonalExerciseFormData = (data, videoFile, anatomyImageFile) => {
  const formData = new FormData();
  formData.append("data", new Blob([JSON.stringify(data)], { type: "application/json" }));
  if (videoFile) formData.append("videoFile", videoFile);
  if (anatomyImageFile) formData.append("anatomyImageFile", anatomyImageFile);
  return formData;
};

const personalExerciseFormConfig = () => {
  const { token, source } = getStoredAuthToken();
  console.log("[Personal exercise upload auth]", {
    tokenPresent: Boolean(token),
    tokenSource: source,
    authorizationScheme: token ? "Bearer" : null,
  });
  return {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  };
};

export const createPersonalExercise = async (data, videoFile, anatomyImageFile) => {
  const response = await api.post(
    "/v1/library/personal-exercises",
    toPersonalExerciseFormData(data, videoFile, anatomyImageFile),
    personalExerciseFormConfig()
  );
  return response.data;
};

export const checkPersonalExerciseText = async (data) => {
  const response = await api.post("/v1/library/personal-exercises/text-check", data);
  return response.data;
};

export const getPersonalExercises = async (params = {}) => {
  const response = await api.get("/v1/library/personal-exercises", { params });
  return response.data;
};

export const getPersonalExercise = async (id) => {
  const response = await api.get(`/v1/library/personal-exercises/${id}`);
  return response.data;
};

export const getPersonalExerciseCounts = async () => {
  const response = await api.get("/v1/library/personal-exercises/counts");
  return response.data;
};

export const resubmitPersonalExercise = async (id, data, videoFile, anatomyImageFile) => {
  const response = await api.put(
    `/v1/library/personal-exercises/${id}/resubmit`,
    toPersonalExerciseFormData(data, videoFile, anatomyImageFile),
    personalExerciseFormConfig()
  );
  return response.data;
};

export const updateAcceptedPersonalExercise = async (id, data, videoFile, anatomyImageFile) => {
  const config = personalExerciseFormConfig();
  const response = await api.put(
    `/v1/library/personal-exercises/${id}/edit`,
    toPersonalExerciseFormData(data, videoFile, anatomyImageFile),
    config
  );
  return response.data;
};

/**
 * Gửi duyệt một bản nháp (DRAFT -> PENDING).
 *
 * <p>Server chỉ nhận khi video demo đã được MediaPipe trích được góc khớp
 * (`hasReference`), nên lỗi ở đây nghĩa là member phải quét/chỉnh lại video.</p>
 */
export const submitPersonalExercise = async (id) => {
  const response = await api.post(`/v1/library/personal-exercises/${id}/submit`);
  return response.data;
};

export const deletePersonalExercise = async (id) => {
  await api.delete(`/v1/library/personal-exercises/${id}`);
};

// Level do Content Manager đặt tên trong bảng fitness_levels nên giữ nguyên tên do hệ thống
// trả về; không ép về danh sách level cố định.
const displayLevel = (level) => String(level ?? "").trim();

const timeAgo = (timestamp) => {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000));
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hour${Math.floor(seconds / 3600) === 1 ? "" : "s"} ago`;
  const days = Math.floor(seconds / 86400);
  return `${days} day${days === 1 ? "" : "s"} ago`;
};

const normalizeWorkout = (workout) => ({
  ...workout,
  title: workout.title,
  level: displayLevel(workout.level),
  author: { name: workout.authorName || "Member", avatarText: (workout.authorName || "M").slice(0, 2).toUpperCase() },
  postedTime: workout.createdAt ? timeAgo(workout.createdAt) : "",
  savesCount: Number(workout.saveCount || 0),
  exercisesCount: Number(workout.totalExercises || 0),
  setsCount: Number(workout.totalSets || 0),
  duration: `About ${(
    Number.isFinite(Number(workout.estimatedDuration))
      ? Number(workout.estimatedDuration)
      : 0
  )} min`,
  createdLabel: workout.createdAt ? `Created ${timeAgo(workout.createdAt)}` : "",
  isShared: Boolean(workout.isSharedWithCommunity),
  // Workout hệ thống chỉ tập được khi MỌI bài trong nó đã mở khoá trong Exercise Tree.
  locked: Boolean(workout.locked),
  levelLocked: Boolean(workout.levelLocked),
  lockedExerciseNames: Array.isArray(workout.lockedExerciseNames) ? workout.lockedExerciseNames : [],
  exercises: Array.isArray(workout.exercises)
    ? workout.exercises.map((exercise) => ({
        id: exercise.exerciseId,
        exerciseId: exercise.exerciseId,
        // Mã bài tập — dùng để mở màn tracking AI và gửi kết quả.
        exerciseCode: exercise.exerciseCode ?? exercise.code ?? null,
        name: exercise.exerciseTitle,
        title: exercise.exerciseTitle,
        isSystem: Boolean(exercise.isSystem),
        level: displayLevel(exercise.level),
        sets: exercise.sets,
        reps: exercise.reps ?? exercise.duration ?? 8,
        // Giữ riêng reps/duration để xếp hàng đo đúng (HOLD đếm giây, REPS đếm lần).
        repsCount: exercise.reps ?? null,
        durationSeconds: exercise.duration ?? null,
        // HOLD | REPS — quyết định cách đo của bài.
        category: exercise.category ?? (exercise.countBy === "SECONDS" ? "HOLD" : "REPS"),
        countBy: exercise.countBy === "SECONDS" ? "sec" : "reps",
        restSec: exercise.restSeconds,
        restSeconds: exercise.restSeconds,
      }))
    : undefined,
});

export const getCommunityWorkouts = async (params = {}) => {
  const response = await api.get("/v1/library/custom-workouts", { params });
  return { ...response.data, content: response.data.content.map(normalizeWorkout) };
};

export const getCommunityWorkout = async (id) => {
  const response = await api.get(`/v1/library/custom-workouts/${id}`);
  return normalizeWorkout(response.data);
};

export const getSystemWorkouts = async (params = {}) => {
  const response = await api.get("/v1/library/system-workouts", { params });
  return { ...response.data, content: response.data.content.map(normalizeWorkout) };
};

export const getSystemWorkout = async (id) => {
  const response = await api.get(`/v1/library/system-workouts/${id}`);
  return response.data;
};

export const getMyWorkouts = async (params = {}) => {
  const response = await api.get("/v1/library/my-workouts", { params });
  return { ...response.data, content: response.data.content.map(normalizeWorkout) };
};

export const getMyWorkout = async (id) => {
  const response = await api.get(`/v1/library/my-workouts/${id}`);
  return normalizeWorkout(response.data);
};

export const createMyWorkout = async (data) => {
  const response = await api.post("/v1/library/my-workouts", data);
  return normalizeWorkout(response.data);
};

export const updateMyWorkout = async (id, data) => {
  const response = await api.put(`/v1/library/my-workouts/${id}`, data);
  return normalizeWorkout(response.data);
};

export const deleteMyWorkout = async (id) => {
  await api.delete(`/v1/library/my-workouts/${id}`);
};

export const getAvailableWorkoutExercises = async () => {
  const response = await api.get("/v1/library/workout-exercises/available");
  return response.data;
};

export const createMemberExercise = async (data) => {
  const response = await api.post("/library/member-exercises", data, {
    skipAuthRedirect: true,
  });
  return response.data;
};

export const getExerciseDetail = async (id) => {
  const response = await api.get(`/v1/library/member-exercises/${id}`);
  return response.data;
};

export const getSystemExerciseDetail = async (id) => {
  const response = await api.get(`/v1/library/exercises/${id}`);
  return response.data;
};

export const getExerciseTree = async (params = {}) => {
  const response = await api.get("/v1/library/exercise-tree", { params });
  return response.data;
};

export default {
  getLibrarySummary,
  getLibraryOverview,
  getExerciseCounts,
  getExercises,
  getMemberExercises,
  getMemberExerciseList,
  findExerciseByName,
  createPersonalExercise,
  getPersonalExercises,
  getPersonalExercise,
  getPersonalExerciseCounts,
  resubmitPersonalExercise,
  submitPersonalExercise,
  deletePersonalExercise,
  getCommunityWorkouts,
  getMyWorkouts,
  getMyWorkout,
  createMyWorkout,
  updateMyWorkout,
  deleteMyWorkout,
  getAvailableWorkoutExercises,
  createMemberExercise,
  getExerciseDetail,
  getSystemExerciseDetail,
  getExerciseTree,
};
