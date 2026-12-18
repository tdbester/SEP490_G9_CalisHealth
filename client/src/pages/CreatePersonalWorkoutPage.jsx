import { Fragment, useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import {
  getApiErrorMessage,
  getDuplicateNameMessage,
  isDuplicateNameError,
  validateWorkoutDescription,
  validateWorkoutExercises,
  validateWorkoutName,
} from "./libraryFormValidation";
import { createMyWorkout, getAvailableWorkoutExercises } from "../api/library";
import useUndoDelete from "../hooks/useUndoDelete";
import useExerciseDragDrop from "../hooks/useExerciseDragDrop";
import ConfirmDialog from "../components/common/ConfirmDialog";
import { getLevelBadgeStyle } from "../utils/levelBadge";
import { getLevelLabel } from "../utils/levelLabel";
import { useSystemLevels } from "../useSystemLevels";

function DumbbellIcon({ size = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" className={`${size} text-[#9d7aff]`} aria-hidden="true">
      <rect x="2" y="9" width="4" height="6" rx="1" />
      <rect x="18" y="9" width="4" height="6" rx="1" />
      <line x1="6" y1="12" x2="18" y2="12" />
      <line x1="8" y1="8" x2="8" y2="16" />
      <line x1="16" y1="8" x2="16" y2="16" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-slate-500" aria-hidden="true">
      <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
    </svg>
  );
}

function ChevronUpIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
      <path fillRule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clipRule="evenodd" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
      <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
    </svg>
  );
}

function GripIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
      <circle cx="7" cy="5" r="1.4" />
      <circle cx="13" cy="5" r="1.4" />
      <circle cx="7" cy="10" r="1.4" />
      <circle cx="13" cy="10" r="1.4" />
      <circle cx="7" cy="15" r="1.4" />
      <circle cx="13" cy="15" r="1.4" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
      <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
    </svg>
  );
}

