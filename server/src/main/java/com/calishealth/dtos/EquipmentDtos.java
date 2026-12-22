package com.calishealth.dtos;

import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * DTO cho phần điều chỉnh kế hoạch tập theo dụng cụ member đang có.
 *
 * <p>Ba khái niệm được tách riêng:</p>
 * <ul>
 *   <li><b>WHAT</b> — template: mỗi ngày tập có workout nào.</li>
 *   <li><b>WHEN</b> — nhịp tuần: các buổi tập rơi vào thứ nào.</li>
 *   <li><b>WITH</b> — dụng cụ: dùng bài nào trong workout (phần này).</li>
 * </ul>
 */
public final class EquipmentDtos {
    private EquipmentDtos() {}

    /**
     * Kết quả điều chỉnh cho MỘT bài tập trong buổi tập.
     *
     * @param exerciseCode      mã bài sẽ hiển thị (bài thay thế nếu đã đổi, không thì bài gốc)
     * @param exerciseName      tên bài sẽ hiển thị
     * @param originalCode      mã bài GỐC trong workout
     * @param originalName      tên bài GỐC trong workout
     * @param equipment         mã dụng cụ của bài sẽ hiển thị
     * @param requiredEquipment mã dụng cụ BẮT BUỘC của bài gốc (null khi bài gốc không cần dụng cụ)
     * @param adapted           true khi đã thay bài gốc bằng bài khác
     * @param equipmentMissing  true khi member chưa có dụng cụ cần thiết
     * @param adaptReason       lý do điều chỉnh (null khi không điều chỉnh)
     */
    public record AdaptedExercise(
            String exerciseCode,
            String exerciseName,
            String originalCode,
            String originalName,
            String equipment,
            String requiredEquipment,
            boolean adapted,
            boolean equipmentMissing,
            String adaptReason
    ) {}

    /**
     * Ánh xạ bài tập trong một buổi tập sau khi điều chỉnh theo dụng cụ.
     *
     * @param exerciseCodes mã bài gốc -> mã bài sau khi điều chỉnh
     * @param details       mã bài gốc -> chi tiết điều chỉnh
     */
    public record AdaptationResult(
            Map<String, String> exerciseCodes,
            Map<String, AdaptedExercise> details,
            /**
             * Mã các bài GỐC bị loại khỏi buổi tập vì member thiếu dụng cụ và
             * không có bài thay thế. Chỉ có dữ liệu ở chế độ "bắt buộc phải
             * phù hợp dụng cụ"; chế độ thường coi như rỗng.
             */
            Set<String> dropped
    ) {
        /** Ctor cũ: không có bài nào bị loại. */
        public AdaptationResult(Map<String, String> exerciseCodes, Map<String, AdaptedExercise> details) {
            this(exerciseCodes, details, Set.of());
        }

        public static AdaptationResult empty() {
            return new AdaptationResult(Map.of(), Map.of(), Set.of());
        }
    }

    /**
     * Ánh xạ do Content Manager khai báo.
     *
     * @param code              mã bài gốc
     * @param replacementCode   mã bài thay thế
     * @param requiredEquipment dụng cụ của bài gốc
     * @param relationType      EQUIPMENT_ONLY | EQUIPMENT_VARIANT
     * @param priority          số nhỏ = ưu tiên cao
     * @param note              ghi chú
     * @param status            ACTIVE | INACTIVE
     */
    public record SubstitutionResponse(
            Long id,
            String code,
            String replacementCode,
            String requiredEquipment,
            String relationType,
            int priority,
            String note,
            String status
    ) {}

    /** Body khi lưu ánh xạ. */
    public record SubstitutionRequest(
            String exerciseCode,
            String replacementCode,
            String requiredEquipment,
            String relationType,
            Integer priority,
            String note,
            String status
    ) {}

    /**
     * Thông tin dụng cụ trong hồ sơ member.
     *
     * <p>Khác với số buổi/tuần, việc đổi dụng cụ áp dụng NGAY lập tức (phương án
     * "áp dụng ngay nhưng không ghi đè lịch đã xếp"): gợi ý và lịch do hệ thống sinh
     * điều chỉnh theo dụng cụ mới, còn lịch member tự xếp giữ nguyên.</p>
     *
     * @param availableEquipment mã dụng cụ member đang chọn ở hồ sơ
     * @param effectiveEquipment mã dụng cụ ĐANG áp dụng cho kế hoạch
     */
    public record EquipmentSummary(
            List<String> availableEquipment,
            List<String> effectiveEquipment
    ) {}
}
