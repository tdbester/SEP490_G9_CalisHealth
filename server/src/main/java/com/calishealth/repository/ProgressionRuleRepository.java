package com.calishealth.repository;

import com.calishealth.models.ProgressionRule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ProgressionRuleRepository extends JpaRepository<ProgressionRule, Long> {
    boolean existsByExercise_IdAndPrerequisiteExercise_Id(Long exerciseId, Long prerequisiteExerciseId);

    @EntityGraph(attributePaths = {"exercise", "prerequisiteExercise"})
    List<ProgressionRule> findAllByStatus(String status);

    @EntityGraph(attributePaths = {"exercise", "prerequisiteExercise"})
    List<ProgressionRule> findAllByOrderByIdAsc();

    /** Các rule mà member mở khóa được khi làm bài {@code prerequisiteExerciseId}. */
    List<ProgressionRule> findAllByPrerequisiteExercise_IdAndStatus(Long prerequisiteExerciseId, String status);

    /**
     * Mọi rule liên quan tới một bài: bài là ĐÍCH (bài này mở khoá bài khác) hoặc bài là
     * TIỀN KIỆN (làm bài này thì mở khoá bài khác).
     *
     * <p>V83 bỏ bảng `exercise_tree_edges` nên đây là nguồn duy nhất để dựng danh sách
     * "bài trước / bài sau" ở màn chi tiết bài tập.
     */
    @EntityGraph(attributePaths = {"exercise", "prerequisiteExercise"})
    List<ProgressionRule> findAllByExercise_IdOrPrerequisiteExercise_Id(Long exerciseId, Long prerequisiteExerciseId);

    /**
     * Xoá mọi rule liên quan tới một bài tập (dùng khi bài bị xoá mềm).
     *
     * <p>Bài có thể đóng vai trò ĐÍCH (mở khoá bài khác) hoặc TIỀN KIỆN, nên
     * phải xoá cả hai chiều để không để lại rule trỏ tới bài đã xoá.</p>
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            DELETE FROM ProgressionRule r
            WHERE r.exercise.id = :exerciseId OR r.prerequisiteExercise.id = :exerciseId
            """)
    void deleteByExerciseIdOrPrerequisiteExerciseId(@Param("exerciseId") Long exerciseId);
}
