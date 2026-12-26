import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import { libraryApi } from "../api/client";
import { mediaUrl } from "../api/contentManager";
import VideoDemoModal from "../components/exercise/VideoDemoModal";
import CameraCheckModal from "../components/exercise/CameraCheckModal";
import UploadVideoModal from "../components/exercise/UploadVideoModal";
import PhysiologyPanel from "../components/exercise/PhysiologyPanel";
import {
  setWorkoutSessionScope,
  setWorkoutOrigin,
  readWorkoutOrigin,
} from "../utils/workoutResults";
import { normalizeExercisePayload, resolveExerciseCategory } from "../utils/libraryWorkout";
import { equipmentLabel, equipmentNote } from "../utils/equipmentNote";
import { contentText, muscleGroupLabel } from "../utils/exerciseLabels";
import { currentLanguage } from "../i18n";
import "./ExerciseDetailPreview.css";

// Exercise has no rest field yet; the plan can pass one through route state.
const DEFAULT_REST_SECONDS = 60;

function splitGuide(guide) {
  return String(guide || "")
    .split("\n")
    .map((step) => step.trim())
    .filter(Boolean);
}

/**
 * Các bước hướng dẫn theo ngôn ngữ hiện tại.
 *
 * <p>Bản tiếng Việt do content manager nhập nằm ở `guideVi` (nhiều bước ngăn bằng
 * xuống dòng, cùng cấu trúc với bản tiếng Anh).</p>
 *
 * <p>Luôn chọn TRỌN MỘT ngôn ngữ cho cả danh sách, không ghép từng bước: nếu bản
 * Việt ngắn hơn bản Anh (CM mới dịch 1 câu), cách ghép cũ cho ra bước 1 tiếng Việt
 * rồi các bước sau tiếng Anh trong cùng một khung hướng dẫn. Thà hiện trọn tiếng
 * Anh còn hơn trộn hai ngôn ngữ.</p>
 */
function localizedGuideSteps(exercise) {
  const english = splitGuide(exercise?.guide);
  const vietnamese = splitGuide(exercise?.guideVi);
  // Chỉ dùng bản Việt khi nó phủ đủ số bước; thiếu bước nào thì hiện trọn bản
  // Anh, không trộn hai ngôn ngữ trong cùng khung hướng dẫn.
  if (currentLanguage() !== "vi" || vietnamese.length < english.length) return english;
  return vietnamese;
}

function splitMuscles(muscleGroup) {
  return String(muscleGroup || "")
    .split(/\s*[·,]\s*/)
    .filter(Boolean);
}

