import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  deletePersonalExercise,
  getPersonalExerciseCounts,
  getPersonalExercises,
  getMuscleGroups,
} from "../api/library";
import EquipmentFilter, { EQUIPMENT_FILTER_ALL } from "../components/common/EquipmentFilter";
import useUndoDelete from "../hooks/useUndoDelete";
import { useTranslation } from "react-i18next";
import BackButton from "../components/common/BackButton";
import GoToPageInput from "../components/GoToPageInput";
import { useListFilters, usePageParam1, useReturnTo } from "../hooks/usePageParam";
import { getLevelBadgeStyle } from "../utils/levelBadge";
import { getLevelLabel } from "../utils/levelLabel";
import { useSystemLevels } from "../useSystemLevels";

/* -------------------- ICONS -------------------- */
function BarbellIcon({ className = "h-5 w-5 text-[#9d7aff]" }) {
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
function SearchIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z" clipRule="evenodd" />
    </svg>
  );
}
function ChevronDownIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
    </svg>
  );
}
function GearIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}
function CheckCircleIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
    </svg>
  );
}
function XCircleIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
    </svg>
  );
}

/* -------------------- LEVEL BADGE -------------------- */
function LevelBadge({ level }) {
  // Level do Content Manager cấu hình động: bài chưa gán level thì hiện "—"
  // thay vì hard-code một tên level mặc định.
  const displayLevel = level || "";
  return (
    <span
      className={`px-3 py-1 text-xs font-bold rounded-full border capitalize ${
        displayLevel ? getLevelBadgeStyle(displayLevel) : "bg-slate-500/10 border-slate-500/30 text-slate-400"
      }`}
    >
      {displayLevel ? getLevelLabel(displayLevel) : "—"}
    </span>
  );
}

