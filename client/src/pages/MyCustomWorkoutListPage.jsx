import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { useTranslation } from "react-i18next";
import LibraryDetailPlaceholder from "./LibraryDetailPlaceholder";
import { deleteMyWorkout, getMyWorkout, getMyWorkouts } from "../api/library";
import { FAVORITE_ITEM_TYPES } from "../api/favorites";
import FavoriteButton from "../components/favorites/FavoriteButton";
import BackButton from "../components/common/BackButton";
import useUndoDelete from "../hooks/useUndoDelete";
import { useListFilters, usePageParam1, useReturnTo } from "../hooks/usePageParam";
import GoToPageInput from "../components/GoToPageInput";
import { getLevelBadgeStyle } from "../utils/levelBadge";
import { getLevelLabel } from "../utils/levelLabel";
import { localizeSeed } from "../utils/seedText";
import { startLibraryWorkout } from "../utils/libraryWorkout";
import { useSystemLevels } from "../useSystemLevels";
import {
  EQUIPMENT_CODES,
  EQUIPMENT_FALLBACK_LABELS,
  EQUIPMENT_LABEL_KEYS,
} from "../utils/equipment";
import {
  EQUIPMENT_FILTER_ALL,
  EQUIPMENT_FILTER_NONE,
} from "../components/common/EquipmentFilter";

/**
 * Bộ lọc dụng cụ của workout: có dụng cụ / không dụng cụ / từng loại dụng cụ.
 *
 * <p>Gửi lên server (`equipment`) vì dụng cụ của workout suy ra từ các bài tập
 * bên trong — server mới lọc + phân trang đúng.</p>
 */
const EQUIPMENT_OPTIONS = [
  { value: EQUIPMENT_FILTER_ALL, labelKey: "common.equipment.all" },
  { value: EQUIPMENT_FILTER_NONE, labelKey: "common.equipment.none" },
  ...EQUIPMENT_CODES.filter((code) => code !== "BODYWEIGHT_ONLY").map((code) => ({
    value: code,
    labelKey: EQUIPMENT_LABEL_KEYS[code],
  })),
];

const STORAGE_KEY = "my_custom_workouts";
const INITIALIZED_KEY = `${STORAGE_KEY}_initialized`;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

const SAMPLE_WORKOUTS = [
  {
    id: "sample-upper-body-push",
    title: "Upper body push day",
    level: "Intermediate",
    description: "Shoulder and tricep focus, finishing with a core hold.",
    createdLabel: "Created 2 days ago",
    savesCount: 42,
    exercisesCount: 3,
    setsCount: 9,
    duration: "About 9 min",
    isShared: true,
    createdAt: new Date(Date.now() - 2 * DAY_IN_MS).toISOString(),
  },
  {
    id: "sample-morning-mobility",
    title: "Morning mobility",
    level: "Beginner",
    description: "Gentle warm-up for wrists, shoulders and hips.",
    createdLabel: "Created 5 days ago",
    savesCount: 0,
    exercisesCount: 4,
    setsCount: 8,
    duration: "About 10 min",
    isShared: false,
    createdAt: new Date(Date.now() - 5 * DAY_IN_MS).toISOString(),
  },
  {
    id: "sample-handstand-practice",
    title: "Handstand practice",
    level: "Advanced",
    description: "Wall holds and shoulder taps to build balance.",
    createdLabel: "Created 1 week ago",
    savesCount: 12,
    exercisesCount: 3,
    setsCount: 10,
    duration: "About 18 min",
    isShared: true,
    createdAt: new Date(Date.now() - 7 * DAY_IN_MS).toISOString(),
  },
  {
    id: "sample-leg-day",
    title: "Leg day, no equipment",
    level: "Intermediate",
    description: "Squat variations and lunges for a full leg session.",
    createdLabel: "Created 3 weeks ago",
    savesCount: 0,
    exercisesCount: 4,
    setsCount: 12,
    duration: "About 20 min",
    isShared: false,
    createdAt: new Date(Date.now() - 21 * DAY_IN_MS).toISOString(),
  },
];

function SearchIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-slate-500" aria-hidden="true">
      <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
    </svg>
  );
}

function DumbbellIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
      <path d="M6 7v10" />
      <path d="M18 7v10" />
      <path d="M3 10v4" />
      <path d="M21 10v4" />
      <line x1="3" y1="12" x2="21" y2="12" />
    </svg>
  );
}

function LevelBadge({ level }) {
  // Level do Content Manager cấu hình động: chưa gán level thì hiện "—" thay vì
  // hard-code một tên level mặc định.
  const displayLevel = level || "";
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold capitalize ${displayLevel ? getLevelBadgeStyle(displayLevel) : "bg-slate-500/10 text-slate-400"}`}>
      {displayLevel ? getLevelLabel(displayLevel) : "—"}
    </span>
  );
}

function FilterDropdown({ value, onChange, options, label }) {
  const { t } = useTranslation();
  const labelFor = (option) => {
    // Bộ lọc dụng cụ dùng key i18n riêng (nhãn mã dụng cụ).
    if (option.labelKey) {
      const translated = t(option.labelKey, { defaultValue: "" });
      return translated || EQUIPMENT_FALLBACK_LABELS[option.value] || option.value;
    }
    if (option.label === "All levels") return t("member.catalog.allLevels");
    if (option.label === "Any length") return t("member.catalog.anyLength");
    if (option.label === "Under 10 min") return t("member.catalog.under10");
    if (option.label === "10–15 min") return t("member.catalog.between10and15");
    if (option.label === "Over 15 min") return t("member.catalog.over15");
    if (option.label === "Newest") return t("member.catalog.sortNewest");
    if (option.label === "Oldest") return t("member.catalog.sortOldest");
    if (option.label === "Most saved") return t("member.catalog.sortMostSaved");
    // Level do Content Manager đặt tên động -> `getLevelLabel` tra bản dịch, level lạ
    // hiển thị đúng tên gốc.
    return getLevelLabel(option.label);
  };
  return (
    <select
      aria-label={label}
      title={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      // `shrink-0` + `min-w` để dropdown giữ đủ chỗ cho nhãn dài nhất: trước đây
      // cột `auto` vẫn co lại nên chữ trong select bị cắt cụt.
      className="min-w-[9.5rem] shrink-0 rounded-xl border border-[#231b46] bg-[#120d29] px-4 py-3 text-xs text-slate-300 focus:border-[#643bf6] focus:outline-none"
    >
      {options.map((option) => (
        <option key={option.value} value={option.value} className="bg-[#120d29]">
          {labelFor(option)}
        </option>
      ))}
    </select>
  );
}

function getMinutes(duration) {
  return Number(String(duration).match(/\d+/)?.[0] || 0);
}

function loadWorkouts() {
  const raw = localStorage.getItem(STORAGE_KEY);
  const saved = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(saved)) {
    throw new Error("Saved workouts are not in the expected format.");
  }
  if (localStorage.getItem(INITIALIZED_KEY) === "true") return saved;

  const legacyRaw = localStorage.getItem("custom_workouts");
  const legacyWorkouts = legacyRaw ? JSON.parse(legacyRaw) : [];
  if (!Array.isArray(legacyWorkouts)) {
    throw new Error("Previously saved workouts are not in the expected format.");
  }
  const legacyPersonalWorkouts = legacyWorkouts
    .filter((workout) => String(workout.id).startsWith("personal-"))
    .map((workout) => ({
      ...workout,
      createdLabel: workout.createdLabel || `Created ${workout.postedTime || "recently"}`,
      isShared: false,
      createdAt: workout.createdAt || new Date().toISOString(),
    }));
  const existingWorkouts = [...saved, ...legacyPersonalWorkouts];
  const savedIds = new Set(existingWorkouts.map((workout) => workout.id));
  const initialWorkouts = [
    ...SAMPLE_WORKOUTS.filter((workout) => !savedIds.has(workout.id)),
    ...existingWorkouts,
  ];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initialWorkouts));
  localStorage.setItem(INITIALIZED_KEY, "true");
  return initialWorkouts;
}

export default function MyCustomWorkoutListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { requestDelete, confirmationModal } = useUndoDelete();
  const [searchParams] = useSearchParams();
  // Level do Content Manager cấu hình động nên danh sách lọc lấy từ hệ thống.
  const { levels: levelNames } = useSystemLevels();
  const [workouts, setWorkouts] = useState([]);
  // Bộ lọc nằm trong URL để quay lại từ màn sửa/chi tiết không bị mất.
  const { filters, setFilter } = useListFilters({
    q: "",
    level: "all",
    length: "all",
    sort: "newest",
    equipment: EQUIPMENT_FILTER_ALL,
  });
  const query = filters.q;
  const level = filters.level;
  const length = filters.length;
  const sort = filters.sort;
  const equipment = filters.equipment;
  const [errorMessage, setErrorMessage] = useState("");
  const [startingWorkoutId, setStartingWorkoutId] = useState(null);
  // Trang nằm trong URL (`?page=`) để quay lại từ màn sửa vẫn đúng trang.
  const [currentPage, setCurrentPage] = usePageParam1();
  const returnTo = useReturnTo();
  const pageSize = 5;

  useEffect(() => {
    let active = true;
    const equipmentParam = equipment === EQUIPMENT_FILTER_ALL ? undefined : equipment;
    const loadWorkouts = async () => {
      const firstPage = await getMyWorkouts({ page: 0, size: 5, equipment: equipmentParam });
      const remainingPages = await Promise.all(
        Array.from({ length: Math.max(0, firstPage.totalPages - 1) }, (_, index) =>
          getMyWorkouts({ page: index + 1, size: 5, equipment: equipmentParam }),
        ),
      );
      if (active) {
        setWorkouts([firstPage, ...remainingPages].flatMap((response) => response.content || []));
      }
    };
    loadWorkouts()
      .catch((error) => {
        if (active) setErrorMessage(error.response?.data?.message || t("member.catalog.loadWorkoutsFailed"));
      });
    return () => {
      active = false;
    };
  }, [equipment]);

  const filteredWorkouts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = workouts.filter((workout) => {
      const minutes = getMinutes(workout.duration);
      const matchesName = workout.title.toLowerCase().includes(needle);
      const matchesLevel = level === "all" || workout.level === level;
      const matchesLength =
        length === "all" ||
        (length === "short" && minutes < 10) ||
        (length === "medium" && minutes >= 10 && minutes <= 15) ||
        (length === "long" && minutes > 15);
      return matchesName && matchesLevel && matchesLength;
    });

    if (sort === "oldest") {
      return [...filtered].sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    }
    if (sort === "newest") {
      return [...filtered].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }
    if (sort === "saved") return [...filtered].sort((a, b) => b.savesCount - a.savesCount);
    return filtered;
  }, [workouts, query, level, length, sort]);
  const totalPages = Math.ceil(filteredWorkouts.length / pageSize);
  const visibleWorkouts = filteredWorkouts.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, Math.max(totalPages, 1)));
  }, [totalPages]);

  const handleDelete = (workout) => {
    const itemIndex = workouts.findIndex((item) => String(item.id) === String(workout.id));
    requestDelete({
      onOptimisticDelete: () => {
        setWorkouts((current) => current.filter((item) => String(item.id) !== String(workout.id)));
      },
      onUndo: () => {
        setWorkouts((current) => {
          if (current.some((item) => String(item.id) === String(workout.id))) return current;
          const restored = [...current];
          restored.splice(Math.max(0, Math.min(itemIndex, restored.length)), 0, workout);
          return restored;
        });
      },
      onDelete: async () => {
        await deleteMyWorkout(workout.id);
        setErrorMessage("");
      },
      successMessage: t("member.catalog.deletedSuccessfully"),
    });
  };

  /**
   * Bấm "Start" trên 1 workout của tôi -> tải chi tiết workout rồi mở buổi tập
   * với AI Pose Tracking, giống luồng kế hoạch ngày.
   */
  const handleStartWorkout = async (workout) => {
    setStartingWorkoutId(workout.id);
    try {
      const detail = await getMyWorkout(workout.id);
      const started = startLibraryWorkout(navigate, detail.exercises || []);
      if (!started) {
        setErrorMessage(t("member.catalog.couldNotStart"));
      }
    } catch (error) {
      setErrorMessage(error.response?.data?.message || t("member.catalog.loadFailed"));
    } finally {
      setStartingWorkoutId(null);
    }
  };

  if (searchParams.get("source") === "system") {
    return <LibraryDetailPlaceholder title={t("member.library.placeholder.workoutType")} type="workouts" />;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-12 text-white">
      <BackButton to="/library">{t("member.catalog.backToLibrary")}</BackButton>
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("member.catalog.myWorkoutTitle")}</h1>
          <p className="mt-1 text-xs text-slate-400">
            {t("member.catalog.myWorkoutSubtitle")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/library/workouts/new")}
          className="shrink-0 rounded-xl border border-[#8065ff] bg-[#643bf6] px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-purple-950/40 transition-colors hover:bg-[#7554ff]"
        >
          {t("member.catalog.createWorkout")}
        </button>
      </header>

      {/* Mot hang tren desktop: search + 4 bo loc. Grid phai khai bao du 5 cot,
          neu thieu thi bo loc cuoi (dung cu) bi day xuong dong thu 2.
          Dung `overflow-x-auto` de man hep vẫn không làm vỡ layout. */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-nowrap sm:items-center sm:overflow-x-auto">
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center">
            <SearchIcon />
          </span>
          <input
            type="search"
            aria-label={t("member.catalog.searchByWorkoutName")}
            placeholder={t("member.catalog.searchByWorkoutName")}
            value={query}
            onChange={(event) => setFilter("q", event.target.value)}
            className="w-full rounded-xl border border-[#231b46] bg-[#120d29] py-3 pl-10 pr-3 text-xs text-slate-300 placeholder-slate-500 focus:border-[#643bf6] focus:outline-none"
          />
        </div>
        <FilterDropdown
          label={t("member.catalog.filterByLevel")}
          value={level}
          onChange={(value) => setFilter("level", value)}
          options={[
            { value: "all", label: "All levels" },
            ...levelNames.map((name) => ({ value: name, label: name })),
          ]}
        />
        <FilterDropdown
          label={t("member.catalog.filterByLength")}
          value={length}
          onChange={(value) => setFilter("length", value)}
          options={[
            { value: "all", label: "Any length" },
            { value: "short", label: "Under 10 min" },
            { value: "medium", label: "10–15 min" },
            { value: "long", label: "Over 15 min" },
          ]}
        />
        <FilterDropdown
          label={t("member.catalog.sortWorkouts")}
          value={sort}
          onChange={(value) => setFilter("sort", value)}
          options={[
            { value: "newest", label: "Newest" },
            { value: "oldest", label: "Oldest" },
            { value: "saved", label: "Most saved" },
          ]}
        />
        <FilterDropdown
          label={t("common.equipment.filterLabel")}
          value={equipment}
          onChange={(value) => setFilter("equipment", value)}
          options={EQUIPMENT_OPTIONS}
        />
      </div>

      <p className="text-xs text-slate-400" aria-live="polite">
        {t("member.catalog.totalWorkouts", { count: filteredWorkouts.length })}
      </p>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-800/60 bg-rose-950/30 px-4 py-3 text-xs text-rose-300">
          {errorMessage}
        </p>
      )}

      <div className="space-y-3">
        {visibleWorkouts.map((workout) => (
          <article
            key={workout.id}
            className="flex flex-col gap-4 rounded-2xl border border-[#33285f] bg-[#15102e] p-5 shadow-sm transition-colors hover:border-[#6046a6] sm:flex-row sm:items-center"
          >
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#493b79] bg-[#261b50] text-[#b49aff]">
                <DumbbellIcon />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white">{localizeSeed(workout.title)}</h2>
                  <LevelBadge level={workout.level} />
                </div>
                <p className="mt-1 text-[13px] text-slate-300">{localizeSeed(workout.description)}</p>
                <div className="mt-1 text-xs text-slate-300">
                  {workout.createdLabel ? localizeSeed(workout.createdLabel) : t("member.catalog.createdJustNow")}
                  {workout.savesCount > 0 && ` · ${t("member.catalog.savedCount", { count: workout.savesCount })}`}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[t("member.catalog.totalExercises", { count: workout.exercisesCount }), t("member.catalog.totalSets", { count: workout.setsCount }), localizeSeed(workout.duration)].map((pill) => (
                    <span key={pill} className="rounded-full border border-[#493b79] bg-[#0d0922] px-3 py-1 text-[11px] font-medium text-slate-200">
                      {pill}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-row-reverse items-center justify-between gap-3 sm:h-20 sm:flex-col sm:items-end sm:justify-between">
              <span
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                  workout.isShared
                    ? "border-emerald-600/80 bg-emerald-950/70 text-emerald-200"
                    : "border-[#59477f] bg-[#211844] text-violet-200"
                }`}
              >
                {workout.isShared ? t("member.catalog.sharedWithCommunity") : t("member.catalog.private")}
              </span>
              <div className="flex gap-2">
                <FavoriteButton
                  itemType={FAVORITE_ITEM_TYPES.MEMBER_WORKOUT}
                  itemId={workout.id}
                  label={workout.title}
                />
                <button
                  type="button"
                  onClick={() => handleDelete(workout)}
                  className="rounded-lg border border-rose-700/80 bg-rose-950/50 px-4 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-900/70"
                >
                  {t("member.catalog.delete")}
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/library/workouts/${workout.id}/edit`, { state: { returnTo } })}
                  className="rounded-lg border border-[#8065ff] bg-[#643bf6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7554ff]"
                >
                  {t("member.catalog.edit")}
                </button>
                <button
                  type="button"
                  onClick={() => handleStartWorkout(workout)}
                  disabled={startingWorkoutId === workout.id}
                  className="rounded-lg border border-emerald-600/80 bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {startingWorkoutId === workout.id ? t("member.catalog.starting") : t("member.catalog.start")}
                </button>
              </div>
            </div>
          </article>
        ))}
        {filteredWorkouts.length === 0 && (
          <p className="rounded-2xl border border-[#231b46] bg-[#120d29]/90 py-12 text-center text-xs text-slate-400">
            {t("member.catalog.noWorkoutsMatch")}
          </p>
        )}
      </div>
      {confirmationModal}
      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between border-t border-[#1f193f] pt-4">
          <p className="text-xs text-slate-400">
            {t("member.catalog.showingRows", { from: ((currentPage - 1) * pageSize) + 1, to: Math.min(currentPage * pageSize, filteredWorkouts.length), count: filteredWorkouts.length, unit: t("member.catalog.workouts") })}
          </p>
          <div className="flex items-center gap-2">
            <GoToPageInput page={currentPage} totalPages={totalPages} onJump={setCurrentPage} />
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={currentPage <= 1}
              className="rounded-md border border-[#22184c] bg-[#130d2e] px-3 py-1.5 text-xs font-medium text-[#8a82af] transition-all hover:border-[#382672] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t("member.catalog.previous")}
            </button>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                className={`h-8 min-w-8 rounded-md px-2 text-xs transition-all ${
                  page === currentPage
                    ? "bg-[#6340f1] font-bold text-white shadow-sm"
                    : "border border-[#22184c] bg-[#130d2e] text-[#8a82af] hover:border-[#382672] hover:text-white"
                }`}
                aria-current={page === currentPage ? "page" : undefined}
              >
                {page}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              disabled={currentPage >= totalPages}
              className="rounded-md border border-[#22184c] bg-[#130d2e] px-3 py-1.5 text-xs font-medium text-[#8a82af] transition-all hover:border-[#382672] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t("member.catalog.next")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
