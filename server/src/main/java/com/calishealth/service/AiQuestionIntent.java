package com.calishealth.service;

import java.util.List;
import java.util.Locale;

/**
 * Ý định của câu hỏi member gửi cho AI Support.
 *
 * <p>AI Support là chuyên gia tư vấn về động tác: mỗi loại câu hỏi phải nhận
 * câu trả lời đúng chủ đề thay vì cùng một bộ nguyên nhân chung chung.
 *
 * <p>Phân loại chạy bằng từ khoá (không gọi AI) để định tuyến cả prompt gửi
 * model lẫn câu trả lời dự phòng khi chưa cấu hình API. Câu hỏi tiếng Việt
 * được so khớp cả dạng có dấu lẫn không dấu.
 */
public enum AiQuestionIntent {

    /** Chào hỏi / cảm ơn / câu xã giao ngắn. */
    GREETING,

    /** Hỏi về đau, nhức, chấn thương (không phải red flag y tế). */
    PAIN,

    /** Hỏi vì sao lỗi form xảy ra / lỗi này nghĩa là gì. */
    FORM_ERROR,

    /** Hỏi cách sửa, cải thiện kỹ thuật, tránh lỗi. */
    TECHNIQUE,

    /** Hỏi nghỉ bao lâu, hồi phục, mệt mỏi giữa các hiệp. */
    REST,

    /** Hỏi khởi động / làm nóng / giãn cơ. */
    WARM_UP,

    /** Hỏi độ sâu, biên độ chuyển động. */
    DEPTH,

    /** Hỏi nhịp độ, tốc độ, kiểm soát chuyển động. */
    TEMPO,

    /** Hỏi tải trọng, mức khó, biến thể nặng/nhẹ hơn. */
    LOAD,

    /** Hỏi tiến bộ, bao lâu thì lên cấp, lịch tập, cách luyện thêm. */
    PROGRESSION,

    /** Hỏi về thở. */
    BREATHING,

    /** Câu hỏi không liên quan tới động tác / luyện tập -> từ chối lịch sự. */
    OFF_TOPIC;

    /**
     * Phân loại câu hỏi.
     *
     * <p>Thứ tự ưu tiên quan trọng: chào hỏi và đau được xét trước vì chúng
     * ngắn nhưng rõ nghĩa; câu hỏi chung chung về "how/why" được xét sau các
     * chủ đề cụ thể (nghỉ, khởi động, độ sâu...) để "how long should I rest"
     * rơi vào {@link #REST} chứ không phải {@link #TECHNIQUE}.
     *
     * @param question câu hỏi của member (null/rỗng -> {@link #OFF_TOPIC})
     * @return ý định đã phân loại
     */
    public static AiQuestionIntent detect(String question) {
        if (question == null || question.isBlank()) {
            return OFF_TOPIC;
        }
        String lower = question.trim().toLowerCase(Locale.ROOT);
        String flat = QuestionLanguageDetector.normalize(question);

        // 1) Chào hỏi / cảm ơn ngắn.
        if (isGreeting(lower, flat)) {
            return GREETING;
        }

        // 2) Đau / chấn thương (red flag y tế đã được chặn trước đó ở safety layer).
        if (mentions(lower, flat, "pain", "hurt", "ache", "sore", "injur", "strain", "twinge",
                "đau", "nhức", "mỏi nhừ", "chấn thương", "căng")) {
            return PAIN;
        }

        // 3) Thở.
        if (mentions(lower, flat, "breath", "breathe", "breathing", "inhale", "exhale",
                "thở", "hít vào", "thở ra")) {
            return BREATHING;
        }

        // 4) Nghỉ / hồi phục.
        if (mentions(lower, flat, "rest", "recover", "recovery", "break between", "fatigue", "tired",
                "nghỉ", "nghi ngoi", "hồi phục", "mệt", "mỏi", "giữa các set", "giữa các hiệp")) {
            return REST;
        }

        // 5) Khởi động.
        if (mentions(lower, flat, "warm up", "warmup", "warm-up", "prepare", "activation", "stretch",
                "khởi động", "lam nong", "làm nóng", "giãn cơ", "kích hoạt")) {
            return WARM_UP;
        }

        // 6) Độ sâu / biên độ.
        if (mentions(lower, flat, "depth", "range of motion", "rom", "deeper", "shallow", "too low",
                "độ sâu", "do sau", "biên độ", "bien do", "sâu hơn", "nông", "thấp quá")) {
            return DEPTH;
        }

        // 7) Nhịp độ.
        if (mentions(lower, flat, "tempo", "fast", "slow", "speed", "pace", "bounce", "control the descent",
                "nhịp", "nhip do", "tốc độ", "toc do", "nhanh", "chậm", "cham", "nhảy")) {
            return TEMPO;
        }

        // 8) Tải trọng / độ khó.
        if (mentions(lower, flat, "weight", "heavier", "lighter", "load", "easier", "harder",
                "progression", "regression", "variation", "tạ", "nặng", "nang", "nhẹ", "khó hơn",
                "dễ hơn", "biến thể", "tăng độ khó")) {
            return LOAD;
        }

        // 9) Tiến bộ / lịch tập.
        if (mentions(lower, flat, "progress", "improve over time", "how often", "how many days",
                "schedule", "next level", "unlock", "training plan", "tiến bộ", "tien bo",
                "bao lâu thì", "mấy ngày", "lịch tập", "lich tap", "lên cấp", "kế hoạch")) {
            return PROGRESSION;
        }

        // 10) Lỗi form / vì sao.
        if (mentions(lower, flat, "why", "cause", "reason", "wrong", "error", "happen", "mean",
                "form issue", "what does", "vì sao", "vi sao", "tại sao", "tai sao", "nguyên nhân",
                "nguyen nhan", "lỗi", "loi", "sai", "nghĩa là")) {
            return FORM_ERROR;
        }

        // 11) Cách sửa / kỹ thuật.
        if (mentions(lower, flat, "fix", "correct", "improve", "tips", "advice", "technique",
                "avoid", "sửa", "sua", "làm sao", "lam sao",
                "cải thiện", "cai thien", "tránh", "tranh", "thực hiện", "thuc hien", "kỹ thuật")) {
            return TECHNIQUE;
        }

        // 12) Câu hỏi có nhắc tới luyện tập nhưng chưa khớp chủ đề cụ thể ->
        // vẫn là câu hỏi kỹ thuật, không phải off-topic.
        if (mentions(lower, flat, "form", "rep", "set", "squat", "push up", "push-up", "pull up",
                "pull-up", "plank", "dip", "lunge", "exercise", "workout", "training", "gym",
                "shoulder", "elbow", "knee", "hip", "wrist", "ankle", "back", "neck", "chest",
                "vai", "khuỷu", "gối", "hông", "lưng", "cổ tay", "cổ chân", "ngực",
                "hiệp", "lần tập", "bài tập", "tư thế", "động tác", "luyện tập")) {
            return TECHNIQUE;
        }

        return OFF_TOPIC;
    }

