package com.calishealth.service;

import com.calishealth.models.MediaFile;
import com.calishealth.models.StorageSettings;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.MediaFileRepository;
import com.calishealth.repository.StorageSettingsRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiem chung luong bao ve media sau fix "mat video" (c9b95aa, V157).
 *
 * <p>purgeAll xoa file trong Cloudinary truoc, nen test khong truyen file het han
 * vao purge (tranh xoa that tai khoan Cloudinary); thay vao do kiem chung:
 * (1) referenceState/activate phuc hoi file TRASHED/ORPHANED duoc bai active dung,
 * (2) runDaily khong xoa gi khi auto-cleanup tat,
 * (3) V157 da khoi phuc moi file TRASHED con duoc exercise tham chieu trong DB.</p>
 */
@SpringBootTest
class MediaSafetyIntegrationTest {

    @Autowired
    private org.springframework.jdbc.core.JdbcTemplate jdbc;

    @Autowired
    private MediaCleanupService cleanup;

    @Autowired
    private MediaRegistryService registry;

    @Autowired
    private MediaFileRepository media;

    @Autowired
    private ExerciseRepository exercises;

    @Autowired
    private StorageSettingsRepository settingsRepository;

    private String linkedUrl;
    private String orphanUrl;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        linkedUrl = "https://res.cloudinary.com/calishealth/video/upload/it-linked-" + suffix + ".mp4";
        orphanUrl = "https://res.cloudinary.com/calishealth/video/upload/it-orphan-" + suffix + ".mp4";

        StorageSettings settings = settingsRepository.findById(StorageSettings.ID).orElseThrow();
        settings.setAutoCleanupEnabled(true);
        settings.setTrashRetentionDays(7);
        settings.setLinkedTrashRetentionDays(30);
        settingsRepository.save(settings);
    }

    @AfterEach
    void tearDown() {
        deleteExerciseUsingMedia(linkedUrl);
        media.findFirstByFileUrlAndStatusNotOrderByIdDesc(orphanUrl, MediaFile.PURGED).ifPresent(media::delete);
    }

    private MediaFile saveFile(String url, String status) {
        MediaFile file = new MediaFile();
        file.setFileUrl(url);
        file.setOriginalName(url.substring(url.lastIndexOf('/') + 1));
        file.setFileType("VIDEO");
        file.setFormat("mp4");
        file.setSizeBytes(1024L);
        file.setSizeMb(BigDecimal.valueOf(0.01));
        file.setCategory(MediaFile.DEMO_VIDEO);
        file.setSource(MediaFile.SOURCE_SYSTEM);
        file.setStatus(status);
        file.setWasLinked(MediaFile.ACTIVE.equals(status));
        file.setUploadedAt(LocalDateTime.now());
        return media.save(file);
    }

    private void insertExerciseUsingMedia(String url) {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        jdbc.update("INSERT INTO exercises (code, name, type, category, source, active, moderation_status, "
                        + "video_url, updated_at) VALUES (?, ?, 'HEALTH', 'REPS', 'SYSTEM', 1, 'ACTIVE', ?, NOW(6))",
                "IT_MEDIA_" + suffix.toUpperCase(), "Integration test media exercise", url);
    }

    private void deleteExerciseUsingMedia(String url) {
        jdbc.update("DELETE FROM exercises WHERE video_url = ?", url);
    }

    @Test
    @DisplayName("File ORPHANED duoc bai active dung thi referenceState tra ACTIVE va activate giu lai")
    void orphanedFileStillReferencedIsReactivated() {
        insertExerciseUsingMedia(linkedUrl);
        MediaFile linked = saveFile(linkedUrl, MediaFile.ORPHANED);

        assertThat(registry.referenceState(linkedUrl)).isEqualTo(MediaFile.ACTIVE);

        registry.applyReferenceState(linked, MediaFile.ACTIVE, null, LocalDateTime.now());
        media.save(linked);

        MediaFile reloaded = media.findById(linked.getId()).orElseThrow();
        assertThat(reloaded.getStatus()).isEqualTo(MediaFile.ACTIVE);
        assertThat(reloaded.isWasLinked()).isTrue();
        assertThat(cleanup.isAutoCleanupEnabled()).isTrue();
    }

    @Test
    @DisplayName("File TRASHED duoc bai active dung thi applyReferenceState phuc hoi ACTIVE (c9b95aa)")
    void trashedFileStillReferencedIsRestored() {
        insertExerciseUsingMedia(linkedUrl);
        MediaFile trashed = saveFile(linkedUrl, MediaFile.TRASHED);
        trashed.setPurgeAt(LocalDateTime.now().plusDays(30));
        media.save(trashed);

        registry.applyReferenceState(trashed, registry.referenceState(linkedUrl), null, LocalDateTime.now());
        media.save(trashed);

        MediaFile reloaded = media.findById(trashed.getId()).orElseThrow();
        assertThat(reloaded.getStatus()).isEqualTo(MediaFile.ACTIVE);
        assertThat(reloaded.isWasLinked()).isTrue();
        assertThat(reloaded.getPurgeAt()).isNull();
    }

    @Test
    @DisplayName("File khong con bai nao dung thi referenceState la null, khong bi giu ACTIVE")
    void unreferencedFileHasNoActiveReference() {
        saveFile(orphanUrl, MediaFile.ORPHANED);
        assertThat(registry.referenceState(orphanUrl)).isNull();
    }

    @Test
    @DisplayName("Auto-cleanup tat thi runDaily khong xoa gi ca (bao ve video truoc demo)")
    void disabledAutoCleanupDoesNothing() {
        MediaFile orphan = saveFile(orphanUrl, MediaFile.ORPHANED);

        StorageSettings settings = settingsRepository.findById(StorageSettings.ID).orElseThrow();
        settings.setAutoCleanupEnabled(false);
        settingsRepository.save(settings);

        MediaCleanupService.CleanupRun run = cleanup.runDaily();

        assertThat(run.trashed()).isZero();
        assertThat(run.purged()).isZero();
        assertThat(media.findById(orphan.getId()).orElseThrow().getStatus()).isEqualTo(MediaFile.ORPHANED);
    }

    @Test
    @DisplayName("V157: khong co media_files row TRASHED nao con duoc exercise active tham chieu")
    void migrationV157RescuedTrashedFilesStillUsedByExercises() {
        List<Object[]> references = exercises.findMediaReferences();
        assertThat(references).isNotEmpty();
        for (Object[] ref : references) {
            String status = (String) ref[2];
            // V157 only rescues media used by live exercises; links on DELETED exercises
            // are allowed to keep their files in the trash.
            if ("DELETED".equalsIgnoreCase(status)) continue;
            String videoUrl = (String) ref[0];
            String anatomyUrl = (String) ref[1];
            for (String url : java.util.stream.Stream.of(videoUrl, anatomyUrl)
                    .filter(value -> value != null && !value.isBlank()).toList()) {
                media.findFirstByFileUrlAndStatusNotOrderByIdDesc(url, MediaFile.PURGED)
                        .ifPresent(file -> assertThat(file.getStatus())
                                .as("V157: exercise active khong duoc tro toi file TRASHED: %s", url)
                                .isNotEqualTo(MediaFile.TRASHED));
            }
        }
    }
}
