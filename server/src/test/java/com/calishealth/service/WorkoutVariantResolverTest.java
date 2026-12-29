package com.calishealth.service;

import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.WorkoutRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.function.Function;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class WorkoutVariantResolverTest {
    private WorkoutRepository workouts;
    private WorkoutVariantResolver resolver;

    private static WorkoutEntry workout(String code) {
        WorkoutEntry entry = new WorkoutEntry();
        entry.setCode(code);
        entry.setName("Name " + code);
        entry.setSource("SYSTEM");
        entry.setTemplateStatus("PUBLISHED");
        entry.setModerationStatus("ACTIVE");
        entry.getExercises().add(new WorkoutExerciseItem());
        return entry;
    }

    private static DailyPlanTemplate template(int minutes) {
        DailyPlanTemplate template = new DailyPlanTemplate();
        template.setEstimatedMinutesPerSession(minutes);
        return template;
    }

    @BeforeEach
    void setUp() {
        workouts = mock(WorkoutRepository.class);
        resolver = new WorkoutVariantResolver(workouts);
    }

    @Test
    @DisplayName("Dumbbell member resolves PULL base to -DB variant using template minutes")
    void resolvesDumbbellVariant() {
        WorkoutEntry base = workout("WO-MIN-15-PULL-BEG-HLT");
        WorkoutEntry db = workout("WO-MIN-30-PULL-BEG-HLT-DB");
        Map<String, WorkoutEntry> byCode = Map.of(base.getCode(), base, db.getCode(), db);

        WorkoutEntry resolved = resolver.resolve(base, template(30), List.of("DUMBBELLS", "BODYWEIGHT_ONLY"),
                byCode::get);

        assertSame(db, resolved);
    }

    @Test
    @DisplayName("No equipment falls back to bodyweight variant")
    void resolvesBodyweightVariant() {
        WorkoutEntry base = workout("WO-MIN-15-PULL-BEG-HLT");
        WorkoutEntry bw = workout("WO-MIN-15-PULL-BEG-HLT-BW");
        Map<String, WorkoutEntry> byCode = Map.of(base.getCode(), base, bw.getCode(), bw);

        WorkoutEntry resolved = resolver.resolve(base, template(15), List.of("BODYWEIGHT_ONLY"), byCode::get);

        assertSame(bw, resolved);
    }

    @Test
    @DisplayName("Pull-up bar member prefers -BAR over -BW")
    void resolvesBarVariantBeforeBodyweight() {
        WorkoutEntry base = workout("WO-MIN-15-PULL-BEG-HLT");
        WorkoutEntry bar = workout("WO-MIN-15-PULL-BEG-HLT-BAR");
        WorkoutEntry bw = workout("WO-MIN-15-PULL-BEG-HLT-BW");
        Map<String, WorkoutEntry> byCode = Map.of(
                base.getCode(), base, bar.getCode(), bar, bw.getCode(), bw);

        WorkoutEntry resolved = resolver.resolve(base, template(15), List.of("PULL_UP_BAR"), byCode::get);

        assertSame(bar, resolved);
    }

    @Test
    @DisplayName("Unusable or missing variants fall back to the template workout")
    void fallsBackToBase() {
        WorkoutEntry base = workout("WO-MIN-15-PULL-BEG-HLT");
        WorkoutEntry empty = workout("WO-MIN-15-PULL-BEG-HLT-DB");
        empty.getExercises().clear();
        Map<String, WorkoutEntry> byCode = Map.of(base.getCode(), base, empty.getCode(), empty);

        assertSame(base, resolver.resolve(base, template(15), List.of("DUMBBELLS"), byCode::get));
        assertSame(base, resolver.resolve(base, template(15), List.of("DUMBBELLS"), code -> null));
    }

    @Test
    @DisplayName("Already-resolved variant and non-WO-MIN code are left unchanged")
    void skipsVariantAndForeignCodes() {
        WorkoutEntry variant = workout("WO-MIN-15-PULL-BEG-HLT-BW");
        WorkoutEntry foreign = workout("CUSTOM-A");

        assertSame(variant, resolver.resolve(variant, template(15), List.of("DUMBBELLS"), code -> variant));
        assertSame(foreign, resolver.resolve(foreign, template(15), List.of("DUMBBELLS"), code -> foreign));
    }

    @Test
    @DisplayName("Legacy suffixed template day still resolves an alternative compliant variant")
    void resolvesAlternativeVariantForSuffixedTemplateCode() {
        WorkoutEntry suffixed = workout("WO-MIN-15-PULL-BEG-HLT-BW");
        WorkoutEntry db = workout("WO-MIN-15-PULL-BEG-HLT-DB");
        WorkoutEntry base = workout("WO-MIN-15-PULL-BEG-HLT");
        Map<String, WorkoutEntry> byCode = Map.of(
                suffixed.getCode(), suffixed, db.getCode(), db, base.getCode(), base);

        WorkoutEntry resolved = resolver.resolve(suffixed, template(15),
                List.of("DUMBBELLS", "BODYWEIGHT_ONLY"), byCode::get);

        assertSame(db, resolved);
    }

    @Test
    @DisplayName("resolveAll uses one findAll and keys results by base code")
    void resolveAllUsesRepositoryBatch() {
        WorkoutEntry base = workout("WO-MIN-15-PULL-BEG-HLT");
        WorkoutEntry bw = workout("WO-MIN-15-PULL-BEG-HLT-BW");
        when(workouts.findAll()).thenReturn(List.of(base, bw));

        Map<String, WorkoutEntry> resolved = resolver.resolveAll(
                List.of(base), template(15), List.of("BODYWEIGHT_ONLY"));

        assertEquals(Map.of(base.getCode(), bw), resolved);
    }
}
