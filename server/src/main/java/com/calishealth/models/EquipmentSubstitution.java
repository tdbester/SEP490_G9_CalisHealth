package com.calishealth.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * Ánh xạ "bài tập cần dụng cụ X" → "bài tập thay thế".
 *
 * <p>Được Content Manager khai báo cho những bài mà hệ thống KHÔNG tự suy ra
 * được bài thay thế. Cơ chế tự động (đi cây progression tìm bài cùng nhóm cơ,
 * cùng độ khó, không cần dụng cụ) luôn được thử trước; bảng này là lớp tinh chỉnh
 * để CM kiểm soát khi cần — ví dụ hai bài khác nhau về cơ chế nhưng cùng vai trò
 * trong buổi tập.</p>
 *
 * <p>Hai kiểu quan hệ:</p>
 * <ul>
 *   <li>{@link #RELATION_EQUIPMENT_ONLY} — không có bài thay thế nào tốt hơn. Bài gốc
 *       được giữ nguyên, chỉ gắn cờ "cần dụng cụ".</li>
 *   <li>{@link #RELATION_EQUIPMENT_VARIANT} — bài thay thế cùng vai trò, chỉ khác dụng
 *       cụ. Kế hoạch tự động thay bài gốc bằng bài này.</li>
 * </ul>
 */
@Entity
@Table(name = "equipment_substitutions")
@Getter
@Setter
@NoArgsConstructor
public class EquipmentSubstitution {

    /** Không có bài thay thế nào tốt hơn — giữ bài gốc, gắn cờ cần dụng cụ. */
    public static final String RELATION_EQUIPMENT_ONLY = "EQUIPMENT_ONLY";

    /** Bài thay thế cùng vai trò, khác dụng cụ — tự động thay trong kế hoạch. */
    public static final String RELATION_EQUIPMENT_VARIANT = "EQUIPMENT_VARIANT";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Mã bài GỐC — bài cần dụng cụ mà member có thể thiếu. */
    @Column(name = "exercise_code", nullable = false, length = 30)
    private String exerciseCode;

    /** Mã bài THAY THẾ — bài member làm được với dụng cụ đang có. */
    @Column(name = "replacement_code", nullable = false, length = 30)
    private String replacementCode;

    /** Dụng cụ mà bài gốc cần. */
    @Column(name = "required_equipment", nullable = false, length = 30)
    private String requiredEquipment;

    /** {@link #RELATION_EQUIPMENT_ONLY} hoặc {@link #RELATION_EQUIPMENT_VARIANT}. */
    @Column(name = "relation_type", nullable = false, length = 30)
    private String relationType = RELATION_EQUIPMENT_VARIANT;

    /** Số nhỏ = ưu tiên cao. */
    @Column(nullable = false)
    private int priority = 100;

    /** Ghi chú cho người quản lý. */
    @Column(length = 255)
    private String note;

    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "updated_by")
    private User updatedBy;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) {
            createdAt = now;
        }
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
