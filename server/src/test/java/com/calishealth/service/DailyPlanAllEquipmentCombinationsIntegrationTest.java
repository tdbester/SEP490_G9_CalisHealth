package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.WorkoutRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiem chung toan ma tran Daily Training Plan (168 templates / 672 template days)
 * voi tat ca to hop dung cu ma member co the khai bao trong profile.
 *
 * <p>Mong doi: KHONG ngay nao bi bo vi thieu duong thay the BODYWEIGHT_ONLY, va
 * moi lich do deu sach dung cu theo dung cu member da khai bao (V165).</p>
 */
@SpringBootTest
class DailyPlanAllEquipmentCombinationsIntegrationTest {

    private static final Set<String> ALL_EQUIPMENT = Set.of(
            EquipmentCodes.BODYWEIGHT,
            "BENCH", "PULL_UP_BAR", "DIP_BARS", "RINGS",
            "RESISTANCE_BAND", "DUMBBELLS");

    @Autowired
    private DailyPlanTemplateRepository templates;

    @Autowired
    private WorkoutRepository workouts;

    @Autowired
    private DailyPlanComplianceService compliance;

    @Autowired
    private org.springframework.transaction.PlatformTransactionManager transactionManager;

    @Test
    @DisplayName("Moi ngay cua 168 template resolves 100% cho 64 to hop dung cu")
    void everyTemplateDayResolvesForEveryEquipmentCombination() {
        List<List<String>> profiles = equipmentProfiles();
        assertThat(profiles).hasSize(64);

        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            List<DailyPlanTemplate> allTemplates = templates.findAll();
            assertThat(allTemplates)
                    .as("Phai co 168 template (3 cap do x 2 muc tieu x 7 ngay x 4 thoi luong)")
                    .hasSize(168);

            Map<String, WorkoutEntry> byCode = workouts.findAll().stream()
                    .filter(workout -> workout.getCode() != null)
                    .collect(Collectors.toMap(WorkoutEntry::getCode, w -> w, (a, b) -> a));

            int checkedDays = 0;
            List<String> failures = new ArrayList<>();

            for (List<String> owned : profiles) {
                for (DailyPlanTemplate template : allTemplates) {
                    List<WorkoutEntry> bases = template.getDays().stream()
                            .map(day -> day.getWorkout())
                            .filter(java.util.Objects::nonNull)
                            .toList();
                    assertThat(bases).hasSize(template.getDaysPerWeek());

                    Map<String, WorkoutEntry> resolved = compliance.resolveCompliantVariants(
                            bases, template, owned, null);
                    for (WorkoutEntry base : bases) {
                        checkedDays++;
                        if (!resolved.containsKey(base.getCode())) {
                            failures.add("owned=" + owned + " template=" + template.getCode()
                                    + " day=" + base.getCode() + " -> KHONG co variant sach");
                        }
                    }
                }
            }

            assertThat(failures)
                    .as("Da kiem tra %d ngay-template; khong duoc bo ngay nao", checkedDays)
                    .isEmpty();
            assertThat(checkedDays).isEqualTo(672 * profiles.size());
        });
    }

    @Test
    @DisplayName("Moi ngay template deu co phuong an BODYWEIGHT_ONLY qua pipeline production")
    void everyBaseWorkoutHasBodyweightCompliantOption() {
        // NOTE: khong goi thang resolveCompliantWorkout(base, variant=null, ...) tren
        // workout goc: cac base 30/45/60 phut chua 5-7 bai can dung cu, va strict
        // adaptation tren rieng base se can het pool thay the BODYWEIGHT (dedup
        // usedReplacements). Luong production (MemberScheduleService /
        // MemberPlanBuilderService / WeeklySchedulePlanner) luon di qua
        // resolveCompliantVariants -> WorkoutVariantResolver chon variant -BW
        // (da duoc V165 lam sach 100% BODYWEIGHT_ONLY) truoc, roi moi check
        // isSystemCompliant. Test nay phai di dung duong do.
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            List<DailyPlanTemplate> allTemplates = templates.findAll();
            assertThat(allTemplates).hasSize(168);

            int checkedDays = 0;
            List<String> failures = new ArrayList<>();
            for (DailyPlanTemplate template : allTemplates) {
                List<WorkoutEntry> bases = template.getDays().stream()
                        .map(day -> day.getWorkout())
                        .filter(java.util.Objects::nonNull)
                        .toList();
                assertThat(bases).hasSize(template.getDaysPerWeek());

                Map<String, WorkoutEntry> resolved = compliance.resolveCompliantVariants(
                        bases, template, List.of(EquipmentCodes.BODYWEIGHT), null);
                for (WorkoutEntry base : bases) {
                    checkedDays++;
                    WorkoutEntry chosen = resolved.get(base.getCode());
                    if (chosen == null) {
                        failures.add(base.getCode() + " (template=" + template.getCode()
                                + ") -> KHONG co variant BODYWEIGHT_ONLY sach");
                    } else if (!compliance.allExercisesAllowed(
                            chosen, List.of(EquipmentCodes.BODYWEIGHT))) {
                        failures.add(base.getCode() + " (template=" + template.getCode()
                                + ") -> variant " + chosen.getCode()
                                + " van chua bai can dung cu member khong co");
                    }
                }
            }
            assertThat(checkedDays).isEqualTo(672);
            assertThat(failures).isEmpty();
        });
    }

    private List<List<String>> equipmentProfiles() {
        List<String> optional = ALL_EQUIPMENT.stream()
                .filter(code -> !EquipmentCodes.BODYWEIGHT.equals(code))
                .sorted()
                .toList();
        List<List<String>> profiles = new ArrayList<>();
        int combinations = 1 << optional.size();
        for (int mask = 0; mask < combinations; mask++) {
            List<String> owned = new ArrayList<>();
            owned.add(EquipmentCodes.BODYWEIGHT);
            for (int i = 0; i < optional.size(); i++) {
                if ((mask & (1 << i)) != 0) {
                    owned.add(optional.get(i));
                }
            }
            profiles.add(List.copyOf(owned));
        }
        return profiles;
    }
}
