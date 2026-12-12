import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import ListAltRoundedIcon from "@mui/icons-material/ListAltRounded";
import SessionTopbar from "../components/session/SessionTopbar";
import formCorrectionApi from "../api/formCorrection";
import { libraryApi } from "../api/client";
import demoReferenceApi from "../api/demoReference";
import { translateIssueList } from "../utils/demoFormIssues";
import { contentText } from "../utils/exerciseLabels";
import { readWorkoutQueue } from "../utils/workoutResults";
import {
  TRACKING_SESSION_KEYS,
  buildExerciseDetailState,
  buildTrackingState,
  buildWorkoutExerciseList,
  describeExerciseVolume,
  normalizeExerciseItem as normalizeExercise,
} from "../utils/retrySession";
import "./FormCorrectionPage.css";

/**
 * Màn "Form correction" (Figma 549:992).
 *
 * Member xem chi tiết lỗi form AI phát hiện trong buổi tập vừa rồi:
 *  - Cột trái: hình minh hoạ dạng + chip các lỗi kèm số đo.
 *  - Cột phải: danh sách lỗi, các bước sửa ("How to fix") và 2 nút hành động.
 *
 * Dữ liệu đo đến từ tracker (đọc qua `location.state.issueStats`), còn ngưỡng
 * chấm form và các bước sửa lấy từ API `GET /member/form-correction`.
 */

/** Số bước sửa tối đa hiển thị (Figma hiển thị 3 bước). */
const MAX_TIPS = 3;

/**
 * Các field góc hiển thị trong phần giải thích (nút "?").
 * Dùng chung nội dung với phần khai báo ngưỡng của người tạo bài.
 */
const GLOSSARY_FIELDS = ["topAngle", "bottomAngle", "minAngle", "maxAngle", "tolerance"];

/** Cấu hình mặc định khi bài tập không khai báo (khớp với màn tracking). */
const DEFAULT_REPS = 12;
const DEFAULT_SETS = 3;
const DEFAULT_HOLD_SECONDS = 30;

/**
 * Nhãn hiển thị cho chip số đo trên hình minh hoạ.
 *
 * Lỗi form giờ luôn theo KHỚP (suy ra từ độ lệch so với demo) -> nhãn lấy
 * theo tên khớp, không theo loại lỗi riêng của bài tập.
 *
 * @param {object} stat
 * @returns {string}
 */
function metricLabel(stat, t) {
  const joint = (stat.joint || "").toUpperCase();
  switch (joint) {
    case "KNEE":
      return t("member.correction.jointKnee");
    case "HIP":
      return t("member.correction.jointHip");
    case "ELBOW":
      return t("member.correction.jointElbow");
    case "SHOULDER":
      return t("member.correction.jointTorso");
    case "WRIST":
      return t("member.correction.jointWrist");
    case "ANKLE":
      return t("member.correction.jointAnkle");
    default:
      return joint.charAt(0) + joint.slice(1).toLowerCase();
  }
}

/**
 * Định dạng số đo của một lỗi.
 *
 * @param {object} stat - số liệu đo từ tracker
 * @returns {string} ví dụ "Hip 112° · target ≤ 95°"
 */
function formatMetric(stat, t) {
  const label = metricLabel(stat, t);
  const sign = stat.direction === "min" ? "≥" : "≤";
  return t("member.correction.metricTarget", {
    label,
    value: stat.measured,
    sign,
    target: stat.target,
  });
}

/**
 * Tên góc đo dùng trong dòng mô tả chi tiết.
 *
 * Tên khớp PHẢI được dịch — trước đây hàm này trả về chuỗi thô ("hip")
 * khiến màn "Sửa tư thế" hiện lẫn tiếng Việt (nhãn) và tiếng Anh (tên khớp).
 *
 * @param {object} stat
 * @param {(key: string) => string} t
 * @returns {string}
 */
function measuredAngleName(stat, t) {
  const joint = (stat.joint || "").toUpperCase();
  if (!joint) return t("member.correction.jointOther");
  return metricLabel(stat, t);
}

/**
 * Mô tả chi tiết một lỗi (dòng phụ dưới tên lỗi).
 *
 * @param {object} stat
 * @returns {string}
 */
