package com.calishealth.repository;

import com.calishealth.models.MemberPlanSettings;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MemberPlanSettingsRepository extends JpaRepository<MemberPlanSettings, Long> {
    Optional<MemberPlanSettings> findByProfile_Id(Long profileId);

    /** Member co thay doi cho tuan sau chua — job thu Hai 00:00 quet va ap dung. */
    List<MemberPlanSettings> findByPendingChangeTrue();
}
