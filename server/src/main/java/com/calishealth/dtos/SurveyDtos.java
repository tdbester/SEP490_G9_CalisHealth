package com.calishealth.dtos;

import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class SurveyDtos {

    // ---------- Definition (GET /api/surveys/{surveyCode}) ----------

    public record SurveyDefinitionResponse(
            String surveyCode,
            String surveyName,
            String description,
            int version,
            List<StepResponse> steps,
            /** Bước "Result and recommended plan" đang ACTIVE; null nếu survey không có. Không nằm trong steps. */
            ResultStepResponse result) {}

    public record ResultStepResponse(String stepCode, String stepName, String description, ResultConfig config) {}

    /**
     * Cấu hình bước RESULT (lưu ở survey_steps.result_config). Level của member được tính từ level criteria;
     * các field dưới đây quyết định phần kết quả hiển thị và kế hoạch gợi ý.
     */
    public record ResultConfig(
            @NotNull(message = "showLevelBreakdown is required") Boolean showLevelBreakdown,
            @NotNull(message = "showPlanPreview is required") Boolean showPlanPreview,
            @NotNull(message = "planDurationWeeks is required")
            @Min(value = 1, message = "planDurationWeeks must be between 1 and 52")
            @Max(value = 52, message = "planDurationWeeks must be between 1 and 52") Integer planDurationWeeks,
            @NotNull(message = "sessionsPerWeek is required")
            @Min(value = 1, message = "sessionsPerWeek must be between 1 and 7")
            @Max(value = 7, message = "sessionsPerWeek must be between 1 and 7") Integer sessionsPerWeek,
            @NotNull(message = "minutesPerSession is required")
            @Min(value = 10, message = "minutesPerSession must be between 10 and 180")
            @Max(value = 180, message = "minutesPerSession must be between 10 and 180") Integer minutesPerSession,
            /** Level dùng khi member bỏ qua level test hoặc không đạt tiêu chí nào; null = không gán level. */
            Long fallbackFitnessLevelId) {

        public static ResultConfig defaults() {
            return new ResultConfig(true, true, 4, 3, 30, null);
        }
    }

    public record StepResponse(
            String stepCode,
            String stepName,
            /** Bản tiếng Việt của tên bước; null = chưa dịch, client hiển thị {@code stepName}. */
            String stepNameVi,
            String description,
            String descriptionVi,
            int sortOrder,
            List<QuestionResponse> questions) {}

    public record QuestionResponse(
            String questionCode,
            String questionText,
            /** Bản tiếng Việt; null = chưa dịch. */
            String questionTextVi,
            String description,
            String descriptionVi,
            String questionType,
            boolean required,
            JsonNode validationRules,
            JsonNode displayConfig,
            String unit,
            JsonNode defaultValue,
            int sortOrder,
            JsonNode conditionalRules,
            List<OptionResponse> options) {}

    public record OptionResponse(
            String optionCode,
            String label,
            /** Bản tiếng Việt của nhãn; null = chưa dịch. */
            String labelVi,
            String value,
            int sortOrder) {

        public OptionResponse(String optionCode, String label, String value, int sortOrder) {
            this(optionCode, label, null, value, sortOrder);
        }
    }

    // ---------- Sessions ----------

    public record StartSessionRequest(
            @NotBlank(message = "surveyCode is required")
            @Size(max = 64, message = "surveyCode must be at most 64 characters") String surveyCode) {}

    /**
     * surveyVersion (tùy chọn): version mà frontend đang hiển thị; khác version của phiên -> 409.
     */
    public record SaveAnswersRequest(
            Integer surveyVersion,
            @NotNull(message = "answers is required")
            @Size(min = 1, max = 100, message = "answers must contain 1 to 100 items")
            List<@Valid @NotNull(message = "answer item must not be null") AnswerItem> answers) {}

    /**
     * 1 câu trả lời: chỉ nhận questionCode + value. Phân biệt rõ:
     * - thiếu key "value"   -> lỗi VALUE_MISSING
     * - "value": null        -> xóa câu trả lời đã lưu
     * - field lạ (vd questionType, required) -> lỗi UNKNOWN_FIELD, backend không tin cấu hình từ client
     */
    public static class AnswerItem {
        @NotBlank(message = "questionCode is required")
        @Size(max = 64, message = "questionCode must be at most 64 characters")
        private String questionCode;

        private JsonNode value;
        private boolean valuePresent;
        private final Map<String, Object> unknownFields = new LinkedHashMap<>();

        public AnswerItem() {
        }

        public static AnswerItem of(String questionCode, JsonNode value) {
            AnswerItem item = new AnswerItem();
            item.setQuestionCode(questionCode);
            item.setValue(value);
            return item;
        }

        public String getQuestionCode() {
            return questionCode;
        }

        public void setQuestionCode(String questionCode) {
            this.questionCode = questionCode;
        }

        public JsonNode getValue() {
            return value;
        }

        /** Jackson gọi setter này cả khi JSON là null (-> NullNode), không gọi khi thiếu key. */
        public void setValue(JsonNode value) {
            this.value = value;
            this.valuePresent = true;
        }

        @JsonIgnore
        public boolean isValuePresent() {
            return valuePresent;
        }

        @JsonAnySetter
        public void addUnknownField(String name, Object fieldValue) {
            unknownFields.put(name, fieldValue);
        }

        @JsonIgnore
        public Map<String, Object> getUnknownFields() {
            return unknownFields;
        }
    }

    public record SessionResponse(
            Long sessionId,
            String surveyCode,
            int surveyVersion,
            String status,
            LocalDateTime startedAt,
            LocalDateTime completedAt,
            LocalDateTime skippedAt,
            LocalDateTime updatedAt,
            /** Bước đầu tiên còn thiếu câu bắt buộc (null nếu đã đủ) - để frontend tiếp tục đúng chỗ. */
            String currentStepCode,
            List<SessionStepResponse> steps) {}

    public record SessionStepResponse(
            String stepCode,
            int sortOrder,
            /** Đủ mọi câu bắt buộc đang áp dụng và không còn câu trả lời "không áp dụng". */
            boolean complete,
            List<SessionQuestionResponse> questions) {}

    public record SessionQuestionResponse(
            String questionCode,
            /** false = điều kiện hiển thị đang không thỏa với các câu trả lời hiện tại. */
            boolean applicable,
            boolean required,
            boolean answered,
            JsonNode value) {}

    public record SessionSummaryResponse(
            Long sessionId,
            String surveyCode,
            int surveyVersion,
            String status,
            LocalDateTime startedAt,
            LocalDateTime completedAt,
            LocalDateTime skippedAt) {}

    /**
     * Kết quả bấm "Start my training plan": kế hoạch đã bắt đầu với level và nhịp tuần đã lưu.
     */
    public record PlanStartResponse(
            Long sessionId,
            String levelName,
            String planName,
            int weeks,
            int sessionsPerWeek,
            int minutesPerSession,
            List<PlanDayItem> rhythm,
            LocalDateTime startedAt) {}

    // ---------- Result (GET /api/survey-sessions/{id}/result) ----------

    public record SurveyResultResponse(
            Long sessionId,
            String surveyCode,
            int surveyVersion,
            LocalDateTime completedAt,
            LevelAssessment assessment) {}

    /**
     * Ảnh chụp kết quả chấm level, lưu nguyên ở survey_level_results.breakdown để màn Result hiển thị lại
     * đúng như lúc chấm dù bộ luật / cấu hình bước Result đổi về sau.
     */
    public record LevelAssessment(
            /** RULES | FALLBACK | NONE */
            String method,
            /** Lý do không chấm được theo luật (null khi method = RULES), vd NO_RULE_SET, MISSING_REQUIRED_ANSWER. */
            String reason,
            LevelItem level,
            /** Thang level của bộ luật, thấp -> cao (rỗng nếu không có bộ luật). */
            List<LevelItem> levels,
            BigDecimal totalScore,
            String summary,
            boolean showLevelBreakdown,
            boolean showPlanPreview,
            List<CriterionResultItem> criteria,
            /** null khi level không có kế hoạch gợi ý. */
            PlanResponse plan,
            LocalDateTime evaluatedAt) {}

    /** rank null khi level không thuộc thang của bộ luật (vd level dự phòng khi chưa có bộ luật). */
    public record LevelItem(Long id, String name, Integer rank) {}

    public record CriterionResultItem(
            String criterionCode,
            String label,
            String questionCode,
            BigDecimal value,
            String unit,
            BigDecimal score,
            BigDecimal weight,
            String levelName,
            String bandLabel,
            boolean scored) {}

    public record PlanResponse(
            String name,
            String description,
            /** Bản tiếng Việt của {@code name}; null khi chưa có bản dịch. */
            String nameVi,
            /** Bản tiếng Việt của {@code description}; null khi chưa có bản dịch. */
            String descriptionVi,
            String note,
            int weeks,
            int sessionsPerWeek,
            int minutesPerSession,
            /** Lịch 1 tuần: các ngày có buổi tập, buổi lặp vòng theo danh sách sessions của Recommendation. */
            List<PlanDayItem> rhythm) {}

    /** day: MON..SUN */
    public record PlanDayItem(
            String day,
            String name,
            /** Bản tiếng Việt của {@code name}; null khi chưa có bản dịch. */
            String nameVi,
            List<PlanExerciseItem> exercises) {}

    /**
     * Một bài tập trong nhịp tuần của kế hoạch.
     *
     * @param name             tên bài
     * @param detail           "3 × 12 reps · rest 60s"
     * @param equipment        mã dụng cụ của bài
     * @param requiredEquipment mã dụng cụ bắt buộc của bài gốc (null khi không cần dụng cụ)
     * @param adapted          true khi bài đã bị điều chỉnh theo dụng cụ member có
     * @param equipmentMissing true khi member thiếu dụng cụ để làm bài này
     */
    public record PlanExerciseItem(
            String name,
            /** Bản tiếng Việt của {@code name}; null khi chưa có bản dịch. */
            String nameVi,
            String detail,
            String equipment,
            String requiredEquipment,
            boolean adapted,
            boolean equipmentMissing
    ) {
        /** Ctor cũ — bài không bị điều chỉnh theo dụng cụ và chưa có bản dịch. */
        public PlanExerciseItem(String name, String detail) {
            this(name, null, detail, null, null, false, false);
        }
    }

    /** JSON cấu hình ở level_rule_outcomes.recommendation. */
    public record Recommendation(String planName, String description, String note, List<SessionTemplate> sessions) {}

    public record SessionTemplate(String name, List<PlanExerciseItem> exercises) {}
}
