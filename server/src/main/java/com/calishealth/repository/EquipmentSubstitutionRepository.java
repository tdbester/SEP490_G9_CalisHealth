package com.calishealth.repository;

import com.calishealth.models.EquipmentSubstitution;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EquipmentSubstitutionRepository extends JpaRepository<EquipmentSubstitution, Long> {

    /** Ánh xạ đang active của một bài gốc, ưu tiên bài thay thế tốt nhất trước. */
    List<EquipmentSubstitution> findByExerciseCodeAndStatusOrderByPriorityAsc(
            String exerciseCode, String status);

    /** Toàn bộ ánh xạ (dùng cho màn quản lý của Content Manager). */
    List<EquipmentSubstitution> findAllByOrderByExerciseCodeAscPriorityAsc();
}
