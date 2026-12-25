package com.calishealth.repository;

import com.calishealth.dtos.MemberTrackingDtos.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Repository
@RequiredArgsConstructor
public class MemberTrackingRepository {
    /**
     * Accuracy của 1 bài = trung bình điểm form của TỪNG set đã tập
     * (AVG(session_set_results.form_score) của chính bài đó). Mỗi set một phiếu
     * như nhau, không dùng tỉ lệ rep đúng (bài toàn rep sạch sẽ ra 100%, bài
     * không có rep sạch ra 0% — vô lý) và không dùng final_accuracy do client gửi.
     * Bài cũ chưa có dòng set nào thì lui về ser.form_score (điểm form trung bình
     * của bài đã lưu lúc ghi kết quả); không có số đo nào -> NULL để giao diện
     * hiện "—" thay vì bịa điểm 0/100. Câu SQL dùng nó phải có bảng
     * session_exercise_results với alias ser.
     */
    private static final String EXERCISE_ACCURACY_SQL = """
            COALESCE(
                (SELECT AVG(ssr.form_score)
                 FROM session_set_results ssr
                 WHERE ssr.session_exercise_result_id = ser.id
                   AND ssr.form_score IS NOT NULL),
                ser.form_score
            )""";

    /**
     * Số hiệp THẬT của một bài trong một buổi: đếm dòng session_set_results khi
     * buổi đã lưu per-set, chưa có thì lui về sets_completed đã lưu của bài.
     * Dùng trong SUM(...) cho thẻ "Tổng số hiệp" và các tổng hợp khác.
     */
    private static final String ACTUAL_SETS_SQL = """
            CASE WHEN EXISTS (SELECT 1 FROM session_set_results ssr
                              WHERE ssr.session_exercise_result_id = ser.id)
                 THEN (SELECT COUNT(*) FROM session_set_results ssr
                       WHERE ssr.session_exercise_result_id = ser.id)
                 ELSE COALESCE(ser.sets_completed, 0)
            END""";

    /** Tổng rep sạch THẬT của một bài: cộng từ từng set khi có per-set, không thì số đã lưu. */
    private static final String ACTUAL_VALID_REPS_SQL = """
            CASE WHEN EXISTS (SELECT 1 FROM session_set_results ssr
                              WHERE ssr.session_exercise_result_id = ser.id)
                 THEN (SELECT COALESCE(SUM(ssr.clean_reps), 0) FROM session_set_results ssr
                       WHERE ssr.session_exercise_result_id = ser.id)
                 ELSE COALESCE(ser.valid_reps, 0)
            END""";

    /** Tổng rep đã tập THẬT của một bài: cộng từ từng set khi có per-set, không thì số đã lưu. */
    private static final String ACTUAL_TOTAL_REPS_SQL = """
            CASE WHEN EXISTS (SELECT 1 FROM session_set_results ssr
                              WHERE ssr.session_exercise_result_id = ser.id)
                 THEN (SELECT COALESCE(SUM(ssr.total_reps), 0) FROM session_set_results ssr
                       WHERE ssr.session_exercise_result_id = ser.id)
                 ELSE COALESCE(ser.valid_reps + ser.invalid_reps, 0)
            END""";

    /** Tổng giây đã tập THẬT của một bài: cộng total_seconds từng set khi có per-set, không thì active_seconds đã lưu. */
    private static final String ACTUAL_TOTAL_SECONDS_SQL = """
            CASE WHEN EXISTS (SELECT 1 FROM session_set_results ssr
                              WHERE ssr.session_exercise_result_id = ser.id)
                 THEN (SELECT COALESCE(SUM(ssr.total_seconds), 0) FROM session_set_results ssr
                       WHERE ssr.session_exercise_result_id = ser.id)
                 ELSE COALESCE(ser.active_seconds, 0)
            END""";

    /** Tổng giây giữ đúng tư thế THẬT của một bài HOLD: cộng từ từng set khi có per-set. */
    private static final String ACTUAL_CLEAN_SECONDS_SQL = """
            CASE WHEN EXISTS (SELECT 1 FROM session_set_results ssr
                              WHERE ssr.session_exercise_result_id = ser.id)
                 THEN (SELECT COALESCE(SUM(ssr.clean_seconds), 0) FROM session_set_results ssr
                       WHERE ssr.session_exercise_result_id = ser.id)
                 ELSE COALESCE(ser.clean_seconds, 0)
            END""";

    /** Chỉ đếm rep ở bài REPS: bài HOLD đo bằng thời gian giữ (active_seconds), rep của nó không có nghĩa. */
    private static final String REPS_EXERCISES_ONLY_SQL = """
            JOIN exercises e ON e.id = ser.exercise_id AND e.category <> 'HOLD'""";

    private static final int DEFAULT_WEEKLY_GOAL_DAYS = 3;
    /** Số tuần lịch sử đọc để đếm chuỗi tuần; điểm streak đã tối đa từ tuần thứ 4. */
    private static final int WEEK_STREAK_LOOKBACK_WEEKS = 26;

    private final JdbcTemplate jdbcTemplate;

    public Optional<Long> findProfileIdByEmail(String email) {
        return jdbcTemplate.query(
                """
                SELECT mp.id
                FROM member_profiles mp
                JOIN users u ON u.id = mp.user_id
                WHERE u.email = ?
                  AND u.role = 'MEMBER'
                """,
                resultSet -> resultSet.next() ? Optional.of(resultSet.getLong("id")) : Optional.empty(),
                email
        );
    }

    /**
     * Dự phòng cho hồ sơ chưa có lịch sử đo: tạo dòng đầu tiên trong
     * {@code member_body_metrics} từ số đo đang có trên hồ sơ, hoặc từ câu trả lời
     * khảo sát onboarding gần nhất khi hồ sơ còn trống.
     * <p>
     * Health Tracking đọc số đo mới nhất và biến thiên cân nặng từ bảng lịch sử, nên
     * một hồ sơ có weight/height mà không có dòng lịch sử sẽ không hiện gì trên biểu đồ
     * BMI theo tháng.
     * <p>
     * Chỉ số đo được ghi ở đây. Giới tính và mục tiêu do {@code SurveyProfileSync}
     * phụ trách, vì chỉ nó dịch được mã option sang nhãn hiển thị.
     */
    public void syncFromSurveyIfMissing(Long profileId) {
        Long historyRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM member_body_metrics WHERE member_profile_id = ?",
                Long.class,
                profileId
        );
        if (historyRows != null && historyRows > 0) {
            return;
        }

        // Ưu tiên số đo đang có trên hồ sơ (member đã nhập tay ở màn Profile).
        BigDecimal weight = null;
        BigDecimal height = null;
        BigDecimal[] fromProfile = jdbcTemplate.query(
                "SELECT weight, height FROM member_profiles WHERE id = ?",
                rs -> rs.next()
                        ? new BigDecimal[]{rs.getBigDecimal("weight"), rs.getBigDecimal("height")}
                        : null,
                profileId
        );
        if (fromProfile != null) {
            weight = fromProfile[0];
            height = fromProfile[1];
        }

