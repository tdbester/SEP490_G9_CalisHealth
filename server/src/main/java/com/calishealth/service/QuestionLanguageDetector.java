package com.calishealth.service;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Nhận diện ngôn ngữ của câu hỏi member (tiếng Anh / tiếng Việt).
 *
 * <p>AI Support chỉ hỗ trợ <b>2 ngôn ngữ</b>: tiếng Anh và tiếng Việt. Câu hỏi
 * được viết bằng ngôn ngữ nào thì AI trả lời bằng chính ngôn ngữ đó.
 *
 * <p>Cách nhận diện: đếm số từ "đặc trưng" của từng ngôn ngữ trong câu hỏi.
 * Từ tiếng Việt có dấu riêng biệt (nguyên âm đầy đủ {@code ăâđêôơư} và dấu
 * thanh) nên dễ phân biệt với tiếng Anh. Ngoài ra có một danh sách từ khoá
 * thường gặp của mỗi ngôn ngữ để tăng độ chính xác.
 *
 * <p>Câu hỏi không rõ (ví dụ chỉ có con số hoặc ký hiệu) thì coi như tiếng
 * Anh — ngôn ngữ mặc định của hệ thống khi không xác định được.
 */
public final class QuestionLanguageDetector {

    /** Mã ngôn ngữ: tiếng Việt. */
    public static final String VIETNAMESE = "vi";

    /** Mã ngôn ngữ: tiếng Anh. */
    public static final String ENGLISH = "en";

    /** Từ khoá tiếng Việt thường gặp trong câu hỏi về kỹ thuật tập. */
    private static final String[] VIETNAMESE_KEYWORDS = {
            "tại sao", "vì sao", "làm sao", "như thế nào", "thế nào", "bao lâu",
            "có nên", "nên làm", "bị lỗi", "sai tư thế", "đau", "hướng dẫn",
            "giúp tôi", "giúp mình", "cảm ơn", "xin chỉ", "nên làm gì",
            "bài tập", "tập như thế", "giữ vững", "xuống sâu", "hông",
            "chân", "tay", "lưng", "vai", "gối", "khuỷu", "cổ tay", "cổ chân",
            "đầu gối", "ngực", "thở", "nghỉ", "hiệp", "set", "lần tập",
            "tư thế", "sâu", "nông", "chậm", "nhanh", "nặng", "nhẹ",
            "khởi động", "giãn cơ", "hồi phục", "mệt", "yếu", "bền",
    };

    /** Từ khoá tiếng Anh thường gặp trong câu hỏi về kỹ thuật tập. */
    private static final String[] ENGLISH_KEYWORDS = {
            "why", "how", "what", "which", "when", "where", "should i",
            "can i", "am i", "do i", "is my", "my form", "form error",
            "pain", "hurt", "sore", "help me", "please", "thanks",
            "exercise", "workout", "reps", "set", "depth", "knee", "elbow",
            "shoulder", "hip", "wrist", "ankle", "spine", "back", "chest",
            "breath", "breathe", "rest", "warm up", "warm-up", "slower",
            "faster", "heavier", "lighter", "fatigue", "tired", "squat",
            "push up", "push-up", "plank", "dip", "pull up", "muscle up",
    };

    /**
     * Nguyên âm tiếng Việt có dấu — dấu hiệu mạnh nhất của tiếng Việt.
     *
     * <p>Ký tự {@code đ} không có dạng phân rã NFD nên được xử lý riêng.
     */
    private static final String VIETNAMESE_MARKS = "ăâđêôơưĂÂĐÊÔƠƯ";

    /**
     * Từ khoá tiếng Việt đã bỏ dấu.
     *
     * <p>Dùng để so khớp câu hỏi không dấu (người dùng hay gõ nhanh không
     * dấu trên điện thoại).
     */
    private static final String[] NORMALIZED_VIETNAMESE_KEYWORDS;

    /** Từ khoá tiếng Anh đã bỏ dấu. */
    private static final String[] NORMALIZED_ENGLISH_KEYWORDS;

    static {
        NORMALIZED_VIETNAMESE_KEYWORDS = normalizeAll(VIETNAMESE_KEYWORDS);
        NORMALIZED_ENGLISH_KEYWORDS = normalizeAll(ENGLISH_KEYWORDS);
    }

    private QuestionLanguageDetector() {
    }

    /**
     * Nhận diện ngôn ngữ của câu hỏi.
     *
     * @param question câu hỏi của member (null/rỗng -> tiếng Anh)
     * @return {@link #VIETNAMESE} hoặc {@link #ENGLISH}
     */
    public static String detect(String question) {
        if (question == null || question.isBlank()) {
            return ENGLISH;
        }
        String text = question.trim().toLowerCase(Locale.ROOT);

        // 1) Dấu tiếng Việt: tín hiệu mạnh nhất.
        int vietnameseMarks = countVietnameseMarks(text);
        if (vietnameseMarks > 0) {
            return VIETNAMESE;
        }

        // 2) Không dấu -> so khớp từ khoá trên chuỗi đã chuẩn hoá
        // (người dùng hay gõ nhanh không dấu trên điện thoại).
        String normalized = normalize(text);
        int vietnameseKeywords = countPhrases(normalized, NORMALIZED_VIETNAMESE_KEYWORDS);
        int englishKeywords = countPhrases(normalized, NORMALIZED_ENGLISH_KEYWORDS);

        if (vietnameseKeywords > englishKeywords) {
            return VIETNAMESE;
        }
        return ENGLISH;
    }

