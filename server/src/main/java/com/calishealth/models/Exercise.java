package com.calishealth.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Formula;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.math.BigDecimal;

@Entity
@Table(name = "exercises")
@Getter
@Setter
@NoArgsConstructor
public class Exercise {
    public enum EntryType { HEALTH, SKILL }
    public enum EntryStatus { ACCEPTED, PENDING, REJECTED, DRAFT }
    public enum EntryGoal { LOSE_WEIGHT, BUILD_MUSCLE, STAY_FIT }
    public enum EntryTargetSkill { HANDSTAND, MUSCLE_UP, FRONT_LEVER, PLANCHE }
    public enum MovementGroup { PUSH, PULL, LEGS, CORE }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Mã nghiệp vụ hiển thị/định danh trên URL của khu Content Manager. */
    @Column(nullable = false, unique = true, length = 30)
    private String code;

    @Column(nullable = false, length = 150)
    private String name;

    /**
     * Bản tiếng Việt của {@link #name}, do content manager nhập.
     *
     * <p>Để trống khi chưa có bản dịch: front-end bật tiếng Việt sẽ rơi về bản tiếng Anh,
     * không bao giờ hiển thị một bản dịch tự sinh.</p>
     */
    @Column(name = "name_vi", length = 150)
    private String nameVi;

    @Column(nullable = false, length = 40)
    private String type;

    @Column(nullable = false, length = 80)
    private String category = "REPS";

    @Column(name = "difficulty_level", length = 40)
    private String difficultyLevel;

    @Column(columnDefinition = "TEXT")
    private String instructions;

    /** Bản tiếng Việt của {@link #instructions}; null khi chưa dịch. */
    @Column(name = "instructions_vi", columnDefinition = "TEXT")
    private String instructionsVi;

    @Column(name = "execution_steps", columnDefinition = "TEXT")
    private String executionSteps;

    /** Bản tiếng Việt của {@link #executionSteps}; null khi chưa dịch. */
    @Column(name = "execution_steps_vi", columnDefinition = "TEXT")
    private String executionStepsVi;

    @Column(name = "video_url", length = 1000)
    private String videoUrl;

    @Column(name = "anatomy_image_url", length = 1000)
    private String anatomyImageUrl;

    @Column(name = "default_sets")
    private Integer defaultSets;

    @Column(name = "default_reps")
    private Integer defaultReps;

    /** Thời lượng thực hiện tính bằng giây, dùng cho bài tập theo thời gian. */
    @Column(name = "duration")
    private Integer duration;

    @Column(nullable = false, length = 60)
    private String source = "SYSTEM";

    @Column(name = "moderation_status", length = 40)
    private String moderationStatus;

    /** Content Manager publish flag: false = đang chờ duyệt / đã ẩn khỏi thư viện. */
    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    /**
     * Số lượt yêu thích (lưu) của bài này, tính TRỰC TIẾP từ bảng `member_favorites`.
     *
     * <p>Trước V83 đây là cột vật lý `exercises.save_count` bị ghi đè (denormalized) nên
     * lệch với thực tế: dữ liệu seed ghi 18/9/5/13 trong khi `member_favorites` rỗng.
     * V83 bỏ cột đó; giờ số đếm lấy thẳng từ nguồn sự thật nên không bao giờ lệch.
     *
     * <p>`@Formula` cho phép Hibernate dùng biểu thức này trong cả SELECT lẫn ORDER BY,
     * nên tuỳ chọn sắp xếp "MOST_SAVED" vẫn chạy được dù không còn cột vật lý.
     */
    @Formula("(select count(*) from member_favorites mf where mf.item_id = {alias}.id "
            + "and mf.item_type in ('SYSTEM_EXERCISE', 'MEMBER_EXERCISE'))")
    private Integer saveCount = 0;

    @Column(name = "share_with_community", nullable = false)
    private boolean shareWithCommunity;

    @Column(length = 60)
    private String equipment;

    @Enumerated(EnumType.STRING)
    @Column(length = 30)
    private EntryGoal goal;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_skill", length = 30)
    private EntryTargetSkill targetSkill;

    @Enumerated(EnumType.STRING)
    @Column(name = "movement_group", length = 20)
    private MovementGroup movementGroup;

    @Column(length = 255)
    private String icon;

    /**
     * Điểm chất lượng của video demo (0-100). NULL = chưa phân tích.
     *
     * <p>Sinh ra khi Content Manager bấm "Phân tích demo". Điểm này phản ánh
     * chất lượng quỹ đạo thu được (demo ổn định, rõ ràng, đủ số rep).
     */
    @Column(name = "demo_score", precision = 6, scale = 3)
    private BigDecimal demoScore;

    /** Thời điểm phân tích demo xong (NULL = chưa phân tích). */
    @Column(name = "demo_analyzed_at")
    private LocalDateTime demoAnalyzedAt;

