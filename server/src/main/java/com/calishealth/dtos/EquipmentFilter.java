package com.calishealth.dtos;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Bộ lọc theo dụng cụ — dùng chung cho danh sách bài tập và workout.
 *
 * <p>Ngữ nghĩa bộ lọc (giống nhau cho cả bài tập và workout):</p>
 * <ul>
 *   <li>{@code null} / rỗng / {@code ALL} — không lọc.</li>
 *   <li>{@code NONE} — chỉ những cái KHÔNG cần dụng cụ nào
 *       (tức {@code BODYWEIGHT_ONLY}).</li>
 *   <li>${@code BODYWEIGHT_ONLY}, {@code PULL_UP_BAR}, ... — chỉ những cái cần
 *       đúng dụng cụ đó. Với workout: workout có ít nhất một bài tập dùng dụng
 *       cụ này.</li>
 * </ul>
 */
public final class EquipmentFilter {
    private EquipmentFilter() {}

    /** Giá trị đặc biệt: chỉ những cái không cần dụng cụ. */
    public static final String NONE = "NONE";

    /** Giá trị đặc biệt: không lọc. */
    public static final String ALL = "ALL";

    /**
     * Chuẩn hoá giá trị lọc.
     *
     * @return {@link #ALL}, {@link #NONE} hoặc một mã dụng cụ hợp lệ
     */
    public static String normalise(String raw) {
        if (raw == null || raw.isBlank()) {
            return ALL;
        }
        String value = raw.trim().toUpperCase(Locale.ROOT);
        if (ALL.equals(value)) {
            return ALL;
        }
        if (NONE.equals(value)) {
            return NONE;
        }
        if (EquipmentCodes.isValid(value)) {
            return value;
        }
        return ALL;
    }

    /** Bộ lọc này có đang lọc gì không. */
    public static boolean isActive(String filter) {
        return !ALL.equals(normalise(filter));
    }

    /**
     * Tập mã dụng cụ mà bài tập này dùng.
     *
     * <p>Một bài tập chỉ dùng một dụng cụ (mã lưu ở {@code exercises.equipment}).
     * Bài chưa gán dụng cụ được coi là không cần dụng cụ.</p>
     */
    public static List<String> equipmentOf(String rawEquipment) {
        List<String> result = new ArrayList<>(1);
        String code = EquipmentCodes.normalise(rawEquipment);
        if (EquipmentCodes.BODYWEIGHT.equals(code)) {
            // Bài không cần dụng cụ -> thuộc nhóm "không dụng cụ".
            return List.of();
        }
        result.add(code);
        return result;
    }

    /**
     * Bài tập (dùng chung cho bài tập và các bài tập của workout) có khớp bộ lọc không.
     *
     * @param filter      giá trị lọc đã chuẩn hoá
     * @param rawEquipment giá trị {@code equipment} của bài
     */
    public static boolean matches(String filter, String rawEquipment) {
        String normalised = normalise(filter);
        if (ALL.equals(normalised)) {
            return true;
        }
        List<String> codes = equipmentOf(rawEquipment);
        if (NONE.equals(normalised)) {
            return codes.isEmpty();
        }
        return codes.contains(normalised);
    }
}
