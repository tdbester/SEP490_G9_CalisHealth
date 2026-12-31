import { Component, useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import SessionTopbar from "../components/session/SessionTopbar";
import AiSupportModal from "../components/session/AiSupportModal";
import { readWorkoutResults, readWorkoutOrigin, readWorkoutSessionScope, clearWorkoutOrigin, clearWorkoutQueue } from "../utils/workoutResults";
import { clearSessionProgress } from "../utils/sessionProgress";
import api from "../api/client";
import { completeActiveDailyWorkout } from "../utils/dailyPlanProgress";
import { translateIssueList } from "../utils/demoFormIssues";
import { contentText } from "../utils/exerciseLabels";
import { stopSpeaking } from "../utils/voiceSpeech";
import { aggregateCounts, averageSetAccuracy, plannedCompletion } from "../utils/setResults";
import "./ExerciseResultPage.css";

/** Ngưỡng đạt của bài tập — Figma hiển thị "Pass threshold: 70% accuracy". */
const PASS_THRESHOLD = 70;

/** Bán kính vòng tròn accuracy (Figma: vòng 236px, stroke 24px). */
const RING_SIZE = 236;
const RING_RADIUS = 98;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Chuẩn hoá phần trăm cho vòng tròn: số 0-100 -> 0-1.
 * @param {number} value
 */
function toRatio(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.min(1, Math.max(0, number / 100));
}

/**
 * Chuẩn hoá một bản ghi kết quả buổi tập từ storage/route state.
 *
 * Màn kết quả có thể được mở trực tiếp (gõ URL), F5 mất state, hoặc storage
 * chứa dữ liệu cũ/hỏng/khác shape. Trước đây chỉ một `null`/item thiếu field
 * cũng làm `flatMap`/render ném lỗi và trắng cả trang. Chuẩn hoá ở đây biến
 * mọi item thành shape an toàn; item không có `exerciseCode` bị loại.
 */
function sanitizeExerciseResult(item) {
  if (!item || typeof item !== "object") return null;
  if (!item.exerciseCode) return null;
  const toNum = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  return {
    ...item,
    exerciseCode: String(item.exerciseCode),
    exerciseName: item.exerciseName || item.exerciseCode,
    exerciseNameVi: item.exerciseNameVi || "",
    isHold: Boolean(item.isHold),
    accuracy: toNum(item.accuracy),
    validCount: toNum(item.validCount),
    invalidCount: toNum(item.invalidCount),
    totalCount: toNum(item.totalCount),
    formIssues: Array.isArray(item.formIssues) ? item.formIssues.filter(Boolean).map(String) : [],
    issueStats: Array.isArray(item.issueStats) ? item.issueStats.filter((s) => s && typeof s === "object") : [],
    setResults: Array.isArray(item.setResults) ? item.setResults.filter((s) => s && typeof s === "object") : null,
    source: item.source === "video" ? "video" : "camera",
  };
}

function sanitizeExerciseResults(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const item = sanitizeExerciseResult(raw);
    if (!item || seen.has(item.exerciseCode)) continue;
    seen.add(item.exerciseCode);
    out.push(item);
  }
  return out;
}

/**
 * Chốt chặn cuối cho màn kết quả: bất kỳ lỗi render/phép tính không lường
 * trước nào cũng hiện fallback có lối thoát thay vì trắng màn hình.
 */
