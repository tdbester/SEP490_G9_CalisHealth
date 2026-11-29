package com.calishealth.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Frame thô của một rep trong video demo — nguồn cho thuật toán DTW.
 *
 * <p>Mỗi frame lưu chuỗi JSON {@code [[x,y,z] x N]} của các khớp đã chuẩn hoá
 * theo thải độ thân (đơn vị mét, gốc tại hông).
 *
 * <p>So sánh bằng DTW giải quyết được:
 * <ul>
 *   <li>member tập chậm/nhanh hơn demo (lệch thời lượng nhưng cùng động tác)</li>
 *   <li>số rep của member khác số rep của demo</li>
 * </ul>
 */
@Entity
@Table(name = "exercise_reference_frames")
@Getter
@Setter
@NoArgsConstructor
public class ExerciseReferenceFrame {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exercise_id", nullable = false)
    private Exercise exercise;

    /** Thứ tự rep trong video demo (0-based). */
    @Column(name = "rep_index", nullable = false)
    private Integer repIndex;

    /** Thứ tự frame trong rep (0-based). */
    @Column(name = "frame_index", nullable = false)
    private Integer frameIndex;

    /** Chuỗi JSON chứa toạ độ 3D của các khớp trong frame này. */
    @Column(name = "landmarks_json", nullable = false, columnDefinition = "TEXT")
    private String landmarksJson;
}
