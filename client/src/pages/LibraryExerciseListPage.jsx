import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSearchParams, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { getExercises, getMuscleGroups, getExerciseCounts } from "../api/library";
import { FAVORITE_ITEM_TYPES } from "../api/favorites";
import FavoriteButton from "../components/favorites/FavoriteButton";
import BackButton from "../components/common/BackButton";
import { getLevelBadgeStyle } from "../utils/levelBadge";
import { getLevelLabel } from "../utils/levelLabel";
import { contentText, muscleGroupLabel } from "../utils/exerciseLabels";
import { localizeSeed } from "../utils/seedText";
import { isGuestSession, loginPath } from "../utils/authState";
import { useSystemLevels } from "../useSystemLevels";
import { useListFilters, usePageParam1, useReturnTo } from "../hooks/usePageParam";
import GoToPageInput from "../components/GoToPageInput";
import LockStatusFilter, { LOCK_STATUS_ALL, normaliseLockStatus } from "../components/common/LockStatusFilter";
import EquipmentFilter, { EQUIPMENT_FILTER_ALL } from "../components/common/EquipmentFilter";
import CategoryFilter, {
  CATEGORY_FILTER_ALL,
  normaliseCategoryFilter,
} from "../components/common/CategoryFilter";
import {
  EQUIPMENT_FALLBACK_LABELS,
  EQUIPMENT_LABEL_KEYS,
  normaliseEquipment,
  normaliseEquipmentFilter,
} from "../utils/equipment";
import "./ExerciseListPage.css";

