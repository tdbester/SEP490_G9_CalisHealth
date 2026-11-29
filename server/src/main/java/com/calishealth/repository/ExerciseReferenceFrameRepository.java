package com.calishealth.repository;

import com.calishealth.models.ExerciseReferenceFrame;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ExerciseReferenceFrameRepository extends JpaRepository<ExerciseReferenceFrame, Long> {

    /** Toàn bộ frame của một bài tập, sắp xếp theo rep rồi theo frame. */
    List<ExerciseReferenceFrame> findByExerciseIdOrderByRepIndexAscFrameIndexAsc(Long exerciseId);

    /** Frame của một rep cụ thể — nguồn cho DTW so sánh trong rep. */
    List<ExerciseReferenceFrame> findByExerciseIdAndRepIndexOrderByFrameIndexAsc(
            Long exerciseId, Integer repIndex);

    /** Xoá toàn bộ frame tham chiếu của bài tập (dùng khi phân tích lại demo). */
    @Modifying
    @Query("delete from ExerciseReferenceFrame f where f.exercise.id = :exerciseId")
    int deleteByExerciseId(@Param("exerciseId") Long exerciseId);
}
