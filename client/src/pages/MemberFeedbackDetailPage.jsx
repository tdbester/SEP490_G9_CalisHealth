import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  FEEDBACK_CATEGORY,
  FEEDBACK_STATUS,
  getMyFeedbackDetail,
} from "../api/feedback";

/** Nhãn hiển thị cho từng trạng thái. */
const STATUS_LABEL = {
  [FEEDBACK_STATUS.PENDING]: "member.feedback.statusPending",
  [FEEDBACK_STATUS.IN_REVIEW]: "member.feedback.statusInReview",
  [FEEDBACK_STATUS.ESCALATED]: "member.feedback.statusEscalated",
  [FEEDBACK_STATUS.RESOLVED]: "member.feedback.statusResolved",
  [FEEDBACK_STATUS.REJECTED]: "member.feedback.statusRejected",
};

/** Nhãn hiển thị cho từng nhóm nội dung. */
const CATEGORY_LABEL = {
  [FEEDBACK_CATEGORY.GENERAL]: "member.feedback.categoryGeneral",
  [FEEDBACK_CATEGORY.EXERCISE_CONTENT]: "member.feedback.categoryExercise",
  [FEEDBACK_CATEGORY.WORKOUT_CONTENT]: "member.feedback.categoryWorkout",
  [FEEDBACK_CATEGORY.TECHNICAL]: "member.feedback.categoryTechnical",
  [FEEDBACK_CATEGORY.OTHER]: "member.feedback.categoryOther",
};

function formatDate(value, locale) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Đơn đã đóng: member chỉ thấy ghi chú xử lý khi đơn đã resolve/reject. */
const isClosedStatus = (status) =>
  status === FEEDBACK_STATUS.RESOLVED || status === FEEDBACK_STATUS.REJECTED;

function ArrowLeftIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  );
}

/**
 * Chi tiết một phiếu góp ý của Member.
 *
 * <p>Hiện đầy đủ nội dung đơn cùng ghi chú xử lý của Content Manager và của
 * Admin (hai ghi chú tách riêng nên không đơn nào ghi đè đơn kia).</p>
 */
export default function MemberFeedbackDetailPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const locale = i18n.resolvedLanguage?.startsWith("vi") ? "vi-VN" : "en-US";
  const [state, setState] = useState({ status: "loading", item: null });

  useEffect(() => {
    let active = true;
    setState({ status: "loading", item: null });
    getMyFeedbackDetail(id)
      .then((item) => active && setState({ status: "ready", item }))
      .catch(() => active && setState({ status: "error", item: null }));
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    document.title = `${t("member.feedback.detailTitle")} | CalisHealth`;
  }, [t]);

  const item = state.item;

  /** Khối ghi chú xử lý — chỉ hiện khi có nội dung. */
  const noteBlock = (titleKey, note) =>
    note ? (
      <div className="mt-4 rounded-xl border border-[#3b2d68] bg-[#1a1436] p-4">
        <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-violet-300">
          {t(titleKey)}
        </p>
        <p className="whitespace-pre-wrap text-sm text-slate-200">{note}</p>
      </div>
    ) : null;

  return (
    <div className="mx-auto max-w-3xl pb-16 text-white">
      <button
        type="button"
        onClick={() => navigate("/library/feedback")}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white"
      >
        <ArrowLeftIcon />
        {t("member.feedback.backToList")}
      </button>

      {state.status === "loading" ? (
        <div className="h-40 animate-pulse rounded-2xl border border-[#22184c] bg-[#130d2e]" />
      ) : state.status === "error" ? (
        <div role="alert" className="rounded-xl border border-rose-900 bg-rose-950/40 p-4 text-sm text-rose-200">
          {t("member.feedback.detailLoadFailed")}
        </div>
      ) : (
        <article className="rounded-2xl border border-[#33285f] bg-[#15102e] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-semibold text-white">{item.title}</h1>
              <p className="mt-1 text-xs text-slate-400">
                {t(CATEGORY_LABEL[item.category] || "member.feedback.categoryOther")}
                {" • "}
                {t("member.feedback.submittedAt")} {formatDate(item.createdAt, locale)}
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-[#4b3d80] px-3 py-1 text-[11px] font-semibold text-violet-200">
              {t(STATUS_LABEL[item.status] || "member.feedback.statusPending")}
            </span>
          </div>

          <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
            {item.content}
          </p>

          {isClosedStatus(item.status) ? (
            <>
              {/* Kết luận cuối cùng của bản server cũ — chỉ dùng khi chưa có
                  ghi chú riêng của CM/Admin (tránh hiện lặp cùng nội dung). */}
              {item.resolutionNote && !item.cmResolutionNote && !item.adminResolutionNote
                ? noteBlock("member.feedback.resolutionTitle", item.resolutionNote)
                : null}
              {noteBlock("member.feedback.cmNoteTitle", item.cmResolutionNote)}
              {noteBlock("member.feedback.adminNoteTitle", item.adminResolutionNote)}
            </>
          ) : null}

          <dl className="mt-5 grid gap-2 text-xs text-slate-400">
            {item.escalatedAt ? (
              <div className="flex flex-wrap gap-1">
                <dt className="font-semibold text-slate-300">{t("member.feedback.escalatedAt")}:</dt>
                <dd>{formatDate(item.escalatedAt, locale)}</dd>
              </div>
            ) : null}
            {item.resolvedAt ? (
              <div className="flex flex-wrap gap-1">
                <dt className="font-semibold text-slate-300">{t("member.feedback.resolvedAt")}:</dt>
                <dd>{formatDate(item.resolvedAt, locale)}</dd>
              </div>
            ) : null}
          </dl>
        </article>
      )}
    </div>
  );
}