// SVG Icons matching Figma design
function HeartIcon({ className = "h-3.5 w-3.5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  );
}

function StarIcon({ className = "h-3.5 w-3.5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function SearchIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function ChevronDownIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function ChevronLeftIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M12.79 5.23a.75.75 0 01-.02 1.06L8.832 10l3.938 3.71a.75.75 0 11-1.04 1.08l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 011.06.02z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function ChevronRightIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
        clipRule="evenodd"
      />
    </svg>
  );
}

// Icon quả tạ thanh ngang (Horizontal barbell)
function DumbbellIcon({ className = "h-6 w-6 text-[#9d7aff]" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 7v10" />
      <path d="M18 7v10" />
      <path d="M3 10v4" />
      <path d="M21 10v4" />
      <line x1="3" y1="12" x2="21" y2="12" />
    </svg>
  );
}

// Icon Radio button chuẩn Mockup
function RadioIcon({ checked }) {
  if (checked) {
    return (
      <div className="w-3.5 h-3.5 rounded-full border-2 border-[#a855f7] flex items-center justify-center flex-shrink-0">
        <div className="w-1.5 h-1.5 rounded-full bg-[#c084fc]" />
      </div>
    );
  }
  return (
    <div className="w-3.5 h-3.5 rounded-full border-[1.5px] border-[#75699c] flex-shrink-0" />
  );
}

// Danh mục nhóm cơ lấy từ catalog `muscle_groups` của Library (getMuscleGroups).
// Danh sách dưới đây chỉ là fallback khi API chưa trả về để bộ lọc không bị trống.
const FALLBACK_MUSCLE_GROUPS = [
  "Full body",
  "Chest",
  "Back",
  "Arms",
  "Shoulders",
  "Glutes",
  "Core",
  "Legs",
];

// Level của hệ thống lấy động từ `fitness_levels` (xem `useSystemLevels`) nên danh sách
// filter dưới đây không hard-code Beginner / Intermediate / Advanced.
const ALL_LEVELS = "All levels";

// Dữ liệu mẫu chuẩn 100% Mockup Figma cho Tab Health (6 bài)
export const HEALTH_FALLBACK_EXERCISES = [
  { id: 101, name: "Jumping jacks", muscleGroup: "Full body", sets: 3, repsOrDuration: "30 sec", level: "Beginner", details: "Full body • 3 sets • 30 sec", description: "Classic rhythmic cardiovascular warm-up drill activating the entire kinetic chain." },
  { id: 102, name: "Mountain climbers", muscleGroup: "Core", sets: 3, repsOrDuration: "30 sec", level: "Intermediate", details: "Core, cardio • 3 sets • 30 sec", description: "Dynamic quadruped sprint drill challenging anti-extension core stability and hip flexors." },
  { id: 103, name: "Burpees", muscleGroup: "Full body", sets: 3, repsOrDuration: "10 reps", level: "Advanced", details: "Full body • 3 sets • 10 reps", description: "Full-body metabolic conditioning exercise combining a squat, plank, push-up, and explosive vertical jump." },
  { id: 104, name: "Push-up", muscleGroup: "Chest", sets: 3, repsOrDuration: "8–12 reps", level: "Beginner", details: "Chest, triceps • 3 sets • 8–12 reps", description: "Fundamental horizontal pushing exercise strengthening pectorals, anterior deltoids, and triceps." },
  { id: 105, name: "Pull-up", muscleGroup: "Back", sets: 3, repsOrDuration: "5–8 reps", level: "Intermediate", details: "Back, biceps • 3 sets • 5–8 reps", description: "King of upper body vertical pulling drills engaging latissimus dorsi, rhomboids, and biceps." },
  { id: 106, name: "Pistol squat", muscleGroup: "Legs", sets: 3, repsOrDuration: "5 reps", level: "Advanced", details: "Legs, glutes • 3 sets • 5 reps", description: "Single-leg deep squat requiring maximum ankle dorsiflexion, balance, and quad power." },
];

// Dữ liệu mẫu chuẩn 100% Mockup Figma cho Tab Skills (6 bài)
export const SKILL_FALLBACK_EXERCISES = [
  { id: 201, name: "Wall handstand hold", muscleGroup: "Arms", sets: 4, repsOrDuration: "30 sec", level: "Beginner", details: "Shoulders, core • 4 sets • 30 sec • Handstand", description: "Balance drill on hands demanding wrist mobility, shoulder flexion, and overhead stability." },
  { id: 202, name: "Handstand push-up", muscleGroup: "Arms", sets: 3, repsOrDuration: "5 reps", level: "Advanced", details: "Shoulders, triceps • 3 sets • 5 reps • Handstand", description: "Elite vertical pressing calisthenic skill lifting 100% of body mass overhead." },
  { id: 203, name: "Explosive pull-up", muscleGroup: "Back", sets: 4, repsOrDuration: "5 reps", level: "Intermediate", details: "Back, arms • 4 sets • 5 reps • Muscle-up", description: "Explosive pulling variation building the height and power required for muscle-up transitions." },
  { id: 204, name: "Straight bar dip", muscleGroup: "Chest", sets: 3, repsOrDuration: "8 reps", level: "Intermediate", details: "Chest, triceps • 3 sets • 8 reps • Muscle-up", description: "Bar dip drill developing pressing strength above the bar for the final phase of a muscle-up." },
  { id: 205, name: "Tuck front lever", muscleGroup: "Back", sets: 4, repsOrDuration: "10 sec", level: "Intermediate", details: "Back, core • 4 sets • 10 sec • Front lever", description: "Horizontal straight-arm isometric pull engaging extreme latissimus activation." },
  { id: 206, name: "Advanced tuck front lever", muscleGroup: "Back", sets: 4, repsOrDuration: "8 sec", level: "Advanced", details: "Back, core • 4 sets • 8 sec • Front lever", description: "Progressive straight-arm static hold extending knees further from the chest." },
];

// SUB-COMPONENT 1: ExerciseCard (Dùng chung 1:1 cho cả Health và Skills)
function ExerciseCard({ item, onClick }) {
  const { t } = useTranslation();
  // Level do Content Manager cấu hình động: bài chưa gán level thì hiện "—"
  // thay vì hard-code một tên level mặc định.
  const level = item.level || item.difficultyLevel || "";
  // Bài trong danh sách này đều thuộc hệ thống (Content Manager quản lý).
  const favoriteType = FAVORITE_ITEM_TYPES.SYSTEM_EXERCISE;
  // API trả MÃ dụng cụ (BODYWEIGHT_ONLY, PULL_UP_BAR...) chứ không phải nhãn hiển thị,
  // nên phải dịch qua key i18n dùng chung với hồ sơ member; in thẳng mã ra thì
  // card hiện "BODYWEIGHT_ONLY" thay vì "Chỉ trọng lượng cơ thể".
  const equipmentCode = normaliseEquipment(item.equipment);
  const equipmentLabel = (() => {
    const key = EQUIPMENT_LABEL_KEYS[equipmentCode];
    const translated = key ? t(key, { defaultValue: "" }) : "";
    return translated || EQUIPMENT_FALLBACK_LABELS[equipmentCode] || equipmentCode;
  })();

  // Luôn dựng subtitle từ các trường rời (nhóm cơ / số hiệp / rep / dụng cụ)
  // chứ không dùng chuỗi `details` tiếng Anh do server ghép sẵn, để nút EN/VI
  // đổi ngôn ngữ tức thì ở mọi thẻ danh sách.
  const detailText = [
    muscleGroupLabel(item.muscleGroup || "Full body"),
    item.sets != null ? t("member.catalog.totalSets", { count: item.sets }) : null,
    localizeSeed(item.repsOrDuration),
    equipmentLabel,
  ].filter(Boolean).join(" • ");

  return (
    <div
      className="exercise-row-card group flex items-center justify-between rounded-xl border border-[#22184c] bg-[#130d2e] hover:border-[#382672] py-2 px-3 cursor-pointer transition-all"
      onClick={() => onClick(item)}
    >
      {/* Cụm bên trái: Icon quả tạ trong khung phình to (h-10 w-10, icon h-6 w-6 text-[#9d7aff]) */}
      <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-3">
        <div className="h-9 w-9 rounded-lg bg-[#201748] flex items-center justify-center flex-shrink-0">
          <DumbbellIcon className="h-7 w-7 text-[#9d7aff]" />
        </div>
        <div className="flex flex-col min-w-0">
          <h3 className="text-xs font-semibold text-white truncate group-hover:text-purple-300 transition-colors">
            {contentText(item.name, item.nameVi)}
          </h3>
          <p className="text-[10px] text-slate-400 truncate mt-0.5">
            {detailText}
          </p>
        </div>
      </div>

      {/* Cụm bên phải: Badge cấp độ + nút đánh dấu sao */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <FavoriteButton
          itemType={favoriteType}
          itemId={item.id}
          label={item.name}
          className="shrink-0"
        />
        {/* Bài chưa mở khoá trong Exercise Tree -> báo trước cho member. */}
        {item.locked && (
          <span
            title={t("member.catalog.exerciseLockedBadge")}
            className="rounded-full border border-amber-700/70 bg-amber-950/40 px-2.5 py-1 text-[10px] font-semibold text-amber-300"
          >
            {t("member.catalog.exerciseLockedBadge")}
          </span>
        )}
        <span
          className={`min-w-[96px] text-center px-4 py-1.5 rounded-full text-xs font-bold tracking-wide capitalize ${level ? getLevelBadgeStyle(level) : "bg-slate-500/10 text-slate-400"}`}
        >
          {level ? getLevelLabel(level) : "—"}
        </span>
      </div>
    </div>
  );
}

// SUB-COMPONENT 2: FilterSidebar (Box bộ lọc bên trái dùng chung)
function FilterSidebar({
  muscleGroups,
  selectedMuscles,
  onToggleMuscle,
  isAllActive,
  getMuscleCount,
}) {
  const { t } = useTranslation();
  // Mobile (<=768px): sidebar dạng cột đứng chiếm nhiều chiều cao, nên thu
  // thành dropdown đóng/mở; desktop giữ nguyên sidebar. Logic lọc, số đếm
  // và URL ?muscle= dùng chung cho cả hai.
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onPointerDown = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setMobileOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown, { passive: true });
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  const selectedLabel = isAllActive
    ? t("member.catalog.all")
    : selectedMuscles.length === 1
      ? localizeSeed(selectedMuscles[0])
      : `${selectedMuscles.length}`;

  const renderOptions = () => ["All", ...muscleGroups].map((mg) => {
    const active = mg === "All" ? isAllActive : !isAllActive && selectedMuscles.includes(mg);
    const count = getMuscleCount(mg);

    return (
      <button
        key={mg}
        type="button"
        onClick={() => onToggleMuscle(mg)}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all ${
          active
            ? "bg-[#3b2d68] text-white font-medium border border-[#6351a4]"
            : "bg-transparent text-slate-400 hover:bg-[#1f1a3a] hover:text-white"
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <RadioIcon checked={active} />
          <span className="text-xs truncate">{mg === "All" ? t("member.catalog.all") : localizeSeed(mg)}</span>
        </span>

        <span
          className={`text-[11px] ml-2 flex-shrink-0 opacity-60 ${active ? "font-semibold" : ""}`}
        >
          {count}
        </span>
      </button>
    );
  });

  return (
    <>
      {/* Mobile: nút dropdown "Nhóm cơ", bấm mới mở panel lựa chọn. */}
      <div ref={dropdownRef} className="relative w-full md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-expanded={mobileOpen}
          aria-haspopup="true"
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#22184c] bg-[#130d2e] px-4 py-3 text-left"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="text-xs font-bold tracking-wider text-[#8a82af] uppercase">
              {t("member.catalog.muscleGroup")}
            </span>
            <span className="truncate rounded-full bg-[#3b2d68] px-2 py-0.5 text-xs font-medium text-white">
              {selectedLabel}
            </span>
          </span>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className={`shrink-0 text-[#8a82af] transition-transform ${mobileOpen ? "rotate-180" : ""}`}
          >
            <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {mobileOpen && (
          <div className="absolute inset-x-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-[#22184c] bg-[#130d2e] p-2 shadow-2xl">
            <div className="flex flex-col gap-1">{renderOptions()}</div>
          </div>
        )}
      </div>

      {/* Desktop: giữ nguyên sidebar. */}
      <aside className="hidden md:block w-48 flex-shrink-0 rounded-2xl border border-[#22184c] bg-[#130d2e] p-3">
        <h2 className="text-[10.5px] font-bold tracking-wider text-[#8a82af] uppercase mb-2 px-1">
          {t("member.catalog.muscleGroup")}
        </h2>

        <div className="flex flex-col gap-1">{renderOptions()}</div>
      </aside>
    </>
  );
}

// SUB-COMPONENT 3: SearchFilterBar (Hàng search & dropdown level dùng chung)
function SearchFilterBar({
  searchInput,
  onSearchChange,
  selectedLevel,
  onLevelChange,
  levelOptions,
  lockStatus,
  onLockStatusChange,
  lockFilterDisabled,
  equipment,
  onEquipmentChange,
  category,
  onCategoryChange,
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-4 mb-4 w-full">
      {/* Ô tìm kiếm bung rộng chiếm toàn bộ khoảng trống bên trái (flex-1) */}
      <div className="flex-1 relative flex items-center">
        <div className="absolute left-3.5 pointer-events-none flex items-center justify-center">
          <SearchIcon className="w-4 h-4 text-[#655c88]" />
        </div>
        <input
          type="text"
          className="w-full rounded-xl bg-[#130d2e] border border-[#22184c] pl-10 pr-4 py-2.5 text-xs md:text-sm text-white placeholder-[#655c88] outline-none focus:border-[#6340f1] transition-all"
          placeholder={t("member.catalog.searchExercises")}
          value={searchInput}
          onChange={onSearchChange}
        />
      </div>

      {/* Dropdown "All levels" nằm cố định bên phải (w-56 flex-shrink-0) */}
      <div className="w-56 flex-shrink-0 relative flex items-center">
        <select
          className="w-full appearance-none rounded-xl bg-[#130d2e] border border-[#22184c] px-4 py-2.5 pr-10 text-xs md:text-sm font-medium text-white outline-none focus:border-[#6340f1] cursor-pointer transition-all"
          value={selectedLevel}
          onChange={onLevelChange}
        >
          <option value={ALL_LEVELS} className="bg-[#130d2e] text-white">
            {t("member.catalog.allLevels")}
          </option>
          {levelOptions.map((level) => (
            <option key={level} value={level} className="bg-[#130d2e] text-white">
              {getLevelLabel(level)}
            </option>
          ))}
        </select>
        <div className="absolute right-3.5 pointer-events-none flex items-center justify-center">
          <ChevronDownIcon className="w-4 h-4 text-[#8a82af]" />
        </div>
      </div>

      {/* Bộ lọc trạng thái khoá (đã mở / đang khoá) — chỉ member đã đăng nhập mới có. */}
      <LockStatusFilter
        value={lockStatus}
        onChange={onLockStatusChange}
        disabled={lockFilterDisabled}
      />

      {/* Bộ lọc dụng cụ: có dụng cụ / không dụng cụ / từng loại dụng cụ. */}
      <EquipmentFilter value={equipment} onChange={onEquipmentChange} />

      {/* Bộ lọc cách tính điểm: đếm rep hay giữ giây. */}
      <CategoryFilter value={category} onChange={onCategoryChange} />
    </div>
  );
}

// SUB-COMPONENT 4: PaginationBar (Phân trang căn giữa dùng chung)
function PaginationBar({ currentPage, totalPages, onPageChange }) {
  const { t } = useTranslation();
  const firstPage = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  const visiblePages = Array.from(
    { length: Math.min(5, totalPages) },
    (_, index) => firstPage + index
  );

  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      <GoToPageInput page={currentPage} totalPages={totalPages} onJump={onPageChange} />
      <button
        type="button"
        className="h-7 w-7 rounded-md border border-[#22184c] bg-[#130d2e] text-[#8a82af] hover:text-white flex items-center justify-center text-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        aria-label={t("member.catalog.previous")}
      >
        <ChevronLeftIcon className="w-3.5 h-3.5" />
      </button>

      {visiblePages.map((num) => {
        const isActive = currentPage === num;
        return (
          <button
            key={num}
            type="button"
            className={`h-7 w-7 rounded-md text-xs transition-all cursor-pointer ${
              isActive
                ? "bg-[#6340f1] text-white font-bold shadow-sm"
                : "border border-[#22184c] bg-[#130d2e] text-[#8a82af] hover:text-white hover:border-[#382672]"
            }`}
            onClick={() => onPageChange(num)}
          >
            {num}
          </button>
        );
      })}

      <button
        type="button"
        className="h-7 w-7 rounded-md border border-[#22184c] bg-[#130d2e] text-[#8a82af] hover:text-white flex items-center justify-center text-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        aria-label={t("member.catalog.next")}
      >
        <ChevronRightIcon className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

// COMPONENT CHÍNH: ExerciseListPage (Hỗ trợ 100% template đồng bộ cho Health & Skills)
export default function ExerciseListPage() {
  const { t } = useTranslation();
  const { tab } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // Xác định tab hiện tại từ path param (:tab) hoặc query param (?type=)
  const isSkillFromParam = (val) =>
    val && (val.toLowerCase() === "skill" || val.toLowerCase() === "skills");

  const queryType = searchParams.get("type");
  const initialTab = isSkillFromParam(tab) || isSkillFromParam(queryType) ? "skill" : "health";

  const [activeTab, setActiveTab] = useState(initialTab);

  // Bộ lọc nằm trong URL (?page= đã có) để mở chi tiết rồi quay lại vẫn giữ.
  const { filters, setFilter, resetFilters } = useListFilters({
    q: "",
    level: ALL_LEVELS,
    lock: LOCK_STATUS_ALL,
    equipment: EQUIPMENT_FILTER_ALL,
    category: CATEGORY_FILTER_ALL,
    muscle: "",
  });
  const searchInput = filters.q;
  const selectedLevel = filters.level;
  // Chuẩn hoá giá trị đọc từ URL: link cũ có thể chứa giá trị không còn hợp lệ.
  const lockStatus = normaliseLockStatus(filters.lock);
  const equipment = normaliseEquipmentFilter(filters.equipment);
  const category = normaliseCategoryFilter(filters.category);
  const setSearchInput = (value) => setFilter("q", value);
  const setSelectedLevel = (value) => setFilter("level", value);
  const setLockStatus = (value) => setFilter("lock", normaliseLockStatus(value));
  const setEquipment = (value) => setFilter("equipment", normaliseEquipmentFilter(value));
  const setCategory = (value) => setFilter("category", normaliseCategoryFilter(value));
  // Multi-select nhóm cơ lưu dạng danh sách phân tách bằng dấu phẩy trong `?muscle=`
  // (cùng param mà Dashboard dùng để deep-link "Muscle Focus").
  const selectedMuscles = useMemo(() => {
    const raw = filters.muscle;
    return raw ? raw.split(",").filter(Boolean) : ["All"];
  }, [filters.muscle]);
  const setSelectedMuscles = (next) => setFilter("muscle", next.includes("All") ? "" : next.join(","));
  // Khởi tạo bằng từ khoá trên URL để lần mount đầu không gọi API với ô search rỗng.
  const [debouncedSearch, setDebouncedSearch] = useState(filters.q);

  /** GUEST chưa đăng nhập không có trạng thái khoá nên bộ lọc bị vô hiệu hoá. */
  const isGuest = isGuestSession();
  const lockFilterDisabled = isGuest;

  // Level của hệ thống lấy động: Content Manager có thể thêm/đổi tên level nên
  // dropdown filter không được hard-code danh sách level.
  const { levels: levelNames } = useSystemLevels();

  // Danh mục MUSCLE GROUP (catalog `muscle_groups`) + số bài thật của từng nhóm.
  const [muscleGroups, setMuscleGroups] = useState(FALLBACK_MUSCLE_GROUPS);
  const [muscleCounts, setMuscleCounts] = useState({});

  useEffect(() => {
    let alive = true;
    getMuscleGroups()
      .then((groups) => {
        if (!alive || !Array.isArray(groups) || groups.length === 0) return;
        setMuscleGroups(groups.map((group) => group.name).filter(Boolean));
        setMuscleCounts(
          groups.reduce((acc, group) => {
            acc[group.name] = {
              health: Number(group.healthCount ?? 0),
              skill: Number(group.skillCount ?? 0),
            };
            return acc;
          }, {}),
        );
      })
      .catch((err) => console.error("Failed to load muscle groups:", err));
    return () => {
      alive = false;
    };
  }, []);

  // Trang nằm trong URL (`?page=`) để mở chi tiết rồi quay lại vẫn đúng trang.
  const [currentPage, setCurrentPage] = usePageParam1();
  const pageSize = 5;
  const returnTo = useReturnTo();

  // Level đã chọn không còn tồn tại (đã bị xoá/đổi tên) -> reset về "All levels"
  // để không lọc nhầm và luôn trả kết quả rỗng.
  // Chờ danh sách level tải xong mới kiểm tra: lúc mới mount `levelNames` còn rỗng,
  // reset ngay sẽ xoá level vừa chọn từ URL (deep-link / quay lại từ chi tiết bài).
  useEffect(() => {
    if (levelNames.length === 0) return;
    if (selectedLevel === ALL_LEVELS) return;
    if (!levelNames.includes(selectedLevel)) {
      setSelectedLevel(ALL_LEVELS);
      setCurrentPage(1);
    }
  }, [levelNames, selectedLevel]);

  const [loading, setLoading] = useState(true);
  const [exercises, setExercises] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  // Tổng số bài của từng tab (Health / Skills) — dùng cho badge "All" để khi đang
  // lọc một nhóm cơ, "All" vẫn hiển thị tổng của cả tab chứ không phải số đã lọc.
  const [tabTotals, setTabTotals] = useState({ health: 0, skill: 0 });

  useEffect(() => {
    getExerciseCounts()
      .then((counts) =>
        setTabTotals({
          health: Number(counts?.healthCount ?? 0),
          skill: Number(counts?.skillCount ?? 0),
        }),
      )
      .catch((err) => console.error("Failed to load exercise counts:", err));
  }, []);

  // Đồng bộ activeTab khi route path hoặc query thay đổi
  useEffect(() => {
    const isSkill = isSkillFromParam(tab) || isSkillFromParam(searchParams.get("type"));
    setActiveTab(isSkill ? "skill" : "health");
  }, [tab, searchParams]);

  // `?muscle=` đã là nguồn dữ liệu của selectedMuscles nên không cần effect
  // đồng bộ nữa: deep-link từ Dashboard ghi thẳng vào URL.

  // Từ khoá trước đó, để biết debounce có thực sự đổi giá trị hay không.
  // Khởi tạo bằng từ khoá đang có trên URL: mở lại ?q=...&page=3 không bị coi là "vừa đổi".
  const lastSearchRef = useRef(searchInput);

  // Debounce handler (300ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      // Chỉ đưa về trang 1 khi từ khoá THỰC SỰ đổi. Trước đây effect luôn chạy ở
      // lần mount đầu nên mở lại URL có ?page=3 (từ nút Back ở màn chi tiết) bị
      // nhảy về trang 1.
      if (lastSearchRef.current !== searchInput) {
        lastSearchRef.current = searchInput;
        setDebouncedSearch(searchInput);
        setCurrentPage(1);
      }
    }, 300);

    return () => clearTimeout(handler);
  }, [searchInput]);

  // Fetch Exercises from API hoặc load Fallback chuẩn Mockup
  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const isAll = selectedMuscles.includes("All") || selectedMuscles.length === 0;
      const musclesQuery = isAll ? undefined : selectedMuscles.join(",");

      const data = await getExercises({
        type: activeTab === "skill" ? "SKILL" : "HEALTH",
        level: selectedLevel === ALL_LEVELS ? undefined : selectedLevel.toUpperCase(),
        targetMuscle: musclesQuery,
        search: debouncedSearch.trim() || undefined,
        // Bộ lọc trạng thái khoá — server tính từ Cây bài tập rồi phân trang lại.
        lockStatus: lockFilterDisabled ? undefined : lockStatus,
        // Bộ lọc dụng cụ (có dụng cụ / không dụng cụ / từng loại dụng cụ).
        equipment: equipment === EQUIPMENT_FILTER_ALL ? undefined : equipment,
        // Bộ lọc cách tính điểm (đếm rep / giữ giây).
        category: category === CATEGORY_FILTER_ALL ? undefined : category,
        page: currentPage - 1,
        size: pageSize,
      });

      const content = Array.isArray(data?.content) ? data.content : [];
      setExercises(content.map((item) => ({
        ...item,
        name: item.title,
        // Tên tiếng Việt do content manager nhập, đi cùng danh sách để khớp với
        // tên ở màn chi tiết (trước đây danh sách rơi về từ điển i18n nên lệch).
        nameVi: item.titleVi,
        muscleGroup: item.targetMuscle,
        sets: item.sets,
        repsOrDuration: item.duration
          ? `${item.duration} sec`
          : item.reps
            ? `${item.reps} reps`
            : null,
      })));
      setTotalPages(data?.totalPages ?? 0);
      setTotalElements(data?.totalElements ?? 0);
    } catch (err) {
      console.error("Failed to fetch exercises:", err);
      setExercises([]);
      setTotalPages(0);
      setTotalElements(0);
    } finally {
      setLoading(false);
    }
  }, [activeTab, selectedLevel, selectedMuscles, debouncedSearch, currentPage, lockStatus, lockFilterDisabled, equipment, category]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  // Event handlers
  const handleTabSwitch = (newTab) => {
    setActiveTab(newTab);
    // Đổi tab thì bỏ các bộ lọc cũ nhưng giữ các param không liên quan.
    resetFilters();
    if (tab) {
      navigate(`/library/exercises/${newTab === "skill" ? "skill" : "health"}`);
    } else {
      setSearchParams((current) => {
        const params = new URLSearchParams(current);
        params.set("type", newTab === "skill" ? "skills" : "health");
        return params;
      });
    }
  };

  const handleSearchChange = (e) => {
    setSearchInput(e.target.value);
  };

  const handleLevelChange = (e) => {
    setSelectedLevel(e.target.value);
  };

  const handleMuscleToggle = (mg) => {
    if (mg === "All") {
      setSelectedMuscles(["All"]);
      return;
    }
    const withoutAll = selectedMuscles.filter((item) => item !== "All");
    const updated = withoutAll.includes(mg)
      ? withoutAll.filter((item) => item !== mg)
      : [...withoutAll, mg];
    setSelectedMuscles(updated.length ? updated : ["All"]);
  };

  const handleClearFilters = () => {
    setDebouncedSearch("");
    resetFilters();
  };

  const handleCardClick = (item) => {
    // GUEST (chưa đăng nhập) được xem danh sách nhưng bấm vào XEM CHI TIẾT
    // thì bị chặn và mời đăng nhập trước khi mở màn chi tiết.
    // `returnTo` = URL hiện tại (kèm ?page= và bộ lọc) để nút Back của màn
    // chi tiết quay về đúng trang đang xem.
    if (isGuestSession()) {
      toast.info(t("member.library.loginRequiredDetail"));
      navigate(loginPath(`/library/exercise/${item.id}`), { state: { returnTo } });
      return;
    }
    navigate(`/library/exercise/${item.id}`, { state: { returnTo } });
  };

  // Subtitle linh hoạt theo Tab
  const subtitle =
    activeTab === "skill"
      ? t("member.catalog.exerciseListSubtitleSkill")
      : t("member.catalog.exerciseListSubtitleHealth");

  const isAllActive = selectedMuscles.includes("All") || selectedMuscles.length === 0;

  // Số bài hiển thị cạnh mỗi nhóm cơ: lấy từ catalog `muscle_groups`
  // (cùng nguồn với Dashboard) nên không còn bảng số cứng lệch với dữ liệu thật.
  const getMuscleBadgeCount = useCallback(
    (mg) => {
      if (mg === "All") {
        const tabTotal = activeTab === "skill" ? tabTotals.skill : tabTotals.health;
        return tabTotal || totalElements;
      }
      const counts = muscleCounts[mg];
      if (!counts) return 0;
      return activeTab === "skill" ? counts.skill : counts.health;
    },
    [muscleCounts, tabTotals, totalElements, activeTab]
  );

  const displayedTotalCount = totalElements;

  return (
    <div className="exercise-list-page w-full max-w-7xl mx-auto text-white">
      {/* 1. HEADER TRANG GỌN GÀNG */}
      <BackButton to="/library">{t("member.catalog.backToLibrary")}</BackButton>
      <header className="exercise-header mb-4">
        <h1 className="exercise-title text-xl md:text-2xl font-bold text-white tracking-tight mb-1">
          {t("member.catalog.exerciseListTitle")}
        </h1>
        <p className="exercise-description text-xs md:text-sm text-[#8a82af]">{subtitle}</p>
      </header>

      {/* 2. CỤM TAB "HEALTH" & "SKILLS" (Đồng bộ 1:1, tab active nền tím #5b32e8) */}
      <div className="inline-flex bg-[#130d2e] border border-[#22184c] rounded-xl p-1 gap-1 mb-4" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "health"}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs md:text-sm font-semibold transition-all cursor-pointer ${
            activeTab === "health"
              ? "bg-[#5b32e8] text-white shadow-md shadow-purple-900/30"
              : "text-[#8a82af] hover:text-white bg-transparent"
          }`}
          onClick={() => handleTabSwitch("health")}
        >
          <HeartIcon className="h-3.5 w-3.5 text-white" />
          <span>{t("member.catalog.health")}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "skill"}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs md:text-sm font-semibold transition-all cursor-pointer ${
            activeTab === "skill"
              ? "bg-[#5b32e8] text-white shadow-md shadow-purple-900/30"
              : "text-[#8a82af] hover:text-white bg-transparent"
          }`}
          onClick={() => handleTabSwitch("skill")}
        >
          <StarIcon className="h-3.5 w-3.5" />
          <span>{t("member.catalog.skills")}</span>
        </button>
      </div>

      {/* 3. THANH TÌM KIẾM VÀ DROPDOWN CẤP ĐỘ (HÀNG NGANG) */}
      <SearchFilterBar
        searchInput={searchInput}
        onSearchChange={handleSearchChange}
        selectedLevel={selectedLevel}
        onLevelChange={handleLevelChange}
        levelOptions={levelNames}
        lockStatus={lockStatus}
        onLockStatusChange={setLockStatus}
        lockFilterDisabled={lockFilterDisabled}
        equipment={equipment}
        onEquipmentChange={setEquipment}
        category={category}
        onCategoryChange={setCategory}
      />
      {/* 4. BỐ CỤC CHÍNH 2 CỘT ĐỒNG BỘ 1:1 CHO CẢ HEALTH VÀ SKILLS */}
      <div className="flex flex-col md:flex-row items-start gap-4 w-full">
        {/* CỘT TRÁI - KHỐI MUSCLE GROUP */}
        <FilterSidebar
          muscleGroups={muscleGroups}
          selectedMuscles={selectedMuscles}
          onToggleMuscle={handleMuscleToggle}
          isAllActive={isAllActive}
          getMuscleCount={getMuscleBadgeCount}
        />

        {/* CỘT PHẢI - DANH SÁCH BÀI TẬP */}
        <main className="flex-1 w-full min-w-0">
          <div className="text-xs font-medium text-[#8a82af] mb-1.5 px-1">
            {t("member.catalog.totalExercises", { count: displayedTotalCount })}
          </div>

          <div className="space-y-1.5">
            {loading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-14 rounded-2xl border border-[#22184c] bg-[#130d2e] animate-pulse"
                />
              ))
            ) : exercises.length === 0 ? (
              <div className="text-center py-8 px-4 rounded-2xl border border-dashed border-[#22184c] bg-[#130d2e] text-[#8a82af]">
                <div className="w-10 h-10 mx-auto mb-2 text-purple-400 flex items-center justify-center">
                  <DumbbellIcon className="h-6 w-6 text-[#9d7aff]" />
                </div>
                <h3 className="text-base font-bold text-white mb-1">{t("member.catalog.noExercisesFound")}</h3>
                <p className="text-xs text-[#8a82af] mb-3">
                  {t("member.catalog.adjustFilters")}
                </p>
                <button
                  type="button"
                  className="bg-[#5b32e8] hover:bg-[#4d28d0] text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl transition-all cursor-pointer"
                  onClick={handleClearFilters}
                >
                  {t("member.catalog.clearAllFilters")}
                </button>
              </div>
            ) : (
              exercises.map((item) => (
                <ExerciseCard
                  key={item.id || item.code}
                  item={item}
                  onClick={handleCardClick}
                />
              ))
            )}
          </div>

          {/* Cụm phân trang căn giữa ở đáy */}
          <PaginationBar
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </main>
      </div>
    </div>
  );
}