function LevelBadge({ level }) {
  // Level do Content Manager cấu hình động: chưa gán level thì hiện "—" thay vì
  // hard-code một tên level mặc định.
  const displayLevel = level || "";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold capitalize ${displayLevel ? getLevelBadgeStyle(displayLevel) : "bg-slate-500/10 text-slate-400"}`}>
      {displayLevel ? getLevelLabel(displayLevel) : "—"}
    </span>
  );
}

function getPaginationItems(currentPage, pageCount) {
  if (pageCount <= 5) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  const pages = [...new Set([1, currentPage - 1, currentPage, currentPage + 1, pageCount])]
    .filter((page) => page >= 1 && page <= pageCount)
    .sort((first, second) => first - second);

  return pages.flatMap((page, index) => {
    const previousPage = pages[index - 1];
    if (previousPage && page - previousPage > 1) {
      return [`ellipsis-${previousPage}-${page}`, page];
    }
    return [page];
  });
}

export default function CreatePersonalWorkoutPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const submissionLock = useRef(false);
  const { requestDelete, confirmationModal } = useUndoDelete();
  const [confirmCancel, setConfirmCancel] = useState(false);

  // Level do Content Manager cấu hình động nên danh sách level lấy từ hệ thống, không hard-code.
  const { activeLevels } = useSystemLevels();

  const [availableExercises, setAvailableExercises] = useState([]);
  const [exercisePage, setExercisePage] = useState(1);
  const [workoutName, setWorkoutName] = useState("");
  const [note, setNote]               = useState("");
  const [workoutLevel, setWorkoutLevel] = useState("");
  const [workoutType, setWorkoutType] = useState("FLEX");
  const [search, setSearch]           = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  // Lọc nguồn bài: "" = tất cả, SYSTEM = bài hệ thống, CUSTOM = bài cá nhân đã duyệt.
  const [sourceFilter, setSourceFilter] = useState("");
  const [selected, setSelected]       = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [touchedFields, setTouchedFields] = useState({});
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    let active = true;
    getAvailableWorkoutExercises()
      .then((items) => {
        if (active) {
          setAvailableExercises(items.map((exercise) => {
            const level = String(exercise.level ?? "").trim();
            return {
              id: exercise.id,
              title: exercise.title,
              level,
              muscles: exercise.targetMuscle,
              defaultSets: exercise.defaultSets,
              defaultReps: exercise.defaultReps,
              defaultDuration: exercise.defaultDuration,
              // REPS | HOLD do server trả về: HOLD đếm theo giây, REPS đếm theo số lần.
              // Không suy từ "field nào có giá trị" vì bài HOLD cũng có thể có defaultReps.
              category: String(exercise.category || "").toUpperCase() === "HOLD" ? "HOLD" : "REPS",
              // SYSTEM = bài hệ thống, CUSTOM = bài member tự tạo đã được duyệt.
              source: exercise.source || "SYSTEM",
            };
          }));
        }
      })
      .catch((error) => {
        if (active) {
          setErrorMessage(error.response?.data?.message || t("member.personal.couldNotLoadAccepted"));
          toast.error(t("member.personal.couldNotLoadAccepted"));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredExercises = useMemo(() =>
    availableExercises.filter((ex) => {
      const matchSearch = ex.title.toLowerCase().includes(search.toLowerCase());
      const matchLevel  = !levelFilter
        || ex.level.toLowerCase() === levelFilter.toLowerCase();
      const matchSource = !sourceFilter
        || String(ex.source || "SYSTEM").toUpperCase() === sourceFilter.toUpperCase();
      return matchSearch && matchLevel && matchSource;
    }),
  [availableExercises, search, levelFilter, sourceFilter]);
  const exercisePageSize = 6;
  const exercisePageCount = Math.max(1, Math.ceil(filteredExercises.length / exercisePageSize));
  const paginationItems = getPaginationItems(exercisePage, exercisePageCount);
  const firstVisibleExercise = filteredExercises.length
    ? (exercisePage - 1) * exercisePageSize + 1
    : 0;
  const lastVisibleExercise = Math.min(exercisePage * exercisePageSize, filteredExercises.length);
  const visibleExercises = filteredExercises.slice(
    (exercisePage - 1) * exercisePageSize,
    exercisePage * exercisePageSize
  );
  useEffect(() => {
    if (exercisePage > exercisePageCount) setExercisePage(exercisePageCount);
  }, [exercisePage, exercisePageCount]);

  // Mặc định chọn level dễ nhất đang active; người dùng vẫn đổi được sang level khác.
  useEffect(() => {
    setWorkoutLevel((current) => {
      if (current && activeLevels.some((level) => level.toLowerCase() === current.toLowerCase())) {
        return current;
      }
      return activeLevels[0] || "";
    });
  }, [activeLevels]);

  const totalExercises = selected.length;
  const totalSets      = selected.reduce((sum, e) => sum + Number(e.sets || 0), 0);
  /**
   * Thời lượng ước tính của cả buổi, tính theo ĐÚNG cách đếm của từng bài:
   * bài giữ (HOLD) tính theo số giây, bài đếm rep (REPS) tính ~3 giây mỗi rep,
   * cộng thời gian nghỉ giữa các set. Trước đây chỉ nhân số set với 1.2 phút nên
   * bài giữ 60 giây hay bài 20 rep đều ra cùng một con số.
   */
  const estimatedMin = Math.max(
    0,
    Math.round(
      selected.reduce((sum, e) => {
        const sets = Math.max(0, Number(e.sets || 0));
        const effort = e.countBy === "Duration"
          ? Number(e.reps || 0)
          : Number(e.reps || 0) * 3;
        const rest = Math.max(0, Number(e.restSec || 0));
        return sum + (effort * sets + rest * Math.max(0, sets - 1)) / 60;
      }, 0),
    ),
  );
  const nameError = validateWorkoutName(workoutName);
  const descriptionError = validateWorkoutDescription(note);
  const exerciseErrors = validateWorkoutExercises(selected);
  const validationErrors = {
    ...exerciseErrors,
    ...(nameError ? { name: nameError } : {}),
    ...(descriptionError ? { description: descriptionError } : {}),
    ...(!workoutLevel ? { level: t("member.personal.pleaseSelectLevel") } : {}),
  };
  const isDirty = Boolean(workoutName || note || selected.length);
  const showFieldError = (field) =>
    Boolean((hasSubmitted || touchedFields[field]) && validationErrors[field]);
  const markFieldTouched = (field) =>
    setTouchedFields((current) => ({ ...current, [field]: true }));
  const focusFirstInvalidField = () => {
    const firstInvalidId = [
      "workout-name",
      "workout-description",
      "workout-exercises",
      ...selected.flatMap((_, index) => [
        `workout-sets-${index}`,
        `workout-reps-${index}`,
        `workout-rest-${index}`,
      ]),
    ].find((id) => {
      if (id === "workout-name") return validationErrors.name;
      if (id === "workout-description") return validationErrors.description;
      if (id === "workout-exercises") return validationErrors.list;
      const [, field, index] = id.match(/^workout-(sets|reps|rest)-(\d+)$/) || [];
      return field && validationErrors[`${field}-${index}`];
    });
    const firstInvalid = firstInvalidId && document.getElementById(firstInvalidId);
    firstInvalid?.scrollIntoView({ behavior: "smooth", block: "center" });
    firstInvalid?.focus();
  };

  const handleRemove = (exercise) => {
    const itemIndex = selected.findIndex((item) => item.uniqueKey === exercise.uniqueKey);
    requestDelete({
      onOptimisticDelete: () => {
        setSelected((current) => current.filter((item) => item.uniqueKey !== exercise.uniqueKey));
      },
      onUndo: () => {
        setSelected((current) => {
          if (current.some((item) => item.uniqueKey === exercise.uniqueKey)) return current;
          const restored = [...current];
          restored.splice(Math.max(0, Math.min(itemIndex, restored.length)), 0, exercise);
          return restored;
        });
      },
      onDelete: async () => {},
      successMessage: t("member.personal.exerciseRemoved"),
    });
  };

  const moveUp = (idx) => {
    if (idx === 0) return;
    setSelected((prev) => {
      const next = [...prev];
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      return next;
    });
  };

  const moveDown = (idx) => {
    if (idx === selected.length - 1) return;
    setSelected((prev) => {
      const next = [...prev];
      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      return next;
    });
  };

  const updateField = (idx, field, value) =>
    setSelected((prev) => prev.map((e, i) => (i === idx ? { ...e, [field]: value } : e)));

  /**
   * Chèn một bài vào đúng vị trí `insertBefore` (kéo thả, hoặc nút "Thêm" với
   * `insertBefore = selected.length` để thêm vào cuối).
   */
  const insertAt = (ex, insertBefore) => {
    // Cách đếm lấy từ `category` của bài (REPS | HOLD): bài HOLD nhập thời lượng
    // theo giây, bài REPS nhập số lần. Không đoán qua field nào đang có giá trị,
    // vì như vậy bài REPS có defaultDuration sẽ bị coi là HOLD và ngược lại.
    const isHold = String(ex.category || "").toUpperCase() === "HOLD";
    const item = {
      ...ex,
      uniqueKey: `${ex.id}_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      exerciseId: ex.id,
      sets: ex.defaultSets ?? 3,
      reps: isHold
        ? (ex.defaultDuration ?? ex.defaultReps ?? 30)
        : (ex.defaultReps ?? ex.defaultDuration ?? 8),
      countBy: isHold ? "Duration" : "Reps",
      restSec: 60,
    };
    setSelected((prev) => {
      const next = [...prev];
      next.splice(Math.max(0, Math.min(insertBefore, next.length)), 0, item);
      return next;
    });
  };

  /** Đổi thứ tự: kéo bài `fromIndex` xuống trước vị trí `insertBefore`. */
  const reorder = (fromIndex, insertBefore) => {
    const target = fromIndex < insertBefore ? insertBefore - 1 : insertBefore;
    if (target === fromIndex) return;
    setSelected((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(Math.max(0, Math.min(target, next.length)), 0, moved);
      return next;
    });
  };

  const dnd = useExerciseDragDrop({ onInsert: insertAt, onReorder: reorder });

  /** Nút "+ Thêm": chèn bài vào cuối workout. */
  const handleAdd = (ex) => insertAt(ex, selected.length);

  /** Placeholder báo vị trí sẽ chèn khi kéo qua danh sách workout. */
  const renderDropZone = (insertBefore) => {
    const active = dnd.isDropTarget(insertBefore);
    return (
      <div
        key={`drop-${insertBefore}`}
        {...dnd.dropZoneProps(insertBefore)}
        aria-hidden="true"
        className={`flex items-center justify-center overflow-hidden rounded-xl border border-dashed transition-all duration-150 ${
          active
            ? "my-1 h-14 border-[#8b6cff] bg-[#8b6cff]/10 text-[11px] font-semibold text-[#c4b5fd]"
            : "h-0 border-transparent text-transparent"
        }`}
      >
        {active ? t("member.personal.dropHere") : null}
      </div>
    );
  };

  const handleCreate = async () => {
    if (submissionLock.current) return;
    setHasSubmitted(true);
    if (Object.keys(validationErrors).length > 0) {
      setErrorMessage("");
      toast.warning(t("member.personal.fillRequiredFields"));
      focusFirstInvalidField();
      return;
    }
    const name = workoutName.trim();

    submissionLock.current = true;
    setIsCreating(true);
    try {
      await createMyWorkout({
        title: name,
        description: note.trim(),
        level: workoutLevel,
        type: workoutType,
        isSharedWithCommunity: false,
        items: selected.map((exercise, orderIndex) => ({
          exerciseId: Number(exercise.id),
          orderIndex,
          sets: Number(exercise.sets),
          reps: exercise.countBy === "Reps" ? Number(exercise.reps) : null,
          duration: exercise.countBy === "Duration" ? Number(exercise.reps) : null,
          countBy: exercise.countBy === "Duration" ? "SECONDS" : "REPS",
          restSeconds: Number(exercise.restSec),
        })),
      });
    } catch (error) {
      // Trùng tên -> báo rõ để member đổi tên (server trả 409 khi tên trùng bài tập
      // hoặc trùng workout khác của chính member này).
      const message = isDuplicateNameError(error)
        ? getDuplicateNameMessage(error, {
          exercise: "member.personal.nameMatchesExercise",
          own: "member.personal.nameTaken",
        })
        : getApiErrorMessage(error, t("member.personal.couldNotSaveWorkout"));
      setErrorMessage(message);
      toast.error(message);
      if (isDuplicateNameError(error)) {
        setHasSubmitted(true);
        markFieldTouched("name");
      }
      return;
    } finally {
      submissionLock.current = false;
      setIsCreating(false);
    }

    setErrorMessage("");
    toast.success(t("member.personal.workoutCreated"));
    navigate("/library/workouts");
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-28 text-white">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">{t("member.personal.createWorkoutTitle")}</h1>
        <p className="mt-1 text-xs text-slate-400">{t("member.personal.createWorkoutSubtitle")}</p>
      </div>

      {/* Workout Details */}
      <div className="rounded-2xl border border-[#231b46] bg-[#120d29]/90 p-6 space-y-5">
        <p className="text-sm font-semibold text-white">{t("member.personal.workoutDetails")}</p>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs text-slate-400">{t("member.personal.workoutName")}</label>
            <span className="text-xs text-slate-500">{workoutName.length}/60</span>
          </div>
          <input
            id="workout-name"
            type="text" maxLength={60} value={workoutName}
            onChange={(e) => {
              setWorkoutName(e.target.value);
            }}
            onBlur={() => {
              markFieldTouched("name");
              setWorkoutName((value) => value.trim());
            }}
            placeholder={t("member.personal.workoutNamePlaceholder")}
            className={`w-full rounded-xl border ${showFieldError("name") && nameError ? "border-rose-500 focus:border-rose-500" : "border-[#231b46] focus:border-[#7c3aed]"} bg-[#0c0820] px-4 py-2.5 font-[inherit] text-xs text-white placeholder-slate-500 focus:outline-none transition-colors`}
          />
          {showFieldError("name") && nameError && <p className="text-rose-400 text-[11px] mt-1">{nameError}</p>}
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs text-slate-400">{t("member.personal.noteOptional")}</label>
            <span className="text-xs text-slate-500">{note.length}/200</span>
          </div>
          <textarea
            maxLength={200} rows={3} value={note}
            onChange={(e) => {
              setNote(e.target.value);
            }}
            onBlur={() => {
              markFieldTouched("description");
              setNote((value) => value.trim());
            }}
            placeholder={t("member.personal.notePlaceholder")}
            className="w-full resize-none rounded-xl border border-[#231b46] bg-[#0c0820] px-4 py-2.5 font-[inherit] text-xs text-white placeholder-slate-500 focus:border-[#7c3aed] focus:outline-none transition-colors"
          />
          {showFieldError("description") && descriptionError && <p className="text-rose-400 text-[11px] mt-1">{descriptionError}</p>}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="workout-level" className="mb-1.5 block text-xs text-slate-400">{t("member.personal.level")}</label>
            <select
              id="workout-level"
              value={workoutLevel}
              onChange={(event) => setWorkoutLevel(event.target.value)}
              className="w-full cursor-pointer rounded-xl border border-[#231b46] bg-[#0c0820] px-4 py-2.5 text-xs text-white focus:border-[#7c3aed] focus:outline-none transition-colors"
            >
              {activeLevels.map((level) => (
                <option key={level} value={level}>{getLevelLabel(level)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="workout-type" className="mb-1.5 block text-xs text-slate-400">{t("member.personal.type")}</label>
            <select
              id="workout-type"
              value={workoutType}
              onChange={(event) => setWorkoutType(event.target.value)}
              className="w-full cursor-pointer rounded-xl border border-[#231b46] bg-[#0c0820] px-4 py-2.5 text-xs text-white focus:border-[#7c3aed] focus:outline-none transition-colors"
            >
              <option value="HEALTH">{t("member.catalog.health")}</option>
              <option value="SKILL">{t("member.catalog.skills")}</option>
              <option value="FLEX">{t("contentManager.form.typeFlex")}</option>
            </select>
          </div>
        </div>
      </div>
      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-800/60 bg-rose-950/30 px-4 py-3 text-xs text-rose-300">
          {errorMessage}
        </p>
      )}

      {/* Two-column */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* LEFT: Accepted exercises */}
        <div className="rounded-2xl border border-[#231b46] bg-[#120d29]/90 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white">{t("member.personal.acceptedExercises")}</p>
            <span className="text-xs text-slate-400">{t("member.personal.availableCount", { count: availableExercises.length })}</span>
          </div>
          <div className="rounded-xl border border-[#231b46] bg-[#0d0922] p-3.5 text-xs text-slate-400 leading-relaxed">
            {t("member.personal.acceptedNotice")}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center">
                <SearchIcon />
              </span>
              <input
                type="text" placeholder={t("member.personal.searchByTitle")} value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setExercisePage(1);
                }}
                className="w-full rounded-xl border border-[#231b46] bg-[#0d0922] py-2.5 pl-9 pr-3 font-[inherit] text-xs text-slate-300 placeholder-slate-500 focus:border-[#7c3aed] focus:outline-none"
              />
            </div>
            <select
              value={levelFilter} onChange={(e) => {
                setLevelFilter(e.target.value);
                setExercisePage(1);
              }}
              className="rounded-xl border border-[#231b46] bg-[#0d0922] py-2.5 px-3 text-xs text-slate-300 focus:outline-none cursor-pointer"
            >
              <option value="">{t("member.personal.allLevels")}</option>
              {activeLevels.map((level) => (
                <option key={level} value={level}>{getLevelLabel(level)}</option>
              ))}
            </select>
            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setExercisePage(1);
              }}
              aria-label={t("member.personal.filterBySource")}
              className="rounded-xl border border-[#231b46] bg-[#0d0922] py-2.5 px-3 text-xs text-slate-300 focus:outline-none cursor-pointer"
            >
              <option value="">{t("member.personal.sourceAll")}</option>
              <option value="SYSTEM">{t("member.personal.sourceSystem")}</option>
              <option value="CUSTOM">{t("member.personal.sourcePersonal")}</option>
            </select>
          </div>
          <div className="space-y-2.5">
            {visibleExercises.map((ex) => (
                <div
                  key={ex.id}
                  {...dnd.availableItemProps(ex)}
                  title={t("member.personal.dragToAddHint")}
                  className="group flex cursor-grab items-center justify-between gap-3 rounded-xl border border-[#231b46] bg-[#0d0922] p-3.5 transition-colors hover:border-[#8b6cff]/70 active:cursor-grabbing"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="shrink-0 text-slate-500 transition-colors group-hover:text-[#a78bfa]" aria-hidden="true">
                      <GripIcon />
                    </span>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#181238]">
                      <DumbbellIcon />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-white">{ex.title}</span>
                        <LevelBadge level={ex.level} />
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{ex.muscles}</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => handleAdd(ex)}
                    className="shrink-0 rounded-xl border border-[#2b2257] bg-[#161133] px-4 py-1.5 text-xs font-medium text-slate-200 hover:bg-[#20174a] transition-colors">
                    {t("member.personal.addExercise")}
                  </button>
                </div>
            ))}
            {filteredExercises.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-500">{t("member.personal.noExercisesFound")}</p>
            )}
          </div>
          {filteredExercises.length > 0 && (
            <div className="flex flex-col gap-3 border-t border-[#231b46] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-center text-[11px] text-slate-400 sm:text-left">
                {t("member.personal.showingAccepted", { from: firstVisibleExercise, to: lastVisibleExercise, count: filteredExercises.length })}
              </p>
              <nav aria-label={t("member.personal.acceptedPagesAria")} className="flex items-center justify-center gap-1">
                <button
                  type="button"
                  onClick={() => setExercisePage((page) => Math.max(1, page - 1))}
                  disabled={exercisePage === 1}
                  aria-label={t("member.personal.previous")}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#2b2257] bg-[#0d0922] px-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-violet-500/60 hover:bg-[#181238] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M12.78 4.22a.75.75 0 010 1.06L8.06 10l4.72 4.72a.75.75 0 11-1.06 1.06l-5.25-5.25a.75.75 0 010-1.06l5.25-5.25a.75.75 0 011.06 0z" clipRule="evenodd" />
                  </svg>
                  <span className="hidden sm:inline">{t("member.personal.previous")}</span>
                </button>
                <div className="flex items-center gap-1">
                  {paginationItems.map((item) => typeof item === "number" ? (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setExercisePage(item)}
                      aria-current={item === exercisePage ? "page" : undefined}
                      aria-label={t("member.personal.pageAria", { page: item })}
                      className={`h-9 min-w-9 rounded-lg border px-2 text-xs font-semibold transition-colors ${
                        item === exercisePage
                          ? "border-violet-400 bg-[#643bf6] text-white shadow-sm shadow-violet-950/50"
                          : "border-transparent bg-transparent text-slate-400 hover:border-[#2b2257] hover:bg-[#161133] hover:text-white"
                      }`}
                    >
                      {item}
                    </button>
                  ) : (
                    <span key={item} aria-hidden="true" className="flex h-9 w-5 items-center justify-center text-xs text-slate-500">…</span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setExercisePage((page) => Math.min(exercisePageCount, page + 1))}
                  disabled={exercisePage === exercisePageCount}
                  aria-label={t("member.personal.next")}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#2b2257] bg-[#0d0922] px-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-violet-500/60 hover:bg-[#181238] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="hidden sm:inline">{t("member.personal.next")}</span>
                  <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M7.22 15.78a.75.75 0 010-1.06L11.94 10 7.22 5.28a.75.75 0 011.06-1.06l5.25 5.25a.75.75 0 010 1.06l-5.25 5.25a.75.75 0 01-1.06 0z" clipRule="evenodd" />
                  </svg>
                </button>
              </nav>
            </div>
          )}
        </div>

        {/* RIGHT: Workout exercises */}
        <div className="flex flex-col rounded-2xl border border-[#231b46] bg-[#120d29]/90 p-6 gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white">{t("member.personal.workoutExercises")}</p>
            <span className="text-xs text-slate-400">{t("member.personal.addedCount", { count: totalExercises })}</span>
          </div>

          {selected.length === 0 && (
            <div
              {...dnd.dropZoneProps(0)}
              className={`flex flex-col items-center justify-center py-14 text-center transition-colors ${
                dnd.isDropTarget(0)
                  ? "rounded-xl border border-dashed border-[#8b6cff] bg-[#8b6cff]/10"
                  : ""
              }`}
            >
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#181238]">
                <DumbbellIcon size="h-6 w-6" />
              </div>
              <p className="text-xs font-medium text-slate-400">{t("member.personal.noExercisesAdded")}</p>
              <p className="mt-1 text-[11px] text-slate-500">{t("member.personal.noExercisesAddedHint")}</p>
            </div>
          )}
          {hasSubmitted && exerciseErrors.list && (
            <p id="workout-exercises" tabIndex={-1} className="text-rose-400 text-[11px] mt-1">{exerciseErrors.list}</p>
          )}

          <div className="space-y-3">
            {selected.map((ex, idx) => (
              <Fragment key={ex.uniqueKey}>
              {renderDropZone(idx)}
              <div
                {...dnd.workoutItemDropProps(idx)}
                className={`rounded-xl border border-[#231b46] bg-[#0d0922] p-4 space-y-3 transition-all ${
                  dnd.isDraggingWorkoutIndex(idx) ? "opacity-40" : ""
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    {...dnd.workoutDragHandleProps(idx)}
                    className="shrink-0 cursor-grab text-slate-500 transition-colors hover:text-[#a78bfa] active:cursor-grabbing"
                    aria-hidden="true"
                    title={t("member.personal.dragToReorderHint")}
                  >
                    <GripIcon />
                  </span>
                  <div className="h-6 w-6 shrink-0 rounded-full bg-[#201748] flex items-center justify-center text-[11px] font-bold text-[#a855f7]">
                    {idx + 1}
                  </div>
                  <span className="flex-1 ml-1 text-xs font-semibold text-white truncate">{ex.title}</span>
                  <button type="button" onClick={() => moveUp(idx)} disabled={idx === 0}
                    aria-label={t("member.personal.moveUpAria")}
                    className="h-8 w-8 shrink-0 rounded-lg border border-[#2b2257] bg-[#181238] flex items-center justify-center text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
                    <ChevronUpIcon />
                  </button>
                  <button type="button" onClick={() => moveDown(idx)} disabled={idx === selected.length - 1}
                    aria-label={t("member.personal.moveDownAria")}
                    className="h-8 w-8 shrink-0 rounded-lg border border-[#2b2257] bg-[#1a113b] flex items-center justify-center text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
                    <ChevronDownIcon />
                  </button>
                  <button type="button" onClick={() => handleRemove(ex)}
                    aria-label={t("member.personal.removeExerciseAria")}
                    className="h-8 w-8 shrink-0 rounded-lg border border-rose-900/50 bg-rose-950/40 flex items-center justify-center text-rose-400 hover:bg-rose-900/60 transition-colors">
                    <XIcon />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div className="col-span-full">
                    <label className="block text-[10px] text-slate-400 mb-1" htmlFor={`workout-countby-${idx}`}>
                      {t("member.personal.countBy")}
                    </label>
                    {/* Bài được gán sẵn cách đếm theo `category` (REPS | HOLD) nhưng
                        member vẫn đổi được: có bài cùng một động tác có thể tập theo
                        số lần hoặc giữ theo giây. Đổi ở đây là đổi luôn nhãn của ô số lượng. */}
                    <select
                      id={`workout-countby-${idx}`}
                      value={ex.countBy}
                      onChange={(e) => updateField(idx, "countBy", e.target.value)}
                      className="w-full rounded-lg border border-[#231b46] bg-[#080518] p-2 text-center text-xs text-white focus:border-[#7c3aed] focus:outline-none"
                    >
                      <option value="Reps" className="bg-[#080518]">{t("member.personal.countByReps")}</option>
                      <option value="Duration" className="bg-[#080518]">{t("member.personal.countBySeconds")}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">{t("member.personal.sets")}</label>
                    <input id={`workout-sets-${idx}`} type="number" min="1" max="100" value={ex.sets}
                      onChange={(e) => updateField(idx, "sets", e.target.value)}
                      onBlur={() => markFieldTouched(`sets-${idx}`)}
                      className={`w-full rounded-lg border ${showFieldError(`sets-${idx}`) && exerciseErrors[`sets-${idx}`] ? "border-rose-500 focus:border-rose-500" : "border-[#231b46] focus:border-[#7c3aed]"} bg-[#080518] p-2 text-center text-xs text-white focus:outline-none`} />
                    {showFieldError(`sets-${idx}`) && exerciseErrors[`sets-${idx}`] && <p className="text-rose-400 text-[11px] mt-1">{exerciseErrors[`sets-${idx}`]}</p>}
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      {ex.countBy === "Reps" ? t("member.personal.reps") : t("member.personal.durationSeconds")}
                    </label>
                    <input id={`workout-reps-${idx}`} type="number" min="1" value={ex.reps}
                      onChange={(e) => updateField(idx, "reps", e.target.value)}
                      onBlur={() => markFieldTouched(`reps-${idx}`)}
                      className={`w-full rounded-lg border ${showFieldError(`reps-${idx}`) && exerciseErrors[`reps-${idx}`] ? "border-rose-500 focus:border-rose-500" : "border-[#231b46] focus:border-[#7c3aed]"} bg-[#080518] p-2 text-center text-xs text-white focus:outline-none`} />
                    {showFieldError(`reps-${idx}`) && exerciseErrors[`reps-${idx}`] && <p className="text-rose-400 text-[11px] mt-1">{exerciseErrors[`reps-${idx}`]}</p>}
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">{t("member.personal.restSec")}</label>
                    <input id={`workout-rest-${idx}`} type="number" min="10" max="180" step="5" value={ex.restSec}
                      onChange={(e) => {
                        updateField(idx, "restSec", e.target.value);
                      }}
                      onBlur={() => markFieldTouched(`rest-${idx}`)}
                      className={`w-full rounded-lg border ${showFieldError(`rest-${idx}`) && exerciseErrors[`rest-${idx}`] ? "border-rose-500 focus:border-rose-500" : "border-[#231b46] focus:border-[#7c3aed]"} bg-[#080518] p-2 text-center text-xs text-white focus:outline-none`} />
                    {showFieldError(`rest-${idx}`) && exerciseErrors[`rest-${idx}`] && <p className="text-rose-400 text-[11px] mt-1">{exerciseErrors[`rest-${idx}`]}</p>}
                  </div>
                </div>
              </div>
              </Fragment>
            ))}
            {renderDropZone(selected.length)}
          </div>

          {totalExercises > 0 && (
            <p className="pt-1 text-xs text-slate-400">
              {t("member.personal.totalsLine", {
                count: totalExercises,
                exerciseNoun: t("member.personal.exerciseNoun", { count: totalExercises }),
                sets: totalSets,
                setNoun: t("member.personal.setNoun", { count: totalSets }),
                minutes: estimatedMin,
              })}
            </p>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-[#1c163a] pt-6">
        <span className="text-xs text-slate-400">
          {t("member.personal.exercisesInThisWorkout", {
            count: totalExercises,
            noun: t("member.personal.exerciseNoun", { count: totalExercises }),
          })}
        </span>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setConfirmCancel(true)}
            className="rounded-xl border border-[#2b2257] bg-[#141030] px-6 py-2.5 text-xs font-semibold text-slate-300 hover:bg-[#1f1847] transition-colors">
            {t("member.personal.cancel")}
          </button>
          <button type="button" onClick={handleCreate} disabled={!isDirty || isCreating || Object.keys(validationErrors).length > 0}
            className="rounded-xl bg-[#643bf6] px-7 py-2.5 text-xs font-semibold text-white shadow-md hover:bg-[#522cd9] active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
            {isCreating && <span className="mr-2 inline-block h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent align-[-2px] animate-spin" />}
            {isCreating ? t("member.personal.creating") : t("member.personal.createWorkout")}
          </button>
        </div>
      </div>
      {confirmationModal}
      <ConfirmDialog
        open={confirmCancel}
        title={t("member.personal.discardWorkoutTitle")}
        message={t("member.personal.discardWorkoutMessage")}
        confirmLabel={t("member.personal.discard")}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => navigate(-1)}
      />
    </div>
  );
}
