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
import { contentText, levelLabel } from "../utils/exerciseLabels";
import "./MemberSchedulePage.css";

/** Số chip tối đa vẽ trong một ô ngày (ô chỉ cao 72px như Figma). */
const MAX_CHIPS_PER_CELL = 2;

/** Số ngày tập tối đa mỗi tuần khi backend chưa trả về template. */
const FALLBACK_MAX_DAYS_PER_WEEK = 3;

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
function WorkoutCard({ workout, dragging, used, onDragStart, onDragEnd, onOpen, t }) {
  // Phân biệt "bấm để xem bài tập" với "kéo để xếp lịch": chỉ coi là click khi
  // chuột không di chuyển quá vài pixel.
  const pointerRef = useRef({ x: 0, y: 0, moved: false });
  return (
    <div
      className={`workout-chipcard${dragging ? " is-dragging" : ""}${
        used ? " is-used" : ""
      }`}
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
      onClick={() => {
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
      </div>
    </div>
  );
}

/** Chip workout đã xếp trong một ô ngày. */
function EventChip({ entry, dragging, locked, onDragStart, onDragEnd, onRemove, onOpen, t }) {
  // Phân biệt "bấm để xem bài tập" với "kéo để di chuyển": một kéo-chuột có
  // thể kết thúc bằng một click, nên ta chỉ coi là click khi chuột không di
  // chuyển quá vài pixel và thời gian giữ ngắn.
  const pointerRef = useRef({ x: 0, y: 0, moved: false });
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
      }${locked ? " is-locked" : ""}${isOptional ? " is-optional" : ""}`}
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
      onClick={(event) => {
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
  const [viewMonth, setViewMonth] = useState(() => firstOfMonth(new Date()));
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [savedMessage, setSavedMessage] = useState("");
  const [dragging, setDragging] = useState(null); // { type: "library" | "entry", code, key?, fromIso? }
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
  const maxDaysPerWeek = weekRule?.maxDaysPerWeek ?? FALLBACK_MAX_DAYS_PER_WEEK;

  // ------------------------------------------------------------------ load
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const [available, plan, rule, suggestion] = await Promise.all([
          memberScheduleApi.getAvailableWorkouts(),
          memberScheduleApi.getPlanInfo().catch(() => null),
          // Không nuốt lỗi: nếu week-rule fail thì lịch sẽ hiện trống và member
          // tưởng mất dữ liệu. Báo lỗi rõ ràng thay vì hiển thị sai.
          memberScheduleApi.getWeekRule(),
          // Gợi ý cho nút "Xây dựng tự động" — không chặn màn hình nếu lỗi.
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
          setPlanned(plannedFromSuggestion(suggestion.days, available || []));
        } else {
          setPlanned(savedEntries);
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
  }, []);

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

  /**
   * Ngày đã có workout trong tuần hiện tại (tính từ state đang chỉnh, không
   * phải dữ liệu server) — dùng để chặn vượt giới hạn "N ngày/tuần".
   */
  const weekUsedDays = useMemo(() => {
    let count = 0;
    weekDaySet.forEach((iso) => {
      if (planned[iso]?.length) count += 1;
    });
    return count;
  }, [planned, weekDaySet]);

  /**
   * Mã các workout đã xếp trong tuần hiện tại. Workout này bị làm mờ ở sidebar
   * và không kéo thêm được nữa — chỉ kéo lại từ ô ngày để đổi ngày.
   */
  const weekUsedCodes = useMemo(() => {
    const codes = new Set();
    weekDaySet.forEach((iso) => {
      (planned[iso] || []).forEach((entry) => codes.add(entry.workoutCode));
    });
    return codes;
  }, [planned, weekDaySet]);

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

  /** Ô ngày vẫn chỉnh sửa được: trong tuần hiện tại và chưa qua. */
  function isEditableDay(iso) {
    return isWeekCell(iso) && !isPastDay(iso);
  }

  /**
   * Số ngày đang có workout trong tuần hiện tại, tính từ một snapshot của
   * {@code planned}. Dùng snapshot (không phải state trong closure) vì các
   * handler drop chạy cùng tick với state update.
   */
  function countUsedDays(snapshot) {
    let count = 0;
    weekDaySet.forEach((iso) => {
      if ((snapshot[iso] || []).length) count += 1;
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
    if (isPastDay(iso)) {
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
   * Nút "Xây dựng theo gợi ý": điền các ngày CHƯA QUA còn trống của tuần
   * hiện tại bằng những bài gợi ý CHƯA được đưa vào lịch.
   *
   * <p>Nguyên tắc:</p>
   * <ul>
   *   <li>Chỉ tuần hiện tại.</li>
   *   <li>Chỉ điền ngày chưa qua còn trống — phần member đã tự xếp giữ nguyên.</li>
   *   <li>Chỉ dùng bài gợi ý chưa có trong lịch — mỗi workout một lần mỗi tuần.</li>
   *   <li>Ngày đã trôi qua không sửa được nên bỏ qua (kèm cảnh báo nhẹ).</li>
   * </ul>
   *
   * <p>Sau khi điền, member bấm "Lưu lịch tập" để ghi xuống — nút không tự lưu.</p>
   */
  const handleAutoBuild = useCallback(async () => {
    if (!suggestedWeek?.hasSuggestion) return;

    setAutoBuilding(true);
    setError(null);
    setSavedMessage("");

    // Lịch hiện tại: đọc từ ref để không phụ thuộc vào closure của `planned`.
    const current = plannedRef.current;

    try {
      // NGAY TRƯỚC KHI DỒN: hỏi backend gợi ý trên ĐÚNG lịch member đang
      // thấy (kể cả buổi vừa xoá mà chưa lưu). Nếu dùng bản gợi ý đã tải
      // lúc mở trang, backend vẫn tính trên lịch đã lưu trong DB -> buổi đã
      // xoá vẫn bị coi là chiếm ngày -> bài bị dồn sang ngày khác so với
      // lịch member đang nhìn.
      const liveEntries = currentWeek.dates.flatMap((iso) =>
        (current[iso] || []).map((entry, index) => ({
          date: iso,
          workoutCode: entry.workoutCode,
          orderInDay: index,
        })),
      );
      const fresh = await memberScheduleApi.getSuggestedWeekFor(liveEntries);
      const days = fresh?.days || [];

      // Mã workout đã có trong tuần -> không xếp lần hai (ràng buộc backend).
      const usedCodes = new Set();
      Object.values(current).forEach((list) => {
        (list || []).forEach((entry) => usedCodes.add(entry.workoutCode));
      });

      // Tính trước danh sách buổi sẽ thêm, ngoài updater của setPlanned: React
      // có thể gọi updater nhiều lần (StrictMode), nên không được mutate state
      // bên ngoài bên trong updater — nếu không lần gọi sau sẽ thấy "đã dùng"
      // và bỏ sót buổi cần thêm.
      const additions = [];
      const pendingCodes = new Set(usedCodes);
      // Chỉ được thêm tới khi đủ hạn mức ngày tập trong tuần.
      let capacity = Math.max(maxDaysPerWeek - countUsedDays(current), 0);

      days.forEach((day) => {
        // Ngày đã trôi qua: không sửa được.
        if (day.inPast) return;
        // Ngày đã có buổi tập: giữ nguyên phần member tự xếp.
        if ((current[day.date] || []).length) return;
        // Bài gợi ý này đã có trong lịch -> không xếp lần hai.
        if (pendingCodes.has(day.workoutCode)) return;
        // Hết hạn mức ngày tập trong tuần -> dừng.
        if (capacity <= 0) return;

        const workout = workouts.find((item) => item.code === day.workoutCode);
        if (!workout) return;

        pendingCodes.add(day.workoutCode);
        capacity -= 1;
        additions.push({
          date: day.date,
          entry: {
            key: `${day.workoutCode}-${day.date}-auto-${entrySeq.current++}`,
            workoutCode: day.workoutCode,
            workoutName: day.workoutName || workout.name,
            category: workout.category,
            durationMinutes: workout.durationMinutes,
            exerciseCount: workout.exerciseCount,
          },
        });
      });

      if (!additions.length) {
        setSavedMessage(t("member.schedule.autoBuildNothingToAdd"));
        setAutoBuilding(false);
        return;
      }

      setPlanned((previous) => {
        const next = { ...previous };
        additions.forEach(({ date, entry }) => {
          // Chỉ điền vào ngày còn trống — không ghi đè phần member đã tự xếp.
          if ((next[date] || []).length) return;
          next[date] = [entry];
        });
        return next;
      });

      // Cập nhật gợi ý đã dùng để dựng lịch, để lần bấm sau cùng nhất quán.
      setSuggestedWeek(fresh);
      setSavedMessage(t("member.schedule.autoBuildAdded", { count: additions.length }));
    } catch (buildError) {
      setError(
        messageFromPayload(buildError?.response?.data) ||
          t("member.schedule.loadFailed"),
      );
    } finally {
      setAutoBuilding(false);
    }
  }, [suggestedWeek, workouts, t, entrySeq, maxDaysPerWeek, currentWeek]);

  /**
   * Nút "Xây dựng theo gợi ý" có dùng được không.
   *
   * <p>Bị khoá khi: chưa có gợi ý, tuần đã đủ số ngày tập cho phép, hoặc
   * không còn ngày trống nào để điền.</p>
   *
   * <p>Lệch ở ngày đã trôi qua KHÔNG khoá nút: backend đã dồn các ngày gợi ý
   * đã trôi qua sang ngày trống gần nhất phía sau, nên member vẫn nhận đủ buổi
   * tập trong tuần (xem `MemberScheduleService.suggestedWeek`).</p>
   */
  const autoBuildDisabled = useMemo(() => {
    if (!suggestedWeek?.hasSuggestion || autoBuilding) return true;
    if (!suggestedWeek.days?.length) return true;
    // Đã đủ hạn mức ngày tập trong tuần -> không xếp thêm được.
    if (weekUsedDays >= maxDaysPerWeek) return true;
    // Không còn ngày trống nào để điền.
    const hasFreeDay = suggestedWeek.days.some(
      (day) => !day.inPast && !(planned[day.date] || []).length,
    );
    return !hasFreeDay;
  }, [suggestedWeek, autoBuilding, weekUsedDays, maxDaysPerWeek, planned]);

  /**
   * Lý do nút "Xây dựng theo gợi ý" bị khoá — hiển thị trong tooltip khi member
   * di chuột vào nút. Rỗng khi nút dùng được.
   */
  const autoBuildBlockedReason = useMemo(() => {
    if (!suggestedWeek?.hasSuggestion || !suggestedWeek.days?.length) {
      return t("member.schedule.autoBuildNoPlan");
    }
    if (weekUsedDays >= maxDaysPerWeek) {
      return t("member.schedule.autoBuildLimitReached", { max: maxDaysPerWeek });
    }
    // Còn ngày trống nhưng mọi gợi ý đều đã có trong lịch -> không có gì để thêm.
    const hasFreeDay = suggestedWeek.days.some(
      (day) => !day.inPast && !(planned[day.date] || []).length,
    );
    if (!hasFreeDay) {
      return t("member.schedule.autoBuildNothingToAdd");
    }
    return "";
  }, [suggestedWeek, weekUsedDays, maxDaysPerWeek, planned, t]);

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
    if (isPastDay(toIso)) {
      setError(t("member.schedule.moveToPastDay"));
      return;
    }
    if (isPastDay(fromIso)) {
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

  function beginDrag(payload) {
    dragSession.current = payload;
    setDragging(payload);
    setOverDate(null);
    setOverLibrary(false);
  }

  function resetDrag() {
    dragSession.current = null;
    setDragging(null);
    setOverDate(null);
    setOverLibrary(false);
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
      // Không cho gỡ bài của ngày đã trôi qua (lịch quá khứ là bất biến).
      if (!isPastDay(dragged.fromIso)) {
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
    <div className="schedule-page">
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
        {!isViewingCurrentMonth && (
          <button
            type="button"
            className="schedule-week-banner__jump"
            onClick={() => setViewMonth(firstOfMonth(new Date()))}
          >
            {t("member.schedule.backToThisMonth")}
          </button>
        )}
      </div>

      {!isViewingCurrentMonth && (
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
                  used={weekUsedCodes.has(workout.code)}
                  onDragStart={() =>
                    beginDrag({ type: "library", code: workout.code })
                  }
                  onDragEnd={resetDrag}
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
            <h2 className="calendar-title">{monthLabel(viewMonth)}</h2>

            <span className="calendar-legend">
              <i className="calendar-legend__dot calendar-legend__dot--health" />
              {t("member.schedule.categoryHealth")}
            </span>
            <span className="calendar-legend">
              <i className="calendar-legend__dot calendar-legend__dot--skill" />
              {t("member.schedule.categorySkill")}
            </span>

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
            {weekRows.map((row, rowIndex) => {
              const isCurrentWeekRow = currentWeekIndex === rowIndex;
              return (
                <div
                  key={rowIndex}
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
              const isPast = isWeekCellNow && isPastDay(cell.iso);
              const isEditable = isWeekCellNow && !isPast;
              const isOver =
                isEditable && overDate === cell.iso && Boolean(dragging);
              const shown = entries.slice(0, MAX_CHIPS_PER_CELL);
              const hidden = entries.length - shown.length;
              // Không gợi ý thả vào chính ô đang chứa chip được kéo.
              const isNoopTarget =
                dragging?.type === "entry" && dragging.fromIso === cell.iso;

              return (
                <div
                  key={cell.iso}
                  data-iso={cell.iso}
                  className={[
                    "calendar-cell",
                    cell.inMonth ? "" : "is-outside-month",
                    isWeekCellNow ? "is-week-cell" : "",
                    isToday ? "is-today" : "",
                    // Ô ngoài tuần hiện tại → khoá hoàn toàn (mờ, không tương tác).
                    // Ô ngày đã qua → vẫn đọc được, chỉ không sửa được.
                    isEditable || isPast ? "" : "is-locked",
                    isPast ? "is-past" : "",
                    // Ô trong tuần hiện tại mà KHÔNG có buổi tập -> ngày nghỉ,
                    // hiển thị rõ khác ngày có buổi tập.
                    isEditable && entries.length === 0 ? "is-rest-day" : "",
                    isOver ? "is-drop-target" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <span className="calendar-cell__date">
                    {cell.dayOfMonth}
                    {isToday && <span className="calendar-cell__today-tag">{t("member.schedule.today")}</span>}
                    {isPast && <span className="calendar-cell__past-tag">{t("member.schedule.past")}</span>}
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
                        onRemove={() => removeFromDay(cell.iso, entry.key)}
                        onOpen={() =>
                          setExerciseModal({
                            iso: cell.iso,
                            code: entry.workoutCode,
                            name: entry.workoutName,
                          })
                        }
                      />
                    ))}

                    {hidden > 0 && (
                      <span className="calendar-cell__more">
                        {t("member.schedule.moreItems", { count: hidden })}
                      </span>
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
        <p className="schedule-foot__tip">{tipText(dragging, overLibrary, t)}</p>
        <p className="schedule-foot__count">
          {t("member.schedule.footCount", {
            used: weekUsedDays,
            max: maxDaysPerWeek,
            plural: maxDaysPerWeek === 1 ? "" : "s",
          })}
        </p>
      </footer>

      {/* Pop-up danh sách bài tập của buổi tập được bấm (khác với kéo-thả).
          Member có thể hạ bài xuống độ khó thấp hơn theo cây progression. */}
      {exerciseModal && (
        <WorkoutExercisesModal
          date={exerciseModal.iso}
          workoutCode={exerciseModal.code}
          workoutName={exerciseModal.name}
          // Ngày đã qua (hoặc ngoài tuần hiện tại) chỉ xem: ẩn menu đổi bài.
          readOnly={!isEditableDay(exerciseModal.iso)}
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

/** Chuyển entries của API thành map theo ngày để render nhanh. */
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

function tipText(dragging, overLibrary, t) {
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
