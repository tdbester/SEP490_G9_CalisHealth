package com.calishealth.controllers;

import com.calishealth.dtos.MemberScheduleDtos.AvailableWorkoutResponse;
import com.calishealth.dtos.MemberScheduleDtos.MemberScheduleResponse;
import com.calishealth.dtos.MemberScheduleDtos.PlanInfoResponse;
import com.calishealth.dtos.MemberScheduleDtos.SaveScheduleRequest;
import com.calishealth.dtos.MemberScheduleDtos.SaveWeekRequest;
import com.calishealth.dtos.MemberScheduleDtos.ScheduleEntryRequest;
import com.calishealth.dtos.MemberScheduleDtos.SuggestWeekRequest;
import com.calishealth.dtos.MemberScheduleDtos.SuggestedWeekResponse;
import com.calishealth.dtos.MemberScheduleDtos.SwapExerciseRequest;
import com.calishealth.dtos.MemberScheduleDtos.TodayWorkoutResponse;
import com.calishealth.dtos.MemberScheduleDtos.WeekRuleResponse;
import com.calishealth.dtos.MemberScheduleDtos.WorkoutExerciseDetailResponse;
import com.calishealth.dtos.SurveyDtos.PlanResponse;
import com.calishealth.service.MemberScheduleService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

/**
 * Member tự xếp lịch tập theo tháng (màn "Workout schedule" và "Review workout plan").
 * Bảo vệ bởi Spring Security: chỉ cần đăng nhập, dữ liệu luôn lọc theo user trong token.
 */
@RestController
@RequestMapping("/api/member/schedule")
@RequiredArgsConstructor
public class MemberScheduleController {
    private final MemberScheduleService scheduleService;

    /** Sidebar trái: workout có thể kéo vào lịch. */
    @GetMapping("/workouts")
    public List<AvailableWorkoutResponse> availableWorkouts(Authentication authentication) {
        return scheduleService.availableWorkouts(authentication.getName());
    }

    /** Thẻ "Plan info" của màn Review. Trả null khi member chưa có template phù hợp. */
    @GetMapping("/plan-info")
    public PlanInfoResponse planInfo(Authentication authentication) {
        return scheduleService.planInfo(authentication.getName()).orElse(null);
    }

    /**
     * Kế hoạch tuần động của member — nguồn cho màn "Gợi ý xây dựng lịch tập".
     *
     * <p>Suy ra từ hồ sơ + template + nhịp tuần hiện hành, nên luôn khớp với màn
     * "Lịch tập" và phản ánh ngay khi member đổi hồ sơ.</p>
     */
    @GetMapping("/plan-preview")
    public PlanResponse planPreview(Authentication authentication) {
        return scheduleService.planPreview(authentication.getName()).orElse(null);
    }

    /**
     * Ràng buộc tuần hiện tại: chỉ được xếp trong tuần này, tối đa N ngày tập,
     * mỗi workout một lần. FE dùng để khoá ô và làm mờ workout đã dùng.
     */
    @GetMapping("/week-rule")
    public WeekRuleResponse weekRule(Authentication authentication) {
        return scheduleService.weekRule(authentication.getName());
    }

    /**
     * Gợi ý xếp lịch cho tuần hiện tại: các ngày tập theo kế hoạch gợi ý,
     * kèm cờ báo khoá khi lịch hiện tại đã lệch ở ngày đã trôi qua.
     * Nguồn dữ liệu cho nút "Xây dựng tự động theo gợi ý".
     */
    @GetMapping("/suggested-week")
    public SuggestedWeekResponse suggestedWeek(Authentication authentication) {
        return scheduleService.suggestedWeek(authentication.getName());
    }

    /**
     * Gợi ý xếp lịch tính trên lịch ĐANG HIỂN THỊ của member.
     *
     * <p>Frontend gửi kèm lịch tuần đang thấy (kể cả buổi chưa lưu) để gợi ý
     * khớp chính xác với màn hình — tránh tình trạng member xoá một buổi rồi
     * bấm nút mà bài bị dồn sang ngày khác so với lịch vừa xoá.</p>
     */
    @PostMapping("/suggested-week")
    public SuggestedWeekResponse suggestedWeek(
            @RequestBody(required = false) SuggestWeekRequest request,
            Authentication authentication) {
        List<ScheduleEntryRequest> entries = request == null ? null : request.entries();
        return scheduleService.suggestedWeek(authentication.getName(), entries);
    }

    /** Đưa lịch tuần hiện tại về đúng suggestion — nút "Xây dựng theo gợi ý". */
    @PostMapping("/apply-suggestion")
    public MemberScheduleResponse applySuggestedWeek(Authentication authentication) {
        return scheduleService.applySuggestedWeek(authentication.getName());
    }

    /** Lưu lịch của tuần hiện tại (các tuần khác giữ nguyên). */
    @PostMapping("/week")
    @ResponseStatus(HttpStatus.CREATED)
    public MemberScheduleResponse saveWeek(
            @RequestBody SaveWeekRequest request,
            Authentication authentication) {
        return scheduleService.saveWeek(authentication.getName(), request);
    }

    /** Lưu lịch tháng (upsert theo tháng). */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MemberScheduleResponse save(
            @RequestBody SaveScheduleRequest request,
            Authentication authentication) {
        return scheduleService.save(authentication.getName(), request);
    }

    /** Lịch của tháng hiện tại; null khi chưa xếp. */
    @GetMapping("/current")
    public MemberScheduleResponse current(Authentication authentication) {
        return scheduleService.currentSchedule(authentication.getName()).orElse(null);
    }

    /** Lịch của tháng chứa {@code month}; null khi chưa xếp. */
    @GetMapping
    public MemberScheduleResponse byMonth(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate month,
            Authentication authentication) {
        return scheduleService.monthSchedule(authentication.getName(), month).orElse(null);
    }

    /** Buổi tập đã xếp cho hôm nay (màn "Daily workout plan"); rỗng khi là Rest day. */
    @GetMapping("/today")
    public List<TodayWorkoutResponse> today(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            Authentication authentication) {
        return scheduleService.todayWorkouts(authentication.getName(), date);
    }

    /**
     * Chi tiết một buổi tập trong lịch: danh sách bài tập kèm các bài dễ hơn
     * có thể thay (theo cây progression). Dùng cho pop-up "Bài tập hôm đó".
     */
    @GetMapping("/workout-detail")
    public WorkoutExerciseDetailResponse workoutDetail(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam String workoutCode,
            Authentication authentication) {
        return scheduleService.workoutDetail(authentication.getName(), date, workoutCode);
    }

    /**
     * Thay một bài trong buổi tập bằng bài dễ hơn theo cây progression.
     * Bài thay phải là tiền kiện của bài gốc và phải đã mở khóa với member.
     */
    @PatchMapping("/workout-exercise")
    public WorkoutExerciseDetailResponse swapExercise(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam String workoutCode,
            @RequestBody SwapExerciseRequest request,
            Authentication authentication) {
        return scheduleService.swapExercise(authentication.getName(), date, workoutCode, request);
    }

    @GetMapping("/all")
    public List<MemberScheduleResponse> all(Authentication authentication) {
        return scheduleService.allSchedules(authentication.getName());
    }

    /** Đánh dấu hoàn thành / bỏ qua buổi tập của một ngày. */
    @PatchMapping("/status")
    public MemberScheduleResponse updateStatus(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam String status,
            Authentication authentication) {
        return scheduleService.updateStatus(authentication.getName(), date, status);
    }
}