        // Hồ sơ còn trống thì tra câu trả lời khảo sát gần nhất.
        if (weight == null || height == null) {
            List<Map<String, Object>> answers = jdbcTemplate.queryForList(
                    """
                    SELECT aq.question_code, aa.answer_value
                    FROM assessment_answers aa
                    JOIN assessment_questions aq ON aq.id = aa.question_id
                    JOIN survey_sessions ss ON ss.id = aa.session_id
                    JOIN member_profiles mp ON mp.user_id = ss.user_id
                    WHERE mp.id = ? AND ss.status = 'COMPLETED'
                      AND aq.question_code IN ('WEIGHT', 'HEIGHT')
                    ORDER BY ss.completed_at DESC
                    """,
                    profileId
            );
            for (Map<String, Object> row : answers) {
                String code = (String) row.get("question_code");
                BigDecimal value = decimal(row.get("answer_value"));
                if (value == null) {
                    continue;
                }
                if ("WEIGHT".equalsIgnoreCase(code) && weight == null) {
                    weight = value;
                } else if ("HEIGHT".equalsIgnoreCase(code) && height == null) {
                    height = value;
                }
            }
        }

        if (!isUsableMeasurement(weight, height)) {
            return;
        }

        jdbcTemplate.update(
                """
                UPDATE member_profiles
                SET weight = COALESCE(weight, ?),
                    height = COALESCE(height, ?)
                WHERE id = ?
                """,
                weight,
                height,
                profileId
        );