function formatDetail(stat, t) {
  const sign = stat.direction === "min" ? "≥" : "≤";
  return t("member.correction.detailAvg", {
    angle: measuredAngleName(stat, t),
    value: stat.measured,
    sign,
    target: stat.target,
  });
}

/**
 * Vị trí neo của chip số đo theo khớp (Figma chip nằm cạnh khớp tương ứng).
 *
 * @param {object} item - lỗi form
 * @returns {string} class modifier
 */
function metricPositionClass(item) {
  const joint = (item.joint || "").toUpperCase();
  if (joint === "SHOULDER") return "fc-metric--shoulder";
  if (joint === "ELBOW") return "fc-metric--elbow";
  if (joint === "KNEE") return "fc-metric--knee";
  if (joint === "WRIST") return "fc-metric--elbow-control";
  if (joint === "ANKLE") return "fc-metric--knee";
  return "fc-metric--hip";
}

/**
 * Minh hoạ dạng người với các điểm khớp bị lỗi (Figma vẽ skeleton tay).
 *
 * @param {string[]} activeJoints - các khớp đang bị lỗi (để tô đỏ)
 */
function PoseFigure({ activeJoints = [], ariaLabel }) {
  // Chu hoa danh sach khop -> so sanh khong phan biet hoa thuong.
  const active = new Set(
    (Array.isArray(activeJoints) ? activeJoints : [])
      .map((joint) => String(joint || "").toUpperCase())
      .filter(Boolean),
  );
  const isActive = (joint) => active.has(String(joint || "").toUpperCase());

  return (
    <svg
      className="fc-figure"
      viewBox="0 0 168 443"
      role="img"
      aria-label={ariaLabel}
    >
      {/* Đường nét cơ thể (tư thế squat, nhìn chính diện). */}
      <g
        fill="none"
        stroke="#a78bfa"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Vòng đầu. */}
        <circle cx="84" cy="30" r="23" />
        {/* Cổ -> thân -> hông. */}
        <path d="M84 53 L84 240" />
        {/* Vai -> khuỷu -> bàn tay. */}
        <path d="M56 76 L42 150 L52 196" />
        <path d="M112 76 L126 150 L116 196" />
        {/* Hông -> gối -> bàn chân. */}
        <path d="M84 240 L48 330" />
        <path d="M84 240 L120 330" />
        <path d="M48 330 L44 412" />
        <path d="M120 330 L124 412" />
        {/* Bàn chân. */}
        <path d="M44 412 L28 422" />
        <path d="M124 412 L140 422" />
      </g>

      {/* Các điểm khớp: xanh = đạt, đỏ = đang bị lỗi.
          Với cặp khớp đối xứng chỉ một bên bị tô đỏ (Figma: gối trái lỗi,
          gối phải vẫn xanh). */}
      <g>
        {[
          { joint: "KNEE", side: "left", cx: 48, cy: 330 },
          { joint: "KNEE", side: "right", cx: 120, cy: 330 },
          { joint: "HIP", side: "center", cx: 84, cy: 240 },
          { joint: "SHOULDER", side: "left", cx: 56, cy: 76 },
          { joint: "SHOULDER", side: "right", cx: 112, cy: 76 },
          { joint: "ELBOW", side: "left", cx: 42, cy: 150 },
          { joint: "ELBOW", side: "right", cx: 126, cy: 150 },
          { joint: "WRIST", side: "left", cx: 52, cy: 196 },
          { joint: "WRIST", side: "right", cx: 116, cy: 196 },
          { joint: "ANKLE", side: "left", cx: 44, cy: 412 },
          { joint: "ANKLE", side: "right", cx: 124, cy: 412 },
        ].map((point) => {
          const isProblem = isActive(point.joint) && point.side !== "right";
          const color = isProblem ? "#fb7185" : "#34d399";
          return (
            <g key={`${point.joint}-${point.side}`}>
              <circle cx={point.cx} cy={point.cy} r="14.5" fill={color} opacity="0.25" />
              <circle cx={point.cx} cy={point.cy} r="9.5" fill={color} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default function FormCorrectionPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state } = useLocation();

  /** Bài tập member vừa tập. */
  const exerciseCode = state?.exerciseCode || "";
  const exerciseName = state?.exerciseName || t("member.correction.defaultExerciseName");

  /** Số liệu đo chi tiết của các lỗi form (từ tracker). */
  const issueStats = useMemo(
    () => (Array.isArray(state?.issueStats) ? state.issueStats : []),
    [state?.issueStats],
  );

  /** Tên các lỗi form (dùng khi không có số liệu đo chi tiết). */
  const formIssues = useMemo(
    () => (Array.isArray(state?.formIssues) ? state.formIssues : []),
    [state?.formIssues],
  );

  /** Kế hoạch sửa form từ server (ngưỡng chấm + bước sửa). */
  const [plan, setPlan] = useState(null);

  /**
   * Góc mục tiêu lấy từ video demo (giai đoạn 9).
   *
   * Khi bài tập được CM bật "chấm theo demo", mốc so sánh không còn là ngưỡng
   * rule nữa mà là góc của chính video demo -> hiển thị cho member biết
   * hệ thống đang so với cái gì.
   */
  const [demoReference, setDemoReference] = useState(null);

  useEffect(() => {
    if (!exerciseCode) return undefined;
    let cancelled = false;
    demoReferenceApi
      .get(exerciseCode)
      .then((data) => {
        if (!cancelled) setDemoReference(data?.hasReference ? data : null);
      })
      .catch(() => {
        // Không lấy được thì không hiển thị phần mục tiêu demo.
        if (!cancelled) setDemoReference(null);
      });
    return () => {
      cancelled = true;
    };
  }, [exerciseCode]);

  /**
   * Góc mục tiêu của từng khớp theo video demo.
   *
   * Dùng góc trung bình của rep đầu tiên làm mốc (rep đầu thường sạch nhất,
   * và là rep đầu tiên mà người tập thực hiện).
   */
  const demoTargets = useMemo(() => {
    const reps = demoReference?.reps;
    if (!Array.isArray(reps) || !reps.length) return [];
    const firstRepIndex = Math.min(...reps.map((rep) => Number(rep.repIndex) || 0));
    const targets = [];
    for (const rep of reps) {
      if ((Number(rep.repIndex) || 0) !== firstRepIndex) continue;
      const joint = String(rep.joint || "").toUpperCase();
      if (!joint || targets.some((item) => item.joint === joint)) continue;
      targets.push({
        joint,
        avgAngle: rep.avgAngle ?? null,
        bottomAngle: rep.bottomAngle ?? null,
        topAngle: rep.topAngle ?? null,
      });
    }
    return targets;
  }, [demoReference]);

  /**
   * Các khớp đang bị lỗi -> server dùng để ưu tiên bước sửa đúng lỗi.
   *
   * Lấy từ `issueStats` (có số liệu đo chi tiết). Nếu tracker không lưu được
   * số liệu đo (bài cũ / luồng upload video) thì FALLBACK sang
   * `formIssues` — trước đây chỉ đọc `issueStats` nên `failedJoints` rỗng
   * dù màn hình vẫn hiện lỗi -> server không biết cần ưu tiên mẹo nào.
   */
  const failedJoints = useMemo(
    () =>
      Array.from(
        new Set(
          (issueStats.length > 0
            ? issueStats.map((stat) => stat.joint)
            : formIssues
          )
            .filter(Boolean)
            .map((joint) => joint.toUpperCase()),
        ),
      ),
    [issueStats, formIssues],
  );

  /**
   * Member có bị ghi nhận lỗi tư thế hay không.
   *
   * Quyết định việc server có trả về bước "cách khắc phục" hay không: có lỗi
   * mới có bước sửa. Xem `FormCorrectionService.buildTips`.
   */
  const hasIssues = issueStats.length > 0 || formIssues.length > 0;

  useEffect(() => {
    if (!exerciseCode) return undefined;
    let cancelled = false;
    formCorrectionApi
      .getPlan(exerciseCode, failedJoints, hasIssues)
      .then((data) => {
        if (!cancelled) setPlan(data);
      })
      .catch(() => {
        // Không lấy được kế hoạch -> vẫn hiển thị phần lỗi đã đo.
      });
    return () => {
      cancelled = true;
    };
  }, [exerciseCode, failedJoints, hasIssues]);

  /**
   * Danh sách lỗi hiển thị.
   *
   * Ưu tiên số liệu đo chi tiết; nếu tracker chưa lưu được (bài cũ) thì dựng
   * từ danh sách mã khớp để màn vẫn có nội dung.
   *
   * Lỗi lưu theo MÃ KHỚP ("KNEE") -> nhãn được dịch tại chỗ theo ngôn ngữ
   * đang chọn, không bị "đóng băng" theo ngôn ngữ lúc member vừa tập.
   */
  const issues = useMemo(() => {
    if (issueStats.length > 0) {
      return issueStats.map((stat) => ({
        key: stat.key,
        title: metricLabel(stat, t),
        detail: formatDetail(stat, t),
        joint: stat.joint,
        measured: stat.measured,
        target: stat.target,
        direction: stat.direction,
        unit: stat.unit,
      }));
    }
    return translateIssueList(formIssues, t).map((label, index) => ({
      key: `issue-${index}`,
      title: label,
      detail: t("member.correction.detectedFallback"),
      joint: String(formIssues[index] || "").toUpperCase(),
      measured: null,
      target: null,
    }));  }, [issueStats, formIssues, t]);

  /** Các khớp đang bị lỗi -> dùng tô đỏ trên hình minh hoạ. */
  const activeJoints = useMemo(
    () => Array.from(new Set(issues.map((item) => item.joint).filter(Boolean))),
    [issues],
  );

  /**
   * Các bước sửa lấy từ server.
   *
   * Server trả kèm khoá i18n (`key`) cho mỗi bước -> hiển thị đúng ngôn ngữ
   * đang chọn. Nếu không có khoá (server cũ) -> dùng `title`/`detail` do
   * server trả về (tiếng Anh) làm fallback.
   */
  const howToFix = useMemo(() => {
    const tips = Array.isArray(plan?.howToFix) ? plan.howToFix : [];
    return tips.slice(0, MAX_TIPS).map((tip) => ({
      key: tip.key || "",
      title: tip.key ? t(`member.correction.tips.${tip.key}.title`) : tip.title,
      detail: tip.key ? t(`member.correction.tips.${tip.key}.detail`) : tip.detail,
    }));
  }, [plan, t]);

  /**
   * Tập lại -> mở menu 2 lựa chọn.
   *
   * <p>Trước đây nút bấm thẳng vào màn đếm rep, mất luôn danh sách bài còn
   * lại của buổi tập. Nay member chọn được:
   * <ol>
   *   <li>Tập lại bài này từ đầu (xoá sạch set đã tập).</li>
   *   <li>Chọn bài khác trong buổi tập -> sang màn CHI TIẾT bài tập đó.</li>
   * </ol>
   */
  const [retryOpen, setRetryOpen] = useState(false);

  /**
   * Danh sách bài của buổi tập mà member có thể chọn.
   *
   * <p>Gồm bài ĐANG TẬP (đứng đầu) + các bài còn lại trong buổi. Nguồn:
   * `queue` (ghi lại khi mở buổi tập từ kế hoạch ngày); nếu không có thì
   * dùng `nextExercises` do màn tracking truyền xuống.
   */
  const workoutExercises = useMemo(
    () =>
      buildWorkoutExerciseList({
        current: {
          exerciseCode,
          exerciseName,
          category: state?.category,
          sets: state?.sets,
          reps: state?.reps,
          durationSeconds: state?.durationSeconds,
          restSeconds: state?.restSeconds,
        },
        queue: readWorkoutQueue(),
        nextExercises: state?.nextExercises,
      }),
    [exerciseCode, exerciseName, state],
  );

  /** Bài đang tập nằm ở vị trí nào trong buổi (1-based). */
  const currentIndex = useMemo(() => {
    const index = workoutExercises.findIndex(
      (item) => item.exerciseCode === exerciseCode,
    );
    return index >= 0 ? index + 1 : 1;
  }, [workoutExercises, exerciseCode]);

  /** Tổng số bài của buổi tập. */
  const workoutTotal = Math.max(workoutExercises.length, Number(state?.total) || 1);

  /**
   * Xoá sạch dữ liệu set của lần tập trước.
   *
   * <p>Không xoá thì màn tập nạp lại set đã hoàn thành và lỗi form cũ ->
   * member tập lại nhưng điểm vẫn tính từ lần cũ.
   */
  const clearTrackingSession = useCallback(() => {
    try {
      TRACKING_SESSION_KEYS.forEach((key) => sessionStorage.removeItem(key));
    } catch {
      // Bộ nhớ đầy / private mode -> không quan trọng.
    }
  }, []);

  /**
   * Lựa chọn 1 — tập lại bài này từ đầu (hiệp 1).
   */
  const restartCurrentExercise = useCallback(() => {
    if (!exerciseCode) {
      navigate("/session/result", { replace: true });
      return;
    }
    clearTrackingSession();
    navigate("/session/tracking", {
      state: buildTrackingState(
        {
          exerciseCode,
          exerciseName,
          category: state?.category,
          sets: state?.sets,
          reps: state?.reps,
          durationSeconds: state?.durationSeconds,
          restSeconds: state?.restSeconds,
        },
        {
          index: currentIndex,
          total: workoutTotal,
          nextExercises: workoutExercises.slice(currentIndex),
        },
      ),
    });
  }, [
    navigate,
    exerciseCode,
    exerciseName,
    state,
    currentIndex,
    workoutTotal,
    workoutExercises,
    clearTrackingSession,
  ]);

  /**
   * Lựa chọn 2 — chọn 1 bài trong buổi tập rồi qua màn CHI TIẾT bài tập.
   *
   * <p>Không vào thẳng màn tập: member cần xem demo + hướng dẫn trước khi
   * bắt đầu (giống hệt luồng mở bài từ kế hoạch ngày).
   *
   * @param {object} exercise - bài member chọn
   * @param {number} index - vị trí bài đó trong buổi (0-based)
   */
  const openWorkoutExercise = useCallback(
    (exercise, index) => {
      const item = normalizeExercise(exercise);
      if (!item) return;
      navigate(`/exercises/${encodeURIComponent(item.exerciseCode)}`, {
        state: buildExerciseDetailState(item, {
          index: index + 1,
          total: workoutTotal,
          nextExercises: workoutExercises.slice(index + 1),
        }),
      });
    },
    [navigate, workoutTotal, workoutExercises],
  );

  /**
   * Lựa chọn 2b — lấy cấu hình đầy đủ của bài từ thư viện rồi mới mở.
   *
   * <p>Bài trong buổi tập đã có cấu hình (sets/reps) nhưng bài custom của
   * member không có trong API công khai -> fallback sang dữ liệu đã có.
   */
  const openWorkoutExerciseWithDetail = useCallback(
    async (exercise, index) => {
      const item = normalizeExercise(exercise);
      if (!item) return;
      try {
        const detail = await libraryApi.exercise(item.exerciseCode);
        openWorkoutExercise(
          {
            ...item,
            exerciseName: item.exerciseName || detail.name || "",
            category: item.category || detail.category || "REPS",
            sets: item.sets ?? detail.defaultSets ?? undefined,
            reps: item.reps ?? detail.defaultReps ?? undefined,
            durationSeconds: item.durationSeconds ?? detail.duration ?? undefined,
          },
          index,
        );
      } catch {
        // Không lấy được chi tiết -> vẫn mở màn chi tiết bài bằng dữ liệu có sẵn.
        openWorkoutExercise(item, index);
      }
    },
    [openWorkoutExercise],
  );

  /** Bỏ qua và tiếp tục -> quay lại màn kết quả. */
  const skipAndContinue = useCallback(() => {
    navigate("/session/result", { replace: true });
  }, [navigate]);

  /** Nội dung giải thích ngắn về form correction (nút "?"). */
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className="fc-page">
      <SessionTopbar onBack={() => navigate(-1)} />

      <main className="fc-body">
        {/* ---------------------------------------------------------- tiêu đề */}
        <header className="fc-head">
          <button type="button" className="fc-back" onClick={() => navigate(-1)}>
            <ArrowBackRoundedIcon sx={{ fontSize: 18 }} />
            {t("member.correction.back")}
          </button>
          <h1 className="fc-title">{t("member.correction.title")}</h1>
          {/* Member phải biết màn này đang sửa cho bài nào (có thể mở từ buổi tập nhiều bài). */}
          <p className="fc-focus">
            {t("member.correction.worstExercise", { name: exerciseName })}
          </p>
          <button
            type="button"
            className="fc-help"
            aria-label={t("member.correction.helpAria")}
            aria-expanded={showHelp}
            title={t("member.correction.helpTitle")}
            onClick={() => setShowHelp((value) => !value)}
          >
            ?
          </button>
        </header>

        {showHelp ? (
          <p className="fc-help-text">
            {t("member.correction.helpText")}
          </p>
        ) : null}

        {/* ------------------------------------------------ giải thích góc đo */}
        {showHelp ? (
          <section className="fc-glossary" aria-label={t("member.correction.glossaryTitle")}>
            <h2 className="fc-glossary-title">{t("member.correction.glossaryTitle")}</h2>
            <ul className="fc-glossary-list">
              {GLOSSARY_FIELDS.map((field) => (
                <li key={field} className="fc-glossary-item">
                  <span className="fc-glossary-label">
                    {t(`formRuleHelp.fields.${field}.label`)}
                  </span>
                  <span className="fc-glossary-help">
                    {t(`formRuleHelp.fields.${field}.help`)}
                  </span>
                  <span className="fc-glossary-example">
                    {t(`formRuleHelp.fields.${field}.example`)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="fc-grid">
          {/* ------------------------------------------- cột trái: hình dạng */}
          <section className="fc-card fc-card--figure">
            <div className="fc-figure-wrap">
              <PoseFigure
                activeJoints={activeJoints}
                ariaLabel={t("member.correction.figureAria")}
              />
            </div>

            <p className="fc-issues-count">
              {t("member.correction.issuesFound", { count: issues.length })}
            </p>

            {/* Chú giải màu — member cần biết nào là khớp đạt, nào cần sửa. */}
            <ul className="fc-legend">
              <li className="fc-legend-item">
                <span className="fc-legend-dot is-ok" aria-hidden="true" />
                {t("member.correction.legendOk")}
              </li>
              <li className="fc-legend-item">
                <span className="fc-legend-dot is-bad" aria-hidden="true" />
                {t("member.correction.legendIssue")}
              </li>
            </ul>

            <div className="fc-metrics">
              {issues.map((item) => (
                <span
                  key={item.key}
                  className={`fc-metric ${metricPositionClass(item)}`}
                >
                  {item.measured != null && item.target != null
                    ? formatMetric({
                        key: item.key,
                        joint: item.joint,
                        measured: item.measured,
                        target: item.target,
                        direction: item.direction,
                        unit: item.unit,
                      }, t)
                    : item.title}
                </span>
              ))}
            </div>
          </section>

          {/* ------------------------------------------ cột phải: chi tiết */}
          <div className="fc-side">
            {/* Góc mục tiêu lấy từ video demo (nếu bài đang chấm theo demo). */}
            {demoTargets.length > 0 && (
              <section className="fc-card fc-card--demo">
                <h2 className="fc-fix-title">{t("member.correction.demoTargets")}</h2>
                <p className="fc-demo-hint">{t("member.correction.demoTargetsHint")}</p>
                <ul className="fc-demo-list">
                  {demoTargets.map((target) => (
                    <li key={target.joint} className="fc-demo-item">
                      <span className="fc-demo-joint">
                        {metricLabel({ joint: target.joint }, t)}
                      </span>
                      <span className="fc-demo-angle">
                        {t("member.correction.demoTargetAngle", {
                          avg: target.avgAngle ?? "—",
                          min: target.bottomAngle ?? "—",
                          max: target.topAngle ?? "—",
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Danh sách lỗi. */}
            <section className="fc-card fc-card--issues">
              {issues.length > 0 ? (
                issues.map((item, index) => (
                  <div key={item.key} className="fc-issue">
                    {index > 0 ? <div className="fc-issue-divider" /> : null}
                    <div className="fc-issue-row">
                      <span className="fc-issue-dot" aria-hidden="true" />
                      <div className="fc-issue-body">
                        <p className="fc-issue-title">{item.title}</p>
                        <p className="fc-issue-detail">{item.detail}</p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="fc-empty">
                  {t("member.correction.emptyIssues")}
                </p>
              )}
            </section>

            {/* Bước sửa.
                Chỉ hiện khi THỰC SỰ có lỗi tư thế. Khi không có lỗi, hiện
                "cách khắc phục" là vô nghĩa và mâu thuẫn với dòng "không ghi
                nhận vấn đề" ngay phía trên. */}
            {hasIssues ? (
              <section className="fc-card fc-card--fix">
                <h2 className="fc-fix-title">{t("member.correction.howToFixSteps")}</h2>
                {howToFix.length > 0 ? (
                  <ol className="fc-steps">
                    {howToFix.map((tip, index) => (
                      <li key={`${tip.title}-${index}`} className="fc-step">
                        <span className="fc-step-num" aria-hidden="true">
                          {index + 1}
                        </span>
                        <div className="fc-step-body">
                          <p className="fc-step-title">{tip.title}</p>
                          {tip.detail ? (
                            <p className="fc-step-detail">{tip.detail}</p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="fc-empty">
                    {t("member.correction.emptyFix")}
                  </p>
                )}
              </section>
            ) : null}

            {/* Hành động. */}
            <button
              type="button"
              className="fc-btn fc-btn--retry"
              onClick={() => setRetryOpen(true)}
            >
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M16 10a6 6 0 1 1-1.8-4.3M16 3v4h-4"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {t("member.correction.retryExercise")}
            </button>
            <button type="button" className="fc-btn fc-btn--skip" onClick={skipAndContinue}>
              {t("member.correction.skipContinue")}
            </button>
          </div>
        </div>
      </main>

      {/* ------------------------------------------------- menu "Tập lại" */}
      {retryOpen ? (
        <div
          className="fc-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={t("member.correction.retryExercise")}
          onClick={(event) => {
            if (event.target === event.currentTarget) setRetryOpen(false);
          }}
        >
          <div className="fc-sheet">
            <div className="fc-sheet-head">
              <h2 className="fc-sheet-title">{t("member.correction.retryTitle")}</h2>
              <button
                type="button"
                className="fc-sheet-close"
                aria-label={t("member.correction.retryClose")}
                onClick={() => setRetryOpen(false)}
              >
                <CloseRoundedIcon sx={{ fontSize: 20 }} />
              </button>
            </div>

            {/* Lựa chọn 1 — tập lại bài này từ đầu. */}
            <button
              type="button"
              className="fc-option"
              onClick={() => {
                setRetryOpen(false);
                restartCurrentExercise();
              }}
            >
              <span className="fc-option-icon" aria-hidden="true">
                <ReplayRoundedIcon sx={{ fontSize: 20 }} />
              </span>
              <span className="fc-option-body">
                <span className="fc-option-title">
                  {t("member.correction.retryRestart")}
                </span>
                <span className="fc-option-sub">
                  {exerciseName}
                  {" · "}
                  {describeExerciseVolume(
                    {
                      exerciseCode,
                      exerciseName,
                      category: state?.category,
                      sets: state?.sets,
                      reps: state?.reps,
                      durationSeconds: state?.durationSeconds,
                    },
                    t,
                  )}
                </span>
                <span className="fc-option-hint">
                  {t("member.correction.retryRestartHint")}
                </span>
              </span>
            </button>

            {/* Lựa chọn 2 — chọn bài khác trong buổi tập. */}
            {workoutExercises.length > 1 ? (
              <div className="fc-option-group">
                <div className="fc-option-group-head">
                  <span className="fc-option-icon" aria-hidden="true">
                    <ListAltRoundedIcon sx={{ fontSize: 20 }} />
                  </span>
                  <span className="fc-option-body">
                    <span className="fc-option-title">
                      {t("member.correction.retryPickExercise")}
                    </span>
                    <span className="fc-option-hint">
                      {t("member.correction.retryPickExerciseHint")}
                    </span>
                  </span>
                </div>
                <ul className="fc-pick-list">
                  {workoutExercises.map((item, index) => {
                    const isCurrent = item.exerciseCode === exerciseCode;
                    return (
                      <li key={item.exerciseCode}>
                        <button
                          type="button"
                          className={`fc-pick-item ${isCurrent ? "is-current" : ""}`}
                          onClick={() => {
                            setRetryOpen(false);
                            openWorkoutExerciseWithDetail(item, index);
                          }}
                        >
                          <span className="fc-pick-name">{contentText(item.exerciseName, item.exerciseNameVi) || item.exerciseCode}</span>
                          <span className="fc-pick-meta">
                            {describeExerciseVolume(item, t)}
                          </span>
                          {isCurrent ? (
                            <span className="fc-pick-tag">
                              {t("member.correction.retryCurrentTag")}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            <button
              type="button"
              className="fc-sheet-cancel"
              onClick={() => setRetryOpen(false)}
            >
              {t("member.correction.retryCancel")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
