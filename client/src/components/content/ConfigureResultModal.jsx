import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ModalShell from "../common/ModalShell";
import { contentSurveyApi } from "../../api/contentSurvey";
import { surveyErrorMessage } from "../../api/survey";
import { DESCRIPTION_MAX, errorDetails } from "../../utils/contentSurvey";
import "./ContentSurvey.css";

/**
 * Popup Configure bước "Result and recommended plan" (F9 / F10).
 *
 * <p>Form được DỰNG TỪ SCHEMA server trả về (`fields`) chứ không hardcode từng ô: mỗi field có
 * `type` (TOGGLE / SELECT / NUMBER / TEXT), `labelKey`, `hintKey`, `min`/`max`/`unitKey` và `options`.
 * Thêm một tuỳ chọn mới ở màn kết quả chỉ cần khai báo ở backend, không phải sửa component này.</p>
 *
 * <p>Kế hoạch gợi ý (số tuần, số buổi, số phút) KHÔNG còn cấu hình ở đây: kế hoạch được dựng động
 * từ Daily Training Plan Template + nhịp tuần do Content Manager quản lý ở màn riêng.</p>
 */
export default function ConfigureResultModal({ open, stepId, onClose, onSaved }) {
  const { t } = useTranslation();
  const [state, setState] = useState({ status: "idle" });
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    setState({ status: "loading" });
    setError(null);
    contentSurveyApi
      .getResultConfig(stepId)
      .then(({ step, config, fields }) => {
        const values = {};
        (fields ?? []).forEach((field) => {
          const raw = config?.[field.key];
          if (field.type === "TOGGLE") {
            values[field.key] = raw === undefined || raw === null ? false : Boolean(raw);
          } else if (raw === undefined || raw === null) {
            values[field.key] = "";
          } else {
            values[field.key] = String(raw);
          }
        });
        setForm({
          stepName: step.stepName,
          stepNameVi: step.stepNameVi ?? "",
          description: step.description ?? "",
          descriptionVi: step.descriptionVi ?? "",
          values,
        });
        setState({ status: "ready", fields: fields ?? [] });
      })
      .catch((err) => setState({ status: "error", message: surveyErrorMessage(err, t("contentManager.survey.couldNotLoadStep")) }));
  }, [stepId, t]);

  useEffect(() => {
    if (open && stepId) load();
  }, [open, stepId, load]);

  const setValue = (key, value) =>
    setForm((f) => ({ ...f, values: { ...f.values, [key]: value } }));

  /** Chuyển giá trị form về đúng kiểu của config: boolean, số hoặc chuỗi. */
  const toConfigValue = (field, value) => {
    if (field.type === "TOGGLE") return Boolean(value);
    if (field.type === "NUMBER" || field.type === "SELECT") {
      if (value === "" || value === null || value === undefined) return null;
      const n = Number(value);
      return Number.isFinite(n) ? n : value;
    }
    return value === "" ? null : value;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!form.stepName.trim()) return setError({ text: t("contentManager.survey.stepNameRequired") });
    const invalid = state.fields.find((field) => {
      if (field.type !== "NUMBER") return false;
      const n = Number(form.values[field.key]);
      return !Number.isInteger(n) || (field.min !== null && n < field.min) || (field.max !== null && n > field.max);
    });
    if (invalid) {
      return setError({
        text: t("contentManager.survey.numberRangeError", {
          label: t(invalid.labelKey),
          min: invalid.min ?? 0,
          max: invalid.max ?? 0,
        }),
      });
    }

    setSaving(true);
    setError(null);
    try {
      const config = {};
      state.fields.forEach((field) => {
        const value = toConfigValue(field, form.values[field.key]);
        if (value !== null) config[field.key] = value;
      });
      await contentSurveyApi.updateResultConfig(stepId, {
        stepName: form.stepName.trim(),
        description: form.description.trim() || null,
        stepNameVi: form.stepNameVi?.trim() || null,
        descriptionVi: form.descriptionVi?.trim() || null,
        config,
      });
      onSaved(t("contentManager.survey.stepSavedMessage", { name: form.stepName.trim() }));
    } catch (err) {
      setError({ text: surveyErrorMessage(err, t("contentManager.survey.couldNotSaveStep")), details: errorDetails(err) });
    } finally {
      setSaving(false);
    }
  };

  /** Một field bất kỳ: cùng một chỗ render, khác nhau ở widget theo `type`. */
  const renderField = (field) => {
    const value = form.values[field.key];
    if (field.type === "TOGGLE") {
      return (
        <label key={field.key} className="cs-toggle-row">
          <span>
            <strong>{t(field.labelKey)}</strong>
            {field.hintKey && <small>{t(field.hintKey)}</small>}
          </span>
          <span className="cs-switch">
            <input type="checkbox" checked={Boolean(value)} onChange={(e) => setValue(field.key, e.target.checked)} />
            <span className="cs-switch-track" />
          </span>
        </label>
      );
    }
    if (field.type === "SELECT") {
      return (
        <label key={field.key} className="cs-field">
          <span className="cs-label">{t(field.labelKey)}</span>
          <select className="cs-input" value={value} onChange={(e) => setValue(field.key, e.target.value)}>
            <option value="">{t("contentManager.survey.noLevel")}</option>
            {(field.options ?? []).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {field.hintKey && <span className="cs-muted">{t(field.hintKey)}</span>}
        </label>
      );
    }
    if (field.type === "NUMBER") {
      return (
        <label key={field.key} className="cs-number">
          <span className="cs-label">{t(field.labelKey)}</span>
          <span className="cs-input cs-input--unit">
            <input
              type="number"
              inputMode="numeric"
              min={field.min ?? undefined}
              max={field.max ?? undefined}
              step={1}
              value={value}
              onChange={(e) => setValue(field.key, e.target.value)}
            />
            {field.unitKey && <small>{t(field.unitKey)}</small>}
          </span>
          {field.hintKey && <span className="cs-muted">{t(field.hintKey)}</span>}
        </label>
      );
    }
    return (
      <label key={field.key} className="cs-field">
        <span className="cs-label">{t(field.labelKey)}</span>
        <input className="cs-input" value={value} onChange={(e) => setValue(field.key, e.target.value)} />
        {field.hintKey && <span className="cs-muted">{t(field.hintKey)}</span>}
      </label>
    );
  };

  const toggles = state.status === "ready" && form ? state.fields.filter((field) => field.type === "TOGGLE") : [];
  const others = state.status === "ready" && form ? state.fields.filter((field) => field.type !== "TOGGLE") : [];

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      labelledBy="result-config-title"
      className="cs-modal cs-modal--wide"
      as="form"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="cs-modal-head">
        <div>
          <h2 id="result-config-title">{t("contentManager.survey.configureResult")}</h2>
          <p className="cs-muted">{t("contentManager.survey.configureResultCaption")}</p>
        </div>
        <button type="button" className="modal-close" aria-label={t("common.ui.closeAria")} onClick={onClose}>
          <CloseRoundedIcon />
        </button>
      </div>

      {state.status === "loading" && <p className="cs-muted cs-pad">{t("contentManager.survey.loadingConfiguration")}</p>}
      {state.status === "error" && (
        <div className="cs-alert error" role="alert">
          <p>{state.message}</p>
          <button type="button" className="cs-text-btn" onClick={load}>
            {t("contentManager.detail.tryAgain")}
          </button>
        </div>
      )}

      {state.status === "ready" && form && (
        <>
          <label className="cs-field">
            <span className="cs-label">{t("contentManager.survey.stepName")}</span>
            <input className="cs-input" value={form.stepName} maxLength={255} onChange={(e) => setForm((f) => ({ ...f, stepName: e.target.value }))} />
          </label>

          <label className="cs-field">
            <span className="cs-label">{t("contentManager.survey.stepNameVi")}</span>
            <input className="cs-input" value={form.stepNameVi ?? ""} maxLength={255} onChange={(e) => setForm((f) => ({ ...f, stepNameVi: e.target.value }))} />
          </label>

          <label className="cs-field">
            <span className="cs-label">{t("contentManager.survey.description")}</span>
            <textarea
              className="cs-input cs-textarea"
              rows={3}
              value={form.description}
              maxLength={DESCRIPTION_MAX}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
            <span className="cs-counter">
              {form.description.length} / {DESCRIPTION_MAX}
            </span>
          </label>

          <label className="cs-field">
            <span className="cs-label">{t("contentManager.survey.descriptionVi")}</span>
            <textarea
              className="cs-input cs-textarea"
              rows={3}
              value={form.descriptionVi ?? ""}
              maxLength={DESCRIPTION_MAX}
              onChange={(e) => setForm((f) => ({ ...f, descriptionVi: e.target.value }))}
            />
            <span className="cs-counter">
              {(form.descriptionVi ?? "").length} / {DESCRIPTION_MAX}
            </span>
          </label>

          {toggles.length > 0 && (
            <div className="cs-field">
              <span className="cs-label cs-label--lg">{t("contentManager.survey.resultScreen")}</span>
              {toggles.map(renderField)}
            </div>
          )}

          {others.length > 0 && <div className="cs-field">{others.map(renderField)}</div>}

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
            </div>
          )}

          <div className="cs-modal-actions">
            <button type="button" className="cs-ghost-btn" onClick={onClose}>
              {t("common.ui.close")}
            </button>
            <button type="submit" className="cs-primary-btn" disabled={saving}>
              {saving ? t("contentManager.detail.saving") : t("contentManager.survey.saveChanges")}
            </button>
          </div>
        </>
      )}
    </ModalShell>
  );
}
