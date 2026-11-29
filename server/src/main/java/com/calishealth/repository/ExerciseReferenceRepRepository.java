package com.calishealth.repository;

import com.calishealth.models.ExerciseReferenceRep;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ExerciseReferenceRepRepository extends JpaRepository<ExerciseReferenceRep, Long> {

    /** Toàn bộ góc đại diện của một bài tập, sắp xếp theo rep rồi theo khớp. */
    List<ExerciseReferenceRep> findByExerciseIdOrderByRepIndexAscJointAsc(Long exerciseId);

    /** Góc đại diện của một rep cụ thể. */
    List<ExerciseReferenceRep> findByExerciseIdAndRepIndex(Long exerciseId, Integer repIndex);

    /** Số rep đã lưu của một bài tập. */
    long countByExerciseId(Long exerciseId);

    /** Xoá toàn bộ dữ liệu tham chiếu của bài tập (dùng khi phân tích lại demo). */
    @Modifying
    @Query("delete from ExerciseReferenceRep r where r.exercise.id = :exerciseId")
    int deleteByExerciseId(@Param("exerciseId") Long exerciseId);
}