    /**
     * Câu hỏi có viết bằng tiếng Việt không.
     *
     * @param question câu hỏi của member
     * @return true nếu là tiếng Việt
     */
    public static boolean isVietnamese(String question) {
        return VIETNAMESE.equals(detect(question));
    }

    /**
     * Tên ngôn ngữ hiển thị cho system prompt.
     *
     * @param language mã ngôn ngữ ({@link #VIETNAMESE} / {@link #ENGLISH})
     * @return tên tiếng Anh của ngôn ngữ đó
     */
    public static String languageName(String language) {
        return VIETNAMESE.equals(language) ? "Vietnamese" : "English";
    }

    /**
     * Đếm số ký tự dấu tiếng Việt trong chuỗi.
     *
     * @param lower chuỗi đã chuyển chữ thường
     * @return số ký tự có dấu
     */
    private static int countVietnameseMarks(String lower) {
        int count = 0;
        for (int index = 0; index < lower.length(); index += 1) {
            char character = lower.charAt(index);
            if (VIETNAMESE_MARKS.indexOf(character) >= 0) {
                count += 1;
                continue;
            }
            // Dấu thanh / dấu phụ cũng là dấu hiệu tiếng Việt.
            if (isVietnameseToneMark(character)) {
                count += 1;
            }
        }
        return count;
    }

    /**
     * Ký tự có dấu thanh tiếng Việt (dấu sắc, huyền, hỏi, ngã, nặng) và dấu phụ.
     *
     * @param character ký tự cần kiểm tra
     * @return true nếu là dấu thanh tiếng Việt
     */
    private static boolean isVietnameseToneMark(char character) {
        return switch (character) {
            case 'á', 'à', 'ả', 'ã', 'ạ',
                 'ấ', 'ầ', 'ẩ', 'ẫ', 'ậ',
                 'ắ', 'ằ', 'ẳ', 'ẵ', 'ặ',
                 'é', 'è', 'ẻ', 'ẽ', 'ẹ',
                 'ế', 'ề', 'ể', 'ễ', 'ệ',
                 'í', 'ì', 'ỉ', 'ĩ', 'ị',
                 'ó', 'ò', 'ỏ', 'õ', 'ọ',
                 'ố', 'ồ', 'ổ', 'ỗ', 'ộ',
                 'ớ', 'ờ', 'ở', 'ỡ', 'ợ',
                 'ú', 'ù', 'ủ', 'ũ', 'ụ',
                 'ứ', 'ừ', 'ử', 'ữ', 'ự',
                 'ý', 'ỳ', 'ỷ', 'ỹ', 'ỵ' -> true;
            default -> false;
        };
    }

    /**
     * Đếm số từ khoá có xuất hiện trong chuỗi.
     *
     * @param lower    chuỗi đã chuyển chữ thường
     * @param keywords danh sách từ khoá cần tìm
     * @return số từ khoá khớp
     */
    private static int countKeywords(String lower, String[] keywords) {
        int count = 0;
        for (String keyword : keywords) {
            if (lower.contains(keyword)) {
                count += 1;
            }
        }
        return count;
    }

    /**
     * Đếm số cụm từ khoá có xuất hiện trong chuỗi đã chuẩn hoá.
     *
     * <p>So khớp theo ranh giới từ để tránh trường hợp từ khoá tiếng Anh
     * vô tình trùng với từ tiếng Việt (ví dụ {@code "set"} trong
     * {@code "yset"}).
     *
     * @param normalized chuỗi đã chuẩn hoá
     * @param phrases    danh sách cụm từ khoá đã chuẩn hoá
     * @return số cụm từ khoá khớp
     */
    private static int countPhrases(String normalized, String[] phrases) {
        Set<String> tokens = new HashSet<>(Arrays.asList(normalized.split(" ")));
        int count = 0;
        for (String phrase : phrases) {
            if (phrase.isEmpty()) {
                continue;
            }
            String[] parts = phrase.split(" ");
            if (parts.length == 1) {
                if (tokens.contains(parts[0])) {
                    count += 1;
                }
                continue;
            }
            // Cụm nhiều từ -> phải khớp liên tiếp trong chuỗi.
            if (normalized.contains(" " + phrase + " ")
                    || normalized.startsWith(phrase + " ")
                    || normalized.endsWith(" " + phrase)) {
                count += 1;
            }
        }
        return count;
    }

    /**
     * Chuẩn hoá toàn bộ danh sách từ khoá (bỏ dấu, chữ thường, bỏ ký hiệu).
     *
     * @param keywords danh sách từ khoá gốc
     * @return danh sách từ khoá đã chuẩn hoá
     */
    private static String[] normalizeAll(String[] keywords) {
        String[] normalized = new String[keywords.length];
        for (int index = 0; index < keywords.length; index += 1) {
            normalized[index] = normalize(keywords[index]);
        }
        return normalized;
    }

    /**
     * Chuẩn hoá chuỗi: bỏ dấu tiếng Việt, đổi chữ hoa thành thường, chỉ giữ
     * chữ cái/số và gom khoảng trắng thành một dấu cách duy nhất.
     *
     * <p>Dùng để so khớp từ khoá không dấu (người dùng hay gõ nhanh không
     * dấu trên điện thoại).
     *
     * @param value chuỗi cần chuẩn hoá
     * @return chuỗi đã chuẩn hoá
     */
    public static String normalize(String value) {
        if (value == null) {
            return "";
        }
        String withPlainD = value.replace('đ', 'd').replace('Đ', 'D');
        String decomposed = Normalizer.normalize(withPlainD, Normalizer.Form.NFD);
        String withoutDiacritics = decomposed.replaceAll("\\p{M}", "");
        return withoutDiacritics.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }
}
