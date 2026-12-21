package com.calishealth.dtos;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Mã dụng cụ chuẩn — nguồn sự thật duy nhất cho mọi nơi cần biết "bài tập này
 * cần dụng cụ gì".
 *
 * <p>Dùng chung cho:
 * <ul>
 *   <li>câu hỏi khảo sát {@code AVAILABLE_EQUIPMENT} ("Dụng cụ bạn đang sẵn có") —</li>
 *   <li>hồ sơ member ({@code member_profiles.available_equipment});</li>
 *   <li>bộ lọc theo dụng cụ trên danh sách bài tập / workout của Content Manager
 *       và member;</li>
 *   <li>cột {@code exercises.equipment} — lưu MÃ chuẩn, không phải text tự do.</li>
 * </ul>
 *
 * <p>Mã ổn định nên khi Content Manager đổi nhãn hiển thị thì dữ liệu cũ vẫn đọc
 * được. Danh sách mã là hợp đồng giữa backend, client và dữ liệu đã lưu.</p>
 *
 * <p>Giá trị trong {@code member_profiles.available_equipment} được lưu dạng JSON
 * array (vd {@code ["PULL_UP_BAR","RINGS"]}).</p>
 */
public final class EquipmentCodes {
    private EquipmentCodes() {}

    /** Bài tập không cần dụng cụ nào (chỉ trọng lượng cơ thể). */
    public static final String BODYWEIGHT = "BODYWEIGHT_ONLY";

    /** Danh sách mã hợp lệ, theo thứ tự hiển thị. */
    public static final List<String> ALL = List.of(
            BODYWEIGHT,
            "PULL_UP_BAR",
            "DIP_BARS",
            "RINGS",
            "RESISTANCE_BAND",
            "DUMBBELLS",
            "BENCH");

    /**
     * Nhãn tiếng Anh của từng mã — dùng khi Content Manager tạo bài mới và khi
     * backend cần tự sinh nhãn (client có bản dịch riêng cho vi/en).
     */
    private static final Map<String, String> LABELS = Map.of(
            BODYWEIGHT, "Bodyweight only (no equipment)",
            "PULL_UP_BAR", "Pull-up bar",
            "DIP_BARS", "Dip bars / parallel bars",
            "RINGS", "Gymnastic rings",
            "RESISTANCE_BAND", "Resistance band",
            "DUMBBELLS", "Dumbbells",
            "BENCH", "Bench / sturdy table");

    /**
     * Ánh xạ từ các giá trị text cũ (đã có trong DB) sang mã chuẩn.
     *
     * <p>Được dùng khi migrate dữ liệu cũ và khi đọc dữ liệu chưa được migrate
     * (ví dụ bài do member tạo với equipment tự do).</p>
     */
    private static final Map<String, String> LEGACY_ALIASES = new LinkedHashMap<>();

    static {
        // Trọng lượng cơ thể — không cần dụng cụ.
        LEGACY_ALIASES.put("BODYWEIGHT_ONLY", BODYWEIGHT);
        LEGACY_ALIASES.put("BODYWEIGHT", BODYWEIGHT);
        LEGACY_ALIASES.put("NONE", BODYWEIGHT);
        LEGACY_ALIASES.put("NO EQUIPMENT", BODYWEIGHT);
        LEGACY_ALIASES.put("TRỌNG LƯỢNG CƠ THỂ", BODYWEIGHT);
        // Tường / sàn / parallettes / low bar đều là bài tập tự do (chỉ tay chạm
        // nền) — không cần dụng cụ mua.
        LEGACY_ALIASES.put("WALL", BODYWEIGHT);
        LEGACY_ALIASES.put("FLOOR", BODYWEIGHT);
        LEGACY_ALIASES.put("PARALLETTES", BODYWEIGHT);
        LEGACY_ALIASES.put("LOW BAR", BODYWEIGHT);
        // Xà kéo.
        LEGACY_ALIASES.put("PULL-UP BAR", "PULL_UP_BAR");
        LEGACY_ALIASES.put("PULL UP BAR", "PULL_UP_BAR");
        LEGACY_ALIASES.put("PULLUP BAR", "PULL_UP_BAR");
        LEGACY_ALIASES.put("PULL-UP BARS", "PULL_UP_BAR");
        // Ma cu "PULLUP_BARS" da duoc gop vao PULL_UP_BAR o V152.
        LEGACY_ALIASES.put("PULLUP_BARS", "PULL_UP_BAR");
        // Xà song song / dips dùng mã riêng.
        LEGACY_ALIASES.put("PARALLEL BARS", "DIP_BARS");
        LEGACY_ALIASES.put("DIP BARS", "DIP_BARS");
        LEGACY_ALIASES.put("DIP BAR", "DIP_BARS");
        // Vòng tập.
        LEGACY_ALIASES.put("GYMNASTIC RINGS", "RINGS");
        LEGACY_ALIASES.put("RING", "RINGS");
        // Dây kháng lực.
        LEGACY_ALIASES.put("RESISTANCE BAND", "RESISTANCE_BAND");
        LEGACY_ALIASES.put("BANDS", "RESISTANCE_BAND");
        LEGACY_ALIASES.put("BAND", "RESISTANCE_BAND");
        // Tạ.
        LEGACY_ALIASES.put("DUMBBELL", "DUMBBELLS");
        LEGACY_ALIASES.put("DUMBBELLS", "DUMBBELLS");
        // Băng ghế / bàn.
        LEGACY_ALIASES.put("BENCH", "BENCH");
        LEGACY_ALIASES.put("BENCH / CHAIR DIP", "BENCH");
        LEGACY_ALIASES.put("CHAIR", "BENCH");
        LEGACY_ALIASES.put("TABLE", "BENCH");
    }