    /** Có phải câu chào hỏi / cảm ơn ngắn không. */
    private static boolean isGreeting(String lower, String flat) {
        String trimmed = lower.trim();
        // Chỉ coi là chào hỏi khi câu ngắn, tránh nuốt mất câu hỏi thật có "hi" trong từ khác.
        if (trimmed.split("\\s+").length > 6) {
            return false;
        }
        // Từ ngắn ("hi") phải khớp nguyên từ, không khớp bên trong "this"/"which".
        for (String token : flat.split(" ")) {
            if ("hi".equals(token) || "hello".equals(token) || "hey".equals(token)
                    || "thanks".equals(token) || "chao".equals(token)) {
                return true;
            }
        }
        return mentions(lower, flat, "thank you", "good morning", "good evening",
                "cảm ơn", "cam on", "xin chào");
    }

    /** Khớp từ khoá theo ranh giới từ trên câu gốc (có dấu) và câu đã bỏ dấu. */
    private static boolean mentions(String lower, String flat, String... words) {
        List<String> lowerTokens = tokens(lower);
        List<String> flatTokens = tokens(flat);
        for (String word : words) {
            String needle = word.toLowerCase(Locale.ROOT).trim();
            if (containsPhrase(lowerTokens, tokens(needle))) {
                return true;
            }
            // Từ khoá không dấu (VD "khoi dong") chỉ khớp trên chuỗi đã chuẩn hoá.
            String flatNeedle = QuestionLanguageDetector.normalize(needle);
            if (!flatNeedle.isEmpty() && !flatNeedle.equals(needle)
                    && containsPhrase(flatTokens, tokens(flatNeedle))) {
                return true;
            }
        }
        return false;
    }

    /** Tách chuỗi thành các từ (chữ + số), bỏ ký hiệu. */
    private static List<String> tokens(String value) {
        if (value == null || value.isBlank()) {
            return List.of();
        }
        return List.of(value.trim().split("[^\\p{L}\\p{N}]+"));
    }

    /**
     * Cụm từ có xuất hiện liên tiếp trong danh sách từ không.
     *
     * <p>Khớp theo ranh giới từ để "mệt" không khớp bên trong "something".
     * Từ khoá dài (>= 4 ký tự) khớp cả dạng thân từ ("hurt" khớp "hurts",
     * "injur" khớp "injury"); từ ngắn phải khớp nguyên từ.
     */
    private static boolean containsPhrase(List<String> haystack, List<String> needle) {
        if (needle.isEmpty() || needle.size() > haystack.size()) {
            return false;
        }
        for (int start = 0; start + needle.size() <= haystack.size(); start += 1) {
            boolean matched = true;
            for (int offset = 0; offset < needle.size(); offset += 1) {
                // Chỉ nới lỏng thân từ cho token cuối của cụm.
                boolean last = offset == needle.size() - 1;
                if (!tokenMatches(haystack.get(start + offset), needle.get(offset), last)) {
                    matched = false;
                    break;
                }
            }
            if (matched) {
                return true;
            }
        }
        return false;
    }

    /** Một token có khớp từ khoá không (khớp đúng, hoặc cùng thân từ khi đủ dài). */
    private static boolean tokenMatches(String token, String keyword, boolean allowStem) {
        if (token.equals(keyword)) {
            return true;
        }
        return allowStem && keyword.length() >= 4 && token.startsWith(keyword);
    }
}
