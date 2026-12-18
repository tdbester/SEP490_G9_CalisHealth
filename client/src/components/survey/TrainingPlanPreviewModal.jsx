import { useEffect, useMemo, useState } from "react";
import ModalShell from "../common/ModalShell";
import { DumbbellGlyph } from "./SurveyIcons";
import { useTranslation } from "react-i18next";
import {
  buildMonthCalendar,
  defaultSelectedDay,
  findDay,
  sessionForWeekday,
  weekdayInitials,
} from "../../utils/planCalendar";
import { equipmentLabel as sharedEquipmentLabel } from "../../utils/equipmentNote";
import { contentText } from "../../utils/exerciseLabels";
import "./TrainingPlanPreviewModal.css";

/**
 * Nhãn dụng cụ từ mã chuẩn — dùng chung với mọi màn hiển thị bài tập.
 *
 * <p>Hàm dùng chung tự tra cả hai dạng key (`survey....` và `member.survey....`)
 * nên hoạt động với mọi namespace; đồng thời rút gọn "Bodyweight only" thành
 * "No equipment" để chú thích không bị dài và tràn dòng.</p>
 */
function equipmentLabel(code, t) {
  if (!code) return "";
  return sharedEquipmentLabel(code, t) || code;
}

/**
 * Nội dung "Preview training plan": lịch tháng + chi tiết ngày đang chọn.
 *
 * <p>Tách riêng khỏi popup để màn "Gợi ý xây dựng lịch tập" (màn lịch tập) dùng
 * lại được — cùng một nguồn dữ liệu và cùng một cách hiển thị với popup của
 * survey nên không thể lệch nhau.</p>
 */
