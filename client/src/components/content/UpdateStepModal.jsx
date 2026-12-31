import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import DragIndicatorRoundedIcon from "@mui/icons-material/DragIndicatorRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ArrowUpwardRoundedIcon from "@mui/icons-material/ArrowUpwardRounded";
import ArrowDownwardRoundedIcon from "@mui/icons-material/ArrowDownwardRounded";
import ModalShell from "../common/ModalShell";
import QuestionEditor from "./QuestionEditor";
import { contentSurveyApi } from "../../api/contentSurvey";
import { surveyErrorMessage } from "../../api/survey";
import {
  DESCRIPTION_MAX,
  STATUS_LABELS,
  blankRow,
  errorDetails,
  questionToRow,
  rowProblems,
  rowSummary,
  rowToInput,
  typeLabel,
} from "../../utils/contentSurvey";
import "./ContentSurvey.css";

const STATUSES = ["ACTIVE", "DRAFT", "INACTIVE"];

/**
 * Popup Create / Update step (Figma: survey-update-step), câu hỏi soạn ngay trong popup kiểu Google Form:
 * "New question" tạo câu mới, "Add existing" lấy lại câu có sẵn trong ngân hàng; mỗi câu bấm để mở editor.
 * stepId = null -> Create step: bước mới ở DRAFT, lưu cả câu hỏi trong 1 request rồi quay về trang Survey.
 * Save changes gửi toàn bộ popup trong 1 request (F4), kèm revision để không ghi đè người khác.
 */