class ExerciseResultErrorBoundary extends Component {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error, info) {
    console.error("Exercise result page failed to render", error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="rs-page">
          <main className="rs-body">
            <header className="rs-head">
              <h1 className="rs-title">Chưa tải được kết quả buổi tập</h1>
              <p className="rs-head-meta">Dữ liệu buổi tập có thể đã hết hạn hoặc bị gián đoạn. Hãy quay lại kế hoạch hôm nay hoặc thư viện để bắt đầu lại.</p>
            </header>
            <div className="rs-footer-actions">
              <button type="button" className="rs-back-btn" onClick={() => { window.location.href = "/plan"; }}>
                Về kế hoạch hôm nay
              </button>
              <button type="button" className="rs-finish-btn" onClick={() => { window.location.href = "/library"; }}>
                Về thư viện
              </button>
            </div>
          </main>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * Màn "Exercise result & assessment" (Figma 549:1175).
 *
 * Đây là màn KẾT QUẢ CUỐI CÙNG của một buổi tập — hiển thị tổng hợp tất cả
 * bài member đã tập (qua camera hoặc upload video), không phải kết quả riêng
 * của một bài.
 *
 * Mở tới khi:
 *  - Member bấm "Finish workout" ở bài cuối cùng của buổi tập.
 *  - Hoặc hệ thống quét xong video đẩy lên.
 */
function ExerciseResultPageInner() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { t } = useTranslation();

  /** Popup AI Support đang mở hay không. */
  const [aiOpen, setAiOpen] = useState(false);

  /**
   * Điểm tuần hiện tại của member (server đã cộng ngay khi gửi kết quả từng bài).
   * Null khi chưa tải xong hoặc gọi API lỗi -> dòng điểm được ẩn đi.
   */
  const [weekScore, setWeekScore] = useState(null);
  useEffect(() => {
    let cancelled = false;
    api.get("/leaderboard/week/my-score")
      .then(({ data }) => {
        if (!cancelled) setWeekScore(data ?? null);
      })
      .catch(() => {
        if (!cancelled) setWeekScore(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Kết quả từng bài đã tích lũy trong buổi tập. */
  const exerciseResults = useMemo(() => {
    try {
      const stored = sanitizeExerciseResults(readWorkoutResults());
      // Nếu mở trực tiếp không có dữ liệu -> dùng dữ liệu truyền qua state.
      if (stored.length > 0) return stored;
    } catch {
      // Storage hỏng -> rơi xuống state/fallback, không trắng hình.
    }
    if (state?.exerciseName) {
      return sanitizeExerciseResults([
        {
          exerciseCode: state.exerciseCode,
          exerciseName: state.exerciseName,
          exerciseNameVi: state.exerciseNameVi,
          isHold: Boolean(state.isHold),
          accuracy: Number(state.accuracy ?? 0),
          validCount: Number(state.validReps ?? state.validCount ?? 0),
          invalidCount: Number(state.invalidReps ?? state.invalidCount ?? 0),
          totalCount: Number(state.totalReps ?? state.totalCount ?? 0),
          formIssues: Array.isArray(state.formIssues) ? state.formIssues : [],
          issueStats: Array.isArray(state.issueStats) ? state.issueStats : [],
          setResults: Array.isArray(state.setResults) ? state.setResults : null,
          source: state.source === "video" ? "video" : "camera",
        },
      ]);
    }
    return [];
  }, [state]);

  /**
   * Tách số liệu theo 2 loại bài: bài REPS (đếm lần) và bài HOLD (đếm giây).
   *
   * Buổi tập có thể trộn cả 2 loại — nếu cộng chung thì "9 rep + 28 giây"
   * thành "37" là vô nghĩa, nên phải tính riêng rồi mới hiển thị.
   */
  const metrics = useMemo(() => {
    const empty = { valid: 0, invalid: 0, total: 0 };
    const reps = { ...empty };
    const hold = { ...empty };
    /**
     * Lỗi form được lưu theo MÃ KHỚP ("KNEE", "HIP"...) -> dịch tại chỗ theo
     * ngôn ngữ đang chọn. Trước đây chuỗi đã dịch sẵn được lưu -> khi member
     * đổi ngôn ngữ giữa buổi tập, màn kết quả hiện lẫn hai ngôn ngữ.
     */
    const issueCodes = Array.from(
      new Set(exerciseResults.flatMap((item) => item.formIssues || [])),
    );
    const formIssues = translateIssueList(issueCodes, t);

    let counted = 0;
    let valid = 0;
    /** Điểm từng bài (trung bình % các set) -> accuracy cuối không bị buff. */
    const exerciseRates = [];

    for (const item of exerciseResults) {
      const target = item.isHold ? hold : reps;
      const counts = Array.isArray(item.setResults) ? aggregateCounts(item.setResults) : null;
      const itemValid = counts
        ? (item.isHold ? counts.cleanSeconds : counts.cleanReps)
        : Number(item.validCount) || 0;
      const itemTotal = counts
        ? (item.isHold ? counts.totalSeconds : counts.totalReps)
        : Number(item.totalCount ?? (itemValid + (Number(item.invalidCount) || 0)));
      const itemInvalid = Math.max(0, itemTotal - itemValid);
      target.valid += itemValid;
      target.invalid += itemInvalid;
      target.total += itemValid + itemInvalid;
      counted += itemValid + itemInvalid;
      valid += itemValid;

      // Accuracy = trung bình % của từng set (15/15, 12/15, 30/30s...), rồi
      // trung bình các bài. Không dùng tổng clean/tổng count (bị lệch do set
      // nhiều rep lấn át) và không áp hệ số buff ở client lẫn server.
      let rate = Array.isArray(item.setResults)
        ? averageSetAccuracy(
            item.setResults,
            item.isHold,
            item.isHold ? item.durationSeconds : item.reps,
            item.sets,
          )
        : null;
      if (rate == null && itemTotal > 0) rate = Math.round((itemValid / itemTotal) * 100);
      // Tỷ lệ đạt chuẩn = đạt chuẩn / tổng số (averageSetAccuracy đã theo công
      // thức này) — không trừ phạt form; formScore là chỉ số riêng.
      if (rate != null) exerciseRates.push(rate);
    }

    const accuracy = exerciseRates.length > 0
      ? Math.round(exerciseRates.reduce((sum, rate) => sum + rate, 0) / exerciseRates.length)
      : 0;

    const hasRepsExercises = exerciseResults.some((item) => !item.isHold);
    const hasHoldExercises = exerciseResults.some((item) => item.isHold);

    return {
      reps,
      hold,
      formIssues,
      /** Mã khớp của các lỗi (dùng để truyền sang màn "Sửa tư thế"). */
      issueCodes,
      exerciseCount: exerciseResults.length,
      /** Có bài REPS trong buổi tập (dùng để chọn đơn vị hiển thị). */
      hasRepsExercises,
      /** Có bài HOLD trong buổi tập. */
      hasHoldExercises,
      /** Nhóm có số liệu thực (dùng để hiển thị thanh tiến độ). */
      hasReps: reps.total > 0,
      hasHold: hold.total > 0,
      accuracy,
      /**
       * Buổi tập có số liệu thật hay không.
       *
       * Không có số liệu -> không hiển thị "0%" (nghe như đạt 0% chứ không
       * phải "chưa có gì để đánh giá") -> hiện thông báo riêng.
       */
      hasData: counted > 0,
    };
  }, [exerciseResults, t]);

  const passed = metrics.accuracy >= PASS_THRESHOLD;
  const ringOffset = RING_CIRCUMFERENCE * (1 - toRatio(metrics.accuracy));

  /**
   * Nhãn đơn vị đo. Bài HOLD tính theo giây, bài REPS tính theo số lần.
   * Nếu buổi tập chỉ gồm 1 loại thì dùng nhãn của loại đó.
   */
  const labels =
    metrics.hasHoldExercises && !metrics.hasRepsExercises
      ? {
          valid: t("member.result.labelCleanSeconds"),
          invalid: t("member.result.labelUncleanSeconds"),
          total: t("member.result.labelTotalSeconds"),
        }
      : {
          valid: t("member.result.labelValidReps"),
          invalid: t("member.result.labelInaccurateReps"),
          total: t("member.result.labelTotalReps"),
        };

  /** Nhóm số liệu chính hiển thị (ưu tiên nhóm có dữ liệu thực). */
  const primary = metrics.hasRepsExercises ? metrics.reps : metrics.hold;

  /**
   * Quay lại nơi member bắt đầu buổi tập.
   *
   * Tập từ kế hoạch ngày -> về "/plan"; tập từ thư viện -> về "/library".
   */
  const origin = readWorkoutOrigin();

  /**
   * Đánh dấu buổi tập của kế hoạch ngày là đã hoàn thành.
   *
   * Màn kết quả chỉ mở ở CUỐI buổi tập, nên đây là lúc buổi tập của hôm nay
   * được tính là hoàn thành -> màn "/plan" sẽ hiện màn chúc mừng nếu đã tập
   * đủ các buổi trong ngày.
   */
  useEffect(() => {
    if (origin !== "/plan") return;
    // Chỉ đánh dấu khi thật sự có kết quả bài đã gửi (kể cả bài 0 rep nhưng đã
    // ghi nhận) — mở trực tiếp /session/result phải là no-op, không tự hoàn
    // thành buổi tập hôm nay.
    if (exerciseResults.length === 0) return;
    try {
      completeActiveDailyWorkout(exerciseResults.map((item) => item.exerciseCode));
    } catch {
      // Bản thân helper tự nuốt lỗi storage; giữ thêm lớp phòng thủ ở đây.
    }
  }, [origin, exerciseResults]);

  /**
   * Buổi tập đã xong -> xoá vị trí dừng đã lưu.
   *
   * <p>Không xoá thì màn chi tiết của buổi vừa tập vẫn hiện "Tiếp tục tập" và
   * member quay lại đúng set cuối của buổi đã hoàn thành. Chỉ xoá tiến độ của
   * phạm vi hiện tại, không đụng tới buổi khác trong ngày.</p>
   */
  useEffect(() => {
    const scope = readWorkoutSessionScope();
    if (scope) clearSessionProgress(scope);
  }, []);

  /**
   * DỪNG GIỌNG khi vào màn kết quả.
   *
   * <p>Màn kết quả KHÔNG có voice coach, nhưng câu đang đọc ở màn trước (màn
   * tập / màn nghỉ) có thể còn trong hàng đợi của Web Speech API hoặc đang bay
   * từ server -> nghe như voice coach đọc lặp trên màn này. Dừng ngay khi
   * vào màn để chắc chắn im lặng.
   */
  useEffect(() => {
    stopSpeaking();
  }, []);

  const backToPlan = useCallback(() => {
    clearWorkoutOrigin();
    // Xoá danh sách bài của buổi tập -> buổi sau mở từ kế hoạch sẽ có
    // danh sách mới, không còn bài của buổi cũ.
    clearWorkoutQueue();
    navigate(origin);
  }, [navigate, origin]);

  /**
   * Hoàn tất buổi tập -> về trang chủ.
   *
   * <p>Dọn cùng trạng thái như {@link backToPlan}: nếu để lại origin/queue thì
   * buổi tập sau mở từ kế hoạch sẽ dùng nhầm danh sách bài của buổi cũ.</p>
   */
  const finishWorkout = useCallback(() => {
    clearWorkoutOrigin();
    clearWorkoutQueue();
    navigate("/");
  }, [navigate]);

  /**
   * Màn kết quả chỉ mở MỘT lần — sau bài cuối cùng của buổi tập — nên không
   * còn nút "Next exercise" ở đây.
   */

  /**
   * Bài tập dùng làm ngữ cảnh cho AI Support.
   *
   * Ưu tiên bài có accuracy thấp nhất (vì đó là bài member cần hỏi nhất);
   * nếu không có bài nào thì lấy bài đầu tiên.
   */
  const focusExercise = useMemo(() => {
    if (exerciseResults.length === 0) return null;
    return [...exerciseResults].sort(
      (left, right) => (left.accuracy ?? 0) - (right.accuracy ?? 0),
    )[0];
  }, [exerciseResults]);

  /**
   * Bài tập THỰC SỰ có lỗi tư thế -> dùng cho màn "Sửa tư thế".
   *
   * <p>Vì sao không dùng `focusExercise` cho màn sửa tư thế:
   * `focusExercise` chọn theo ACCURACY (% rep đạt chuẩn) — nhưng độ chính xác
   * thấp KHÔNG đồng nghĩa với "sai tư thế" (member có thể rep nông nhưng
   * tư thế vẫn đúng; hoặc rep đạt nhưng gối hơi lệch).
   *
   * <p>Trước đây màn kết quả hiện lỗi tư thế GỘP của mọi bài trong buổi
   * tập, nhưng nút "Xem hướng dẫn sửa tư thế" lại mở bài có accuracy thấp
   * nhất — nếu bài đó không có lỗi thì màn "Sửa tư thế" hiện 0 vấn đề dù
   * màn kết quả vừa báo có lỗi -> mâu thuẫn.
   *
   * <p>Cách chọn: bài có nhiều lỗi nhất (có số liệu đo chi tiết được ưu tiên),
   * nếu hòng thì lấy bài có accuracy thấp hơn.
   */
  const exerciseWithIssues = useMemo(() => {
    const withIssues = exerciseResults.filter(
      (item) => (item.issueStats?.length || 0) > 0 || (item.formIssues?.length || 0) > 0,
    );
    if (withIssues.length === 0) return null;
    return [...withIssues].sort((left, right) => {
      // Ưu tiên bài có số liệu đo chi tiết (hiển thị được góc đo trên hình).
      const statDiff =
        (right.issueStats?.length || 0) - (left.issueStats?.length || 0);
      if (statDiff !== 0) return statDiff;
      // Cùng số lỗi -> lấy bài có accuracy thấp nhất.
      return (left.accuracy ?? 0) - (right.accuracy ?? 0);
    })[0];
  }, [exerciseResults]);

  /** Buổi tập có lỗi tư thế nào để sửa hay không. */
  const hasFormIssues = exerciseWithIssues != null;

  /** Mở hộp thoại "Ask AI Support". */
  const askAiSupport = useCallback(() => {
    setAiOpen(true);
  }, []);

  /**
   * Mở màn "Form correction" (Figma 549:992).
   *
   * Mang theo số liệu đo chi tiết của lỗi form (nếu tracker đã lưu) để màn
   * đó hiển thị đúng góc đo, ngưỡng mục tiêu và số rep bị lỗi.
   */
  const openFormCorrection = useCallback(() => {
    if (!exerciseWithIssues) {
      toast.error(t("member.correction.noExerciseToCorrect"));
      return;
    }
    navigate("/session/correction", {
      state: {
        exerciseCode: exerciseWithIssues.exerciseCode,
        exerciseName: exerciseWithIssues.exerciseName,
        // Mã khớp (chưa dịch) -> màn "Sửa tư thế" dịch theo ngôn ngữ đang chọn.
        formIssues: exerciseWithIssues.formIssues ?? [],
        issueStats: exerciseWithIssues.issueStats ?? [],
        // Cấu hình bài (số hiệp / số lần / giây giữ) -> màn "Sửa tư thế" mở
        // lại bài đúng cấu hình buổi tập thay vì mặc định của thư viện.
        category: exerciseWithIssues.category,
        sets: exerciseWithIssues.sets,
        reps: exerciseWithIssues.reps,
        durationSeconds: exerciseWithIssues.durationSeconds,
        restSeconds: exerciseWithIssues.restSeconds,
      },
    });
  }, [navigate, exerciseWithIssues, t]);

  return (
    <div className="rs-page">
      <SessionTopbar onBack={backToPlan} />

      <main className="rs-body">
        {/* ------------------------------------------------------- tiêu đề */}
        <header className="rs-head">
          <span className="rs-head-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M5 12.5l4.5 4.5L19 7.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <h1 className="rs-title">{t("member.result.titleLabel")}</h1>
          {metrics.exerciseCount > 0 && (
            <p className="rs-head-meta">
              {t("member.result.exerciseCompleted", {
                count: metrics.exerciseCount,
                plural: metrics.exerciseCount === 1 ? "" : "s",
              })}
            </p>
          )}
        </header>

        {exerciseResults.length === 0 && (
          <section className="rs-card" style={{ textAlign: "center", padding: "28px 20px", marginBottom: 16 }}>
            <h2 style={{ margin: "0 0 8px" }}>{t("member.result.emptyTitle")}</h2>
            <p style={{ margin: 0, opacity: 0.8 }}>{t("member.result.emptyHint")}</p>
          </section>
        )}

        <div className="rs-grid">
          {/* ------------------------------------- cột trái: vòng accuracy */}
          <section className="rs-card rs-card--ring">
            <div className="rs-ring-wrap">
              <svg
                width={RING_SIZE}
                height={RING_RADIUS * 2 + 40}
                viewBox="0 0 236 236"
                aria-hidden="true"
              >
                {/* Vòng nền. */}
                <circle
                  cx="118"
                  cy="118"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#1f1c3d"
                  strokeWidth="24"
                />
                {/* Vòng tiến trình theo accuracy. */}
                <circle
                  cx="118"
                  cy="118"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="24"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 118 118)"
                />
              </svg>
              <div className="rs-ring-center">
                {metrics.hasData ? (
                  <p className="rs-ring-value">{metrics.accuracy}%</p>
                ) : (
                  <p className="rs-ring-value is-empty">--</p>
                )}
                <p className="rs-ring-label">{t("member.result.accuracyLabel")}</p>
              </div>
            </div>

            {metrics.hasData ? (
              <>
                <p className={`rs-verdict${passed ? " is-pass" : " is-fail"}`}>
                  {t(
                    passed ? "member.result.verdictPassed" : "member.result.verdictFailed",
                    {
                      count: metrics.formIssues.length,
                      plural: metrics.formIssues.length === 1 ? "" : "s",
                    },
                  )}
                </p>
                <p className="rs-threshold">
                  {t("member.result.passThreshold", { threshold: PASS_THRESHOLD })}
                </p>
              </>
            ) : (
              <p className="rs-verdict is-empty">
                {t("member.result.noDataToJudge")}
              </p>
            )}
          </section>

          {/* --------------------------------------- cột phải: thống kê */}
          <div className="rs-side">
            <div className="rs-stat-row">
              <section className="rs-card rs-card--stat">
                <p className="rs-stat-value is-valid">{primary.valid}</p>
                <p className="rs-stat-label">{labels.valid}</p>
              </section>
              <section className="rs-card rs-card--stat">
                <p className="rs-stat-value is-invalid">{primary.invalid}</p>
                <p className="rs-stat-label">{labels.invalid}</p>
              </section>
            </div>

            <section className="rs-card rs-card--total">
              <div className="rs-card-row">
                <p className="rs-card-label">{labels.total}</p>
                <p className="rs-total-value">{primary.total}</p>
              </div>
              <div className="rs-bar">
                <span
                  className="rs-bar-fill"
                  style={{
                    width: `${
                      primary.total > 0
                        ? Math.round((primary.valid / primary.total) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </section>

            {/* Buổi tập trộn cả bài REPS và bài HOLD -> hiển thị thêm số giây
                của nhóm bài HOLD để không trộn đơn vị đo. */}
            {metrics.hasRepsExercises && metrics.hasHoldExercises && (
              <>
                <div className="rs-stat-row">
                  <section className="rs-card rs-card--stat">
                    <p className="rs-stat-value is-valid">{metrics.hold.valid}s</p>
                    <p className="rs-stat-label">{t("member.result.labelCleanSeconds")}</p>
                  </section>
                  <section className="rs-card rs-card--stat">
                    <p className="rs-stat-value is-invalid">{metrics.hold.invalid}s</p>
                    <p className="rs-stat-label">{t("member.result.labelUncleanSeconds")}</p>
                  </section>
                </div>
              <section className="rs-card rs-card--total">
                <div className="rs-card-row">
                  <p className="rs-card-label">{t("member.result.labelTotalSeconds")}</p>
                  <p className="rs-total-value">{metrics.hold.total}</p>
                </div>
                <div className="rs-bar">
                  <span
                    className="rs-bar-fill"
                    style={{
                      width: `${
                        metrics.hold.total > 0
                          ? Math.round((metrics.hold.valid / metrics.hold.total) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </section>
              </>
            )}

            {/* Danh sách bài đã tập trong buổi này. */}
            {exerciseResults.length > 0 && (
              <section className="rs-card rs-card--exercises">
                <p className="rs-card-title">{t("member.result.exercisesCompleted")}</p>
                <ul className="rs-exercise-list">
                  {exerciseResults.map((item) => {
                    const completion = plannedCompletion(item);
                    return (
                    <li key={item.exerciseCode} className="rs-exercise-item">
                      <span className="rs-exercise-name">{contentText(item.exerciseName, item.exerciseNameVi)}</span>
                      <span
                        className={`rs-exercise-score${
                          completion != null && completion >= PASS_THRESHOLD ? " is-pass" : " is-fail"
                        }`}
                      >
                        {t("member.result.plannedCompletion")}: {completion == null ? "--" : `${completion}%`}
                      </span>
                    </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <section className="rs-card rs-card--issues">
              <div className="rs-card-row">
                <span className="rs-issue-dot" aria-hidden="true" />
                <p className="rs-card-title">
                  {t("member.result.formIssuesDetected", {
                    count: metrics.formIssues.length,
                    plural: metrics.formIssues.length === 1 ? "" : "s",
                  })}
                </p>
              </div>
              {metrics.formIssues.length > 0 ? (
                <ul className="rs-issues">
                  {metrics.formIssues.map((issue) => (
                    <li key={issue} className="rs-issue">
                      • {issue}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rs-issue-empty">{t("member.result.noFormIssues")}</p>
              )}
            </section>

            <button type="button" className="rs-btn rs-btn--support" onClick={askAiSupport}>
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M10 3a6 6 0 0 0-6 6v3a2 2 0 0 0 2 2h1v-5H6V9a4 4 0 1 1 8 0v1h-2v5h3a2 2 0 0 0 2-2V9a6 6 0 0 0-6-6Z"
                  fill="currentColor"
                />
              </svg>
              {t("member.result.aiSupportTitle")}
              <svg className="rs-btn-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M7.5 4l5 6-5 6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            {/* Nút mở màn "Sửa tư thế".
                Chỉ hiện khi buổi tập THỰC SỰ có lỗi tư thế — nếu không có lỗi
                thì màn sửa tư thế sẽ hiện 0 vấn đề, mâu thuẫn với thông điệp
                "không có vấn đề tư thế" ngay phía trên. */}
            {hasFormIssues ? (
              <button
                type="button"
                className="rs-btn rs-btn--correction"
                onClick={openFormCorrection}
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M10 5v7M10 15.5v.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.6" />
                </svg>
                {t("member.result.viewFormCorrection")}
              </button>
            ) : null}

            <p className="rs-note">
              {hasFormIssues
                ? t("member.result.correctionNote", { threshold: PASS_THRESHOLD })
                : t("member.result.noCorrectionNeeded")}
            </p>
          </div>
        </div>
      </main>

      <footer className="rs-footer">
        {weekScore ? (
          <p className="rs-week-score">
            {t("member.result.weekScoreEarned", {
              points: Number(weekScore.totalScore ?? 0),
            })}
          </p>
        ) : null}
        <div className="rs-footer-actions">
          <button type="button" className="rs-back-btn" onClick={backToPlan}>
            <ArrowBackRoundedIcon sx={{ fontSize: 18 }} />
            {origin === "/library"
              ? t("member.result.backToLibrary")
              : t("member.result.backToPlan")}
          </button>
          <button type="button" className="rs-finish-btn" onClick={finishWorkout}>
            {t("member.result.finishWorkout")}
          </button>
        </div>
      </footer>

      <AiSupportModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        exerciseCode={focusExercise?.exerciseCode}
        exerciseName={focusExercise?.exerciseName}
        formIssues={metrics.formIssues}
        accuracy={focusExercise?.accuracy ?? null}
        source={focusExercise?.source ?? "camera"}
        // Dữ liệu THẬT của buổi tập vừa xong (từ /session/result) để AI trả lời
        // bám đúng kết quả: từng hiệp, điểm tư thế và lỗi theo khớp.
        sets={focusExercise?.setResults ?? []}
        formScore={focusExercise?.formScore ?? null}
        issueStats={focusExercise?.issueStats ?? []}
      />
    </div>
  );
}

export default function ExerciseResultPageContent() {
  return (
    <ExerciseResultErrorBoundary>
      <ExerciseResultPageInner />
    </ExerciseResultErrorBoundary>
  );
}