export function TrainingPlanPreviewContent({ plan, calendar: calendarProp, selectedDay: selectedDayProp, onSelectDay }) {
  const { t } = useTranslation("member");
  const calendar = useMemo(
    () => calendarProp ?? buildMonthCalendar(plan),
    [calendarProp, plan],
  );
  const [internalDay, setInternalDay] = useState(() => defaultSelectedDay(calendar));
  const selectedDay = selectedDayProp ?? internalDay;
  const setSelectedDay = onSelectDay ?? setInternalDay;

  // Mỗi lần đổi kế hoạch thì quay về ngày mặc định.
  useEffect(() => {
    if (!selectedDayProp) setInternalDay(defaultSelectedDay(calendar));
  }, [calendar, selectedDayProp]);

  const selected = findDay(calendar, selectedDay);
  const slot = selected?.hasSession ? sessionForWeekday(plan, selected.weekday) : undefined;

  return (
    <div className="plan-preview-body">
      <section className="plan-preview-calendar">
        <h3 className="plan-preview-heading">{t("survey.planPreview.monthCalendar")}</h3>
        <p className="plan-preview-sub">{calendar.label}</p>

        <div className="plan-preview-grid plan-preview-weekdays">
          {weekdayInitials().map((initial, i) => (
            <span key={`${initial}-${i}`}>{initial}</span>
          ))}
        </div>
        <div className="plan-preview-weeks">
          {calendar.weeks.map((week, weekIndex) => {
            const isCurrentWeek = week.some((cell) => cell?.isCurrentWeek);
            return (
              <div
                key={weekIndex}
                className={[
                  "plan-preview-grid",
                  "plan-preview-week",
                  isCurrentWeek ? "is-current-week" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {week.map((cell, dayIndex) =>
                  cell === null ? (
                    <span key={dayIndex} className="plan-preview-day plan-preview-day--empty" />
                  ) : (
                    <button
                      key={cell.day}
                      type="button"
                      className={[
                        "plan-preview-day",
                        // Ngày CÓ buổi tập: nền đậm + chữ sáng, dấu chấm nhỏ.
                        cell.hasSession ? "has-session" : "is-rest",
                        // Ngày nằm ngoài chương trình (recovery) -> mờ hơn nữa.
                        cell.isRecovery ? "is-recovery" : "",
                        cell.isToday ? "is-today" : "",
                        cell.day === selectedDay ? "is-active" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      aria-label={`${t("survey.planPreview.dayAria", { day: cell.day })}${cell.hasSession ? t("survey.planPreview.trainingDayAria") : t("survey.planPreview.recoveryDayAria")}`}
                      aria-pressed={cell.day === selectedDay}
                      onClick={() => setSelectedDay(cell.day)}
                    >
                      {cell.day}
                      {cell.hasSession && <i className="plan-preview-day__dot" aria-hidden="true" />}
                    </button>
                  ),
                )}
                {isCurrentWeek && (
                  <span className="plan-preview-week__label">
                    {t("survey.planPreview.thisWeek")}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="plan-preview-detail">
        <h3 className="plan-preview-heading">{t("survey.planPreview.selectedDay")}</h3>
        <p className="plan-preview-sub">
          {selected
            ? `${t(`survey.weekdays.${calendar.weekdayKeys[selected.weekday]}`)}, ${calendar.monthName} ${selected.day} • ${contentText(slot?.name, slot?.nameVi) ?? t("survey.planPreview.recoveryDay")}`
            : " "}
        </p>

        {slot && (
          <p className="plan-preview-duration">
            {t("survey.planPreview.durationRange", {
              // Dung dung so phut moi buoi server tinh tu ke hoach, khong bia khoang -5.
              min: plan.minutesPerSession,
              max: plan.minutesPerSession,
            })}
          </p>
        )}

        <ul className="plan-preview-exercises">
          {(slot?.exercises ?? []).map((exercise) => (
            <li key={contentText(exercise.name, exercise.nameVi) || exercise.name}>
              <span className="plan-preview-exercise-icon">
                <DumbbellGlyph />
              </span>
              <div>
                <p className="plan-preview-exercise-name">{contentText(exercise.name, exercise.nameVi)}</p>
                {exercise.detail && <p className="plan-preview-exercise-detail">{exercise.detail}</p>}
                {exercise.adapted && (
                  <p className="plan-preview-exercise-badge is-adapted">
                    {t("plan.equipmentAdapted")}
                  </p>
                )}
                {exercise.equipmentMissing && (
                  <p className="plan-preview-exercise-badge is-blocked">
                    ⚠ {t("plan.equipmentBlocked", {
                      equipment: equipmentLabel(exercise.requiredEquipment, t),
                    })}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>

        <p className="plan-preview-note">
          {t("survey.planPreview.note", {
            month: calendar.monthName,
            planLength: calendar.planLength,
            sessions: calendar.sessionDays.length,
            recovery:
              calendar.daysInMonth > calendar.planLength
                ? t("survey.planPreview.recoveryLeft", {
                    month: calendar.monthName,
                    from: calendar.planLength + 1,
                    to: calendar.daysInMonth,
                  })
                : t("survey.planPreview.recoveryNone"),
          })}
        </p>
      </section>
    </div>
  );
}

/**
 * Popup "Preview training plan" (Figma: Survey - Preview training plan): lịch tháng + chi tiết ngày đang chọn.
 * Đóng (Close / Esc / bấm nền) chỉ quay về màn Result.
 */
export default function TrainingPlanPreviewModal({ open, onClose, plan }) {
  const { t } = useTranslation("member");
  const calendar = useMemo(() => buildMonthCalendar(plan), [plan]);
  const [selectedDay, setSelectedDay] = useState(() => defaultSelectedDay(calendar));

  // Mỗi lần mở lại popup thì quay về ngày mặc định
  useEffect(() => {
    if (open) setSelectedDay(defaultSelectedDay(calendar));
  }, [open, calendar]);

  return (
    <ModalShell open={open} onClose={onClose} labelledBy="plan-preview-title" className="plan-preview">
      <header className="plan-preview-head">
        <div>
          <h2 className="plan-preview-title" id="plan-preview-title">
            {t("survey.planPreview.title")}
          </h2>
          <p className="plan-preview-sub">
            {t("survey.planPreview.caption", { name: plan.name })}
          </p>
        </div>
        <button type="button" className="plan-preview-close" onClick={onClose}>
          {t("survey.planPreview.close")}
        </button>
      </header>

      <TrainingPlanPreviewContent
        plan={plan}
        calendar={calendar}
        selectedDay={selectedDay}
        onSelectDay={setSelectedDay}
      />
    </ModalShell>
  );
}