/* -------------------- CARD COMPONENT -------------------- */
function ExerciseCard({ item, activeTab, onCancelPending, onDeleteRejected, onDeleteAccepted, onDeleteDraft, navigate, returnTo }) {
  const { t } = useTranslation();
  // `returnTo` đi kèm mọi lần mở màn khác để nút Back quay lại đúng trang
  // danh sách (kèm ?page= và bộ lọc).
  const openDetail = () => navigate(`/library/community/${item.slug || item.id}`, { state: { returnTo } });
  const handleCardKeyDown = (event) => {
    if (activeTab === "accepted" && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openDetail();
    }
  };

  return (
    <div
      onClick={activeTab === "accepted" ? openDetail : undefined}
      onKeyDown={handleCardKeyDown}
      role={activeTab === "accepted" ? "link" : undefined}
      tabIndex={activeTab === "accepted" ? 0 : undefined}
      className={`rounded-2xl border border-[#33285f] bg-[#15102e] transition-all shadow-sm ${
        // Chỉ thẻ ở tab "Đã duyệt" mở được chi tiết, nên chỉ thẻ đó có hiệu ứng
        // hover/con trỏ. Thẻ đang chờ duyệt trông "tĩnh" để không gợi ý là bấm được.
        activeTab === "accepted"
          ? "cursor-pointer hover:border-[#523d8c] hover:shadow-lg hover:shadow-purple-950/20"
          : ""
      }`}
    >
      <div className="flex items-start gap-4 p-5">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-[#2a2057] border border-[#5b4696] flex items-center justify-center flex-shrink-0">
            <BarbellIcon className="h-7 w-7 text-[#c4b5fd]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-semibold text-white tracking-tight">{item.title}</h3>
              <LevelBadge level={item.level} />
            </div>
            <p className="text-sm text-slate-200 mt-1">{item.meta}</p>
            {activeTab === "pending" && item.scanText && (
              <p className="text-[13px] text-slate-200 italic mt-3">{item.scanText}</p>
            )}
          </div>
        </div>
        <div className="flex flex-shrink-0 flex-col items-end justify-start gap-2">
          {activeTab === "pending" && (
            <>
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-950/50 text-amber-400 border border-amber-800/60 text-xs font-semibold">
                <GearIcon className="w-4 h-4" /> {t("member.catalog.tabPending")}
              </span>
              <button
                type="button"
                onClick={() => onCancelPending(item)}
                className="mt-6 px-4 py-1.5 rounded-xl border border-[#44366f] bg-[#1a1435] text-xs font-medium text-slate-300 hover:border-rose-500 hover:text-rose-400 transition-all cursor-pointer"
              >
                {t("member.catalog.cancel")}
              </button>
            </>
          )}
          {activeTab === "draft" && (
            <span className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-slate-200 bg-slate-800/70 border border-slate-500/70">
              {t("member.catalog.tabDraft")}
            </span>
          )}
          {activeTab === "rejected" && (
            <span className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-rose-200 bg-rose-950/70 border border-rose-600/70">
              <XCircleIcon className="w-4 h-4" /> {t("member.catalog.tabRejected")}
            </span>
          )}
          {activeTab === "accepted" && (
            <span className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-emerald-200 bg-emerald-950/70 border border-emerald-600/70">
              <CheckCircleIcon className="w-4 h-4" /> {t("member.catalog.tabAccepted")}
            </span>
          )}
        </div>
      </div>
      {activeTab === "rejected" && item.reason && (
        <div className="mx-5 mb-4 rounded-xl border border-rose-900/50 bg-[#21101a] p-4">
          <p className="text-[13px] text-rose-100/90 leading-relaxed">{item.reason}</p>
        </div>
      )}
      {activeTab !== "pending" && (
        <div className="flex items-center justify-end gap-3 px-5 py-3 border-t border-[#29204d]">
        {activeTab === "draft" && (
          <>
            <button type="button" onClick={(event) => { event.stopPropagation(); onDeleteDraft(item); }} className="rounded-xl border border-[#59477f] bg-[#201a3b] hover:bg-[#30245b] text-slate-100 text-sm font-semibold px-5 py-2.5 transition-colors active:scale-95">
              {t("member.catalog.delete")}
            </button>
            <button type="button" onClick={(event) => { event.stopPropagation(); navigate(`/library/personal/${item.id}/edit`, { state: { exercise: item, returnTo } }); }} className="rounded-xl border border-[#8065ff] bg-[#643bf6] hover:bg-[#7554ff] text-white text-sm font-semibold px-5 py-2.5 transition-colors active:scale-95">
              {t("member.catalog.continueEditing")}
            </button>
          </>
        )}
        {activeTab === "rejected" && (
          <>
            <button type="button" onClick={(event) => { event.stopPropagation(); onDeleteRejected(item); }} className="rounded-xl border border-[#59477f] bg-[#201a3b] hover:bg-[#30245b] text-slate-100 text-sm font-semibold px-5 py-2.5 transition-colors active:scale-95">
              {t("member.catalog.delete")}
            </button>
            <button type="button" onClick={(event) => { event.stopPropagation(); navigate(`/library/personal/${item.id}/edit`, { state: { exercise: item, returnTo } }); }} className="rounded-xl border border-[#8065ff] bg-[#643bf6] hover:bg-[#7554ff] text-white text-sm font-semibold px-5 py-2.5 transition-colors active:scale-95">
              {t("member.catalog.editResubmit")}
            </button>
          </>
        )}
        {activeTab === "accepted" && (
          <>
            <button type="button" onClick={(event) => { event.stopPropagation(); onDeleteAccepted(item); }} className="rounded-xl border border-[#59477f] bg-[#201a3b] hover:bg-[#30245b] text-slate-100 text-sm font-semibold px-5 py-2.5 transition-colors active:scale-95">
              {t("member.catalog.delete")}
            </button>
            <button type="button" onClick={(event) => { event.stopPropagation(); navigate(`/library/personal/${item.id}/edit`, { state: { exercise: item, returnTo } }); }} className="rounded-xl border border-[#8065ff] bg-[#643bf6] hover:bg-[#7554ff] text-white text-sm font-semibold px-5 py-2.5 transition-colors active:scale-95">
              {t("member.catalog.edit")}
            </button>
          </>
        )}
        </div>
      )}
    </div>
  );
}

/* -------------------- MAIN PAGE -------------------- */
export default function MyExerciseListPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { requestDelete, confirmationModal } = useUndoDelete();

  useEffect(() => { document.title = t("member.library.documentTitle"); return () => { document.title = "CalisHealth"; }; }, [t]);

  const paramStatus = searchParams.get("status")?.toLowerCase();
  const [activeTab, setActiveTab] = useState([
    "draft",
    "pending",
    "rejected",
    "accepted",
  ].includes(paramStatus) ? paramStatus : "pending");

  useEffect(() => {
    const s = searchParams.get("status")?.toLowerCase();
    if (["draft", "pending", "rejected", "accepted"].includes(s) && s !== activeTab) setActiveTab(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Bộ lọc nằm trong URL (cùng ?status= và ?page=) để quay lại từ màn chi tiết
  // không bị mất lựa chọn tìm kiếm / trình độ.
  const {
    filters,
    setFilter,
    resetFilters,
  } = useListFilters({
    search: "",
    level: "All levels",
    type: "all",
    category: "all",
    muscle: "all",
    equipment: EQUIPMENT_FILTER_ALL,
  });
  const searchInput = filters.search;
  const selectedLevel = filters.level;
  const selectedType = filters.type;
  const selectedCategory = filters.category;
  const selectedMuscle = filters.muscle;
  const equipment = filters.equipment;
  const setSearchInput = (value) => setFilter("search", value);
  const setSelectedLevel = (value) => setFilter("level", value);
  const setSelectedType = (value) => setFilter("type", value);
  const setSelectedCategory = (value) => setFilter("category", value);
  const setSelectedMuscle = (value) => setFilter("muscle", value);
  const setEquipment = (value) => setFilter("equipment", value);
  // Trang nằm trong URL (`?page=`) cùng `?status=` để nút Back từ màn chi tiết
  // quay về đúng trang đang xem.
  const [currentPage, setCurrentPage] = usePageParam1();
  const returnTo = useReturnTo();
  const pageSize = 5;
  const [exercises, setExercises] = useState([]);
  const [statusCounts, setStatusCounts] = useState({ draft: 0, pending: 0, rejected: 0, accepted: 0 });
  // Level do Content Manager cấu hình động nên danh sách lọc lấy từ hệ thống.
  const { levels: levelNames } = useSystemLevels();
  // Nhóm cơ cũng là catalog động (`muscle_groups`) chứ không hard-code.
  const [muscleGroupNames, setMuscleGroupNames] = useState([]);
  useEffect(() => {
    let alive = true;
    getMuscleGroups()
      .then((groups) => {
        if (!alive || !Array.isArray(groups)) return;
        setMuscleGroupNames(groups.map((group) => group.name).filter(Boolean));
      })
      .catch((err) => console.error("Failed to load muscle groups:", err));
    return () => {
      alive = false;
    };
  }, []);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const refreshWhenActive = () => {
      if (document.visibilityState === "visible") {
        setRefreshKey((value) => value + 1);
      }
    };
    const intervalId = window.setInterval(refreshWhenActive, 15000);
    window.addEventListener("focus", refreshWhenActive);
    document.addEventListener("visibilitychange", refreshWhenActive);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshWhenActive);
      document.removeEventListener("visibilitychange", refreshWhenActive);
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    const toQuery = (status, page, size, includeFilters) => ({
      status: status.toUpperCase(),
      page,
      size,
      ...(includeFilters && {
        search: searchInput.trim() || undefined,
        level: selectedLevel === "All levels" ? undefined : selectedLevel.toUpperCase(),
        type: selectedType === "all" ? undefined : selectedType,
        category: selectedCategory === "all" ? undefined : selectedCategory,
        muscleGroup: selectedMuscle === "all" ? undefined : selectedMuscle,
        equipment: equipment === EQUIPMENT_FILTER_ALL ? undefined : equipment,
      }),
    });
    Promise.all([
      getPersonalExercises(toQuery(activeTab, currentPage - 1, pageSize, true)),
      getPersonalExerciseCounts(),
    ])
      .then(([pageData, counts]) => {
        if (!active) return;
        const items = (pageData?.content || []).map((item) => {
          const repetitions = item.defaultDuration != null
            ? `${item.defaultDuration} sec`
            : item.defaultReps != null
              ? `${item.defaultReps} reps`
              : t("member.catalog.notSpecified");
          const status = (item.status || activeTab).toLowerCase();
          return {
            ...item,
            slug: item.id,
            level: item.level || "",
            meta: t("member.catalog.submittedMeta", {
              muscle: item.targetMuscle || "Full body",
              sets: item.defaultSets ?? 3,
              reps: repetitions,
              submitted: item.createdAt
                ? t("member.catalog.submittedAt", {
                    value: new Date(item.createdAt).toLocaleString(),
                  })
                : t("member.catalog.submittedRecently"),
            }),
            status,
            scanText: status === "pending" ? t("member.catalog.waitingForReview") : undefined,
            reason: item.rejectionReason
              ? (item.rejectionReason.startsWith("Reason:")
                ? item.rejectionReason
                : `${t("member.catalog.reasonPrefix")}${item.rejectionReason}`)
              : undefined,
          };
        });
        setExercises(items);
        setTotalElements(pageData?.totalElements || 0);
        setTotalPages(pageData?.totalPages || 0);
        if (pageData?.totalPages > 0 && currentPage > pageData.totalPages) {
          setCurrentPage(pageData.totalPages);
        }
        setStatusCounts({
          draft: counts?.draftCount || 0,
          pending: counts?.pendingCount || 0,
          rejected: counts?.rejectedCount || 0,
          accepted: counts?.acceptedCount || 0,
        });
      })
      .catch((error) => {
        console.error("Failed to load personal exercises:", error);
        if (active) {
          setExercises([]);
          setTotalElements(0);
          setTotalPages(0);
          setStatusCounts({ draft: 0, pending: 0, rejected: 0, accepted: 0 });
          setLoadError(t("member.catalog.loadFailed"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, currentPage, searchInput, selectedLevel, selectedType, selectedCategory, selectedMuscle, equipment, refreshKey]);

  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    // Đổi tab = làm mới cả bộ lọc, nên dùng resetFilters thay vì set từng filter
    // (mỗi setFilter đều ghi URL riêng, dễ ghi đè lẫn nhau).
    resetFilters();
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      params.set("status", tab);
      params.delete("page");
      return params;
    });
    setCurrentPage(1);
  };
  const handleDeleteExercise = (item) => {
    const itemIndex = exercises.findIndex((exercise) => String(exercise.id) === String(item.id));
    const status = (item.status || activeTab).toLowerCase();
    requestDelete({
      onOptimisticDelete: () => {
        setExercises((current) => current.filter((exercise) => String(exercise.id) !== String(item.id)));
        setStatusCounts((current) => ({ ...current, [status]: Math.max(0, current[status] - 1) }));
        setTotalElements((current) => Math.max(0, current - 1));
      },
      onUndo: () => {
        setExercises((current) => {
          if (current.some((exercise) => String(exercise.id) === String(item.id))) return current;
          const restored = [...current];
          restored.splice(Math.max(0, Math.min(itemIndex, restored.length)), 0, item);
          return restored;
        });
        setStatusCounts((current) => ({ ...current, [status]: current[status] + 1 }));
        setTotalElements((current) => current + 1);
      },
      onDelete: async () => {
        await deletePersonalExercise(item.id);
        setRefreshKey((value) => value + 1);
      },
      successMessage: t("member.catalog.deletedSuccessfully"),
    });
  };
  const handleCancelPending = handleDeleteExercise;
  const handleDeleteRejected = handleDeleteExercise;
  const handleDeleteAccepted = handleDeleteExercise;
  const handleDeleteDraft = handleDeleteExercise;

  const activeItems = exercises;

  /**
   * Số trang hiển thị trên thanh phân trang: luôn có trang đầu và trang cuối,
   * quanh trang hiện tại tối đa 1 trang mỗi bên, phần bị lược bỏ thay bằng "…".
   * Danh sách bài tập có thể dài hàng chục trang nên không vẽ hết mọi số.
   */
  const pageNumbers = (() => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
    const numbers = new Set([1, totalPages, currentPage]);
    if (currentPage - 1 > 1) numbers.add(currentPage - 1);
    if (currentPage + 1 < totalPages) numbers.add(currentPage + 1);
    const sorted = [...numbers].sort((a, b) => a - b);
    return sorted.flatMap((page, index) => {
      const previous = sorted[index - 1];
      return previous && page - previous > 1 ? ["ellipsis", page] : [page];
    });
  })();
  return (
    <div className="my-ex-list w-full max-w-5xl mx-auto text-white pb-16">
      <BackButton to="/library">{t("member.catalog.backToLibrary")}</BackButton>
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">{t("member.catalog.myExerciseTitle")}</h1>
          <p className="text-xs text-slate-400 mt-1">{t("member.catalog.myExerciseSubtitle")}</p>
        </div>
        <button type="button" onClick={() => navigate("/library/personal/new")} className="rounded-xl border border-[#8065ff] bg-[#643bf6] hover:bg-[#7554ff] hover:border-[#a08cff] text-white text-sm font-semibold px-5 py-2.5 shadow-lg shadow-purple-950/50 active:scale-95 flex items-center gap-1.5 cursor-pointer transition-colors">
          <span className="text-base font-bold leading-none">+</span>
          <span>{t("member.catalog.createExercise")}</span>
        </button>
      </div>
      <div className="flex items-center gap-2 mt-6 border-b border-[#2a224b] select-none">
        {[
          { key: "draft", label: t("member.catalog.tabDraft"), count: statusCounts.draft, pill: "bg-slate-400/15 text-slate-300" },
          { key: "pending", label: t("member.catalog.tabPending"), count: statusCounts.pending, pill: "bg-amber-400/15 text-amber-300" },
          { key: "rejected", label: t("member.catalog.tabRejected"), count: statusCounts.rejected, pill: "bg-rose-400/15 text-rose-300" },
          { key: "accepted", label: t("member.catalog.tabAccepted"), count: statusCounts.accepted, pill: "bg-emerald-400/15 text-emerald-300" },
        ].map(({ key, label, count, pill }) => (
          <button
            key={key}
            type="button"
            onClick={() => handleTabSwitch(key)}
            className={`!bg-transparent flex items-center gap-2.5 rounded-t-lg border-b-2 px-3.5 py-3 text-sm cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b6cff] ${
              activeTab === key
                ? "border-[#8b6cff] bg-[#17112f] font-semibold text-white"
                : "border-transparent font-medium text-slate-400 hover:bg-[#120d29] hover:text-slate-200"
            }`}
          >
            <span>{label}</span>
            <span className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold leading-none ${pill}`}>{count}</span>
          </button>
        ))}
      </div>
      {activeTab === "draft" && (
        <div className="rounded-xl border border-slate-600/50 bg-[#1a1730] px-5 py-3.5 mt-4 shadow-sm shadow-slate-950/30">
          <p className="text-[13px] font-medium text-slate-200">{t("member.catalog.draftNotice")}</p>
        </div>
      )}
      {activeTab === "pending" && (
        <div className="rounded-xl border border-amber-700/50 bg-[#2b200f] px-5 py-3.5 mt-4 shadow-sm shadow-amber-950/30">
          <p className="text-[13px] font-medium text-amber-100">{t("member.catalog.pendingNotice")}</p>
        </div>
      )}
      {activeTab === "rejected" && (
        <div className="rounded-xl border border-rose-700/50 bg-[#2b111a] px-5 py-3.5 mt-4 shadow-sm shadow-rose-950/30">
          <p className="text-[13px] font-medium text-rose-100">{t("member.catalog.rejectedNotice")}</p>
        </div>
      )}
      {activeTab === "accepted" && (
        <div className="rounded-xl border border-emerald-700/50 bg-[#10281d] px-5 py-3.5 mt-4 shadow-sm shadow-emerald-950/30">
          <p className="text-[13px] font-medium text-emerald-100">{t("member.catalog.acceptedNotice")}</p>
        </div>
      )}
      {/* Hàng filter: luôn cho xuống dòng thay vì tràn ngang. Trước đây
          `md:flex-nowrap` ép tất cả control nằm trên một hàng nên ô dụng cụ bị
          đẩy ra ngoài khung khi màn hẹp. */}
      <div className="flex flex-wrap items-center gap-3 mt-5">
        <div className="flex-1 min-w-[220px] relative flex items-center">
          <div className="absolute left-3.5 pointer-events-none text-slate-400"><SearchIcon className="w-4 h-4" /></div>
          <input type="text" className="w-full rounded-xl bg-[#120d29] border border-[#231b46] pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#6340f1] outline-none transition-all" placeholder={t("member.catalog.searchByTitle")} value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
        </div>
        <div className="w-44 max-w-full flex-shrink-0 relative flex items-center">
          <select className="w-full appearance-none rounded-xl bg-[#120d29] border border-[#231b46] px-4 py-2.5 pr-9 text-sm text-slate-300 outline-none focus:border-[#6340f1] cursor-pointer" value={selectedLevel} onChange={(e) => setSelectedLevel(e.target.value)}>
            <option value="All levels" className="bg-[#120d29] text-white">
              {t("member.catalog.allLevels")}
            </option>
            {levelNames.map((lvl) => (
              <option key={lvl} value={lvl} className="bg-[#120d29] text-white">
                {getLevelLabel(lvl)}
              </option>
            ))}
          </select>
          <div className="absolute right-3 pointer-events-none text-slate-400"><ChevronDownIcon className="w-4 h-4" /></div>
        </div>
        <div className="w-44 flex-shrink-0 relative flex items-center">
          <select
            className="w-full appearance-none rounded-xl bg-[#120d29] border border-[#231b46] px-4 py-2.5 pr-9 text-sm text-slate-300 outline-none focus:border-[#6340f1] cursor-pointer"
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            aria-label={t("member.catalog.filterByGroup")}
          >
            <option value="all" className="bg-[#120d29] text-white">{t("member.catalog.allGroups")}</option>
            <option value="HEALTH" className="bg-[#120d29] text-white">{t("member.personal.exerciseTypeHealth")}</option>
            <option value="SKILL" className="bg-[#120d29] text-white">{t("member.personal.exerciseTypeSkill")}</option>
          </select>
          <div className="absolute right-3 pointer-events-none text-slate-400"><ChevronDownIcon className="w-4 h-4" /></div>
        </div>
        <div className="w-44 flex-shrink-0 relative flex items-center">
          <select
            className="w-full appearance-none rounded-xl bg-[#120d29] border border-[#231b46] px-4 py-2.5 pr-9 text-sm text-slate-300 outline-none focus:border-[#6340f1] cursor-pointer"
            value={selectedMuscle}
            onChange={(e) => setSelectedMuscle(e.target.value)}
            aria-label={t("member.catalog.muscleGroup")}
          >
            <option value="all" className="bg-[#120d29] text-white">{t("member.catalog.allMuscles")}</option>
            {muscleGroupNames.map((name) => (
              <option key={name} value={name} className="bg-[#120d29] text-white">{name}</option>
            ))}
          </select>
          <div className="absolute right-3 pointer-events-none text-slate-400"><ChevronDownIcon className="w-4 h-4" /></div>
        </div>
        <div className="w-44 flex-shrink-0 relative flex items-center">
          <select
            className="w-full appearance-none rounded-xl bg-[#120d29] border border-[#231b46] px-4 py-2.5 pr-9 text-sm text-slate-300 outline-none focus:border-[#6340f1] cursor-pointer"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label={t("member.personal.countType")}
          >
            <option value="all" className="bg-[#120d29] text-white">{t("member.catalog.allCountTypes")}</option>
            <option value="REPS" className="bg-[#120d29] text-white">{t("member.personal.countReps")}</option>
            <option value="HOLD" className="bg-[#120d29] text-white">{t("member.personal.countHold")}</option>
          </select>
          <div className="absolute right-3 pointer-events-none text-slate-400"><ChevronDownIcon className="w-4 h-4" /></div>
        </div>
        <EquipmentFilter value={equipment} onChange={setEquipment} />
      </div>
      <div className="space-y-4 mt-5">
        {loading ? (
          <div className="text-center py-14 text-sm text-slate-400">{t("member.catalog.loadingExercises")}</div>
        ) : loadError ? (
          <div role="alert" className="text-center py-14 text-sm text-rose-300">{loadError}</div>
        ) : activeItems.length === 0 ? (
          <div className="text-center py-14 px-4 rounded-2xl border border-dashed border-[#231b46] bg-[#120d29]">
            <div className="w-10 h-10 mx-auto mb-3 flex items-center justify-center"><BarbellIcon className="h-6 w-6 text-[#9d7aff]" /></div>
            <h3 className="text-base font-bold text-white mb-1">{t("member.catalog.noExercisesInList")}</h3>
            <p className="text-xs text-slate-400">{t("member.catalog.adjustOrCreate")}</p>
          </div>
        ) : (
          activeItems.map((it) => (
            <ExerciseCard key={it.id} item={it} activeTab={activeTab} onCancelPending={handleCancelPending} onDeleteRejected={handleDeleteRejected} onDeleteAccepted={handleDeleteAccepted} onDeleteDraft={handleDeleteDraft} navigate={navigate} returnTo={returnTo} />
          ))
        )}
      </div>
      {totalPages > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#1f193f] pt-4">
          <p className="text-xs text-slate-400">
            {t("member.catalog.showingRows", { from: ((currentPage - 1) * pageSize) + 1, to: Math.min(currentPage * pageSize, totalElements), count: totalElements, unit: t("member.catalog.exercises") })}
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <GoToPageInput page={currentPage} totalPages={totalPages} onJump={setCurrentPage} />
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={currentPage === 1}
              className="rounded-md border border-[#22184c] bg-[#130d2e] px-3 py-1.5 text-xs font-medium text-[#8a82af] hover:border-[#382672] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 transition-all"
            >
              {t("member.catalog.previous")}
            </button>
            {/* Chỉ hiện các trang quanh trang hiện tại + trang đầu/cuối, để
                thanh phân trang không tràn khi danh sách có nhiều trang. */}
            {pageNumbers.map((page, index) => (
              page === "ellipsis" ? (
                <span key={`gap-${index}`} className="px-1 text-xs text-[#5b5480]" aria-hidden="true">…</span>
              ) : (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`h-8 min-w-8 rounded-md px-2 text-xs transition-all ${
                    page === currentPage
                      ? "bg-[#6340f1] text-white font-bold shadow-sm"
                      : "border border-[#22184c] bg-[#130d2e] text-[#8a82af] hover:border-[#382672] hover:text-white"
                  }`}
                  aria-current={page === currentPage ? "page" : undefined}
                >
                  {page}
                </button>
              )
            ))}
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              disabled={currentPage === totalPages}
              className="rounded-md border border-[#22184c] bg-[#130d2e] px-3 py-1.5 text-xs font-medium text-[#8a82af] hover:border-[#382672] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 transition-all"
            >
              {t("member.catalog.next")}
            </button>
          </div>
        </div>
      )}
      {confirmationModal}
    </div>
  );
}