export default function UpdateStepModal({ open, stepId, totalSteps, onClose, onSaved }) {
  const { t } = useTranslation();
  const isCreate = stepId == null;
  const [state, setState] = useState({ status: "idle" }); // loading | ready | error
  const [form, setForm] = useState({
    stepName: "",
    stepNameVi: "",
    description: "",
    descriptionVi: "",
    status: "DRAFT",
    questions: [],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null); // { text, details, stale }
  const [dragKey, setDragKey] = useState(null);
  const [expandedKey, setExpandedKey] = useState(null);

  const load = useCallback(() => {
    setError(null);
    setExpandedKey(null);
    if (isCreate) {
      setForm({
        stepName: "",
        stepNameVi: "",
        description: "",
        descriptionVi: "",
        status: "DRAFT",
        questions: [],
      });
      setState({ status: "ready", step: null });
      return;
    }
    setState({ status: "loading" });
    contentSurveyApi
      .getStep(stepId)
      .then(({ step, questions }) => {
        setForm({
          stepName: step.stepName,
          stepNameVi: step.stepNameVi ?? "",
          description: step.description ?? "",
          descriptionVi: step.descriptionVi ?? "",
          status: step.status,
          // câu đã tắt không hiện: gửi lại sẽ bật lại liên kết cũ
          questions: questions.filter((q) => q.active).map(questionToRow),
        });
        setState({ status: "ready", step });
      })
      .catch((err) => setState({ status: "error", message: surveyErrorMessage(err, t("contentManager.survey.couldNotLoadStep")) }));
  }, [isCreate, stepId]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const setQuestions = (update) => setForm((f) => ({ ...f, questions: update(f.questions) }));
  const patchQuestion = (key, patch) => setQuestions((qs) => qs.map((q) => (q.key === key ? { ...q, ...patch } : q)));

  const addNewQuestion = () => {
    const row = blankRow();
    setQuestions((qs) => [...qs, row]);
    setExpandedKey(row.key);
  };

  const moveQuestionBy = (key, delta) => {
    setQuestions((qs) => {
      const from = qs.findIndex((q) => q.key === key);
      const to = from + delta;
      if (from < 0 || to < 0 || to >= qs.length) return qs;
      const next = [...qs];
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next;
    });
  };

  const moveQuestion = (targetKey) => {
    if (!dragKey || dragKey === targetKey) return;
    setQuestions((qs) => {
      const from = qs.findIndex((q) => q.key === dragKey);
      const to = qs.findIndex((q) => q.key === targetKey);
      const next = [...qs];
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!form.stepName.trim()) {
      setError({ text: t("contentManager.survey.stepNameRequired") });
      return;
    }
    const problems = form.questions.map((row, i) => rowProblems(row, i + 1));
    const firstInvalid = problems.findIndex((p) => p.length > 0);
    if (firstInvalid >= 0) {
      setExpandedKey(form.questions[firstInvalid].key);
      setError({ text: t("contentManager.survey.someQuestionsNeedAttention"), details: problems.flat() });
      return;
    }
    setSaving(true);
    setError(null);
    const description = form.description.trim() || null;
    const descriptionVi = form.descriptionVi.trim() || null;
    const stepNameVi = form.stepNameVi.trim() || null;
    const questions = form.questions.map(rowToInput);
    try {
      if (isCreate) {
        const { step: created } = await contentSurveyApi.createStep({
          stepName: form.stepName.trim(),
          stepNameVi,
          description,
          descriptionVi,
          questions,
        });
        onSaved(t("contentManager.survey.stepCreatedMessage", { name: created.stepName }));
      } else {
        await contentSurveyApi.updateStep(stepId, {
          revision: state.step.revision,
          stepName: form.stepName.trim(),
          stepNameVi,
          description,
          descriptionVi,
          status: form.status,
          questions,
        });
        onSaved(t("contentManager.survey.stepSavedMessage", { name: form.stepName.trim() }));
      }
    } catch (err) {
      setError({
        text: surveyErrorMessage(err, t("contentManager.survey.couldNotSaveStep")),
        details: errorDetails(err),
        stale: err.response?.data?.code === "STEP_MODIFIED",
      });
    } finally {
      setSaving(false);
    }
  };

  const step = state.step;
  const published = step && step.status !== "DRAFT";

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      labelledBy="update-step-title"
      className="cs-modal cs-modal--wide"
      as="form"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="cs-modal-head">
        <div>
          <h2 id="update-step-title">{isCreate ? t("contentManager.survey.createStep") : t("contentManager.survey.updateStep")}</h2>
          <p className="cs-muted">
            {isCreate
              ? t("contentManager.survey.createStepCaption")
              : step && (totalSteps
                ? t("contentManager.survey.stepOfTotal", { position: step.position, total: totalSteps })
                : t("contentManager.survey.stepPosition", { position: step.position }))}
          </p>
        </div>
        <button type="button" className="modal-close" aria-label={t("common.ui.closeAria")} onClick={onClose}>
          <CloseRoundedIcon />
        </button>
      </div>

      {state.status === "loading" && <p className="cs-muted cs-pad">{t("contentManager.survey.loadingStep")}</p>}
      {state.status === "error" && (
        <div className="cs-alert error" role="alert">
          <p>{state.message}</p>
          <button type="button" className="cs-text-btn" onClick={load}>
            {t("contentManager.detail.tryAgain")}
          </button>
        </div>
      )}

      {state.status === "ready" && (
        <>
          <label className="cs-field">
            <span className="cs-label">{t("contentManager.survey.stepName")}</span>
            <input
              className="cs-input"
              value={form.stepName}
              maxLength={255}
              onChange={(e) => set("stepName", e.target.value)}
              placeholder={t("contentManager.survey.stepNamePlaceholder")}
              autoFocus={isCreate}
            />
            {/* Bản tiếng Việt: member đọc theo ngôn ngữ đang chọn, trống = dùng bản tiếng Anh. */}
            <input
              className="cs-input"
              value={form.stepNameVi}
              maxLength={255}
              aria-label={t("contentManager.survey.stepNameViAria")}
              onChange={(e) => set("stepNameVi", e.target.value)}
              placeholder={t("contentManager.survey.stepNameViPlaceholder")}
            />
          </label>

          <label className="cs-field">
            <span className="cs-label">{t("contentManager.survey.description")}</span>
            <textarea
              className="cs-input cs-textarea"
              rows={3}
              value={form.description}
              maxLength={DESCRIPTION_MAX}
              onChange={(e) => set("description", e.target.value)}
              placeholder={t("contentManager.survey.descriptionPlaceholder")}
            />
            <span className="cs-counter">
              {form.description.length} / {DESCRIPTION_MAX}
            </span>
            <textarea
              className="cs-input cs-textarea"
              rows={3}
              value={form.descriptionVi}
              maxLength={DESCRIPTION_MAX}
              aria-label={t("contentManager.survey.descriptionViAria")}
              onChange={(e) => set("descriptionVi", e.target.value)}
              placeholder={t("contentManager.survey.descriptionViPlaceholder")}
            />
          </label>

          {!isCreate && (
            <div className="cs-field">
              <span className="cs-label">{t("contentManager.survey.status")}</span>
              <div className="cs-status-row">
                <div className="cs-segmented" role="radiogroup" aria-label={t("contentManager.survey.statusAria")}>
                  {STATUSES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={form.status === s}
                      className={form.status === s ? `active is-${s.toLowerCase()}` : ""}
                      // bước đã publish không quay về Draft được (BE: INVALID_STATUS_TRANSITION)
                      disabled={s === "DRAFT" && published}
                      title={s === "DRAFT" && published ? t("contentManager.survey.publishedCannotDraft") : undefined}
                      onClick={() => set("status", s)}
                    >
                      <span className="cs-dot" />
                      {STATUS_LABELS[s]}
                    </button>
                  ))}
                </div>
                <span className="cs-muted">{t("contentManager.survey.onlyActiveShown")}</span>
              </div>
            </div>
          )}

          <div className="cs-field">
            <div className="cs-questions-head">
              <span className="cs-label cs-label--lg">{t("contentManager.survey.questionsLabel", { count: form.questions.length })}</span>
              <div className="cs-questions-actions">
                <button type="button" className="cs-text-btn" onClick={addNewQuestion}>
                  <AddRoundedIcon />
                  {t("contentManager.survey.newQuestion")}
                </button>
              </div>
            </div>

            {form.questions.length === 0 ? (
              <p className="cs-muted cs-pad">
                {t("contentManager.survey.noQuestionsYet")}
              </p>
            ) : (
              <ul className="cs-question-list">
                {form.questions.map((q, index) => {
                  const expanded = expandedKey === q.key;
                  const summary = rowSummary(q);
                  return (
                    <li
                      key={q.key}
                      className={`cs-question ${expanded ? "expanded" : ""} ${dragKey === q.key ? "dragging" : ""}`}
                      // đang mở editor thì không kéo, để chọn chữ trong ô nhập được
                      draggable={!expanded}
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        setDragKey(q.key);
                      }}
                      onDragOver={(e) => {
                        if (!dragKey) return;
                        e.preventDefault();
                        moveQuestion(q.key);
                      }}
                      onDragEnd={() => setDragKey(null)}
                    >
                      <div className="cs-question-row">
                        <span className="cs-handle" title={t("contentManager.survey.dragToReorder")}>
                          <DragIndicatorRoundedIcon />
                        </span>
                        <span className="cs-question-info">
                          <strong>{q.title.trim() || t("contentManager.survey.untitledQuestion")}</strong>
                          <span>
                            <span className="cs-type-tag">{typeLabel(q.questionType)}</span>
                            {summary}
                            {!q.questionCode && <span className="cs-new-tag">{t("contentManager.survey.newTag")}</span>}
                          </span>
                        </span>
                        {/* Create step: không render nút reorder (chỉ cần thêm câu hỏi).
                            Update step: chỉ hiện trên mobile qua CSS, desktop dùng kéo-thả. */}
                        {!isCreate && (
                          <span className="cs-touch-reorder">
                            <button
                              type="button"
                              className="cs-reorder-btn"
                              disabled={index === 0}
                              aria-label={t("contentManager.survey.moveUpAria", "Di chuyển lên")}
                              onClick={() => moveQuestionBy(q.key, -1)}
                            >
                              <ArrowUpwardRoundedIcon />
                            </button>
                            <button
                              type="button"
                              className="cs-reorder-btn"
                              disabled={index === form.questions.length - 1}
                              aria-label={t("contentManager.survey.moveDownAria", "Di chuyển xuống")}
                              onClick={() => moveQuestionBy(q.key, 1)}
                            >
                              <ArrowDownwardRoundedIcon />
                            </button>
                          </span>
                        )}
                        <label className="cs-switch">
                          <input
                            type="checkbox"
                            checked={q.required}
                            onChange={(e) => patchQuestion(q.key, { required: e.target.checked })}
                          />
                          <span className="cs-switch-track" />
                          {t("contentManager.survey.required")}
                        </label>
                        <button
                          type="button"
                          className="cs-icon-btn cs-icon-btn--edit"
                          aria-label={t("contentManager.survey.editQuestionAria", { title: q.title || "question" })}
                          aria-expanded={expanded}
                          onClick={() => setExpandedKey(expanded ? null : q.key)}
                        >
                          <EditOutlinedIcon />
                        </button>
                        <button
                          type="button"
                          className="cs-icon-btn"
                          aria-label={t("contentManager.survey.removeQuestionAria", { title: q.title || "question" })}
                          onClick={() => setQuestions((qs) => qs.filter((x) => x.key !== q.key))}
                        >
                          <CloseRoundedIcon />
                        </button>
                      </div>
                      {expanded && (
                        <QuestionEditor
                          row={q}
                          position={index + 1}
                          onChange={(patch) => patchQuestion(q.key, patch)}
                          onDone={() => setExpandedKey(null)}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="cs-muted cs-note">
              {t("contentManager.survey.changesNote")}
            </p>
          </div>

          {error && (
            <div className="cs-alert error" role="alert">
              <p>{error.text}</p>
              {error.details?.length > 0 && (
                <ul>
                  {error.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
              {error.stale && (
                <button type="button" className="cs-text-btn" onClick={load}>
                  {t("contentManager.survey.reloadLatest")}
                </button>
              )}
            </div>
          )}

          <div className="cs-modal-actions">
            <button type="button" className="cs-ghost-btn" onClick={onClose}>
              {t("common.ui.close")}
            </button>
            <button type="submit" className="cs-primary-btn" disabled={saving}>
              {saving ? t("contentManager.detail.saving") : isCreate ? t("contentManager.survey.createStep") : t("contentManager.survey.saveChanges")}
            </button>
          </div>
        </>
      )}
    </ModalShell>
  );
}
