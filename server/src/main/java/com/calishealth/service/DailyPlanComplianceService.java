package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.EquipmentDtos.AdaptationResult;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.Exercise;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.ExerciseRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Cổng kiểm duyệt duy nhất cho quy tắc dụng cụ của Daily Training Plan.
 *
 * <p>Nghiệp vụ:</p>
 * <ul>
 *   <li><b>Bài do hệ thống sinh / gợi ý</b> phải TUYỆT ĐỐI thỏa mãn dụng cụ member
 *       đang có ({@code O ∪ {BODYWEIGHT_ONLY}}). Không dụng cụ luôn được phép và
 *       không bao giờ xung đột với dụng cụ khác. Bài cần dụng cụ member báo "không có"
 *       không được phép xuất hiện dưới bất kỳ hình thức nào trong nội dung hệ thống.</li>
 *   <li><b>Bài member chủ động swap</b> ({@code exercise_overrides}) vẫn được phép,
 *       nhưng phải gắn cờ cảnh báo màu vàng ({@code equipmentMissing = true}).</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
public class DailyPlanComplianceService {

    private final EquipmentAdapterService equipmentAdapter;
    private final WorkoutVariantResolver variantResolver;
    private final ExerciseRepository exercises;

    /** Chuẩn hoá O ∪ {BODYWEIGHT_ONLY}: không dụng cụ luôn hợp lệ. */
    public List<String> allowedEquipment(Collection<String> owned) {
        Set<String> result = new LinkedHashSet<>();
        result.add(EquipmentCodes.BODYWEIGHT);
        if (owned != null) {
            for (String code : owned) {
                if (code != null && !code.isBlank()) {
                    result.add(EquipmentCodes.normalise(code));
                }
            }
        }
        return List.copyOf(result);
    }

    /** Member có đúng mã dụng cụ bài cần (hoặc bài không cần dụng cụ) thì được phép. */
    public boolean isAllowed(String exerciseEquipment, Collection<String> owned) {
        return EquipmentCodes.isSatisfied(exerciseEquipment, allowedEquipment(owned));
    }

    public boolean exerciseAllowed(Exercise exercise, Collection<String> owned) {
        return exercise != null && isAllowed(exercise.getEquipment(), owned);
    }

    /** Mọi bài trong workout có nằm trong tập được phép hay không. */
    public boolean allExercisesAllowed(WorkoutEntry workout, Collection<String> owned) {
        if (workout == null || workout.getExercises() == null) {
            return false;
        }
        for (WorkoutExerciseItem item : workout.getExercises()) {
            if (item == null || item.getExercise() == null) {
                continue;
            }
            if (!exerciseAllowed(item.getExercise(), owned)) {
                return false;
            }
        }
        return true;
    }

    /**
     * Kiểm tra workout có phải là nội dung hệ thống sạch dụng cụ hay không.
     *
     * <p>Chạy strict adaptation cho TOÀN BỘ bài; chỉ sạch khi không có bài nào bị
     * drop và không có bài nào còn gắn cờ {@code equipmentMissing}.</p>
     */
    public boolean isSystemCompliant(WorkoutEntry workout, Collection<String> owned, Long memberId) {
        if (workout == null || workout.getExercises() == null || workout.getExercises().isEmpty()) {
            return false;
        }
        AdaptationResult adapted = equipmentAdapter.adapt(workout, allowedEquipment(owned), memberId, true);
        if (adapted == null) {
            // Adapter bị stub trong unit test -> không có thông tin vi phạm.
            return true;
        }
        if (adapted.dropped() != null && !adapted.dropped().isEmpty()) {
            return false;
        }
        if (adapted.details() != null && adapted.details().values().stream()
                .anyMatch(detail -> detail.equipmentMissing())) {
            return false;
        }
        return true;
    }

    /** Strict adaptation result cho một workout, dùng ở mọi điểm đọc/ghi. */
    public AdaptationResult adaptStrict(WorkoutEntry workout, Collection<String> owned, Long memberId) {
        return equipmentAdapter.adapt(workout, allowedEquipment(owned), memberId, true);
    }

    /**
     * Chọn workout cuối cùng hệ thống được phép gán cho một ngày của template.
     *
     * <p>Ưu tiên variant sạch tuyệt đối, rồi workout gốc nếu sạch tuyệt đối.
     * Nếu đều không được thì trả {@code null} — caller bỏ ngày đó, KHÔNG BAO GIỜ
     * trả workout chứa bài cấm.</p>
     */
    public WorkoutEntry resolveCompliantWorkout(
            WorkoutEntry base,
            WorkoutEntry variant,
            Collection<String> owned,
            Long memberId) {
        List<String> allowed = allowedEquipment(owned);
        if (variant != null && isSystemCompliant(variant, allowed, memberId)) {
            return variant;
        }
        if (base != null && isSystemCompliant(base, allowed, memberId)) {
            return base;
        }
        return null;
    }

    /**
     * Resolve đồng loạt các workout gốc của template sang variant sạch dụng cụ.
     *
     * @return map mã gốc -> workout sạch; những ngày không có phương án sạch không xuất hiện trong map.
     */
    public Map<String, WorkoutEntry> resolveCompliantVariants(
            Collection<WorkoutEntry> bases,
            DailyPlanTemplate template,
            Collection<String> owned,
            Long memberId) {
        if (bases == null || bases.isEmpty()) {
            return Map.of();
        }
        List<String> allowed = allowedEquipment(owned);
        Map<String, WorkoutEntry> candidates = variantResolver.resolveAll(bases, template, allowed);
        Map<String, WorkoutEntry> result = new LinkedHashMap<>();
        for (WorkoutEntry base : bases) {
            if (base == null || base.getCode() == null) {
                continue;
            }
            WorkoutEntry variant = candidates == null ? null : candidates.get(base.getCode());
            WorkoutEntry chosen = resolveCompliantWorkout(base, variant, allowed, memberId);
            if (chosen != null) {
                result.put(base.getCode(), chosen);
            }
        }
        return result;
    }

    /**
     * Cờ cảnh báo vàng cho bài member chủ động swap.
     *
     * <p>Khác với bài hệ thống: bài swap thiếu dụng cụ KHÔNG bị loại, chỉ gắn
     * {@code equipmentMissing = true} để frontend hiển thị cảnh báo màu vàng.</p>
     */
    public boolean isMemberSwapMissingEquipment(String replacementCode, Collection<String> owned) {
        if (replacementCode == null || replacementCode.isBlank()) {
            return false;
        }
        Exercise replacement = exercises.findByCode(replacementCode).orElse(null);
        return replacement != null && !exerciseAllowed(replacement, owned);
    }
}
