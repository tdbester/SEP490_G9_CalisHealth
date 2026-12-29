package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.repository.WorkoutRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Chọn workout variant phù hợp với dụng cụ của member cho một slot của Daily
 * Training Plan Template.
 *
 * <p>Quy ước mã do bộ supplement sinh ra:
 * {@code WO-MIN-{minutes}-{SLOT}-{LEVEL}-{GOAL}[-EQUIPMENT]} với equipment set
 * là {@code BW}, {@code DB}, {@code BAR} hoặc {@code DIP}. Resolver chỉ chọn
 * workout đã PUBLISHED/ACTIVE/SYSTEM và có ít nhất một bài tập. Khi không có
 * variant hoặc variant rỗng, trả workout gốc để {@link EquipmentAdapterService}
 * tiếp tục xử lý từng bài như trước.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class WorkoutVariantResolver {
    /** WO-MIN-15-PULL-BEG-HLT-DB -> [minutes=15, slot=PULL, level=BEG, goal=HLT, suffix=DB]. */
    private static final Pattern CODE = Pattern.compile(
            "^WO-MIN-(\\d+)-([A-Z]+)-([A-Z]+)-([A-Z]+)(?:-(BW|DB|BAR|DIP))?$");

    private static final String SUFFIX_BW = "BW";
    private static final String SUFFIX_DB = "DB";
    private static final String SUFFIX_BAR = "BAR";
    private static final String SUFFIX_DIP = "DIP";

    private final WorkoutRepository workouts;

    /**
     * Ưu tiên equipment set theo dụng cụ member khai báo. Member không chọn gì
     * vẫn có {@code BODYWEIGHT_ONLY}, nên {@code BW} luôn là phương án cuối.
     * DIP_BARS/RINGS/PULL_UP_BAR được gom nhóm BAR/DIP; BENCH xét như DB;
     * bodyweight luôn là phương án cuối.
     */
    private static List<String> preferredSuffixes(Collection<String> owned) {
        Set<String> normalised = owned == null ? Set.of() : owned.stream()
                .map(EquipmentCodes::normalise)
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        LinkedHashSet<String> result = new LinkedHashSet<>();
        if (normalised.contains("DUMBBELLS")) {
            result.add(SUFFIX_DB);
        }
        if (normalised.contains("PULL_UP_BAR") || normalised.contains("DIP_BARS")
                || normalised.contains("RINGS")) {
            // PULL/DIP/CORE... tùy slot: thử BAR trước, rồi DIP (một số slot chỉ có DIP).
            result.add(SUFFIX_BAR);
            result.add(SUFFIX_DIP);
        }
        if (normalised.contains("BENCH")) {
            // BENCH dùng chung nhóm DB (Table Row...), nên DB là lựa chọn hợp lệ.
            result.add(SUFFIX_DB);
        }
        result.add(SUFFIX_BW);
        return List.copyOf(result);
    }

    /**
     * Chọn variant cho workout gốc của một ngày template. Không đổi dữ liệu
     * template — chỉ mã trả về cho luồng member.
     */
    public WorkoutEntry resolve(
            WorkoutEntry base,
            DailyPlanTemplate template,
            List<String> ownedEquipment,
            Function<String, WorkoutEntry> byCode) {
        if (!isBaseCode(base)) {
            return base;
        }
        Matcher parsed = CODE.matcher(base.getCode().trim().toUpperCase(Locale.ROOT));
        if (!parsed.matches()) {
            return base;
        }
        int minutes = template != null && template.getEstimatedMinutesPerSession() > 0
                ? template.getEstimatedMinutesPerSession()
                : Integer.parseInt(parsed.group(1));
        String prefix = parsed.group(2) + "-" + parsed.group(3) + "-" + parsed.group(4) + "-";

        List<String> allowed = new java.util.ArrayList<>();
        allowed.add(EquipmentCodes.BODYWEIGHT);
        if (ownedEquipment != null) {
            for (String code : ownedEquipment) {
                if (code != null && !code.isBlank()) {
                    allowed.add(EquipmentCodes.normalise(code));
                }
            }
        }
        for (String suffix : preferredSuffixes(ownedEquipment)) {
            WorkoutEntry candidate = load("WO-MIN-" + minutes + "-" + prefix + suffix, byCode);
            if (candidate == null) {
                continue;
            }
            // Variant chỉ được chọn khi MỌI bài trong nó đều hợp lệ với dụng cụ member.
            boolean allAllowed = candidate.getExercises().stream()
                    .filter(java.util.Objects::nonNull)
                    .map(com.calishealth.models.WorkoutExerciseItem::getExercise)
                    .filter(java.util.Objects::nonNull)
                    .allMatch(ex -> EquipmentCodes.isSatisfied(ex.getEquipment(), allowed));
            if (allAllowed) {
                return candidate;
            }
        }
        // Khi template vẫn lưu mã đã có hậu tố (dữ liệu cũ trước V165), thử ép
        // resolve theo từng suffix trước; nếu vẫn không có variant sạch, trả về
        // workout gốc để EquipmentAdapterService còn đường thay thế từng bài.
        if (base.getExercises().stream()
                .filter(java.util.Objects::nonNull)
                .map(com.calishealth.models.WorkoutExerciseItem::getExercise)
                .filter(java.util.Objects::nonNull)
                .allMatch(ex -> EquipmentCodes.isSatisfied(ex.getEquipment(), allowed))) {
            return base;
        }
        WorkoutEntry baseWorkout = load("WO-MIN-" + minutes + "-" + prefix, byCode);
        return baseWorkout != null ? baseWorkout : base;
    }

    /**
     * Resolve nhiều ngày cùng lúc, dùng chung map workout để tránh N query.
     * Trả map theo MÃ GỐC -> variant, để các bước validate/suggest giữ nguyên
     * khóa template và chỉ thay workout khi hiển thị/lưu.
     */
    @Transactional(readOnly = true)
    public Map<String, WorkoutEntry> resolveAll(
            Collection<WorkoutEntry> bases,
            DailyPlanTemplate template,
            List<String> ownedEquipment) {
        if (bases == null || bases.isEmpty()) {
            return Map.of();
        }
        Map<String, WorkoutEntry> byCode = workouts.findAll().stream()
                .filter(java.util.Objects::nonNull)
                .filter(workout -> workout.getCode() != null)
                .collect(Collectors.toMap(
                        WorkoutEntry::getCode, Function.identity(), (a, b) -> a,
                        java.util.LinkedHashMap::new));
        return bases.stream()
                .filter(java.util.Objects::nonNull)
                .filter(this::isBaseCode)
                .map(base -> Map.entry(base.getCode(), resolve(base, template, ownedEquipment, byCode::get)))
                .collect(Collectors.toMap(
                        Map.Entry::getKey, Map.Entry::getValue, (a, b) -> a, java.util.LinkedHashMap::new));
    }

    /** Chỉ resolve workout WO-MIN; variant đã chọn và mã ngoài hệ thống giữ nguyên. */
    private boolean isBaseCode(WorkoutEntry workout) {
        return workout != null && workout.getCode() != null
                && CODE.matcher(workout.getCode().trim().toUpperCase(Locale.ROOT)).matches();
    }

    private WorkoutEntry load(String code, Function<String, WorkoutEntry> byCode) {
        WorkoutEntry candidate = byCode == null ? workouts.findByCode(code).orElse(null) : byCode.apply(code);
        if (candidate == null || !candidate.isActive()
                || !"SYSTEM".equalsIgnoreCase(candidate.getSource())
                || !"ACTIVE".equalsIgnoreCase(candidate.getModerationStatus())) {
            return null;
        }
        if (candidate.getExercises() == null || candidate.getExercises().isEmpty()) {
            // Variant rỗng (thiếu exercise fallback) thì không dùng.
            return null;
        }
        return candidate;
    }
}