    /** Nhãn tiếng Anh của mã; null khi mã không hợp lệ. */
    public static String labelOf(String code) {
        String normalised = normalise(code);
        return normalised == null ? null : LABELS.get(normalised);
    }

    /**
     * Chuẩn hoá một giá trị equipment bất kỳ về mã chuẩn.
     *
     * <p>Nhận cả mã chuẩn (đã lưu), lẫn text cũ tự do. Giá trị rỗng hoặc
     * không nhận diện được thì coi như {@link #BODYWEIGHT} — vì hầu hết bài tập
     * calisthenics không cần dụng cụ.</p>
     *
     * @return mã chuẩn, không bao giờ null
     */
    public static String normalise(String value) {
        if (value == null || value.isBlank()) {
            return BODYWEIGHT;
        }
        String trimmed = value.trim();
        String upper = trimmed.toUpperCase(Locale.ROOT);
        if (ALL.contains(upper)) {
            return upper;
        }
        String alias = LEGACY_ALIASES.get(upper);
        if (alias != null) {
            return alias;
        }
        // Thử khớp "chứa" cho các giá trị mô tả dài hơn, ví dụ "Pull-up bar (home)".
        for (Map.Entry<String, String> entry : LEGACY_ALIASES.entrySet()) {
            if (upper.contains(entry.getKey())) {
                return entry.getValue();
            }
        }
        return BODYWEIGHT;
    }

    /**
     * Member có dùng được dụng cụ này không?
     *
     * <p>Bài tập không cần dụng cụ ({@link #BODYWEIGHT}) thì luôn dùng được. Bài
     * cần dụng cụ cụ thể thì member phải có đúng mã đó trong danh sách của mình.</p>
     *
     * <p>Danh sách rỗng hoặc null = member chưa khai báo dụng cụ nào. Khi đó chỉ
     * bài tập không cần dụng cụ mới dùng được — nếu coi là "có mọi dụng cụ" thì
     * member không chọn dụng cụ nào cũng nhận kế hoạch đầy dụng cụ, vô lý.</p>
     *
     * @param equipment   mã dụng cụ của bài tập (null = không cần dụng cụ)
     * @param memberCodes danh sách mã dụng cụ member đang có
     * @return true khi member làm được bài tập này
     */
    public static boolean isSatisfied(String equipment, List<String> memberCodes) {
        String required = normalise(equipment);
        if (BODYWEIGHT.equals(required)) {
            return true;
        }
        if (memberCodes == null || memberCodes.isEmpty()) {
            return false;
        }
        for (String code : memberCodes) {
            if (required.equals(normalise(code))) {
                return true;
            }
        }
        return false;
    }

    /** Mã chuẩn có hợp lệ không. */
    public static boolean isValid(String code) {
        if (code == null || code.isBlank()) {
            return false;
        }
        return ALL.contains(code.trim().toUpperCase(Locale.ROOT));
    }

    /** Chỉ giữ lại các mã hợp lệ, bỏ trùng, giữ thứ tự người dùng chọn. */
    public static List<String> sanitise(List<String> codes) {
        if (codes == null || codes.isEmpty()) {
            return List.of();
        }
        LinkedHashSet<String> unique = new LinkedHashSet<>();
        for (String code : codes) {
            if (code == null) {
                continue;
            }
            String value = code.trim().toUpperCase(Locale.ROOT);
            if (ALL.contains(value)) {
                unique.add(value);
            }
        }
        return List.copyOf(unique);
    }

    /** Đọc JSON array đã lưu; dữ liệu hỏng thì trả rỗng chứ không làm hỏng cả hồ sơ. */
    public static List<String> parse(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        try {
            tools.jackson.databind.JsonNode node =
                    com.calishealth.service.survey.SurveyJson.parse(raw);
            if (node == null || !node.isArray()) {
                return List.of();
            }
            List<String> codes = new ArrayList<>();
            node.forEach(item -> {
                if (item.isTextual()) {
                    codes.add(item.stringValue());
                }
            });
            return sanitise(codes);
        } catch (RuntimeException exception) {
            return List.of();
        }
    }

    /** Ghi danh sách mã thành JSON array để lưu vào cột TEXT. */
    public static String toJson(List<String> codes) {
        List<String> clean = sanitise(codes);
        if (clean.isEmpty()) {
            return null;
        }
        return "[" + String.join(",", clean.stream().map(code -> "\"" + code + "\"").toList()) + "]";
    }
}
