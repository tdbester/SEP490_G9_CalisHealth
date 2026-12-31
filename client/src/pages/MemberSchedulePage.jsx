import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import {
  buildMonthGrid,
  currentWeekRange,
  firstOfMonth,
  memberScheduleApi,
  monthLabel,
  toIsoDate,
  weekRangeFromStart,
  weekdayLabels,
} from "../api/memberSchedule";
import WorkoutExercisesModal from "./WorkoutExercisesModal";
import { messageFromPayload } from "../utils/apiError";
import { isDailyPlanCompleted } from "../utils/dailyPlanProgress";
import { contentText, levelLabel } from "../utils/exerciseLabels";
import "./MemberSchedulePage.css";

/** Số chip tối đa vẽ trong một ô ngày (ô chỉ cao 72px như Figma). */
const MAX_CHIPS_PER_CELL = 2;

/** Nhãn danh mục lấy từ i18n theo mã category của backend. */
const CATEGORY_LABEL_KEY = {
  HEALTH: "member.schedule.categoryHealth",
  SKILL: "member.schedule.categorySkill",
};

/** Các bộ lọc danh mục — nhãn lấy từ i18n. */
const FILTERS = [
  { id: "ALL", labelKey: "member.schedule.filterAll" },
  { id: "HEALTH", labelKey: "member.schedule.filterHealth" },
  { id: "SKILL", labelKey: "member.schedule.filterSkill" },
];

function categoryClass(category) {
  return category === "SKILL" ? "skill" : "health";
}

/** Icon đồng hồ nhỏ trong card / chip. */
function ClockIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <circle cx="9" cy="9" r="7.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9 5v4.3l2.6 1.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="8.6" cy="8.6" r="6" stroke="currentColor" strokeWidth="1.6" />
      <path d="M13 13l4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Xếp lịch tuần từ gợi ý của backend.
 *
 * <p>Backend là nguồn quyết định duy nhất cho ngày tập: nó đã dồn các ngày
 * gợi ý rơi vào quá khứ sang ngày trống gần nhất phía sau và bỏ qua những
 * ngày member đã xếp sẵn. Frontend KHÔNG tự tính lại ngày — nếu tự tính thì
 * lịch pre-fill và lịch do nút "Xây dựng theo gợi ý" sinh ra sẽ lệch nhau
 * (một bên vào thứ 6, bên kia vào thứ 5).</p>
 *
 * @param {Array} days - `suggestedWeek.days` từ backend
 * @param {Array} workouts - danh sách workout khả dụng để lấy metadata
 * @returns {Object} map { isoDate: [entry, ...] }
 */
export function plannedFromSuggestion(days, workouts) {
  const result = {};
  if (!Array.isArray(days) || days.length === 0) return result;

  const usedCodes = new Set();
  days.forEach((day) => {
    const code = day?.workoutCode;
    if (!code) return;
    // Ngày đã trôi qua thì không xếp được.
    if (day.inPast) return;
    // Mỗi workout chỉ xuất hiện một lần trong tuần.
    if (usedCodes.has(code)) return;
    usedCodes.add(code);

    const workout = (workouts || []).find((item) => item.code === code);
    const list = result[day.date] || [];
    list.push({
      key: `${code}-${day.date}-suggestion`,
      workoutCode: code,
      workoutName: day.workoutName || workout?.name,
      category: workout?.category,
      durationMinutes: day.durationMinutes ?? workout?.durationMinutes,
      exerciseCount: day.exerciseCount ?? workout?.exerciseCount,
    });
    result[day.date] = list;
  });

  return result;
}