    /**
     * Cờ "đã duyệt dùng demo để chấm điểm".
     *
     * <p>Mặc định FALSE. Chỉ khi Content Manager bấm "Áp dụng" (quyết định D2)
     * thì cờ này mới bật — từ đó client chuyển sang chấm điểm theo quỹ đạo demo.
     * Nhờ vậy mỗi lần triển khai đều có thể rollback an toàn bằng cách tắt cờ.
     */
    @Column(name = "has_reference", nullable = false)
    private boolean hasReference = false;

    @OneToMany(mappedBy = "exercise", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ExerciseMuscleGroup> muscleGroups = new ArrayList<>();

    @Transient
    private String muscleGroupInput;

    @PrePersist
    @PreUpdate
    void updateTimestamp() {
        updatedAt = LocalDateTime.now();
        if (createdAt == null) {
            createdAt = updatedAt;
        }
        if (moderationStatus == null) {
            moderationStatus = "ACTIVE";
        }
        source = normalizeSource(source);
    }

    public boolean isSystem() {
        return source == null || "SYSTEM".equalsIgnoreCase(source);
    }

    public void setSystem(boolean system) {
        source = system ? "SYSTEM" : "CUSTOM";
    }

    public Long getAuthorId() {
        return createdBy != null ? createdBy.getId() : null;
    }

    public User getAuthor() {
        return createdBy;
    }

    public void setAuthor(User author) {
        this.createdBy = author;
    }

    public void setSource(String source) {
        this.source = normalizeSource(source);
    }

    public String getDescription() {
        return instructions;
    }

    public void setDescription(String description) {
        this.instructions = description;
    }

    /** Bản tiếng Việt của {@link #getDescription()}; null khi chưa có bản dịch. */
    public String getDescriptionVi() {
        return instructionsVi;
    }

    public void setDescriptionVi(String descriptionVi) {
        this.instructionsVi = descriptionVi;
    }

    public String getMuscleGroup() {
        List<String> names = muscleGroups.stream()
                .map(ExerciseMuscleGroup::getMuscleGroup)
                .filter(java.util.Objects::nonNull)
                .map(MuscleGroup::getName)
                .filter(java.util.Objects::nonNull)
                .distinct()
                .toList();
        return names.isEmpty() ? muscleGroupInput : String.join(", ", names);
    }

    public void setMuscleGroup(String muscleGroup) {
        this.muscleGroupInput = muscleGroup;
    }

    public String getLevel() {
        return difficultyLevel;
    }

    public void setLevel(String level) {
        this.difficultyLevel = level;
    }

    public String getGuide() {
        return executionSteps;
    }

    public void setGuide(String guide) {
        this.executionSteps = guide;
    }

    public String getGuideSteps() {
        return executionSteps;
    }

    public void setGuideSteps(String guideSteps) {
        this.executionSteps = guideSteps;
    }

    /** Bản tiếng Việt của {@link #getGuideSteps()}; null khi chưa có bản dịch. */
    public String getGuideStepsVi() {
        return executionStepsVi;
    }

    public void setGuideStepsVi(String guideStepsVi) {
        this.executionStepsVi = guideStepsVi;
    }

    public Integer getDefaultDuration() {
        return duration;
    }

    public void setDefaultDuration(Integer defaultDuration) {
        this.duration = defaultDuration;
    }

    public void setDemoVideoUrl(String demoVideoUrl) {
        this.videoUrl = demoVideoUrl;
    }

    public String getDemoVideoUrl() {
        return videoUrl;
    }

    public void setType(EntryType type) {
        this.type = type == null ? null : type.name();
    }

    public void setType(String type) {
        this.type = type;
    }

    @Transient
    public String getStatus() {
        return switch (moderationStatus == null ? "" : moderationStatus.toUpperCase(java.util.Locale.ROOT)) {
            case "PENDING" -> EntryStatus.PENDING.name();
            case "REJECTED" -> EntryStatus.REJECTED.name();
            case "DRAFT" -> EntryStatus.DRAFT.name();
            default -> EntryStatus.ACCEPTED.name();
        };
    }

    @Transient
    public void setStatus(EntryStatus status) {
        setStatus(status == null ? null : status.name());
    }

    @Transient
    public void setStatus(String status) {
        if (status == null) {
            this.moderationStatus = null;
            return;
        }
        this.moderationStatus = switch (status.toUpperCase(java.util.Locale.ROOT)) {
            case "ACCEPTED", "ACTIVE" -> "ACTIVE";
            case "PENDING" -> "PENDING";
            case "REJECTED" -> "REJECTED";
            case "DRAFT" -> "DRAFT";
            default -> status;
        };
    }

    private static String normalizeSource(String source) {
        if (source == null || source.isBlank()) {
            return "SYSTEM";
        }
        String normalized = source.trim().toUpperCase(java.util.Locale.ROOT);
        return "MEMBER".equals(normalized) ? "CUSTOM" : normalized;
    }
}
