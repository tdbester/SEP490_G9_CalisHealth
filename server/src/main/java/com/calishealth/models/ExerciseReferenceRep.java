package com.calishealth.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

/**
 * Góc đại diện của một rep trong video demo của bài tập.
 *
 * <p>Được sinh ra khi Content Manager phân tích demo (giai đoạn 6 của kế hoạch
 * demo-based scoring). Mỗi rep có một dòng cho mỗi khớp được đo.
 *
 * <p>Dùng để so sánh nhanh: khi member tập, hệ thống lấy góc của họ tại các
 * mốc tương ứng rồi tính độ lệch so với dòng này — không cần chạy DTW.
 * Bản chi tiết hơn (DTW trong từng rep) nằm ở {@link ExerciseReferenceFrame}.
 */
@Entity
@Table(name = "exercise_reference_reps")
@Getter
@Setter
@NoArgsConstructor
public class ExerciseReferenceRep {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exercise_id", nullable = false)
    private Exercise exercise;

    /** Thứ tự rep trong video demo (0-based). */
    @Column(name = "rep_index", nullable = false)
    private Integer repIndex;

    /** Khớp được đo: KNEE | HIP | ELBOW | SHOULDER | WRIST | ANKLE. */
    @Column(nullable = false, length = 80)
    private String joint;

    /** Góc tại vị trí giãn (median của các frame vùng trên cùng). */
    @Column(name = "top_angle", precision = 7, scale = 3)
    private BigDecimal topAngle;

    /** Góc tại vị trí co (median của các frame vùng đáy). */
    @Column(name = "bottom_angle", precision = 7, scale = 3)
    private BigDecimal bottomAngle;

    /** Góc trung bình trong cả rep. */
    @Column(name = "avg_angle", precision = 7, scale = 3)
    private BigDecimal avgAngle;

    /** Mốc thời gian bắt đầu rep trong video demo (ms). */
    @Column(name = "start_ms", nullable = false)
    private Integer startMs;

    /** Mốc thời gian kết thúc rep trong video demo (ms). */
    @Column(name = "end_ms", nullable = false)
    private Integer endMs;
}