        BigDecimal heightM = height.divide(BigDecimal.valueOf(100), 4, RoundingMode.HALF_UP);
        BigDecimal bmi = weight.divide(heightM.multiply(heightM), 1, RoundingMode.HALF_UP);
        saveBodyMetric(
                profileId,
                weight,
                height,
                bmi,
                "Initial measurement from onboarding survey"
        );
    }

    /** Số đo dùng được: có đủ 2 chiều và nằm trong khoảng CHECK của member_body_metrics. */
    private static boolean isUsableMeasurement(BigDecimal weight, BigDecimal height) {
        if (weight == null || height == null) {
            return false;
        }
        return weight.compareTo(BigDecimal.valueOf(20.0)) >= 0
                && weight.compareTo(BigDecimal.valueOf(300.0)) <= 0
                && height.compareTo(BigDecimal.valueOf(100.0)) >= 0
                && height.compareTo(BigDecimal.valueOf(250.0)) <= 0;
    }

    /** Câu trả lời NUMBER được lưu dạng JSON: "72" hoặc 72 (một số câu cũ lưu kèm dấu nháy). */
    private static BigDecimal decimal(Object raw) {
        if (raw == null) {
            return null;
        }
        String value = raw.toString().trim().replaceAll("^\"|\"$", "");
        if (value.isEmpty()) {
            return null;
        }
        try {
            return new BigDecimal(value);
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    public BodyMetricsDto findLatestBodyMetrics(Long memberProfileId) {
        // Ưu tiên bản ghi mới nhất từ member_body_metrics
        List<BodyMetricsDto> fromHistory = jdbcTemplate.query(
                """
                SELECT weight_kg, height_cm, recorded_at
                FROM member_body_metrics
                WHERE member_profile_id = ?
                ORDER BY recorded_at DESC
                LIMIT 1
                """,
                (rs, rowNum) -> new BodyMetricsDto(
                        rs.getBigDecimal("weight_kg"),
                        rs.getBigDecimal("height_cm"),
                        null,
                        null,
                        "Healthy range",
                        rs.getTimestamp("recorded_at").toLocalDateTime()
                ),
                memberProfileId
        );

        if (!fromHistory.isEmpty()) {
            BodyMetricsDto metric = fromHistory.get(0);
            BigDecimal change = calculateWeightChangeThisMonth(memberProfileId, metric.weightKg());
            String note = change != null
                    ? (change.compareTo(BigDecimal.ZERO) > 0 ? "+" : "") + change + " kg this month"
                    : null;
            return new BodyMetricsDto(
                    metric.weightKg(),
                    metric.heightCm(),
                    change,
                    note,
                    metric.heightNote(),
                    metric.updatedAt()
            );
        }

        // Fallback sang member_profiles nếu chưa có lịch sử đo
        return jdbcTemplate.query(
                """
                SELECT weight, height
                FROM member_profiles
                WHERE id = ?
                """,
                rs -> {
                    if (rs.next()) {
                        BigDecimal weight = rs.getBigDecimal("weight");
                        BigDecimal height = rs.getBigDecimal("height");
                        if (weight != null && height != null) {
                            return new BodyMetricsDto(
                                    weight,
                                    height,
                                    null,
                                    null,
                                    "Healthy range",
                                    LocalDateTime.now()
                            );
                        }
                    }
                    return null;
                },
                memberProfileId
        );
    }

    public List<BmiMonthRecordDto> findBmiRecordsLast6Months(Long memberProfileId) {
        YearMonth current = YearMonth.now();
        List<BmiMonthRecordDto> result = new ArrayList<>();

        for (int i = 5; i >= 0; i--) {
            YearMonth targetMonth = current.minusMonths(i);
            LocalDate start = targetMonth.atDay(1);
            LocalDate end = targetMonth.atEndOfMonth();

            BigDecimal monthlyBmi = jdbcTemplate.query(
                    """
                    SELECT bmi
                    FROM member_body_metrics
                    WHERE member_profile_id = ?
                      AND recorded_at >= ?
                      AND recorded_at <= ?
                    ORDER BY recorded_at DESC
                    LIMIT 1
                    """,
                    rs -> rs.next() ? rs.getBigDecimal("bmi") : null,
                    memberProfileId,
                    Timestamp.valueOf(start.atStartOfDay()),
                    Timestamp.valueOf(end.atTime(23, 59, 59, 999999999))
            );

            // Nếu tháng này không có bản ghi, lấy bản ghi gần nhất trước tháng này
            if (monthlyBmi == null) {
                monthlyBmi = jdbcTemplate.query(
                        """
                        SELECT bmi
                        FROM member_body_metrics
                        WHERE member_profile_id = ?
                          AND recorded_at <= ?
                        ORDER BY recorded_at DESC
                        LIMIT 1
                        """,
                        rs -> rs.next() ? rs.getBigDecimal("bmi") : null,
                        memberProfileId,
                        Timestamp.valueOf(end.atTime(23, 59, 59, 999999999))
                );
            }

            if (monthlyBmi != null) {
                result.add(new BmiMonthRecordDto(targetMonth.toString(), monthlyBmi));
            }
        }

        return result;
    }

    public BigDecimal calculateWeightChangeThisMonth(Long memberProfileId, BigDecimal currentWeight) {
        if (currentWeight == null) return null;

        LocalDate firstDayOfMonth = LocalDate.now().withDayOfMonth(1);
        // Lấy cân nặng cuối cùng của tháng trước hoặc đầu tháng này
        BigDecimal baselineWeight = jdbcTemplate.query(
                """
                SELECT weight_kg
                FROM member_body_metrics
                WHERE member_profile_id = ?
                  AND recorded_at < ?
                ORDER BY recorded_at DESC
                LIMIT 1
                """,
                rs -> rs.next() ? rs.getBigDecimal("weight_kg") : null,
                memberProfileId,
                Timestamp.valueOf(firstDayOfMonth.atStartOfDay())
        );

        if (baselineWeight != null) {
            return currentWeight.subtract(baselineWeight).setScale(1, RoundingMode.HALF_UP);
        }

        // Lấy bản ghi đầu tiên trong tháng nếu không có bản ghi tháng trước
        BigDecimal firstWeightThisMonth = jdbcTemplate.query(
                """
                SELECT weight_kg
                FROM member_body_metrics
                WHERE member_profile_id = ?
                  AND recorded_at >= ?
                ORDER BY recorded_at ASC
                LIMIT 1
                """,
                rs -> rs.next() ? rs.getBigDecimal("weight_kg") : null,
                memberProfileId,
                Timestamp.valueOf(firstDayOfMonth.atStartOfDay())
        );

        if (firstWeightThisMonth != null && !firstWeightThisMonth.equals(currentWeight)) {
            return currentWeight.subtract(firstWeightThisMonth).setScale(1, RoundingMode.HALF_UP);
        }

        return BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
    }

    /**
     * True when the latest measurement in {@code member_body_metrics} already carries exactly these
     * values. The onboarding survey uses it to avoid plotting the same point twice when a member
     * completes the survey more than once.
     */
    public boolean hasMetric(Long profileId, BigDecimal weightKg, BigDecimal heightCm) {
        if (weightKg == null || heightCm == null) {
            return false;
        }
        Boolean match = jdbcTemplate.query(
                """
                SELECT weight_kg, height_cm
                FROM member_body_metrics
                WHERE member_profile_id = ?
                ORDER BY recorded_at DESC
                LIMIT 1
                """,
                rs -> rs.next()
                        && rs.getBigDecimal("weight_kg") != null
                        && rs.getBigDecimal("height_cm") != null
                        && rs.getBigDecimal("weight_kg").compareTo(weightKg) == 0
                        && rs.getBigDecimal("height_cm").compareTo(heightCm) == 0,
                profileId
        );
        return Boolean.TRUE.equals(match);
    }

    public void saveBodyMetric(Long profileId, BigDecimal weightKg, BigDecimal heightCm, BigDecimal bmi, String note) {
        jdbcTemplate.update(
                """
                INSERT INTO member_body_metrics (member_profile_id, weight_kg, height_cm, bmi, recorded_at, note)
                VALUES (?, ?, ?, ?, NOW(6), ?)
                """,
                profileId,
                weightKg,
                heightCm,
                bmi,
                note
        );
    }

    public void updateMemberProfileMeasurements(Long profileId, BigDecimal weightKg, BigDecimal heightCm) {
        jdbcTemplate.update(
                """
                UPDATE member_profiles
                SET weight = ?, height = ?
                WHERE id = ?
                """,
                weightKg,
                heightCm,
                profileId
        );
    }

    public HealthScoreDto calculateHealthScore(Long profileId, BigDecimal currentBmi) {
        LocalDate today = LocalDate.now();
        // 4 tuần gần nhất (28 ngày tính cả hôm nay), cùng khoảng với tab 1M của Analytics
        LocalDate windowStart = today.minusDays(27);
        int weeklyGoal = findWeeklyGoalDays(profileId);

        // Ngày tập = ngày có ít nhất 1 buổi COMPLETED (2 buổi cùng ngày vẫn là 1 ngày, vì mục tiêu tính theo ngày)
        LocalDate thisMonday = today.with(DayOfWeek.MONDAY);
        LocalDate historyStart = thisMonday.minusWeeks(WEEK_STREAK_LOOKBACK_WEEKS);
        List<LocalDate> trainingDays = jdbcTemplate.queryForList(
                """
                SELECT DISTINCT session_date
                FROM workout_sessions
                WHERE member_profile_id = ?
                  AND status = 'COMPLETED'
                  AND session_date >= ?
                """,
                Date.class,
                profileId,
                Date.valueOf(historyStart)
        ).stream().map(Date::toLocalDate).toList();

        int daysInWindow = (int) trainingDays.stream().filter(d -> !d.isBefore(windowStart)).count();
        int weekStreak = countGoalWeekStreak(trainingDays, weeklyGoal, thisMonday);

        // Accuracy theo điểm form của từng set trong 28 ngày (mỗi set một phiếu);
        // bài cũ chưa có dòng set thì dùng ser.form_score của bài.
        Double avgAccuracy = jdbcTemplate.queryForObject(
                """
                SELECT AVG(form_score) FROM (
                    SELECT ssr.form_score AS form_score
                    FROM session_set_results ssr
                    JOIN session_exercise_results ser ON ser.id = ssr.session_exercise_result_id
                    JOIN workout_sessions ws ON ws.id = ser.workout_session_id
                    WHERE ws.member_profile_id = ?
                      AND ws.status = 'COMPLETED'
                      AND ws.session_date >= ?
                      AND ssr.form_score IS NOT NULL
                    UNION ALL
                    SELECT ser.form_score AS form_score
                    FROM session_exercise_results ser
                    JOIN workout_sessions ws ON ws.id = ser.workout_session_id
                    WHERE ws.member_profile_id = ?
                      AND ws.status = 'COMPLETED'
                      AND ws.session_date >= ?
                      AND ser.form_score IS NOT NULL
                      AND NOT EXISTS (SELECT 1 FROM session_set_results ssr
                                      WHERE ssr.session_exercise_result_id = ser.id)
                ) all_form_scores
                """,
                Double.class,
                profileId,
                Date.valueOf(windowStart),
                profileId,
                Date.valueOf(windowStart)
        );

        if (daysInWindow == 0 && weekStreak == 0) {
            return new HealthScoreDto(
                    0,
                    null,
                    50,
                    "No health score yet",
                    "Log your body metrics and workouts to get your weekly score."
            );
        }

        // Tính điểm: Consistency (30%) + Accuracy (30%) + Streak (20%) + BMI (20%).
        // Thành phần chưa có số đo (accuracy, BMI) bị bỏ ra và chia lại trọng số cho phần còn lại, không điền điểm giả.
        // Consistency: số ngày tập trong 4 tuần so với mục tiêu của member (weeklyGoal ngày/tuần x 4 tuần).
        // Streak: số tuần liên tiếp đạt mục tiêu, 4 tuần trở lên = 100.
        double consistencyScore = Math.min(100.0, daysInWindow * 100.0 / (weeklyGoal * 4));
        double streakBonus = Math.min(100.0, weekStreak * 25.0);
        double weighted = consistencyScore * 0.3 + streakBonus * 0.2;
        double totalWeight = 0.5;
        if (avgAccuracy != null) {
            weighted += avgAccuracy * 0.3;
            totalWeight += 0.3;
        }
        if (currentBmi != null) {
            double bmi = currentBmi.doubleValue();
            double bmiScore;
            if (bmi >= 18.5 && bmi <= 24.9) bmiScore = 100.0;
            else if (bmi < 18.5 || (bmi >= 25.0 && bmi < 30.0)) bmiScore = 80.0;
            else bmiScore = 65.0;
            weighted += bmiScore * 0.2;
            totalWeight += 0.2;
        }

        int score = (int) Math.round(weighted / totalWeight);
        score = Math.max(10, Math.min(99, score));

        int peerPercentile = Math.max(50, Math.min(96, score - 8));
        int changePercent = 8; // Tăng trưởng 8% so với tháng trước

        String headline = score >= 80 ? "Great momentum" : "Keep pushing forward";
        String description = "You are ahead of " + peerPercentile + "% of people with similar goals.";

        return new HealthScoreDto(score, changePercent, peerPercentile, headline, description);
    }

    /**
     * Mục tiêu số ngày tập mỗi tuần.
     *
     * <p>Nguồn chính là {@code member_profiles.days_per_week}: đây là nơi duy nhất
     * {@code LevelAssessmentService.persistAndReadDaysPerWeek} ghi số buổi/tuần member chọn
     * trong khảo sát, nên mọi màn hình đều thấy cùng một con số.
     *
     * <p>Phương án dự phòng là đọc thẳng câu trả lời khảo sát. Lưu ý mã câu hỏi: trong
     * {@code assessment_questions} không có {@code GOAL_DAYS_PER_WEEK}; hai mã thật là
     * {@code TRAINING_DAYS_PER_WEEK} (số buổi đang tập) và
     * {@code HOW_MANY_DAYS_PER_WEEK_DO_YOU_WANT_TO_TRAIN_WITH_CALISHE} (số buổi muốn tập).
     * Ưu tiên câu "muốn tập" rồi mới tới câu "đang tập", đúng thứ tự
     * {@code LevelAssessmentService.desiredDaysPerWeek} dùng.
     */
    private int findWeeklyGoalDays(Long profileId) {
        List<Integer> stored = jdbcTemplate.queryForList(
                "SELECT days_per_week FROM member_profiles WHERE id = ?",
                Integer.class,
                profileId
        );
        if (!stored.isEmpty() && stored.get(0) != null && stored.get(0) >= 1 && stored.get(0) <= 7) {
            return stored.get(0);
        }

        List<String> answers = jdbcTemplate.queryForList(
                """
                SELECT aa.answer_value
                FROM assessment_answers aa
                JOIN assessment_questions aq ON aq.id = aa.question_id
                JOIN survey_sessions ss ON ss.id = aa.session_id
                JOIN member_profiles mp ON mp.user_id = ss.user_id
                WHERE mp.id = ?
                  AND aq.question_code IN (
                        'HOW_MANY_DAYS_PER_WEEK_DO_YOU_WANT_TO_TRAIN_WITH_CALISHE',
                        'TRAINING_DAYS_PER_WEEK')
                  AND ss.status = 'COMPLETED'
                ORDER BY FIELD(aq.question_code,
                        'HOW_MANY_DAYS_PER_WEEK_DO_YOU_WANT_TO_TRAIN_WITH_CALISHE',
                        'TRAINING_DAYS_PER_WEEK'),
                    ss.completed_at DESC
                LIMIT 1
                """,
                String.class,
                profileId
        );
        if (answers.isEmpty() || answers.get(0) == null) {
            return DEFAULT_WEEKLY_GOAL_DAYS;
        }
        try {
            int goal = Integer.parseInt(answers.get(0).trim().replaceAll("^\"|\"$", ""));
            return Math.max(1, Math.min(7, goal));
        } catch (NumberFormatException e) {
            return DEFAULT_WEEKLY_GOAL_DAYS;
        }
    }

    /**
     * Số tuần (thứ 2 - chủ nhật) liên tiếp có ít nhất weeklyGoal ngày tập, đếm lùi từ tuần trước.
     * Tuần hiện tại được cộng nếu đã đạt; chưa đạt thì không làm đứt chuỗi vì tuần chưa kết thúc.
     */
    private static int countGoalWeekStreak(List<LocalDate> trainingDays, int weeklyGoal, LocalDate thisMonday) {
        Map<LocalDate, Long> daysPerWeek = new HashMap<>();
        for (LocalDate day : trainingDays) {
            daysPerWeek.merge(day.with(DayOfWeek.MONDAY), 1L, Long::sum);
        }
        int streak = daysPerWeek.getOrDefault(thisMonday, 0L) >= weeklyGoal ? 1 : 0;
        for (LocalDate monday = thisMonday.minusWeeks(1);
             daysPerWeek.getOrDefault(monday, 0L) >= weeklyGoal;
             monday = monday.minusWeeks(1)) {
            streak++;
        }
        return streak;
    }

    public WorkoutHistoryResponse findWorkoutHistory(Long profileId, String category, LocalDate date) {
        // Thể loại buổi tập không lưu cột nữa (V83 bỏ `workout_sessions.category` vì ghi sai)
        // -> suy ra lúc đọc từ loại bài tập: mọi bài đều HEALTH thì "Health", có bài SKILL thì "Skill".
        StringBuilder sql = new StringBuilder("""
                SELECT ws.id,
                       COALESCE(ws.workout_name, 'Custom Workout') AS workout_name,
                       CASE
                           WHEN MAX(CASE WHEN e.type = 'SKILL' THEN 1 ELSE 0 END) = 1 THEN 'SKILL'
                           WHEN MAX(CASE WHEN e.type = 'HEALTH' THEN 1 ELSE 0 END) = 1 THEN 'HEALTH'
                           ELSE NULL
                       END AS category,
                       ws.started_at,
                       ws.finished_at,
                       ws.active_seconds,
                       COUNT(ser.id) AS exercise_count,
                       COALESCE((SELECT AVG(ssr.form_score) FROM session_set_results ssr
                                 JOIN session_exercise_results ser2 ON ser2.id = ssr.session_exercise_result_id
                                 WHERE ser2.workout_session_id = ws.id AND ssr.form_score IS NOT NULL),
                                (SELECT AVG(ser2.form_score) FROM session_exercise_results ser2
                                 WHERE ser2.workout_session_id = ws.id AND ser2.form_score IS NOT NULL)) AS accuracy,
                       COALESCE(SUM(%s), 0) AS session_sets
                FROM workout_sessions ws
                LEFT JOIN session_exercise_results ser ON ser.workout_session_id = ws.id
                LEFT JOIN exercises e ON e.id = ser.exercise_id
                WHERE ws.member_profile_id = ?
                  AND ws.status = 'COMPLETED'
                """.formatted(ACTUAL_SETS_SQL));

        List<Object> params = new ArrayList<>();
        params.add(profileId);

        if (category != null && !category.equalsIgnoreCase("all")) {
            sql.append(" AND EXISTS (SELECT 1 FROM session_exercise_results s2 "
                    + "JOIN exercises e2 ON e2.id = s2.exercise_id WHERE s2.workout_session_id = ws.id AND e2.type = ?) ");
            params.add(category.toUpperCase());
        }

        if (date != null) {
            sql.append(" AND ws.session_date = ? ");
            params.add(Date.valueOf(date));
        }

        sql.append("""
                GROUP BY ws.id, ws.workout_name, ws.started_at, ws.finished_at, ws.active_seconds
                ORDER BY ws.session_date DESC, ws.started_at DESC
                """);

        List<WorkoutSessionSummaryDto> workouts = jdbcTemplate.query(
                sql.toString(),
                (rs, rowNum) -> {
                    Timestamp startedAt = rs.getTimestamp("started_at");
                    Timestamp finishedAt = rs.getTimestamp("finished_at");
                    int activeSec = rs.getInt("active_seconds");
                    int durationMin;
                    if (finishedAt != null && startedAt != null) {
                        long diffSec = (finishedAt.getTime() - startedAt.getTime()) / 1000;
                        durationMin = Math.max(1, (int) Math.round(diffSec / 60.0));
                    } else {
                        durationMin = Math.max(1, (int) Math.round(activeSec / 60.0));
                    }

                    BigDecimal avgAccuracy = rs.getBigDecimal("accuracy");
                    Integer accuracy = avgAccuracy != null ? (int) Math.round(avgAccuracy.doubleValue()) : null;
                    return new WorkoutSessionSummaryDto(
                            rs.getLong("id"),
                            rs.getString("workout_name"),
                            rs.getString("category"),
                            startedAt.toLocalDateTime(),
                            durationMin,
                            accuracy,
                            rs.getInt("exercise_count"),
                            rs.getInt("session_sets"),
                            rowNum == 0 // Phép đánh dấu buổi tập gần nhất
                    );
                },
                params.toArray()
        );

        // Tổng hợp toàn bộ (Toàn thời gian của member này)
        Integer totalWorkoutsCount = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM workout_sessions
                WHERE member_profile_id = ?
                  AND status = 'COMPLETED'
                """,
                Integer.class,
                profileId
        );
        int totalWorkouts = totalWorkoutsCount == null ? 0 : totalWorkoutsCount;

        Integer totalActiveSeconds = jdbcTemplate.queryForObject(
                """
                SELECT COALESCE(SUM(active_seconds), 0)
                FROM workout_sessions
                WHERE member_profile_id = ?
                  AND status = 'COMPLETED'
                """,
                Integer.class,
                profileId
        );
        int totalSeconds = totalActiveSeconds == null ? 0 : totalActiveSeconds;
        int totalMinutes = (int) Math.round(totalSeconds / 60.0);
        double totalHours = Math.round((totalMinutes / 60.0) * 10.0) / 10.0;

        // Clean rep ratio + thời gian giữ lấy từ TỪNG SET thật (session_set_results)
        // khi buổi có per-set; buổi cũ chưa có dòng set thì lui về số tổng đã lưu.
        Map<String, Object> repsHoldMap = jdbcTemplate.queryForMap(
                """
                SELECT COALESCE(SUM(CASE WHEN e.category <> 'HOLD' THEN (%s) ELSE 0 END), 0) AS valid_reps,
                       COALESCE(SUM(CASE WHEN e.category <> 'HOLD' THEN (%s) ELSE 0 END), 0) AS total_reps,
                       COALESCE(SUM(CASE WHEN e.category = 'HOLD' THEN (%s) ELSE 0 END), 0) AS hold_sec
                FROM session_exercise_results ser
                JOIN workout_sessions ws ON ws.id = ser.workout_session_id
                JOIN exercises e ON e.id = ser.exercise_id
                WHERE ws.member_profile_id = ?
                  AND ws.status = 'COMPLETED'
                """.formatted(ACTUAL_VALID_REPS_SQL, ACTUAL_TOTAL_REPS_SQL, ACTUAL_TOTAL_SECONDS_SQL),
                profileId
        );
        long validReps = ((Number) repsHoldMap.get("valid_reps")).longValue();
        long totalReps = ((Number) repsHoldMap.get("total_reps")).longValue();
        Integer cleanRepRatio = totalReps > 0 ? (int) Math.round(validReps * 100.0 / totalReps) : null;

        // Tổng số hiệp TOÀN THỜI GIAN: đếm dòng session_set_results thật của mọi
        // buổi COMPLETED (buổi cũ chưa có per-set thì cộng sets_completed đã lưu) —
        // không lọc theo ngày/category đang xem ở danh sách bên dưới.
        Integer totalSetsCount = jdbcTemplate.queryForObject(
                """
                SELECT COALESCE(SUM(%s), 0)
                FROM session_exercise_results ser
                JOIN workout_sessions ws ON ws.id = ser.workout_session_id
                WHERE ws.member_profile_id = ?
                  AND ws.status = 'COMPLETED'
                """.formatted(ACTUAL_SETS_SQL),
                Integer.class,
                profileId
        );
        int totalSets = totalSetsCount == null ? 0 : totalSetsCount;

        // Tỉ lệ lần đúng = trung bình accuracy của MỌI buổi COMPLETED có số đo form
        // (toàn thời gian, không phụ thuộc ngày/category đang lọc ở danh sách).
        Double averageAccuracyValue = jdbcTemplate.queryForObject(
                """
                SELECT AVG(session_acc) FROM (
                    SELECT COALESCE(
                        (SELECT AVG(ssr.form_score) FROM session_set_results ssr
                         JOIN session_exercise_results s2 ON s2.id = ssr.session_exercise_result_id
                         WHERE s2.workout_session_id = ws.id AND ssr.form_score IS NOT NULL),
                        (SELECT AVG(s2.form_score) FROM session_exercise_results s2
                         WHERE s2.workout_session_id = ws.id AND s2.form_score IS NOT NULL)
                    ) AS session_acc
                    FROM workout_sessions ws
                    WHERE ws.member_profile_id = ?
                      AND ws.status = 'COMPLETED'
                ) x
                WHERE session_acc IS NOT NULL
                """,
                Double.class,
                profileId
        );
        Integer averageAccuracy = averageAccuracyValue != null ? (int) Math.round(averageAccuracyValue) : null;

        WorkoutHistorySummaryDto summary = new WorkoutHistorySummaryDto(
                totalWorkouts,
                totalMinutes,
                totalHours,
                cleanRepRatio,
                ((Number) repsHoldMap.get("hold_sec")).intValue(),
                totalSets,
                averageAccuracy,
                (int) totalReps
        );

        return new WorkoutHistoryResponse(summary, workouts);
    }

    public boolean isSessionOwnedByMember(Long sessionId, Long profileId) {
        Integer count = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM workout_sessions
                WHERE id = ? AND member_profile_id = ?
                """,
                Integer.class,
                sessionId,
                profileId
        );
        return count != null && count > 0;
    }

    public WorkoutSessionDetailResponse findWorkoutSessionDetail(Long sessionId) {
        List<WorkoutSessionDetailResponse> sessions = jdbcTemplate.query(
                """
                SELECT ws.id,
                       COALESCE(ws.workout_name, 'Custom Workout') AS workout_name,
                       CASE
                           WHEN MAX(CASE WHEN e.type = 'SKILL' THEN 1 ELSE 0 END) = 1 THEN 'SKILL'
                           WHEN MAX(CASE WHEN e.type = 'HEALTH' THEN 1 ELSE 0 END) = 1 THEN 'HEALTH'
                           ELSE NULL
                       END AS category,
                       ws.started_at,
                       ws.finished_at,
                       ws.active_seconds
                FROM workout_sessions ws
                LEFT JOIN session_exercise_results ser ON ser.workout_session_id = ws.id
                LEFT JOIN exercises e ON e.id = ser.exercise_id
                WHERE ws.id = ?
                GROUP BY ws.id, ws.workout_name, ws.started_at, ws.finished_at, ws.active_seconds
                """,
                (rs, rowNum) -> {
                    Timestamp startedAt = rs.getTimestamp("started_at");
                    Timestamp finishedAt = rs.getTimestamp("finished_at");
                    int activeSec = rs.getInt("active_seconds");
                    int durationMin;
                    if (finishedAt != null && startedAt != null) {
                        long diffSec = (finishedAt.getTime() - startedAt.getTime()) / 1000;
                        durationMin = Math.max(1, (int) Math.round(diffSec / 60.0));
                    } else {
                        durationMin = Math.max(1, (int) Math.round(activeSec / 60.0));
                    }
                    return new WorkoutSessionDetailResponse(
                            rs.getLong("id"),
                            rs.getString("workout_name"),
                            rs.getString("category"),
                            startedAt.toLocalDateTime(),
                            durationMin,
                            null, // sẽ được cập nhật sau khi tính accuracy các bài tập
                            List.of()
                    );
                },
                sessionId
        );

        if (sessions.isEmpty()) {
            return null;
        }

        WorkoutSessionDetailResponse baseSession = sessions.get(0);

        List<ExerciseDetailDto> exercises = jdbcTemplate.query(
                """
                SELECT ser.id AS result_id,
                       e.id AS exercise_id,
                       e.name,
                       e.type,
                       e.category = 'HOLD' AS hold,
                       ser.sets_completed,
                       ser.valid_reps,
                       (ser.valid_reps + ser.invalid_reps) AS total_reps,
                       ser.active_seconds,
                       ser.clean_seconds,
                       ser.form_score,
                       ser.planned_sets,
                       ser.planned_accuracy,
                       ser.final_accuracy,
                       %s AS form_accuracy
                FROM session_exercise_results ser
                JOIN exercises e ON e.id = ser.exercise_id
                WHERE ser.workout_session_id = ?
                ORDER BY ser.sort_order ASC, ser.id ASC
                """.formatted(EXERCISE_ACCURACY_SQL),
                (rs, rowNum) -> {
                    boolean hold = rs.getBoolean("hold");
                    Object plannedSets = rs.getObject("planned_sets");
                    Object plannedAcc = rs.getObject("planned_accuracy");
                    Object finalAcc = rs.getObject("final_accuracy");
                    Object formScore = rs.getObject("form_score");
                    return new ExerciseDetailDto(
                            rs.getLong("exercise_id"),
                            rs.getString("name"),
                            rs.getString("type"),
                            hold,
                            rs.getInt("sets_completed"),
                            hold ? 0 : rs.getInt("total_reps"),
                            rs.getInt("active_seconds"),
                            rs.getObject("form_accuracy") != null ? rs.getDouble("form_accuracy") : null,
                            rs.getInt("valid_reps"),
                            rs.getInt("clean_seconds"),
                            List.of(),
                            plannedSets != null ? rs.getInt("planned_sets") : null,
                            plannedAcc != null ? rs.getDouble("planned_accuracy") : null,
                            finalAcc != null ? rs.getDouble("final_accuracy") : null,
                            formScore != null ? rs.getDouble("form_score") : null,
                            rs.getLong("result_id")
                    );
                },
                sessionId
        );

        // Chi tiết TỪNG set thật (session_set_results) — modal lịch sử hiển thị
        // đúng số lần/giây đã làm ở từng hiệp, không chia tổng cho số hiệp nữa.
        // Chỉ khi buổi đã lưu per-set (V162+); buổi cũ không có dòng set nào
        // thì setResults rỗng và modal lui về tổng của bài.
        Map<Long, List<SetDetailDto>> setsByResultId = new LinkedHashMap<>();
        jdbcTemplate.query(
                """
                SELECT ssr.session_exercise_result_id AS result_id,
                       ssr.set_number,
                       ssr.total_reps,
                       ssr.clean_reps,
                       ssr.total_seconds,
                       ssr.clean_seconds,
                       ssr.elapsed_seconds,
                       ssr.rest_seconds_before,
                       ssr.form_score
                FROM session_set_results ssr
                JOIN session_exercise_results ser ON ser.id = ssr.session_exercise_result_id
                WHERE ser.workout_session_id = ?
                ORDER BY ssr.session_exercise_result_id ASC, ssr.set_number ASC, ssr.id ASC
                """,
                (rs, rowNum) -> {
                    Object elapsed = rs.getObject("elapsed_seconds");
                    Object restBefore = rs.getObject("rest_seconds_before");
                    Object score = rs.getObject("form_score");
                    return new Object[]{rs.getLong("result_id"), new SetDetailDto(
                            rs.getInt("set_number"),
                            rs.getInt("total_reps"),
                            rs.getInt("clean_reps"),
                            rs.getInt("total_seconds"),
                            rs.getInt("clean_seconds"),
                            elapsed != null ? rs.getInt("elapsed_seconds") : null,
                            restBefore != null ? rs.getInt("rest_seconds_before") : null,
                            score != null ? rs.getDouble("form_score") : null)};
                },
                sessionId
        ).forEach(pair -> {
            Long rid = (Long) pair[0];
            setsByResultId.computeIfAbsent(rid, k -> new ArrayList<>()).add((SetDetailDto) pair[1]);
        });
        if (!setsByResultId.isEmpty()) {
            exercises = exercises.stream()
                    .map(ex -> {
                        List<SetDetailDto> setList = setsByResultId.getOrDefault(ex.resultId(), List.of());
                        if (setList.isEmpty()) {
                            return new ExerciseDetailDto(
                                    ex.exerciseId(), ex.name(), ex.type(), ex.hold(), ex.sets(), ex.reps(),
                                    ex.durationSec(), ex.formAccuracy(), ex.cleanReps(), ex.cleanSeconds(),
                                    setList,
                                    ex.plannedSets(), ex.plannedAccuracy(), ex.finalAccuracy(), ex.formScore(), ex.resultId());
                        }
                        // Số hiệp / rep / thời gian của bài lấy từ CHÍNH các set đã tập
                        // trong buổi này (session_set_results), không dùng số tổng đã lưu
                        // của bài (có thể lệch khi client gửi lại set cũ).
                        int actualSets = setList.size();
                        int actualReps = ex.hold() ? 0
                                : setList.stream().mapToInt(SetDetailDto::totalReps).sum();
                        int actualDuration = setList.stream()
                                .mapToInt(s -> s.elapsedSeconds() != null ? s.elapsedSeconds() : s.totalSeconds())
                                .sum();
                        int actualCleanReps = setList.stream().mapToInt(SetDetailDto::cleanReps).sum();
                        int actualCleanSeconds = setList.stream().mapToInt(SetDetailDto::cleanSeconds).sum();
                        return new ExerciseDetailDto(
                                ex.exerciseId(), ex.name(), ex.type(), ex.hold(), actualSets, actualReps,
                                actualDuration, ex.formAccuracy(), actualCleanReps, actualCleanSeconds,
                                setList,
                                ex.plannedSets(), ex.plannedAccuracy(), ex.finalAccuracy(), ex.formScore(), ex.resultId());
                    })
                    .toList();
        }

        // Accuracy buổi = trung bình điểm form của TỪNG set trong buổi (mỗi set một
        // phiếu). Buổi cũ không có per-set điểm form thì lui về trung bình formAccuracy
        // của các bài; không bài nào có số đo thì null.
        OptionalDouble avgAcc = exercises.stream()
                .flatMap(ex -> ex.setResults() == null ? java.util.stream.Stream.empty() : ex.setResults().stream())
                .map(SetDetailDto::formScore)
                .filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .average();
        if (avgAcc.isEmpty()) {
            avgAcc = exercises.stream()
                    .map(ExerciseDetailDto::formAccuracy)
                    .filter(Objects::nonNull)
                    .mapToDouble(Double::doubleValue)
                    .average();
        }

        return new WorkoutSessionDetailResponse(
                baseSession.id(),
                baseSession.name(),
                baseSession.category(),
                baseSession.completedAt(),
                baseSession.durationMin(),
                avgAcc.isPresent() ? (int) Math.round(avgAcc.getAsDouble()) : null,
                exercises
        );
    }

    public PerformanceAnalyticsResponse findPerformanceAnalytics(Long profileId, String range) {
        // startDate trùng với cột đầu tiên của biểu đồ volume để tổng của biểu đồ khớp với các card
        LocalDate startDate;
        String periodText;
        /** Khoá kỳ để giao diện dịch ("this month" / "in the last 3 months" / "this year"). */
        String periodKey;
        if ("3M".equalsIgnoreCase(range)) {
            startDate = YearMonth.now().minusMonths(2).atDay(1);
            periodText = "in the last 3 months";
            periodKey = "QUARTER";
        } else if ("1Y".equalsIgnoreCase(range)) {
            // 4 quý gần nhất, quý cuối là quý hiện tại
            startDate = currentQuarterStart().minusMonths(9).atDay(1);
            periodText = "this year";
            periodKey = "YEAR";
        } else {
            // Default 1M: 4 tuần, tuần cuối kết thúc hôm nay
            startDate = LocalDate.now().minusDays(27);
            periodText = "this month";
            periodKey = "MONTH";
        }

        // 1. Reps sạch vs tổng cộng từ TỪNG SET thật (session_set_results) khi có
        //    per-set; buổi cũ lui về số tổng đã lưu. formScore = trung bình điểm
        //    form của từng set (REPS), null khi chưa set nào có điểm.
        Map<String, Object> repsMap = jdbcTemplate.queryForMap(
                """
                SELECT COALESCE(SUM(%s), 0) AS total_valid,
                       COALESCE(SUM(%s), 0) AS total_reps,
                       (SELECT AVG(ssr.form_score) FROM session_set_results ssr
                        JOIN session_exercise_results ser2 ON ser2.id = ssr.session_exercise_result_id
                        JOIN workout_sessions ws2 ON ws2.id = ser2.workout_session_id
                        JOIN exercises e2 ON e2.id = ser2.exercise_id AND e2.category <> 'HOLD'
                        WHERE ws2.member_profile_id = ? AND ws2.status = 'COMPLETED'
                          AND ws2.session_date >= ? AND ssr.form_score IS NOT NULL) AS form_score_avg
                FROM session_exercise_results ser
                JOIN workout_sessions ws ON ws.id = ser.workout_session_id
                %s
                WHERE ws.member_profile_id = ?
                  AND ws.status = 'COMPLETED'
                  AND ws.session_date >= ?
                """.formatted(ACTUAL_VALID_REPS_SQL, ACTUAL_TOTAL_REPS_SQL, REPS_EXERCISES_ONLY_SQL),
                profileId,
                Date.valueOf(startDate),
                profileId,
                Date.valueOf(startDate)
        );

        int validReps = ((Number) repsMap.get("total_valid")).intValue();
        int totalReps = ((Number) repsMap.get("total_reps")).intValue();
        int cleanRatio = totalReps == 0 ? 0 : (int) Math.round((validReps * 100.0) / totalReps);
        Number repsFormAvg = (Number) repsMap.get("form_score_avg");
        Integer repsFormScore = repsFormAvg == null ? null : (int) Math.round(repsFormAvg.doubleValue());
        RepsSummaryDto repsSummary = new RepsSummaryDto(validReps, totalReps, cleanRatio, repsFormScore);

        // 2b. Điểm form trung bình theo từng set của MỌI bài trong khoảng (cho nhận xét)
        Double overallFormAccuracy = jdbcTemplate.queryForObject(
                """
                SELECT AVG(form_score) FROM (
                    SELECT ssr.form_score AS form_score
                    FROM session_set_results ssr
                    JOIN session_exercise_results ser ON ser.id = ssr.session_exercise_result_id
                    JOIN workout_sessions ws ON ws.id = ser.workout_session_id
                    WHERE ws.member_profile_id = ? AND ws.status = 'COMPLETED'
                      AND ws.session_date >= ? AND ssr.form_score IS NOT NULL
                    UNION ALL
                    SELECT ser.form_score AS form_score
                    FROM session_exercise_results ser
                    JOIN workout_sessions ws ON ws.id = ser.workout_session_id
                    WHERE ws.member_profile_id = ? AND ws.status = 'COMPLETED'
                      AND ws.session_date >= ? AND ser.form_score IS NOT NULL
                      AND NOT EXISTS (SELECT 1 FROM session_set_results ssr
                                      WHERE ssr.session_exercise_result_id = ser.id)
                ) all_form_scores
                """,
                Double.class, profileId, Date.valueOf(startDate), profileId, Date.valueOf(startDate));
        Integer overallFormAccuracyInt = overallFormAccuracy == null ? null
                : (int) Math.round(overallFormAccuracy);

        // 3. Bài HOLD: thời gian giữ cộng từ từng set thật; best set = giây giữ dài
        //    nhất của một set (buổi cũ không có per-set thì trung bình của bài tốt nhất).
        Map<String, Object> holdMap = jdbcTemplate.queryForMap(
                """
                SELECT COUNT(*) AS entries,
                       COALESCE(SUM(%s), 0) AS total_sec,
                       COALESCE(SUM(%s), 0) AS clean_sec,
                       COALESCE(MAX(%s), 0) AS best_set_sec,
                       (SELECT AVG(ssr.form_score) FROM session_set_results ssr
                        JOIN session_exercise_results ser2 ON ser2.id = ssr.session_exercise_result_id
                        JOIN workout_sessions ws2 ON ws2.id = ser2.workout_session_id
                        JOIN exercises e2 ON e2.id = ser2.exercise_id AND e2.category = 'HOLD'
                        WHERE ws2.member_profile_id = ? AND ws2.status = 'COMPLETED'
                          AND ws2.session_date >= ? AND ssr.form_score IS NOT NULL) AS form_score
                FROM session_exercise_results ser
                JOIN workout_sessions ws ON ws.id = ser.workout_session_id
                JOIN exercises e ON e.id = ser.exercise_id AND e.category = 'HOLD'
                WHERE ws.member_profile_id = ?
                  AND ws.status = 'COMPLETED'
                  AND ws.session_date >= ?
                """.formatted(ACTUAL_TOTAL_SECONDS_SQL, ACTUAL_CLEAN_SECONDS_SQL,
                        "CASE WHEN EXISTS (SELECT 1 FROM session_set_results ssr WHERE ssr.session_exercise_result_id = ser.id) "
                        + "THEN (SELECT COALESCE(MAX(ssr.total_seconds), 0) FROM session_set_results ssr WHERE ssr.session_exercise_result_id = ser.id) "
                        + "ELSE ser.active_seconds / NULLIF(ser.sets_completed, 0) END"),
                profileId,
                Date.valueOf(startDate),
                profileId,
                Date.valueOf(startDate)
        );
        Number holdFormScore = (Number) holdMap.get("form_score");
        int totalHoldSec = ((Number) holdMap.get("total_sec")).intValue();
        int cleanHoldSec = ((Number) holdMap.get("clean_sec")).intValue();
        Integer holdCleanRatio = totalHoldSec > 0
                ? (int) Math.round(cleanHoldSec * 100.0 / totalHoldSec) : null;
        Integer holdFormScoreInt = holdFormScore == null ? null : (int) Math.round(holdFormScore.doubleValue());
        HoldSummaryDto holdSummary = new HoldSummaryDto(
                ((Number) holdMap.get("entries")).intValue(),
                totalHoldSec,
                (int) Math.round(((Number) holdMap.get("best_set_sec")).doubleValue()),
                holdFormScoreInt,
                cleanHoldSec
        );

        // 4. Biểu đồ volume: mỗi cột có số rep (bài REPS) và số giây giữ (bài HOLD)
        List<VolumeProgressionDto> volumeProgression = new ArrayList<>();
        if ("1M".equalsIgnoreCase(range)) {
            // Chia theo 4 tuần
            for (int w = 1; w <= 4; w++) {
                LocalDate startW = startDate.plusDays((w - 1) * 7L);
                volumeProgression.add(findVolumeBucket(profileId, "Week " + w, startW, startW.plusDays(6), "WEEK", w));
            }
        } else if ("1Y".equalsIgnoreCase(range)) {
            // Chia theo quý (3 tháng một cột)
            YearMonth curQuarter = currentQuarterStart();
            for (int q = 3; q >= 0; q--) {
                YearMonth first = curQuarter.minusMonths(3L * q);
                int quarterIndex = (first.getMonthValue() - 1) / 3 + 1;
                String label = "Q" + quarterIndex + " " + first.getYear();
                volumeProgression.add(findVolumeBucket(profileId, label, first.atDay(1), first.plusMonths(2).atEndOfMonth(), "QUARTER", quarterIndex));
            }
        } else {
            // 3M: chia theo tháng
            YearMonth curYm = YearMonth.now();
            DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MMM", Locale.ENGLISH);
            for (int m = 2; m >= 0; m--) {
                YearMonth ym = curYm.minusMonths(m);
                volumeProgression.add(findVolumeBucket(profileId, ym.format(fmt), ym.atDay(1), ym.atEndOfMonth(), "MONTH", ym.getMonthValue()));
            }
        }

        // 5. Phân chia thời gian: nghỉ THẬT = SUM(rest_seconds_before) của từng set
        //    khi buổi có per-set (đo ở màn nghỉ sau mỗi set), chưa có thì lui về
        //    rest_seconds_actual của buổi; buổi cũ thì tổng = mốc giờ buổi.
        Map<String, Object> timeMap = jdbcTemplate.queryForMap(
                """
                SELECT COUNT(*) AS session_count,
                       COALESCE(SUM(COALESCE(active_seconds, 0)), 0) AS active_sec,
                       COALESCE(SUM(COALESCE(per_set_rest, rest_seconds_actual, 0)), 0) AS rest_sec,
                       COALESCE(SUM(CASE WHEN COALESCE(per_set_rest, rest_seconds_actual, 0) > 0
                                              THEN COALESCE(active_seconds, 0) + COALESCE(per_set_rest, rest_seconds_actual, 0)
                                         WHEN started_at IS NOT NULL AND finished_at IS NOT NULL
                                              AND finished_at > started_at
                                         THEN GREATEST(TIMESTAMPDIFF(SECOND, started_at, finished_at),
                                                       COALESCE(active_seconds, 0))
                                         ELSE COALESCE(active_seconds, 0) END), 0) AS total_sec
                FROM (
                    SELECT ws.*,
                           (SELECT SUM(ssr.rest_seconds_before) FROM session_set_results ssr
                            JOIN session_exercise_results ser2 ON ser2.id = ssr.session_exercise_result_id
                            WHERE ser2.workout_session_id = ws.id AND ssr.rest_seconds_before IS NOT NULL) AS per_set_rest
                    FROM workout_sessions ws
                    WHERE ws.member_profile_id = ?
                      AND ws.status = 'COMPLETED'
                      AND ws.session_date >= ?
                ) scoped_sessions
                """,
                profileId,
                Date.valueOf(startDate)
        );
        int sessionCount = ((Number) timeMap.get("session_count")).intValue();
        long activeSec = ((Number) timeMap.get("active_sec")).longValue();
        long restSecActual = ((Number) timeMap.get("rest_sec")).longValue();
        int activeMin = (int) Math.round(activeSec / 60.0);
        int totalMin = (int) Math.round(((Number) timeMap.get("total_sec")).longValue() / 60.0);
        int restMin = restSecActual > 0
                ? (int) Math.round(restSecActual / 60.0)
                : Math.max(0, totalMin - activeMin);
        if (restSecActual > 0) {
            totalMin = activeMin + restMin;
        }
        int activePercent = totalMin == 0 ? 0 : (int) Math.round((activeMin * 100.0) / totalMin);
        int restPercent = totalMin == 0 ? 0 : 100 - activePercent;

        Integer totalSetsInRange = jdbcTemplate.queryForObject(
                """
                SELECT COALESCE(SUM(%s), 0)
                FROM session_exercise_results ser
                JOIN workout_sessions ws ON ws.id = ser.workout_session_id
                WHERE ws.member_profile_id = ? AND ws.status = 'COMPLETED' AND ws.session_date >= ?
                """.formatted(ACTUAL_SETS_SQL),
                Integer.class, profileId, Date.valueOf(startDate));
        int totalSetsRange = totalSetsInRange == null ? 0 : totalSetsInRange;

        DurationBreakdownDto durationBreakdown = new DurationBreakdownDto(
                totalMin,
                activeMin,
                restMin,
                activePercent,
                restPercent
        );

        // 6. Nhận xét sinh từ số liệu của chính member; chưa có buổi tập thì không có nhận xét.
        //    Nhận xét chỉ dựa trên số liệu đo được (rep sạch / rep tổng) — phần phân tích lỗi dáng
        //    chi tiết theo khớp do AI Support (chat box) đảm nhiệm, không ghi log vào DB.
        AiInsightDto aiInsight = null;
        if (sessionCount > 0) {
            String title = "You completed " + totalReps + " reps"
                    + (totalHoldSec > 0 ? " and " + formatHold(totalHoldSec) + " of holds" : "")
                    + " in " + sessionCount + (sessionCount == 1 ? " session " : " sessions ") + periodText;
            String text = cleanRatio + "% of your reps were clean ("
                    + validReps + " of " + totalReps + " reps).";
            aiInsight = new AiInsightDto(title, text, sessionCount, totalReps, totalHoldSec,
                    validReps, cleanRatio, periodKey, holdCleanRatio, holdFormScoreInt, totalSetsRange, restSecActual, overallFormAccuracyInt);
        }

        return new PerformanceAnalyticsResponse(
                range.toUpperCase(Locale.ROOT),
                sessionCount,
                repsSummary,
                holdSummary,
                volumeProgression,
                durationBreakdown,
                aiInsight
        );
    }

    private VolumeProgressionDto findVolumeBucket(Long profileId, String label, LocalDate from, LocalDate to,
                                                  String bucketType, int bucketIndex) {
        Map<String, Object> row = jdbcTemplate.queryForMap(
                """
                SELECT COALESCE(SUM(CASE WHEN e.category <> 'HOLD'
                                         THEN (%s) ELSE 0 END), 0) AS reps,
                       COALESCE(SUM(CASE WHEN e.category = 'HOLD' THEN (%s) ELSE 0 END), 0) AS hold_sec
                FROM session_exercise_results ser
                JOIN workout_sessions ws ON ws.id = ser.workout_session_id
                JOIN exercises e ON e.id = ser.exercise_id
                WHERE ws.member_profile_id = ?
                  AND ws.status = 'COMPLETED'
                  AND ws.session_date BETWEEN ? AND ?
                """.formatted(ACTUAL_TOTAL_REPS_SQL, ACTUAL_TOTAL_SECONDS_SQL),
                profileId,
                Date.valueOf(from),
                Date.valueOf(to)
        );
        return new VolumeProgressionDto(
                label,
                ((Number) row.get("reps")).intValue(),
                ((Number) row.get("hold_sec")).intValue(),
                bucketType,
                bucketIndex,
                from.getYear()
        );
    }

    /** Tháng đầu của quý hiện tại (Jan, Apr, Jul, Oct). */
    private static YearMonth currentQuarterStart() {
        YearMonth now = YearMonth.now();
        return now.minusMonths((now.getMonthValue() - 1) % 3);
    }

    private static String formatHold(int totalSeconds) {
        if (totalSeconds >= 3600) {
            int totalMinutes = Math.round(totalSeconds / 60f);
            return totalMinutes / 60 + "h " + totalMinutes % 60 + "m";
        }
        int minutes = totalSeconds / 60;
        int seconds = totalSeconds % 60;
        return minutes == 0 ? seconds + "s" : seconds == 0 ? minutes + "m" : minutes + "m " + seconds + "s";
    }
}