export default function ExerciseDetailPreview() {
  const { t } = useTranslation();
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [exercise, setExercise] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // null | "video" | "camera" | "upload"
  const [activeModal, setActiveModal] = useState(state?.reopenUpload ? "upload" : state?.reopenCamera ? "camera" : null);
  /**
   * URL video demo của bài đã trả lỗi tải (404 khi asset bị xoá trên Cloudinary).
   * Lưu theo URL chứ không phải cờ boolean: khi chuyển sang bài khác URL đổi nên
   * trạng thái lỗi tự reset, không cần effect dọn tay.
   */
  const [failedVideoSrc, setFailedVideoSrc] = useState(null);
  useEffect(() => { setActiveModal(state?.reopenUpload ? "upload" : state?.reopenCamera ? "camera" : null); }, [code, state?.reopenUpload, state?.reopenCamera]);
  const closeModal = () => setActiveModal(null);

  /**
   * Dữ liệu bài tập đi kèm khi mở từ thư viện (route state). Dùng làm
   * fallback khi API public không trả về bài (bài custom của member) và làm
   * nguồn dữ liệu chính để truyền tiếp sang màn tập.
   */
  const routedExercise = state?.exercise ?? null;

  /**
   * Member mở bài từ thư viện (không có `index` trong route state) -> đây là
   * buổi tập lẻ, bắt đầu phiên tích lũy kết quả mới.
   */
  useEffect(() => {
    if (state?.index || state?.preserveWorkout) return;
    // Không xoá phiên: member có thể đang tập dở trong ngày và muốn
    // "Tiếp tục tập". Chỉ gắn phạm vi của bài đang mở.
    setWorkoutSessionScope(`exercise:${String(code).trim()}`);
    setWorkoutOrigin("/library");
  }, [code, state?.index, state?.preserveWorkout]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    libraryApi
      .exercise(code)
      .then((data) => {
        if (cancelled) return;
        // Gộp dữ liệu từ route state để không mất thông tin bài tập khi API
        // public trả về bản rút gọn (thiếu anatomy, nhóm cơ, cấu hình tập).
        setExercise(routedExercise ? { ...routedExercise, ...data } : data);
      })
      .catch((err) => {
        if (cancelled) return;
        if (routedExercise) {
          // Bài custom / bài member tự tạo không có trong API public -> dùng dữ liệu đã mang theo.
          setExercise(routedExercise);
          setError("");
        } else {
          setExercise(null);
          setError(
            err.response?.status === 404
              ? t("member.preview.notAvailable")
              : t("member.preview.loadFailed"),
          );
        }
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  /**
   * Quay lại màn vừa thao tác ngay trước đó.
   *
   * <p>Member mở màn này từ buổi tập (sau khi xong bài trước, hoặc từ màn
   * nghỉ) -> Back đưa về đúng màn đó để họ không bị mất ngữ cảnh. Các bước
   * chuyển bài đều dùng `replace` nên không có màn trung gian bị lặp.</p>
   *
   * <p>Không có lịch sử (mở thẳng bằng link) -> về nơi bắt đầu buổi tập.</p>
   */
  const goBack = () => {
    // Danh sách truyền `returnTo` (URL kèm ?page= và bộ lọc) -> về đúng trang đó.
    if (state?.returnTo) {
      navigate(state.returnTo);
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(readWorkoutOrigin() || "/plan");
  };

  if (loading || !exercise) {
    return (
      <div className="exd-page">
        <div className="exd-container">
          <div className="exd-header">
            <button type="button" className="exd-back" onClick={goBack}>
              {t("member.preview.back")}
            </button>
          </div>
          <div className="exd-status" role={error ? "alert" : "status"}>
            {loading ? t("member.preview.loading") : error}
          </div>
        </div>
      </div>
    );
  }

  // Bài mở từ kế hoạch ngày / từ workout trong thư viện đều truyền kèm
  // `category` (HOLD | REPS) trong route state -> ưu tiên giá trị này.
  // Bài mở lẻ không có state thì suy ra từ cấu hình mặc định của chính bài đó.
  const category = state?.category || resolveExerciseCategory(exercise);
  const isHold = category === "HOLD";
  const steps = localizedGuideSteps(exercise);
  const muscles = splitMuscles(exercise.muscleGroup);
  // Nội dung dài: ưu tiên bản tiếng Việt do content manager nhập, thiếu thì rơi về tiếng Anh.
  const exerciseName = contentText(exercise.name, exercise.nameVi);
  const exerciseDescription = contentText(exercise.description, exercise.descriptionVi);
  const rest = state?.restSeconds ?? DEFAULT_REST_SECONDS;
  // Buổi tập hôm nay truyền cấu hình riêng (sets/reps/hold) qua route state; xem từ thư viện thì dùng mặc định của bài.
  const sets = state?.sets ?? exercise.defaultSets;
  const reps = state?.reps ?? exercise.defaultReps;
  const hold = state?.durationSeconds ?? exercise.duration;
  const stats = [
    { label: t("member.preview.sets"), value: sets ?? "—" },
    isHold
      ? { label: t("member.preview.hold"), value: hold != null ? `${hold}s` : "—" }
      : { label: t("member.preview.repsPerSet"), value: reps ?? "—" },
    { label: t("member.preview.rest"), value: `${rest}s` },
  ];
  const videoSrc = mediaUrl(exercise.demoVideoUrl);
  /**
   * Chỉ coi là có video khi URL tồn tại VÀ chưa từng lỗi tải. Asset có thể đã bị
   * xoá khỏi Cloudinary trong khi DB vẫn giữ URL cũ, nên thẻ <video> phải được
   * kiểm tra bằng onError thay vì tin tưởng URL.
   */
  const hasPlayableVideo = Boolean(videoSrc) && failedVideoSrc !== videoSrc;

  /**
   * Dụng cụ của bài đang xếp trong buổi tập.
   *
   * <p>Ưu tiên mã truyền kèm từ màn "Buổi tập hôm nay" (`state.equipment`) vì
   * đó là bài member ĐANG tập — có thể đã bị thay theo thiết bị của họ. Không
   * có thì lấy `equipment` của bài trong danh mục.</p>
   */
  const exerciseEquipment = state?.equipment || exercise.equipment;
  const equipmentText = equipmentNote(exerciseEquipment, t);
  /**
   * Bài đang KHOÁ trong Exercise Tree — member chưa mở khoá được nên không tập
   * được. Server trả cờ `locked` ở endpoint chi tiết (null với guest).
   *
   * <p>Miễn khoá khi bài được mở từ một buổi tập đang chạy: bài nằm trong daily
   * training plan hoặc member bấm "Tập lại bài này" ở màn sửa tư thế. Khoá của
   * Exercise Tree chỉ áp dụng cho đường vào từ thư viện.</p>
   */
  const isExerciseLocked = Boolean(exercise.locked) && !state?.fromWorkoutSession;

  return (
    <div className="exd-page">
      <div className="exd-container">
        <div className="exd-header">
          <button type="button" className="exd-back" onClick={goBack}>
            <ArrowBackRoundedIcon sx={{ fontSize: 18 }} />
            {t("member.preview.back")}
          </button>
          <h1 className="exd-title">{exerciseName}</h1>
          {state?.index && state?.total && (
            <span className="exd-step">
              {t("member.preview.exerciseOf", { index: state.index, total: state.total })}
            </span>
          )}
        </div>

        <div className="exd-grid">
          <div className="exd-main">
            <div className="exd-video">
              <span className="exd-video-tag">{t("member.preview.demoVideo")}</span>
              {hasPlayableVideo ? (
                <video
                  src={videoSrc}
                  muted
                  preload="metadata"
                  aria-hidden="true"
                  onError={() => setFailedVideoSrc(videoSrc)}
                />
              ) : (
                <div className="exd-video-empty">
                  <div className="exd-play" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                  <p>
                    {videoSrc
                      ? t("member.preview.demoVideoUnavailable")
                      : t("member.preview.noDemoVideoYet")}
                  </p>
                </div>
              )}
              <button
                type="button"
                className="exd-video-open"
                aria-label={t("member.preview.openVideoAria", { name: exerciseName })}
                onClick={() => hasPlayableVideo && setActiveModal("video")}
              />
            </div>

            <section className="exd-card" aria-labelledby="exd-description">
              <h2 id="exd-description" className="exd-card-title">
                {t("member.preview.description")}
              </h2>
              <p className="exd-description">
                {exerciseDescription || t("member.preview.noDescriptionYet")}
              </p>
              {muscles.length > 0 && (
                <ul className="exd-chips" aria-label={t("member.preview.targetMuscles")}>
                  {muscles.map((muscle) => (
                    <li key={muscle} className="exd-chip">
                      {muscleGroupLabel(muscle)}
                    </li>
                  ))}
                </ul>
              )}
              {/* Chú thích dụng cụ — member cần biết phải chuẩn bị dụng cụ gì
                  trước khi bắt đầu tập bài này. */}
              {equipmentText && (
                <p className="exd-equipment">
                  <span className="exd-equipment-label">
                    {t("member.preview.equipmentTitle")}
                  </span>
                  <span className="exd-equipment-value">
                    {equipmentLabel(exerciseEquipment, t)}
                  </span>
                  {state?.requiredEquipment && state.requiredEquipment !== exerciseEquipment && (
                    <span className="exd-equipment-note">
                      {t("member.plan.equipmentBlocked", {
                        equipment: equipmentLabel(state.requiredEquipment, t),
                      })}
                    </span>
                  )}
                </p>
              )}
            </section>

            {/* Hồ sơ sinh lý (V76) — chỉ bài của hệ thống mới có.
                Bài do Member tải lên không có hồ sơ được đối chiếu nguồn học thuật
                nên không hiện panel này. */}
            <PhysiologyPanel physiology={exercise.physiology} />
          </div>

          <aside className="exd-side">
            <div className="exd-stats">
              {stats.map((stat) => (
                <div key={stat.label} className="exd-stat">
                  <div className="exd-stat-value">{stat.value}</div>
                  <div className="exd-stat-label">{stat.label}</div>
                </div>
              ))}
            </div>

            <section className="exd-card" aria-labelledby="exd-guide">
              <h2 id="exd-guide" className="exd-card-title">
                {t("member.preview.guide")}
              </h2>
              {steps.length > 0 ? (
                <ol className="exd-steps">
                  {steps.map((step, index) => (
                    <li key={`${index}-${step.slice(0, 12)}`} className="exd-step-item">
                      <span className="exd-step-num" aria-hidden="true">
                        {index + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="exd-description">{t("member.preview.noGuideSteps")}</p>
              )}
            </section>

            <div className="exd-actions">
              <button type="button" className="exd-browse" onClick={() => setActiveModal("upload")}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z" />
                </svg>
                <span className="exd-browse-label">{t("member.preview.browseFile")}</span>
              </button>
              <button
                type="button"
                className={`exd-start ${isExerciseLocked ? "is-locked" : ""}`}
                onClick={() => setActiveModal("camera")}
                disabled={isExerciseLocked}
                aria-disabled={isExerciseLocked}
                title={isExerciseLocked ? t("member.preview.exerciseLocked") : undefined}
              >
                {isExerciseLocked
                  ? t("member.preview.exerciseLockedBadge")
                  : t("member.preview.startExercise")}
              </button>
              {isExerciseLocked && (
                <p className="exd-locked-note" role="alert">
                  {t("member.preview.exerciseLocked")}
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>

      {activeModal === "video" && (
        <VideoDemoModal
          exercise={exercise}
          videoSrc={hasPlayableVideo ? videoSrc : null}
          onClose={closeModal}
        />
      )}
      {activeModal === "camera" && (
        <CameraCheckModal
          onClose={closeModal}
          onUpload={() => setActiveModal("upload")}
          // Bấm "Ready · Start counting" -> màn đếm reps thời gian thực.
          // `category` quyết định cách đo: HOLD (plank) tính theo giây + set,
          // REPS tính theo số lần. `nextExercises` là các bài còn lại trong
          // buổi tập — màn tracking dùng để chuyển sang bài tiếp theo.
          onReady={({ facingMode, deviceId } = {}) =>
            navigate("/session/tracking", {
              state: {
                exerciseCode: code,
                exerciseName,
                // Mang theo thông tin bài tập để màn tracking hiển thị được
                // ảnh giải phẫu và nhóm cơ mục tiêu.
                exercise: normalizeExercisePayload(exercise),
                // Mã dụng cụ của bài đang xếp — màn tập hiển thị chú thích.
                equipment: exerciseEquipment,
                category,
                sets,
                reps,
                durationSeconds: hold,
                restSeconds: rest,
                index: state?.index,
                total: state?.total,
                nextExercises: state?.nextExercises || [],
                // Có tiến độ trong ngày -> màn tập khôi phục đúng set đang dở.
                resumeCompletedSets: state?.resumeCompletedSets,
                nextSetNumber: state?.nextSetNumber,
                cameraFacing: facingMode || "user",
                cameraDeviceId: deviceId || null,
              },
            })
          }
        />
      )}
      {activeModal === "upload" && (
        <UploadVideoModal
          onClose={closeModal}
          scanConfig={{
            exerciseCode: code,
            exerciseName,
            exercise: normalizeExercisePayload(exercise),
            equipment: exerciseEquipment,
            category, sets, reps, durationSeconds: hold, restSeconds: rest,
            index: state?.index, total: state?.total,
            nextExercises: state?.nextExercises || [],
            // Các set đã quét bằng video trước đó của cùng bài.
            priorSets: Array.isArray(state?.priorSets) ? state.priorSets : [],
            // Video đã gửi trước đó (phát hiện gửi trùng).
            priorSubmissions: Array.isArray(state?.priorSubmissions) ? state.priorSubmissions : [],
          }}
        />
      )}
    </div>
  );
}
