package com.calishealth.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {
    @Mock
    private JdbcTemplate jdbcTemplate;

    @Mock
    private MuscleGroupStatsService muscleGroupStatsService;

    private DashboardService dashboardService() {
        when(muscleGroupStatsService.findAll()).thenReturn(List.of());
        return new DashboardService(jdbcTemplate, muscleGroupStatsService);
    }

    @Test
    void communityStatsQueryWorkoutEntriesCreatedByMembers() {
        when(jdbcTemplate.queryForObject(anyString(), eq(Long.class))).thenReturn(0L);

        dashboardService().getDashboard(null);

        ArgumentCaptor<String> sqlCaptor = ArgumentCaptor.forClass(String.class);
        verify(jdbcTemplate, org.mockito.Mockito.times(3))
                .queryForObject(sqlCaptor.capture(), eq(Long.class));

        assertTrue(sqlCaptor.getAllValues().stream()
                .anyMatch(sql -> sql.contains("workout_entries")
                        && sql.contains("is_shared_with_community")));
        // V29 dropped the legacy `is_system` / `author_id` columns; community is defined by source.
        assertTrue(sqlCaptor.getAllValues().stream()
                .anyMatch(sql -> sql.contains("workout_entries")
                        && sql.contains("source = 'CUSTOM'")));
        assertTrue(sqlCaptor.getAllValues().stream()
                .filter(sql -> sql.contains("FROM exercises"))
                .allMatch(sql -> sql.contains("moderation_status")
                        && !sql.contains("e.status = 'ACCEPTED'")
                        && !sql.contains("AND status = 'ACCEPTED'")));
        assertTrue(sqlCaptor.getAllValues().stream()
                .noneMatch(sql -> sql.contains("author_id") || sql.contains("is_system")));
    }

    @Test
    void exerciseDashboardQueriesMatchLibraryVisibilityRules() {
        when(jdbcTemplate.queryForObject(anyString(), eq(Long.class))).thenReturn(0L);

        dashboardService().getDashboard(null);

        // Muscle Focus comes from MuscleGroupStatsService (shared with the Library
        // MUSCLE GROUP sidebar) and the curated SKILL carousel was removed, so no
        // row-mapping query runs here anymore.
        verify(jdbcTemplate, org.mockito.Mockito.never())
                .query(anyString(), any(RowMapper.class));
    }

    @Test
    void muscleFocusUsesSharedMuscleGroupCatalog() {
        when(jdbcTemplate.queryForObject(anyString(), eq(Long.class))).thenReturn(0L);
        when(muscleGroupStatsService.findAll()).thenReturn(List.of(
                new MuscleGroupStatsService.MuscleGroupStat(3L, "chest", "Chest", "fitness", "purple", 13, 2, 5),
                new MuscleGroupStatsService.MuscleGroupStat(4L, "skill-only", "Neck", "fitness", "blue", 0, 4, 3)
        ));

        var dashboard = new DashboardService(jdbcTemplate, muscleGroupStatsService).getDashboard(null);

        // Cards open the Health tab, so groups without HEALTH exercises are hidden and the
        // count shown must be the HEALTH count only.
        var groups = dashboard.get("muscleGroups");
        assertTrue(groups.size() == 1);
        assertTrue("Chest".equals(groups.get(0).get("name").asString()));
        assertTrue(groups.get(0).get("count").asInt() == 13);

        // "Muscle Focus Workout" dùng cùng catalog nhưng đếm workout (không lọc HEALTH).
        var workoutGroups = dashboard.get("muscleWorkoutGroups");
        assertTrue(workoutGroups.size() == 2);
        assertTrue("Chest".equals(workoutGroups.get(0).get("name").asString()));
        assertTrue(workoutGroups.get(0).get("count").asInt() == 5);
    }
}