/** Card workout kéo được ở sidebar trái. */
function WorkoutCard({ workout, dragging, used, picked, onDragStart, onDragEnd, onOpen, onPick, t, onTouchDragStart, onTouchDragMove, onTouchDragEnd, onTouchDragCancel }) {
  // Phân biệt "bấm để xem bài tập" với "kéo để xếp lịch": chỉ coi là click khi
  // chuột không di chuyển quá vài pixel.
  const pointerRef = useRef({ x: 0, y: 0, moved: false });
  const longPressTimerRef = useRef(null);
  const touchStartRef = useRef(null);
  const touchActiveRef = useRef(false);
  const suppressClickRef = useRef(false);
  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };
  const handleTouchPointerDown = (event) => {
    if (used || (event.pointerType !== "touch" && event.pointerType !== "pen")) return;
    if (event.target.closest?.("button")) return;
    touchStartRef.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    touchActiveRef.current = false;
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      touchActiveRef.current = true;
      suppressClickRef.current = true;
      try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* chạy không có capture vẫn được */ }
      onTouchDragStart?.(
        { type: "library", code: workout.code, name: contentText(workout.name, workout.nameVi) },
        event.clientX,
        event.clientY,
      );
    }, 280);
  };
  const handleTouchPointerMove = (event) => {
    const start = touchStartRef.current;
    if (!start || start.id !== event.pointerId) return;
    if (!touchActiveRef.current) {
      // Lướt ngang để cuộn danh sách trước khi long-press -> hủy kéo.
      if (Math.abs(event.clientX - start.x) > 10 || Math.abs(event.clientY - start.y) > 10) clearLongPress();
      return;
    }
    event.preventDefault();
    onTouchDragMove?.(event.clientX, event.clientY);
  };
  const finishTouchPointer = (event, shouldEnd) => {
    const wasActive = touchActiveRef.current;
    clearLongPress();
    touchActiveRef.current = false;
    touchStartRef.current = null;
    if (!wasActive) return;
    if (shouldEnd) onTouchDragEnd?.(event.clientX, event.clientY);
    else onTouchDragCancel?.();
    window.setTimeout(() => { suppressClickRef.current = false; }, 0);
  };
  return (
    <div
      className={`workout-chipcard${dragging ? " is-dragging" : ""}${
        used ? " is-used" : ""
      }${picked ? " is-picked" : ""}`}
      draggable={!used}
      role={onOpen ? "button" : undefined}
      tabIndex={onOpen ? 0 : undefined}
      onMouseDown={(event) => {
        pointerRef.current = { x: event.clientX, y: event.clientY, moved: false };
      }}
      onMouseMove={(event) => {
        const pointer = pointerRef.current;
        if (!pointer || pointer.moved) return;
        if (
          Math.abs(event.clientX - pointer.x) > 4 ||
          Math.abs(event.clientY - pointer.y) > 4
        ) {
          pointerRef.current = { ...pointer, moved: true };
        }
      }}
      onPointerDown={handleTouchPointerDown}
      onPointerMove={handleTouchPointerMove}
      onPointerUp={(event) => finishTouchPointer(event, true)}
      onPointerCancel={(event) => finishTouchPointer(event, false)}
      onClick={() => {
        if (suppressClickRef.current) return;
        // Click sau khi kéo = thao tác xếp lịch, không phải xem bài tập.
        if (pointerRef.current?.moved) return;
        onOpen?.();
      }}
      onKeyDown={(event) => {
        if (!onOpen) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      onDragStart={(event) => {
        if (used) {
          event.preventDefault();
          return;
        }
        event.dataTransfer.effectAllowed = "copy";
        // Firefox/Safari chỉ cho drop khi dataTransfer có dữ liệu.
        event.dataTransfer.setData("text/plain", workout.code);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      title={
        used
          ? t("member.schedule.alreadyPlannedTitle", { name: workout.name })
          : t("member.schedule.workoutDuration", {
              duration: workout.durationMinutes,
              count: workout.exerciseCount,
            })
      }
    >
      <span className="workout-chipcard__grip" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <span key={index} />
        ))}
      </span>

      <p className="workout-chipcard__name">{contentText(workout.name, workout.nameVi)}</p>

      <div className="workout-chipcard__meta">
        <span className={`workout-badge workout-badge--${categoryClass(workout.category)}`}>
          {t(CATEGORY_LABEL_KEY[workout.category] ?? "member.schedule.categoryHealth")}
        </span>
        <span className="workout-chipcard__level">{levelLabel(workout.level)}</span>
        {used && <span className="workout-chipcard__used">{t("member.schedule.planned")}</span>}
      </div>

      <div className="workout-chipcard__foot">
        <ClockIcon />
        <span>
          {t("member.schedule.workoutDuration", {
            duration: workout.durationMinutes,
            count: workout.exerciseCount,
          })}
        </span>
        {!used && (
          <button
            type="button"
            className="workout-chipcard__pick"
            aria-pressed={Boolean(picked)}
            onClick={(event) => {
              event.stopPropagation();
              onPick?.();
            }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            + {t("member.schedule.pickToSchedule")}
          </button>
        )}
      </div>
    </div>
  );
}

/** Chip workout đã xếp trong một ô ngày. */
function EventChip({ entry, dragging, locked, picked, onDragStart, onDragEnd, onRemove, onOpen, onPick, t, onTouchDragStart, onTouchDragMove, onTouchDragEnd, onTouchDragCancel }) {
  // Phân biệt "bấm để xem bài tập" với "kéo để di chuyển": một kéo-chuột có
  // thể kết thúc bằng một click, nên ta chỉ coi là click khi chuột không di
  // chuyển quá vài pixel và thời gian giữ ngắn.
  const pointerRef = useRef({ x: 0, y: 0, moved: false });
  const longPressTimerRef = useRef(null);
  const touchStartRef = useRef(null);
  const touchActiveRef = useRef(false);
  const suppressClickRef = useRef(false);
  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };
  const handleTouchPointerDown = (event) => {
    if (locked || (event.pointerType !== "touch" && event.pointerType !== "pen")) return;
    if (event.target.closest?.("button")) return;
    touchStartRef.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    touchActiveRef.current = false;
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      touchActiveRef.current = true;
      suppressClickRef.current = true;
      try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* chạy không có capture vẫn được */ }
      onTouchDragStart?.(
        { type: "entry", key: entry.key, fromIso: entry.iso, code: entry.workoutCode, name: entry.workoutName },
        event.clientX,
        event.clientY,
      );
    }, 280);
  };
  const handleTouchPointerMove = (event) => {
    const start = touchStartRef.current;
    if (!start || start.id !== event.pointerId) return;
    if (!touchActiveRef.current) {
      if (Math.abs(event.clientX - start.x) > 10 || Math.abs(event.clientY - start.y) > 10) clearLongPress();
      return;
    }
    event.preventDefault();
    onTouchDragMove?.(event.clientX, event.clientY);
  };
  const finishTouchPointer = (event, shouldEnd) => {
    const wasActive = touchActiveRef.current;
    clearLongPress();
    touchActiveRef.current = false;
    touchStartRef.current = null;
    if (!wasActive) return;
    if (shouldEnd) onTouchDragEnd?.(event.clientX, event.clientY);
    else onTouchDragCancel?.();
    window.setTimeout(() => { suppressClickRef.current = false; }, 0);
  };
  /** Trạng thái buổi tập: PENDING | COMPLETED | SKIPPED (no mark khi chưa lưu). */
  const status = entry.status ? String(entry.status).toUpperCase() : "";
  const statusLabel =
    status === "COMPLETED"
      ? t("member.schedule.statusCompleted")
      : status === "SKIPPED"
        ? t("member.schedule.statusSkipped")
        : "";
  /**
   * Buổi của kế hoạch CŨ do hệ thống giữ lại: member có thể tập nếu muốn,
   * nhưng nó không thuộc kế hoạch hiện tại nên không tính vào hạn mức tuần.
   */
  const isOptional = String(entry.source || "").toUpperCase() === "SYSTEM_OPTIONAL";

  return (
    <div
      className={`event-chip event-chip--${categoryClass(entry.category)}${
        dragging ? " is-dragging" : ""
      }${locked ? " is-locked" : ""}${isOptional ? " is-optional" : ""}${
        picked ? " is-picked" : ""
      }`}
      draggable={!locked}
      onMouseDown={(event) => {
        pointerRef.current = {
          x: event.clientX,
          y: event.clientY,
          moved: false,
        };
      }}
      onMouseMove={(event) => {
        const pointer = pointerRef.current;
        if (!pointer || pointer.moved) return;
        if (
          Math.abs(event.clientX - pointer.x) > 4 ||
          Math.abs(event.clientY - pointer.y) > 4
        ) {
          pointerRef.current = { ...pointer, moved: true };
        }
      }}
      onPointerDown={handleTouchPointerDown}
      onPointerMove={handleTouchPointerMove}
      onPointerUp={(event) => finishTouchPointer(event, true)}
      onPointerCancel={(event) => finishTouchPointer(event, false)}
      onClick={(event) => {
        if (suppressClickRef.current) return;
        // Click sau khi kéo = thao tác di chuyển, không phải xem bài tập.
        if (pointerRef.current?.moved) return;
        event.stopPropagation();
        onOpen?.();
      }}
      onDragStart={(event) => {
        if (locked) {
          event.preventDefault();
          return;
        }
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", entry.workoutCode);
        event.dataTransfer.setData("application/x-schedule-key", entry.key);
        // Ghi kèm ngày nguồn để thao tác "di chuyển" không phụ thuộc state React
        // (state có thể chưa kịp cập nhật khi drop rơi vào cùng một tick).
        event.dataTransfer.setData(
          "application/x-schedule-entry",
          JSON.stringify({
            key: entry.key,
            fromIso: entry.iso,
            code: entry.workoutCode,
            name: entry.workoutName,
          }),
        );
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      title={`${contentText(entry.workoutName, entry.workoutNameVi)} · ${entry.durationMinutes} ${t("member.schedule.minutesShort", { defaultValue: "min" })}${statusLabel ? ` · ${statusLabel}` : ""}`}
    >
      <span className="event-chip__name">{contentText(entry.workoutName, entry.workoutNameVi)}</span>
      <span className="event-chip__time">{entry.durationMinutes} {t("member.schedule.minutesShort", { defaultValue: "min" })}</span>
      {isOptional && (
        <span className="event-chip__status event-chip__status--optional">
          {t("member.schedule.statusOptional")}
        </span>
      )}
      {statusLabel && (
        <span className={`event-chip__status event-chip__status--${status.toLowerCase()}`}>
          {statusLabel}
        </span>
      )}
      {!locked && (
        <button
          type="button"
          className="event-chip__move"
          aria-pressed={Boolean(picked)}
          onClick={(event) => {
            event.stopPropagation();
            onPick?.();
          }}
        >
          {t("member.schedule.moveToDay")}
        </button>
      )}
      {locked ? null : (
        <button
          type="button"
          className="event-chip__remove"
          aria-label={t("member.schedule.removeWorkout", { name: entry.workoutName })}
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
        >
          ×
        </button>
      )}

    </div>
  );
}

export default function MemberSchedulePage() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const [workouts, setWorkouts] = useState([]);
  /** { [isoDate]: [{ key, workoutCode, workoutName, category, durationMinutes, exerciseCount }] } */
  const [planned, setPlanned] = useState({});
  /**
   * Lịch của cả tháng đang xem (đọc từ server), dùng để hiển thị các tuần đã qua.
   * { [isoDate]: [{ key, workoutCode, workoutName, category, durationMinutes, exerciseCount, status }] }
   */
  const [monthPlanned, setMonthPlanned] = useState({});
  const [planInfo, setPlanInfo] = useState(null);
  // Ngày có buổi tuỳ chọn đã được mở danh sách (mặc định gộp để không lẫn kế hoạch mới).
  const [expandedOptional, setExpandedOptional] = useState(() => new Set());
  const [viewMonth, setViewMonth] = useState(() => firstOfMonth(new Date()));
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  /** Tăng khi quay lại tab để nạp lại plan/suggestion sau khi làm survey. */
  const [refreshKey, setRefreshKey] = useState(0);
  /**
   * Lịch đã nạp từ server lần gần nhất.
   *
   * Dùng để biết member có thay đổi CHƯA LƯU hay không: nạp lại khi quay về tab
   * mà không kiểm tra sẽ xoá mất các buổi member vừa kéo thả.
   */
  const loadedPlannedRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [savedMessage, setSavedMessage] = useState("");
  const [dragging, setDragging] = useState(null); // { type: "library" | "entry", code, key?, fromIso? }
  // Fallback chạm (mobile / Firefox không có HTML5 DnD): chạm để "cầm" workout,
  // rồi chạm ngày đích. { type:"library", code } | { type:"entry", key, fromIso, code, name }
  const [picked, setPicked] = useState(null);
  const [touchDrag, setTouchDrag] = useState(null); // { payload, x, y }
  // Màn hẹp (<768px): lịch hiển thị dạng danh sách ngày, hiện hết buổi trong ngày.
  const [isNarrow, setIsNarrow] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 768px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const onChange = (event) => setIsNarrow(event.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const weekdayShort = weekdayLabels();
  const [overDate, setOverDate] = useState(null);
  const [overLibrary, setOverLibrary] = useState(false);
  /** Buổi tập đang mở pop-up danh sách bài tập: { iso, code, name }. */
  const [exerciseModal, setExerciseModal] = useState(null);
  /**
   * Ràng buộc tuần hiện tại từ backend:
   * { weekStart, weekEnd, maxDaysPerWeek, usedDays, usedWorkouts, daysLimitReached }
   */
  const [weekRule, setWeekRule] = useState(null);
  /**
   * Gợi ý xếp lịch cho tuần hiện tại (nguồn của nút "Xây dựng theo gợi ý").
   * { days: [{date, weekday, workoutCode, workoutName, inPast, alreadyPlanned}],
   *   hasSuggestion, mismatchedPastDays }
   */
  const [suggestedWeek, setSuggestedWeek] = useState(null);
  /** Đang chạy thao tác xây dựng tự động. */
  const [autoBuilding, setAutoBuilding] = useState(false);
  // Bản đồng bộ của `dragging`: dragover/drop phải biết ngay lập tức có đang kéo
  // hay không, không thể chờ React commit state (chậm 1 frame → drop bị nuốt).
  const dragSession = useRef(null);
  // Bản đồng bộ của `planned`: các handler drop chạy trong cùng tick với
  // state update nên đọc `planned` từ closure có thể đọc giá trị cũ.
  const plannedRef = useRef(planned);

  const todayIso = useMemo(() => toIsoDate(new Date()), []);
  const entrySeq = useRef(0);

  const monthKey = useMemo(() => toIsoDate(viewMonth), [viewMonth]);

  // Đồng bộ ref mỗi lần `planned` đổi.
  useEffect(() => {
    plannedRef.current = planned;
  }, [planned]);

  // Tuần hiện tại (Thứ 2 → Chủ nhật): chỉ khu vực này được điều chỉnh.
  // Ưu tiên weekStart từ backend để FE và BE luôn tính cùng một tuần.
  const currentWeek = useMemo(
    () => (weekRule?.weekStart ? weekRangeFromStart(weekRule.weekStart) : currentWeekRange(new Date())),
    [weekRule?.weekStart],
  );
  const weekDaySet = useMemo(() => new Set(currentWeek.dates), [currentWeek]);
  // Số buổi/tuần CHỈ lấy từ backend (đã đồng bộ với câu trả lời survey
  // "How many days per week do you want to train with Calishealth"). Không
  // tự gán mặc định 3 ở client — khi chưa có week-rule thì chặn thao tác xếp
  // lịch thay vì dùng con số giả.
  const maxDaysPerWeek = Number(weekRule?.maxDaysPerWeek) || 0;
  const hasWeekRule = Number.isFinite(Number(weekRule?.maxDaysPerWeek))
    && Number(weekRule?.maxDaysPerWeek) > 0;

  // ------------------------------------------------------------------ load
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const [available, plan, rule, suggestion] = await Promise.all([
          memberScheduleApi.getAvailableWorkouts(),
          // Không chặn màn hình nếu plan info / gợi ý lỗi: lịch vẫn dùng được.
          memberScheduleApi.getPlanInfo().catch(() => null),
          // Không nuốt lỗi: nếu week-rule fail thì lịch sẽ hiện trống và member
          // tưởng mất dữ liệu. Báo lỗi rõ ràng thay vì hiển thị sai.
          memberScheduleApi.getWeekRule(),
          memberScheduleApi.getSuggestedWeek().catch(() => null),
        ]);
        if (cancelled) return;

        setWorkouts(available || []);
        setPlanInfo(plan || null);
        setWeekRule(rule || null);
        setSuggestedWeek(suggestion || null);
        // Lịch hiển thị chỉ gồm tuần hiện tại — backend đã gộp cả 2 tháng nếu
        // tuần trải qua ranh giới tháng.
        const savedEntries = groupEntries(rule?.entries || []);

        // Member chưa có lịch trong tuần này -> xếp sẵn theo GỢI Ý của
        // backend (Daily Training Plan Template mà Content Manager đã dựng).
        // Ngày tập do backend quyết định — frontend không tự tính lại, để
        // lịch pre-fill khớp đúng với lịch mà nút "Xây dựng theo gợi ý" tạo ra.
        if (savedEntries.length === 0 && suggestion?.days?.length) {
          const prefilled = plannedFromSuggestion(suggestion.days, available || []);
          setPlanned(prefilled);
          loadedPlannedRef.current = prefilled;
        } else {
          setPlanned(savedEntries);
          loadedPlannedRef.current = savedEntries;
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            messageFromPayload(loadError?.response?.data) ||
              t("member.schedule.loadFailed"),
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  /** Quay lại tab sau khi làm survey -> nạp lại plan + recommendation. */
  useEffect(() => {
    const reload = () => {
      if (document.visibilityState !== "visible") return;
      // Có thay đổi chưa lưu -> không nạp lại, tránh xoá việc member đang làm.
      if (JSON.stringify(planned) !== JSON.stringify(loadedPlannedRef.current)) return;
      setRefreshKey((key) => key + 1);
    };
    window.addEventListener("focus", reload);
    document.addEventListener("visibilitychange", reload);
    return () => {
      window.removeEventListener("focus", reload);
      document.removeEventListener("visibilitychange", reload);
    };
  }, [planned]);

  /**
   * Nạp lịch của cả tháng đang xem: tuần hiện tại đã có `weekRule`, nhưng các tuần
   * đã qua phải đọc từ server thì member mới thấy được mình đã tập những ngày nào.
   */
  useEffect(() => {
    let cancelled = false;
    memberScheduleApi
      .getMonthSchedule(viewMonth)
      .then((data) => {
        if (!cancelled) setMonthPlanned(groupEntries(data?.entries || []));
      })
      .catch(() => {
        // Không có lịch tháng cũng không sao — lưới chỉ hiện trống ở các tuần cũ.
        if (!cancelled) setMonthPlanned({});
      });
    return () => {
      cancelled = true;
    };
  }, [viewMonth]);

  const grid = useMemo(() => buildMonthGrid(viewMonth), [viewMonth]);

  /**
   * Lịch chia theo hàng tuần (mỗi hàng 7 ô từ Thứ 2 → Chủ nhật).
   * Chia sẵn ở đây để mỗi hàng có thể được tô riêng — nhờ vậy tuần hiện tại
   * nổi bật hẳn so với các tuần khác.
   */
  const weekRows = useMemo(() => {
    const rows = [];
    for (let i = 0; i < grid.length; i += 7) rows.push(grid.slice(i, i + 7));
    return rows;
  }, [grid]);

  // Tuần hiện tại = tuần (Mon–Sun) chứa hôm nay. Chỉ tô hàng này khi hôm nay
  // nằm trong tháng đang xem — nếu không, khi xem tháng trước thì hàng cuối
  // (gồm cả ngày tháng trước lẫn tháng này) sẽ bị tô sáng, trông rất khó hiểu.
  const currentWeekIndex = useMemo(() => {
    const todayCell = grid.find((cell) => cell.iso === todayIso);
    return todayCell?.inMonth ? todayCell.weekIndex : null;
  }, [grid, todayIso]);

  /** Trên mobile (isNarrow): chỉ hiển thị đúng 7 ngày của tuần hiện tại
   *  (tuần duy nhất được phép chỉnh sửa), thay vì ~30 dòng của cả tháng.
   *  Vẫn dùng chung nguồn `weekRows`/`planned`, không gọi API mới. */
  const displayedRows = useMemo(() => {
    if (!isNarrow) return weekRows;
    const weekSet = new Set(currentWeek.dates);
    const matched = weekRows
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => row.some((cell) => weekSet.has(cell.iso)));
    if (matched.length > 0) return matched.map(({ row }) => row);
    return [currentWeek.dates.map((iso, dayIndex) => ({
      iso,
      date: new Date(`${iso}T00:00:00`),
      dayOfMonth: Number(iso.slice(8, 10)),
      inMonth: iso.startsWith(toIsoDate(viewMonth)),
      weekIndex: 0,
      weekdayIndex: dayIndex,
    }))];
  }, [isNarrow, weekRows, currentWeek.dates, viewMonth]);
  /**
   * Mã workout của kế hoạch HIỆN TẠI (sau khi member cập nhật hồ sơ).
   * Dùng để phân biệt buổi của kế hoạch mới với buổi còn sót của kế hoạch trước.
   *
   * <p>So khớp theo MÃ GỐC (bỏ hậu tố dụng cụ `-BW/-DB/-BAR/-DIP`) vì lịch đã
   * lưu có thể là bài gốc còn kế hoạch hiện tại là variant (hoặc ngược lại) của
   * cùng một buổi.</p>
   */
  const planCodes = useMemo(
    () => new Set((planInfo?.days || []).map((day) => baseWorkoutCode(day.workoutCode)).filter(Boolean)),
    [planInfo],
  );

  /**
   * Buổi của ngày ĐÃ TRÔI QUA nhưng không còn thuộc kế hoạch hiện tại.
   *
   * <p>Đây là lịch sử của kế hoạch trước khi member cập nhật hồ sơ: vẫn hiển thị
   * trên lưới nhưng KHÔNG chiếm hạn mức ngày/tuần của kế hoạch mới. Buổi quá khứ
   * khớp kế hoạch hiện tại vẫn được tính để member không xếp trùng buổi đã tập.</p>
   */
  const isLegacyPastEntry = useCallback(
    (iso, workoutCode) => {
      if (!iso || iso >= todayIso || !workoutCode) return false;
      // Chưa có kế hoạch để đối chiếu -> coi mọi buổi quá khứ là hợp lệ.
      if (planCodes.size === 0) return false;
      return !planCodes.has(baseWorkoutCode(workoutCode));
    },
    [todayIso, planCodes],
  );

  /** Entry có chiếm hạn mức ngày/tuần của kế hoạch hiện tại không. */
  const countsToWeekLimit = useCallback(
    (iso, entry) =>
      String(entry?.source || "").toUpperCase() !== "SYSTEM_OPTIONAL" &&
      !isLegacyPastEntry(iso, entry?.workoutCode),
    [isLegacyPastEntry],
  );

  /**
   * Ngày đã có workout trong tuần hiện tại (tính từ state đang chỉnh, không
   * phải dữ liệu server) — dùng để chặn vượt giới hạn "N ngày/tuần".
   */
  const weekUsedDays = useMemo(() => {
    let count = 0;
    weekDaySet.forEach((iso) => {
      if ((planned[iso] || []).some((entry) => countsToWeekLimit(iso, entry))) count += 1;
    });
    return count;
  }, [planned, weekDaySet, countsToWeekLimit]);

  /**
   * Mã các workout đã xếp trong tuần hiện tại. Workout này bị làm mờ ở sidebar
   * và không kéo thêm được nữa — chỉ kéo lại từ ô ngày để đổi ngày.
   */
  const weekUsedCodes = useMemo(() => {
    const codes = new Set();
    weekDaySet.forEach((iso) => {
      (planned[iso] || [])
        .filter((entry) => countsToWeekLimit(iso, entry))
        .forEach((entry) => codes.add(entry.workoutCode));
    });
    return codes;
  }, [planned, weekDaySet, countsToWeekLimit]);

  /** Đã đủ số ngày tập cho phép trong tuần chưa. */
  const daysLimitReached = weekUsedDays >= maxDaysPerWeek;

  /** Tuần hiện tại có ngày đã trôi qua không (những ngày này bị khoá). */
  const hasPastDays = useMemo(
    () => currentWeek.dates.some((iso) => isPastDay(iso)),
    [currentWeek],
  );

  /** Tháng đang xem có chứa tuần hiện tại không. */
  const isViewingCurrentMonth = useMemo(
    () => currentWeek.dates.some((iso) => iso.startsWith(toIsoDate(viewMonth))),
    [currentWeek, viewMonth],
  );

  const visibleWorkouts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return workouts.filter((workout) => {
      const matchesTerm =
        !term ||
        workout.name.toLowerCase().includes(term) ||
        String(workout.level).toLowerCase().includes(term);
      const matchesFilter = filter === "ALL" || workout.category === filter;
      return matchesTerm && matchesFilter;
    });
  }, [workouts, search, filter]);

  // ------------------------------------------------------------------ dnd

  /** Ô ngày nằm trong tuần hiện tại mới được tương tác. */
  function isWeekCell(iso) {
    return weekDaySet.has(iso);
  }

  /**
   * Ngày đã trôi qua (so với hôm nay) — lịch sử, không được thay đổi.
   * Chuỗi ISO YYYY-MM-DD so sánh lexicographic cũng đúng thứ tự ngày.
   */
  function isPastDay(iso) {
    return iso < todayIso;
  }

  /** Ô ngày vẫn chỉnh sửa được: trong tuần hiện tại, chưa qua, và hôm nay chưa tập xong. */
  function isEditableDay(iso) {
    return isWeekCell(iso) && !isPastDay(iso) && !(iso === todayIso && isTodayCompleted());
  }

  /** Hôm nay đã hoàn thành phần tập luyện -> ô hôm nay khoá như ngày đã qua. */
  function isTodayCompleted() {
    return Boolean(weekRule?.todayTrainingCompleted) || isDailyPlanCompleted();
  }

  /**
   * Số ngày đang có workout trong tuần hiện tại, tính từ một snapshot của
   * {@code planned}. Dùng snapshot (không phải state trong closure) vì các
   * handler drop chạy cùng tick với state update.
   */
  function countUsedDays(snapshot) {
    let count = 0;
    weekDaySet.forEach((iso) => {
      if ((snapshot[iso] || []).some((entry) => countsToWeekLimit(iso, entry))) count += 1;
    });
    return count;
  }

  /**
   * Thêm workout từ sidebar vào một ngày. Trả về lý do nếu bị chặn:
   * - ngoài tuần hiện tại → không cho xếp.
   * - ngày đã trôi qua → không cho xếp (lịch quá khứ là bất biến).
   * - workout đã có trong tuần → không cho xếp lần hai.
   * - đã đủ số ngày tập → không cho thêm ngày mới.
   */
  function addToDay(iso, workout) {
    if (!isWeekCell(iso)) {
      return t("member.schedule.outOfRange");
    }
    if (isPastDay(iso) || (iso === todayIso && isTodayCompleted())) {
      return t("member.schedule.pastDayBlocked");
    }
    const snapshot = plannedRef.current;

    // Workout này đã có trong tuần chưa? (đọc từ snapshot, không phải closure)
    const alreadyInWeek = currentWeek.dates.some((day) =>
      (snapshot[day] || []).some((entry) => entry.workoutCode === workout.code),
    );
    if (alreadyInWeek) {
      return t("member.schedule.alreadyPlanned", { name: workout.name });
    }

    // Quy tắc 1 ngày = tối đa 1 buổi (trừ hoán đổi): ngày đã có buổi thì
    // không xếp thêm từ thư viện, kể cả khi chưa đủ hạn mức tuần.
    if ((snapshot[iso] || []).length > 0) {
      return t("member.schedule.dayOccupied");
    }

    // Ngày đích đã có workout chưa → nếu rỗng thì đây là ngày tập mới.
    const targetIsEmpty = !(snapshot[iso] || []).length;
    if (targetIsEmpty && countUsedDays(snapshot) >= maxDaysPerWeek) {
      return t("member.schedule.atMostDays", { max: maxDaysPerWeek });
    }

    setPlanned((previous) => {
      const list = previous[iso] || [];
      // Kéo cùng một workout hai lần vào một ngày là thao tác trùng — bỏ qua.
      if (list.some((entry) => entry.workoutCode === workout.code)) {
        return previous;
      }
      return {
        ...previous,
        [iso]: [
          ...list,
          {
            key: `${workout.code}-${iso}-${entrySeq.current++}`,
            workoutCode: workout.code,
            workoutName: workout.name,
            category: workout.category,
            durationMinutes: workout.durationMinutes,
            exerciseCount: workout.exerciseCount,
          },
        ],
      };
    });
    return null;
  }

  const removeFromDay = useCallback((iso, key) => {
    setPlanned((previous) => {
      const list = (previous[iso] || []).filter((entry) => entry.key !== key);
      const next = { ...previous };
      if (list.length === 0) {
        delete next[iso];
      } else {
        next[iso] = list;
      }
      return next;
    });
  }, []);

  /**
   * Nút "Xây dựng theo gợi ý": đưa toàn bộ lịch tuần hiện tại về ĐÚNG bản
   * suggestion do backend tính từ template của member, rồi lưu luôn.
   *
   * <p>Chỉ các ngày chưa qua bị thay. Ngày đã trôi qua là lịch sử, giữ nguyên.</p>
   */
  const handleAutoBuild = useCallback(async () => {
    if (!suggestedWeek?.hasSuggestion) return;

    setAutoBuilding(true);
    setError(null);
    setSavedMessage("");

    try {
      const saved = await memberScheduleApi.applySuggestion();
      const savedEntries = (saved?.entries || []).filter((entry) => {
        const iso = entry.date;
        return currentWeek.dates.includes(iso);
      });
      setPlanned(groupEntries(savedEntries));
      // Buổi của ngày chưa qua là phần vừa được xếp lại theo gợi ý (ngày đã
      // qua là lịch sử, không tính). Không dựa vào `source` vì lịch lưu qua
      // saveWeek mang source MANUAL mặc định.
      const applied = savedEntries.filter((entry) => entry.date >= todayIso).length;
      setSavedMessage(
        applied > 0
          ? t("member.schedule.autoBuildAdded", { count: applied })
          : t("member.schedule.autoBuildNothingToAdd"),
      );
    } catch (buildError) {
      setError(
        messageFromPayload(buildError?.response?.data) ||
          t("member.schedule.loadFailed"),
      );
    } finally {
      setAutoBuilding(false);
    }
  }, [suggestedWeek?.hasSuggestion, currentWeek, todayIso, t]);

  /**
   * Nút "Xây dựng theo gợi ý" chỉ bật khi lịch hiện tại KHÁC với suggestion.
   * Lịch trùng suggestion (bỏ qua lịch sử ngày đã qua và bài optional cũ)
   * thì không có việc để làm.
   */
  const scheduleDiffersFromSuggestion = useMemo(
    () => !scheduleMatchesSuggestion(planned, suggestedWeek, todayIso),
    [planned, suggestedWeek, todayIso],
  );

  const autoBuildDisabled = useMemo(
    () => !scheduleDiffersFromSuggestion || autoBuilding,
    [scheduleDiffersFromSuggestion, autoBuilding],
  );

  const autoBuildBlockedReason = useMemo(() => {
    if (!suggestedWeek?.hasSuggestion || !suggestedWeek.days?.length) {
      return t("member.schedule.autoBuildNoPlan");
    }
    return "";
  }, [suggestedWeek, t]);

  /**
   * Đổi ngày cho một workout đã xếp. Chỉ được đổi trong tuần hiện tại, sang
   * một ngày chưa trôi qua, và không được vượt số ngày tập cho phép.
   *
   * Ràng buộc "N ngày/tuần" được tính trên SỐ NGÀY SAU KHI thao tác, chứ
   * không phải số ngày hiện tại. Nhờ vậy khi đã đủ hạn mức, member vẫn có thể
   * sắp xếp lại (đổi chỗ giữa các ngày, hoặc chuyển sang ngày trống trong
   * tuần) — những thao tác đó không làm tăng số ngày tập.
   *
   * - Thả vào ngày TRỐNG → chuyển (move).
   * - Thả vào ngày ĐÃ CÓ bài → đổi chỗ (swap): bài ở ngày đích lấy chỗ của
   *   bài đang kéo. Số ngày tập không đổi.
   */
  function moveEntry(fromIso, key, toIso) {
    if (!isWeekCell(toIso)) {
      setError(t("member.schedule.moveOutOfRange"));
      return;
    }
    if (isPastDay(toIso) || (toIso === todayIso && isTodayCompleted())) {
      setError(t("member.schedule.moveToPastDay"));
      return;
    }
    if (isPastDay(fromIso) || (fromIso === todayIso && isTodayCompleted())) {
      setError(t("member.schedule.moveFromPastDay"));
      return;
    }

    const snapshot = plannedRef.current;
    const source = snapshot[fromIso] || [];
    const entry = source.find((item) => item.key === key);
    if (!entry || fromIso === toIso) return;

    const target = snapshot[toIso] || [];

    // Đích đã có workout này rồi thì chỉ cần bỏ ở nguồn.
    if (target.some((item) => item.workoutCode === entry.workoutCode)) {
      removeFromDay(fromIso, key);
      return;
    }

    const sourceHasOthers = source.some((item) => item.key !== key);
    const targetIsEmpty = target.length === 0;
    // Bài sẽ đổi chỗ với bài đầu tiên của ngày đích.
    const swapped = targetIsEmpty ? null : target[0];

    // Số ngày tập sau khi thao tác:
    //  - ngày nguồn còn workout không (đã có bài khác, hoặc nhận bài đổi chỗ),
    //  - ngày đích có rỗng không (rỗng thì đây là ngày tập mới).
    const currentDays = countUsedDays(snapshot);
    const sourceStillActive = sourceHasOthers || Boolean(swapped);
    const resultingDays =
      currentDays - 1 + (sourceStillActive ? 1 : 0) + (targetIsEmpty ? 1 : 0);

    if (resultingDays > maxDaysPerWeek) {
      setError(t("member.schedule.atMostDays", { max: maxDaysPerWeek }));
      return;
    }

    setPlanned((previous) => {
      const sourceList = previous[fromIso] || [];
      const sourceIndex = sourceList.findIndex((item) => item.key === key);
      if (sourceIndex < 0) return previous;
      const moved = sourceList[sourceIndex];

      const targetList = previous[toIso] || [];
      // Bài ở ngày đích đổi chỗ với bài đang kéo (nếu ngày đích không rỗng).
      const swapIndex = swapped
        ? targetList.findIndex((item) => item.key === swapped.key)
        : -1;
      const nextTarget = [...targetList];
      const nextSource = sourceList.filter((item) => item.key !== key);

      if (swapIndex >= 0) {
        // Bài đổi chỗ lấp đúng vị trí của bài vừa kéo ở ngày đích,
        // và bài vừa kéo lấp chỗ của nó ở ngày nguồn.
        nextTarget[swapIndex] = moved;
        nextSource.splice(sourceIndex, 0, targetList[swapIndex]);
      } else {
        nextTarget.push(moved);
      }

      const next = { ...previous };
      if (nextSource.length === 0) delete next[fromIso];
      else next[fromIso] = nextSource;
      next[toIso] = nextTarget;
      return next;
    });
  }

  /** Chạm để "cầm" workout từ thư viện (fallback khi không kéo-thả được). */
  function togglePickedLibrary(workout) {
    setError(null);
    setPicked((previous) =>
      previous?.type === "library" && previous.code === workout.code
        ? null
        : { type: "library", code: workout.code, name: workout.name },
    );
  }

  /** Chạm để "cầm" một buổi đã xếp để chuyển sang ngày khác. */
  function togglePickedEntry(entry, iso) {
    setError(null);
    setPicked((previous) =>
      previous?.type === "entry" && previous.key === entry.key
        ? null
        : { type: "entry", key: entry.key, fromIso: iso, code: entry.workoutCode, name: entry.workoutName },
    );
  }

  /** Chạm vào ô ngày khi đang "cầm" workout: xếp lịch hoặc chuyển buổi. */
  function handlePickDay(iso) {
    if (!picked) return;
    if (!isEditableDay(iso)) {
      setError(
        isPastDay(iso)
          ? t("member.schedule.pastDayBlocked")
          : (iso === todayIso && isTodayCompleted())
            ? t("member.schedule.completedTodayBlocked")
            : t("member.schedule.outOfRange"),
      );
      return;
    }
    if (picked.type === "library") {
      const workout = workouts.find((item) => item.code === picked.code);
      if (!workout) {
        setPicked(null);
        return;
      }
      const blocked = addToDay(iso, workout);
      if (blocked) {
        setError(blocked);
      } else {
        setPicked(null);
        setError(null);
      }
      return;
    }
    if (iso === picked.fromIso) {
      setPicked(null);
      return;
    }
    moveEntry(picked.fromIso, picked.key, iso);
    setPicked(null);
  }

  function beginDrag(payload) {
    dragSession.current = payload;
    setDragging(payload);
    setOverDate(null);
    setOverLibrary(false);
  }

  function resetDrag() {
    dragSession.current = null;
    setPicked(null);
    setDragging(null);
    setOverDate(null);
    setOverLibrary(false);
    setTouchDrag(null);
  }

  function touchDropTarget(x, y) {
    if (typeof document === "undefined") return null;
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    const cell = el.closest?.("[data-iso]");
    const library = el.closest?.(".schedule-library");
    return {
      iso: cell?.getAttribute("data-iso") ?? null,
      overLibrary: Boolean(library) && !cell,
    };
  }

  function handleTouchDragStart(payload, x, y) {
    setError(null);
    beginDrag(payload);
    setTouchDrag({ payload, x, y });
  }

  function handleTouchDragMove(x, y) {
    setTouchDrag((previous) => (previous ? { ...previous, x, y } : previous));
    const target = touchDropTarget(x, y);
    if (!target) return;
    setOverLibrary(Boolean(target.overLibrary && dragSession.current?.type === "entry"));
    setOverDate(target.iso && isEditableDay(target.iso) ? target.iso : null);
  }

  function handleTouchDragCancel() {
    resetDrag();
  }

  function handleTouchDragEnd(x, y) {
    const payload = dragSession.current;
    const target = payload ? touchDropTarget(x, y) : null;
    if (!payload || !target) {
      resetDrag();
      return;
    }
    if (payload.type === "entry" && target.overLibrary) {
      if (!isPastDay(payload.fromIso) && !(payload.fromIso === todayIso && isTodayCompleted())) {
        removeFromDay(payload.fromIso, payload.key);
      }
      resetDrag();
      return;
    }
    if (!target.iso) {
      resetDrag();
      return;
    }
    if (!isEditableDay(target.iso)) {
      setError(
        isPastDay(target.iso)
          ? t("member.schedule.pastDayBlocked")
          : target.iso === todayIso && isTodayCompleted()
            ? t("member.schedule.completedTodayBlocked")
            : t("member.schedule.outOfRange"),
      );
      resetDrag();
      return;
    }
    if (payload.type === "entry") {
      if (payload.fromIso !== target.iso) moveEntry(payload.fromIso, payload.key, target.iso);
    } else {
      const workout = workouts.find((item) => item.code === payload.code);
      if (workout) {
        const blocked = addToDay(target.iso, workout);
        if (blocked) setError(blocked);
      }
    }
    resetDrag();
  }

  /** Đọc nguồn kéo: ưu tiên dataTransfer, rồi ref đồng bộ, cuối cùng là state. */
  function readDragged(event, kind) {
    const raw = event.dataTransfer?.getData("application/x-schedule-entry");
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed?.key && parsed?.fromIso) return parsed;
      } catch {
        // dataTransfer không đọc được thì rơi xuống ref.
      }
    }
    const session = dragSession.current;
    if (kind === "entry" && session?.type === "entry") {
      return { key: session.key, fromIso: session.fromIso, code: session.code };
    }
    return session;
  }

  function handleDropOnDay(event, iso) {
    event.preventDefault();
    const dragged = readDragged(event, "entry");
    const code = event.dataTransfer.getData("text/plain");

    if (dragged?.type === "entry" || dragged?.fromIso) {
      moveEntry(dragged.fromIso, dragged.key, iso);
    } else {
      const workoutCode = dragged?.code || code;
      const workout = workouts.find((item) => item.code === workoutCode);
      if (workout) {
        const blocked = addToDay(iso, workout);
        if (blocked) setError(blocked);
      }
    }
    resetDrag();
  }

  function handleDropOnLibrary(event) {
    event.preventDefault();
    const dragged = readDragged(event, "entry");
    if (dragged?.type === "entry" || dragged?.fromIso) {
      // Không cho gỡ bài của ngày đã trôi qua / hôm nay đã tập xong (lịch là bất biến).
      if (!isPastDay(dragged.fromIso) && !(dragged.fromIso === todayIso && isTodayCompleted())) {
        removeFromDay(dragged.fromIso, dragged.key);
      }
    }
    resetDrag();
  }

  // ------------------------------------------------------------------ save
  async function handleSave() {
    // Chỉ tuần hiện tại được gửi lên — backend giữ nguyên các tuần khác.
    const weekEntries = currentWeek.dates.flatMap((iso) =>
      (planned[iso] || []).map((entry, index) => ({
        date: iso,
        workoutCode: entry.workoutCode,
        orderInDay: index,
      })),
    );

    if (weekEntries.length === 0) {
      setError(t("member.schedule.pickAtLeastOne"));
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await memberScheduleApi.saveWeek({
        templateCode: planInfo?.templateCode ?? null,
        entries: weekEntries,
      });
      // Đã lưu xong -> đưa member sang màn "Buổi tập hôm nay" để bắt đầu tập.
      setSavedMessage(t("member.schedule.saved"));
      navigate("/plan");
    } catch (saveError) {
      setError(
        messageFromPayload(saveError?.response?.data) ||
          t("member.schedule.saveFailed"),
      );
      return;
    } finally {
      setSaving(false);
    }
  }

  function shiftMonth(step) {
    setViewMonth((previous) => {
      const next = new Date(previous);
      next.setMonth(previous.getMonth() + step);
      return firstOfMonth(next);
    });
  }

  if (loading) {
    return <div className="schedule-loading">{t("member.schedule.loading")}</div>;
  }

  return (
    <div className={`schedule-page${touchDrag ? " is-touch-dragging" : ""}`}>
      <header className="schedule-head">
        <div className="schedule-head__left">
          <button type="button" className="schedule-back" onClick={() => navigate("/")}>
            <ArrowBackRoundedIcon sx={{ fontSize: 18 }} />
            {t("common.back")}
          </button>
          <h1 className="schedule-title">{t("member.schedule.title")}</h1>
        </div>
        <div className="schedule-head__actions">
          <button
            type="button"
            className="schedule-suggestion"
            onClick={() => navigate("/schedule/suggestion")}
          >
            {t("member.schedule.suggestionButton")}
          </button>
          {/* Nút tự động hoá lịch theo gợi ý: điền các ngày chưa qua còn trống
              bằng những bài gợi ý chưa được đưa vào lịch. Nếu lịch đã lệch với
              gợi ý ở ngày đã trôi qua thì nút bị làm mờ, tooltip giải thích và
              member tự điền thủ công phần còn lại. */}
          <button
            type="button"
            className="schedule-autobuild"
            onClick={handleAutoBuild}
            disabled={autoBuildDisabled}
            title={
              autoBuildBlockedReason
                ? autoBuildBlockedReason
                : t("member.schedule.autoBuildHint")
            }
          >
            {autoBuilding
              ? t("member.schedule.autoBuilding")
              : t("member.schedule.autoBuildButton")}
          </button>
          <button
            type="button"
            className="schedule-save"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? t("member.schedule.savingSchedule") : t("member.schedule.saveSchedule")}
          </button>
        </div>
      </header>

      {picked && (
        <div className="schedule-alert schedule-alert--picked" role="status">
          <span>
            {picked.type === "library"
              ? t("member.schedule.pickHintLibrary", { name: picked.name })
              : t("member.schedule.pickHintEntry", { name: picked.name })}
          </span>
          <button type="button" className="schedule-alert__action" onClick={() => setPicked(null)}>
            {t("member.schedule.cancelPick")}
          </button>
        </div>
      )}
      {error && <div className="schedule-alert">{error}</div>}
      {!error && savedMessage && (
        <div className="schedule-alert schedule-alert--success">{savedMessage}</div>
      )}

      {/* Đã hết số tuần áp dụng của nhịp tuần -> nhắc member làm lại khảo sát
          để chọn kế hoạch mới thay vì tiếp tục tập theo nhịp đã hết hạn. */}
      {planInfo?.planExpired && (
        <div className="schedule-alert schedule-alert--with-action" role="status">
          <span>
            {t("member.schedule.planExpiredNotice", {
              weeks: planInfo.planDurationWeeks,
            })}
          </span>
          <button type="button" className="schedule-alert__action" onClick={() => navigate("/survey")}>
            {t("member.schedule.retakeSurvey")}
          </button>
        </div>
      )}

      {/* Kế hoạch do Content Manager dựng: Day 1..N và workout tương ứng.
          Lịch của tuần đã được xếp sẵn theo kế hoạch này. */}
      {planInfo?.days?.length > 0 && (
        <section className="schedule-plan">
          <div className="schedule-plan__head">
            <span className="schedule-plan__label">{t("member.schedule.yourTrainingPlan")}</span>
            <span className="schedule-plan__name">{contentText(planInfo.templateName, planInfo.templateNameVi)}</span>
            <span className="schedule-plan__meta">
              {t("member.schedule.planMeta", {
                level: planInfo.level,
                days: planInfo.daysPerWeek,
              })}
            </span>
          </div>
          <ol className="schedule-plan__days">
            {planInfo.days.map((day) => (
              <li key={day.dayNumber} className="schedule-plan__day">
                <span className="schedule-plan__daynum">
                  {t("member.schedule.planDay", { number: day.dayNumber })}
                </span>
                <span className="schedule-plan__workout">{contentText(day.workoutName, day.workoutNameVi)}</span>
                {day.equipmentMissingCount > 0 && (
                  <span className="schedule-plan__equipment-warning">
                    {t("member.schedule.equipmentMissing", { count: day.equipmentMissingCount })}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="schedule-week-banner">
        <span className="schedule-week-banner__label">{t("member.schedule.thisWeek")}</span>
        <span className="schedule-week-banner__range">
          {weekLabel(currentWeek.startIso, dateLocale(i18n.language))} – {weekLabel(currentWeek.endIso, dateLocale(i18n.language))}
        </span>
        <span
          className={`schedule-week-banner__count${
            daysLimitReached ? " is-full" : ""
          }`}
        >
          {t("member.schedule.trainingDaysLeft", {
            used: weekUsedDays,
            max: maxDaysPerWeek,
          })}
        </span>
        {!isNarrow && !isViewingCurrentMonth && (
          <button
            type="button"
            className="schedule-week-banner__jump"
            onClick={() => setViewMonth(firstOfMonth(new Date()))}
          >
            {t("member.schedule.backToThisMonth")}
          </button>
        )}
      </div>

      {!isNarrow && !isViewingCurrentMonth && (
        <div className="schedule-notice">
          {t("member.schedule.otherWeeksLocked")}
        </div>
      )}

      {/* Ngày đã trôi qua trong tuần hiện tại: xem được nhưng không sửa được. */}
      {isViewingCurrentMonth && hasPastDays && (
        <div className="schedule-notice">
          {t("member.schedule.pastDaysLocked")}
        </div>
      )}

      {/* Lịch lệch với gợi ý ở ngày đã trôi qua: cảnh báo nhẹ, KHÔNG khoá nút —
          các buổi còn lại vẫn được dồn sang ngày trống phía sau. */}
      {suggestedWeek?.mismatchedPastDays?.length > 0 && (
        <div className="schedule-notice is-warning">
          {t("member.schedule.autoBuildPastMismatchNotice", {
            dates: suggestedWeek.mismatchedPastDays.join(", "),
          })}
        </div>
      )}

      {/* Đổi số buổi/tuần giữa tuần: thay đổi chờ tuần sau, tuần này giữ kế hoạch cũ. */}
      {weekRule?.pendingChange && (
        <div className="schedule-notice is-warning">
          {t("member.schedule.pendingFrequencyChange", {
            effective: weekRule.maxDaysPerWeek,
            date: weekRule.effectiveFrom
              ? new Date(`${weekRule.effectiveFrom}T00:00:00`).toLocaleDateString("vi-VN")
              : "",
          })}
        </div>
      )}

      {/* Lịch sẵn có nhiều ngày hơn hạn mức của template (dữ liệu cũ). Cho member
          biết để họ tự bỏ bớt thay vì bất ngờ khi bấm Save. */}
      {weekUsedDays > maxDaysPerWeek && (
        <div className="schedule-notice is-warning">
          {t("member.schedule.tooManyDays", {
            used: weekUsedDays,
            max: maxDaysPerWeek,
          })}
        </div>
      )}

      <div className="schedule-body">
        {/* ---------------------------------------------------- sidebar */}
        <aside
          className={`schedule-panel schedule-library${
            overLibrary ? " is-drop-remove" : ""
          }`}
          onDragOver={(event) => {
            if (dragSession.current?.type !== "entry") return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setOverLibrary(true);
          }}
          onDragLeave={(event) => {
            const next = event.relatedTarget;
            if (next instanceof Node && event.currentTarget.contains(next)) return;
            setOverLibrary(false);
          }}
          onDrop={handleDropOnLibrary}
        >
          <h2 className="schedule-library__title">{t("member.schedule.workoutLibrary")}</h2>
          <p className="schedule-library__subtitle">{t("member.schedule.fromContentManager")}</p>

          <div className="schedule-search">
            <SearchIcon />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("member.schedule.searchWorkout")}
              aria-label={t("member.schedule.searchWorkout")}
            />
          </div>

          <div className="schedule-filters">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`schedule-filter${filter === item.id ? " is-active" : ""}`}
                onClick={() => setFilter(item.id)}
              >
                {t(item.labelKey)}
              </button>
            ))}
          </div>

          <div className="schedule-library__list">
            {visibleWorkouts.length === 0 ? (
              <p className="schedule-library__empty">
                {t("member.schedule.libraryEmpty")}
              </p>
            ) : (
              visibleWorkouts.map((workout) => (
                <WorkoutCard
                  key={workout.code}
                  workout={workout}
                  t={t}
                  dragging={dragging?.type === "library" && dragging.code === workout.code}
                  picked={picked?.type === "library" && picked.code === workout.code}
                  onPick={() => togglePickedLibrary(workout)}
                  used={weekUsedCodes.has(workout.code)}
                  onDragStart={() =>
                    beginDrag({ type: "library", code: workout.code })
                  }
                  onDragEnd={resetDrag}
                  onTouchDragStart={handleTouchDragStart}
                  onTouchDragMove={handleTouchDragMove}
                  onTouchDragEnd={handleTouchDragEnd}
                  onTouchDragCancel={handleTouchDragCancel}
                  onOpen={() =>
                    setExerciseModal({
                      iso: todayIso,
                      code: workout.code,
                      name: workout.name,
                    })
                  }
                />
              ))
            )}
          </div>
        </aside>

        {/* ---------------------------------------------------- calendar */}
        <section className="schedule-panel schedule-calendar">
          <div className="calendar-head">
            <h2 className="calendar-title">
              {isNarrow
                ? `${t("member.schedule.thisWeek")} · ${weekLabel(currentWeek.startIso, dateLocale(i18n.language))} - ${weekLabel(currentWeek.endIso, dateLocale(i18n.language))}`
                : monthLabel(viewMonth)}
            </h2>

            <span className="calendar-legend">
              <i className="calendar-legend__dot calendar-legend__dot--health" />
              {t("member.schedule.categoryHealth")}
            </span>
            <span className="calendar-legend">
              <i className="calendar-legend__dot calendar-legend__dot--skill" />
              {t("member.schedule.categorySkill")}
            </span>

            {!isNarrow && (
              <div className="calendar-nav">
                <button
                  type="button"
                  className="calendar-nav__btn calendar-nav__btn--today"
                  onClick={() => setViewMonth(firstOfMonth(new Date()))}
                >
                  {t("member.schedule.today")}
                </button>
                <button
                  type="button"
                  className="calendar-nav__btn calendar-nav__btn--arrow"
                  aria-label={t("member.schedule.previousMonth")}
                  onClick={() => shiftMonth(-1)}
                >
                ‹
                </button>
                <button
                  type="button"
                  className="calendar-nav__btn calendar-nav__btn--arrow"
                  aria-label={t("member.schedule.nextMonth")}
                  onClick={() => shiftMonth(1)}
                >
                ›
                </button>
              </div>
            )}
          </div>

          <div className="calendar-weekdays">
            {weekdayLabels().map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>

          <div
            className="calendar-grid"
            onDragOver={(event) => {
              // Ref đồng bộ: luôn biết đang kéo hay không, không phụ thuộc state.
              if (!dragSession.current) return;
              const host = event.target.closest?.("[data-iso]");
              const nextIso = host?.getAttribute("data-iso") ?? null;
              // Chỉ ô trong tuần hiện tại VÀ chưa trôi qua mới nhận drop —
              // ô khác (ngoài tuần / ngày đã qua) bị khoá.
              if (!nextIso || !isEditableDay(nextIso)) return;
              event.preventDefault();
              event.dataTransfer.dropEffect =
                dragSession.current.type === "entry" ? "move" : "copy";
              // setState với cùng giá trị thì React bỏ qua → không re-render lưới.
              setOverDate(nextIso);
            }}
            onDragLeave={(event) => {
              // Chỉ xoá highlight khi con trỏ thực sự rời khỏi lưới. Khi "Drop here"
              // vừa render dưới con trỏ, dragleave vẫn fire trên ô — nếu không
              // kiểm tra relatedTarget thì dropzone nhấp nháy liên tục.
              const next = event.relatedTarget;
              if (next instanceof Node && event.currentTarget.contains(next)) return;
              setOverDate(null);
            }}
            onDrop={(event) => {
              const host = event.target.closest?.("[data-iso]");
              const iso = host?.getAttribute("data-iso");
              if (!iso) {
                resetDrag();
                return;
              }
              // Chặn ở tầng drop: ô ngoài tuần / ngày đã qua không nhận thao tác.
              if (!isEditableDay(iso)) {
                resetDrag();
                return;
              }
              handleDropOnDay(event, iso);
            }}
          >
            {displayedRows.map((row, displayIndex) => {
              const isCurrentWeekRow = isNarrow || currentWeekIndex === (row[0]?.weekIndex ?? displayIndex);
              return (
                <div
                  key={row[0]?.iso ?? displayIndex}
                  className={[
                    "calendar-row",
                    isCurrentWeekRow ? "is-current-week" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {row.map((cell) => {
              const isWeekCellNow = isWeekCell(cell.iso);
              const isToday = cell.iso === todayIso;
              // Tuần hiện tại dùng state đang chỉnh; các tuần khác đọc từ lịch tháng
              // đã tải về để member vẫn xem được những buổi đã tập trước đó.
              const entries = isWeekCellNow
                ? planned[cell.iso] || []
                : monthPlanned[cell.iso] || [];
              // Ngày đã trôi qua trong tuần hiện tại: xem lịch được nhưng không
              // thay đổi được (không kéo ra, không kéo vào, không xoá).
              // Tương tự, sau khi member tập xong phần hôm nay thì ô hôm nay
              // cũng khoá lại để không xoá rồi add lại để tập lại.
              const isPast = isWeekCellNow && isPastDay(cell.iso);
              const isTodayCompletedCell = isWeekCellNow && cell.iso === todayIso && isTodayCompleted();
              const isEditable = isWeekCellNow && !isPast && !isTodayCompletedCell;
              const isOver =
                isEditable && overDate === cell.iso && Boolean(dragging);
              // Buổi tuỳ chọn là kế hoạch CŨ bị thay sau khi member đổi hồ sơ.
              // Gộp riêng để không lẫn vào kế hoạch mới đang áp dụng.
              const isOptionalEntry = (entry) =>
                String(entry.source || "").toUpperCase() === "SYSTEM_OPTIONAL";
              const regular = entries.filter((entry) => !isOptionalEntry(entry));
              const optional = entries.filter(isOptionalEntry);
              const shown = isNarrow ? regular : regular.slice(0, MAX_CHIPS_PER_CELL);
              const hidden = regular.length - shown.length;
              const optionalOpen = expandedOptional.has(cell.iso);
              const toggleOptional = () => setExpandedOptional((previous) => {
                const next = new Set(previous);
                if (next.has(cell.iso)) next.delete(cell.iso);
                else next.add(cell.iso);
                return next;
              });
              // Không gợi ý thả vào chính ô đang chứa chip được kéo.
              const isNoopTarget =
                dragging?.type === "entry" && dragging.fromIso === cell.iso;
              const isPickTarget =
                Boolean(picked) && isEditable &&
                !(picked.type === "entry" && picked.fromIso === cell.iso);

              return (
                <div
                  key={cell.iso}
                  data-iso={cell.iso}
                  onClick={picked ? () => handlePickDay(cell.iso) : undefined}
                  className={[
                    "calendar-cell",
                    cell.inMonth ? "" : "is-outside-month",
                    isWeekCellNow ? "is-week-cell" : "",
                    isToday ? "is-today" : "",
                    // Ô ngoài tuần hiện tại → khoá hoàn toàn (mờ, không tương tác).
                    // Ô ngày đã qua → vẫn đọc được, chỉ không sửa được.
                    isEditable || isPast ? "" : "is-locked",
                    isPast ? "is-past" : "",
                    isTodayCompletedCell ? "is-completed-today" : "",
                    // Ô trong tuần hiện tại mà KHÔNG có buổi tập -> ngày nghỉ,
                    // hiển thị rõ khác ngày có buổi tập.
                    isEditable && entries.length === 0 ? "is-rest-day" : "",
                    isOver ? "is-drop-target" : "",
                    isPickTarget ? "is-pick-target" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <span className="calendar-cell__date">
                    <span className="calendar-cell__weekday">
                      {weekdayShort[(cell.date.getDay() + 6) % 7]} ·{" "}
                    </span>
                    {cell.dayOfMonth}
                    {isToday && <span className="calendar-cell__today-tag">{t("member.schedule.today")}</span>}
                    {isPast && <span className="calendar-cell__past-tag">{t("member.schedule.past")}</span>}
                    {isTodayCompletedCell && <span className="calendar-cell__done-tag">{t("member.schedule.completedTodayTag")}</span>}
                  </span>

                  <div
                    className={`calendar-cell__chips${
                      shown.length > 1 ? " is-compact" : ""
                    }`}
                  >
                    {shown.map((entry) => (
                      <EventChip
                        key={entry.key}
                        entry={{ ...entry, iso: cell.iso }}
                        t={t}
                        dragging={dragging?.type === "entry" && dragging.key === entry.key}
                        locked={!isEditable}
                        onDragStart={() =>
                          beginDrag({
                            type: "entry",
                            key: entry.key,
                            code: entry.workoutCode,
                            name: entry.workoutName,
                            fromIso: cell.iso,
                          })
                        }
                        onDragEnd={resetDrag}
                        onTouchDragStart={handleTouchDragStart}
                        onTouchDragMove={handleTouchDragMove}
                        onTouchDragEnd={handleTouchDragEnd}
                        onTouchDragCancel={handleTouchDragCancel}
                        onRemove={() => removeFromDay(cell.iso, entry.key)}
                        picked={picked?.type === "entry" && picked.key === entry.key}
                        onPick={() => togglePickedEntry(entry, cell.iso)}
                        onOpen={() =>
                          setExerciseModal({
                            iso: cell.iso,
                            code: entry.workoutCode,
                            name: entry.workoutName,
                            status: entry.status,
                          })
                        }
                      />
                    ))}

                    {hidden > 0 && (
                      <span className="calendar-cell__more">
                        {t("member.schedule.moreItems", { count: hidden })}
                      </span>
                    )}

                    {optional.length > 0 && (
                      <div className="calendar-cell__optional">
                        <button
                          type="button"
                          className="calendar-cell__optional-toggle"
                          onClick={toggleOptional}
                          aria-expanded={optionalOpen}
                        >
                          {optionalOpen
                            ? t("member.schedule.optionalWorkoutsHide")
                            : t("member.schedule.optionalWorkouts", { count: optional.length })}
                        </button>
                        {optionalOpen && optional.map((entry) => (
                          <EventChip
                            key={entry.key}
                            entry={{ ...entry, iso: cell.iso }}
                            t={t}
                            dragging={dragging?.type === "entry" && dragging.key === entry.key}
                            locked={!isEditable}
                            onDragStart={() =>
                              beginDrag({
                                type: "entry",
                                key: entry.key,
                                code: entry.workoutCode,
                                name: entry.workoutName,
                                fromIso: cell.iso,
                              })
                            }
                            onDragEnd={resetDrag}
                            onTouchDragStart={handleTouchDragStart}
                            onTouchDragMove={handleTouchDragMove}
                            onTouchDragEnd={handleTouchDragEnd}
                            onTouchDragCancel={handleTouchDragCancel}
                            onRemove={() => removeFromDay(cell.iso, entry.key)}
                        picked={picked?.type === "entry" && picked.key === entry.key}
                        onPick={() => togglePickedEntry(entry, cell.iso)}
                            onOpen={() =>
                              setExerciseModal({
                                iso: cell.iso,
                                code: entry.workoutCode,
                                name: entry.workoutName,
                                status: entry.status,
                              })
                            }
                          />
                        ))}
                      </div>
                    )}

                    {isOver && !isNoopTarget && (
                      <div className="calendar-dropzone">{t("member.schedule.dropHere")}</div>
                    )}
                  </div>
                </div>
              );
                  })}

                  {isCurrentWeekRow && (
                    <span className="calendar-row__label">
                      {t("member.schedule.thisWeek")}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <footer className="schedule-foot">
        <p className="schedule-foot__tip">{tipText(dragging, overLibrary, picked, t)}</p>
        <p className="schedule-foot__count">
          {t("member.schedule.footCount", {
            used: weekUsedDays,
            max: maxDaysPerWeek,
            plural: maxDaysPerWeek === 1 ? "" : "s",
          })}
        </p>
      </footer>

      {touchDrag && (
        <div
          className="schedule-touch-ghost"
          aria-hidden="true"
          style={{ left: touchDrag.x, top: touchDrag.y }}
        >
          <span>{touchDrag.payload?.name || touchDrag.payload?.code}</span>
        </div>
      )}

      {/* Pop-up danh sách bài tập của buổi tập được bấm (khác với kéo-thả).
          Member có thể hạ bài xuống độ khó thấp hơn theo cây progression. */}
      {exerciseModal && (
        <WorkoutExercisesModal
          date={exerciseModal.iso}
          workoutCode={exerciseModal.code}
          workoutName={exerciseModal.name}
          // Ngày đã qua, ngoài tuần hiện tại, hoặc buổi đã tập xong: chỉ xem.
          readOnly={!isEditableDay(exerciseModal.iso) || String(exerciseModal.status || "").toUpperCase() === "COMPLETED"}
          onClose={() => setExerciseModal(null)}
        />
      )}
    </div>
  );
}

/**
 * Đọc message lỗi từ response của backend (dùng chung với các màn khác).
 */
export { messageFromPayload };

/**
 * Mã gốc của workout: bỏ hậu tố dụng cụ (`-BW`, `-DB`, `-BAR`, `-DIP`).
 *
 * <p>Dùng để so sánh buổi đã lưu với kế hoạch hiện tại: cùng một buổi có thể
 * được lưu dưới dạng bài gốc hoặc variant tuỳ dụng cụ member có.</p>
 */
function baseWorkoutCode(code) {
  return String(code || "").trim().replace(/-(BW|DB|BAR|DIP)$/i, "");
}

/** Chuyển entries của API thành map theo ngày để render nhanh. */
/**
 * Lịch hiện tại có ĐÚNG bằng suggestion không (chỉ xét các ngày chưa qua,
 * bỏ qua buổi optional của kế hoạch cũ).
 */
function scheduleMatchesSuggestion(planned, suggestion, todayIso) {
  if (!suggestion?.hasSuggestion || !Array.isArray(suggestion.days)) return false;
  const suggested = new Map(
    suggestion.days
      .filter((day) => !day.inPast && day.date >= todayIso)
      .map((day) => [day.date, day.workoutCode]),
  );
  const actual = new Map();
  Object.entries(planned || {}).forEach(([iso, list]) => {
    if (iso < todayIso) return;
    const codes = (list || [])
      .filter((entry) => String(entry.source || "").toUpperCase() !== "SYSTEM_OPTIONAL")
      .map((entry) => entry.workoutCode)
      .filter(Boolean);
    if (codes.length) actual.set(iso, codes);
  });
  if (actual.size !== suggested.size) return false;
  for (const [iso, codes] of actual.entries()) {
    const expected = suggested.get(iso);
    if (!expected || codes.length !== 1 || codes[0] !== expected) return false;
  }
  return true;
}

function groupEntries(entries) {
  return entries.reduce((acc, entry, index) => {
    const iso = entry.date;
    const list = acc[iso] || [];
    list.push({
      key: `saved-${entry.id ?? index}`,
      workoutCode: entry.workoutCode,
      workoutName: entry.workoutName,
      workoutNameVi: entry.workoutNameVi,
      category: entry.category,
      durationMinutes: entry.durationMinutes,
      exerciseCount: entry.exerciseCount,
      status: entry.status,
      source: entry.source,
    });
    acc[iso] = list;
    return acc;
  }, {});
}

function tipText(dragging, overLibrary, picked, t) {
  if (picked?.type === "library") {
    return t("member.schedule.pickHintLibrary", { name: picked.name });
  }
  if (picked?.type === "entry") {
    return t("member.schedule.pickHintEntry", { name: picked.name });
  }
  if (dragging?.type === "entry") {
    return overLibrary
      ? t("member.schedule.tipMoveToLibrary")
      : t("member.schedule.tipMoveToDay");
  }
  if (dragging) {
    return t("member.schedule.tipDropToSchedule");
  }
  return t("member.schedule.tipDefault");
}

/** Locale cho ngày tháng: tiếng Việt dùng vi-VN, còn lại en-GB. */
function dateLocale(language) {
  return String(language || "").toLowerCase().startsWith("vi") ? "vi-VN" : "en-GB";
}

/** "03 Nov" / "03 thg 11" từ chuỗi YYYY-MM-DD, theo ngôn ngữ đang dùng. */
function weekLabel(iso, locale = "en-GB") {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(locale, {
    day: "2-digit",
    month: "short",
  });
}
