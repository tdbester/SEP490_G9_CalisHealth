package com.calishealth.service;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Tach huong dan bai tap thanh tung buoc hien thi.
 *
 * <p>Du lieu huong dan co hai kieu ton tai cung luc:</p>
 * <ul>
 *   <li>Nhieu dong, moi dong mot buoc (content manager nhap tay).</li>
 *   <li>Mot doan van lien, cac buoc ngan nhau bang dau cham cau.</li>
 * </ul>
 *
 * <p>Neu chi tach theo dau xuong dong thi kieu thu hai bi gop thanh MOT buoc rat dai
 * (man chi tiet hien "Buoc 1" chua ca bai huong dan). Vi vay sau khi tach dong, moi
 * dong con duoc tach tiep theo dau cham cau.</p>
 */
public final class GuideText {

    /** Ket thuc cau: cham, cham than, cham hoi (kem ngoac kep neu co). */
    private static final Pattern SENTENCE_END =
            Pattern.compile("(?<=[.!?])[\"')]*\\s+");

    /**
     * Viet tat khong duoc coi la ket thuc cau.
     *
     * <p>So sanh khong phan biet hoa thuong, tinh tren tu ngay truoc dau cham.</p>
     */
    private static final List<String> ABBREVIATIONS = List.of(
            "e.g", "i.e", "etc", "vs", "approx", "max", "min", "no", "dr", "mr", "mrs", "st");

    private GuideText() {
    }

    /**
     * Tach huong dan thanh danh sach buoc.
     *
     * @param text huong dan goc (co the null/rong)
     * @return danh sach buoc da trim, khong co phan tu rong; rong khi khong co noi dung
     */
    public static List<String> split(String text) {
        if (text == null || text.isBlank()) {
            return List.of();
        }
        List<String> steps = new ArrayList<>();
        for (String line : text.split("\\R")) {
            String trimmed = line.trim();
            if (trimmed.isEmpty()) {
                continue;
            }
            for (String sentence : splitSentences(trimmed)) {
                String step = sentence.trim();
                if (!step.isEmpty()) {
                    steps.add(step);
                }
            }
        }
        return steps;
    }

    /**
     * Tach mot dong thanh cac cau.
     *
     * <p>Khong tach khi dau cham nam trong so thap phan ({@code 1.5}) hay sau mot
     * viet tat quen thuoc ({@code e.g.}), de khong lam vo noi dung.</p>
     */
    private static List<String> splitSentences(String line) {
        List<String> sentences = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        String[] parts = SENTENCE_END.split(line);
        for (int i = 0; i < parts.length; i++) {
            String part = parts[i];
            if (current.length() > 0) {
                current.append(' ');
            }
            current.append(part);
            boolean hasNext = i < parts.length - 1;
            if (!hasNext || !isRealSentenceEnd(part)) {
                continue;
            }
            sentences.add(current.toString());
            current.setLength(0);
        }
        if (current.length() > 0) {
            sentences.add(current.toString());
        }
        return sentences;
    }

    /**
     * Dau cham vua tach co phai ket thuc cau that khong.
     *
     * @param part doan vua doc (da gom cac tu truoc dau cham)
     */
    private static boolean isRealSentenceEnd(String part) {
        String trimmed = part.trim();
        if (trimmed.length() < 2) {
            return false;
        }
        char end = trimmed.charAt(trimmed.length() - 1);
        if (end != '.') {
            // '!' va '?' gan nhu luon la ket thuc cau.
            return end == '!' || end == '?';
        }
        // "1.5" -> ky tu truoc dau cham la so va sau dau cham la so: da bi tach sai,
        // nhung kiem tra lai cho chac.
        int dot = trimmed.lastIndexOf('.');
        if (dot > 0 && Character.isDigit(trimmed.charAt(dot - 1))) {
            return false;
        }
        String lastWord = lastWord(trimmed.substring(0, dot));
        return !ABBREVIATIONS.contains(lastWord.toLowerCase());
    }

    private static String lastWord(String text) {
        String cleaned = text.trim();
        int space = cleaned.lastIndexOf(' ');
        return space >= 0 ? cleaned.substring(space + 1) : cleaned;
    }
}
