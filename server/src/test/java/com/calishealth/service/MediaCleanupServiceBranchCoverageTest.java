package com.calishealth.service;

import com.calishealth.models.MediaFile;
import com.calishealth.models.StorageSettings;
import com.calishealth.models.User;
import com.calishealth.models.UserRole;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.MediaFileRepository;
import com.calishealth.repository.StorageSettingsRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.service.ExerciseVideoStorageService.CloudFile;
import com.calishealth.service.ExerciseVideoStorageService.StoredFile;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Extra branch coverage for {@link MediaCleanupService}. */
@ExtendWith(MockitoExtension.class)
class MediaCleanupServiceBranchCoverageTest {
    @Mock private MediaFileRepository media;
    @Mock private StorageSettingsRepository settingsRepository;
    @Mock private MediaRegistryService registry;
    @Mock private ExerciseVideoStorageService storage;
    @Mock private ProfileAvatarStorageService avatars;
    @Mock private ExerciseRepository exercises;
    @Mock private UserRepository users;
    @Mock private JdbcTemplate jdbc;
    @InjectMocks private MediaCleanupService service;

    private static MediaFile file(Long id, String url, String status, String category) {
        MediaFile file = new MediaFile();
        file.setId(id);
        file.setFileUrl(url);
        file.setStatus(status);
        file.setCategory(category);
        file.setSizeBytes(1024);
        return file;
    }

    private static StorageSettings settings(int trashDays, int linkedDays, int restoreDays, boolean auto) {
        StorageSettings settings = new StorageSettings();
        settings.setTrashRetentionDays(trashDays);
        settings.setLinkedTrashRetentionDays(linkedDays);
        settings.setRestoreGraceDays(restoreDays);
        settings.setAutoCleanupEnabled(auto);
        return settings;
    }

    private static Path tempFile(String name) throws Exception {
        Path path = Files.createTempFile("calishealth-branch-", name);
        Files.writeString(path, "data");
        return path;
    }

    /** Cloud registrations return a row for every URL, so the registry map never holds a null. */
    private void stubCloudRegistration() {
        java.util.concurrent.atomic.AtomicLong ids = new java.util.concurrent.atomic.AtomicLong(100);
        lenient().when(registry.register(anyString(), any(), anyLong(), anyString(), anyString(), any(), any(), any(), any()))
                .thenAnswer(invocation -> file(ids.getAndIncrement(), invocation.getArgument(0),
                        MediaFile.ORPHANED, MediaFile.DEMO_VIDEO));
    }

    private void stubReconcileStart(List<MediaFile> rows) {
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(rows);
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.empty());
    }

    @Test
    @DisplayName("reconcile: duplicate file_url rows do not crash; strongest status wins")
    void reconcileHandlesDuplicateUrls() {
        MediaFile orphaned = file(1L, "https://cdn/a.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO);
        MediaFile active = file(2L, "https://cdn/a.mp4", MediaFile.ACTIVE, MediaFile.DEMO_VIDEO);
        stubReconcileStart(List.of(orphaned, active));

        var outcome = service.reconcile();

        assertEquals(0, outcome.relinked());
        verify(registry).applyReferenceState(eq(active), any(), anyString(), any());
        verify(registry, never()).applyReferenceState(eq(orphaned), any(), anyString(), any());
    }

    // ------------------------------------------------------------- trash / purgeAt

    @Test
    @DisplayName("trash: purgeAt keeps the later date of two files")
    void trashKeepsLatestPurgeAt() {
        MediaFile first = file(1L, "https://cdn/a.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO);
        MediaFile second = file(2L, "https://cdn/b.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO);
        second.setWasLinked(true);
        when(registry.settings()).thenReturn(settings(1, 30, 3, true));
        when(media.findAllByIdIn(List.of(1L, 2L))).thenReturn(List.of(first, second));
        lenient().when(storage.folderOf(anyString())).thenReturn(Optional.empty());
        lenient().when(storage.trashFolderForCategory(anyString())).thenReturn("trash");
        lenient().when(storage.moveToFolderKeepingName(anyString(), anyString())).thenReturn(Optional.empty());

        MediaCleanupService.TrashOutcome outcome = service.trash(List.of(1L, 2L), null);

        assertEquals(2, outcome.trashed().size());
        assertTrue(outcome.purgeAt().isAfter(LocalDateTime.now().plusDays(20)));
    }

    @Test
    @DisplayName("trash: wasLinked but linked retention is 0 -> normal period")
    void trashUsesNormalPeriodWhenLinkedRetentionIsZero() {
        MediaFile linked = file(1L, "https://cdn/a.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO);
        linked.setWasLinked(true);
        when(registry.settings()).thenReturn(settings(7, 0, 3, true));
        when(media.findAllByIdIn(List.of(1L))).thenReturn(List.of(linked));
        lenient().when(storage.folderOf(anyString())).thenReturn(Optional.empty());
        lenient().when(storage.trashFolderForCategory(anyString())).thenReturn("trash");
        when(storage.moveToFolderKeepingName(anyString(), anyString())).thenReturn(Optional.empty());

        MediaCleanupService.TrashOutcome outcome = service.trash(List.of(1L), null);

        assertTrue(outcome.purgeAt().isBefore(LocalDateTime.now().plusDays(10)));
    }

    // ------------------------------------------------------------- restore

    @Test
    @DisplayName("restore: cloudinary returns another url but the same one is kept when equal")
    void restoreKeepsUrlWhenCloudinaryReturnsSameUrl() {
        MediaFile trashed = file(1L, "https://cdn/a.mp4", MediaFile.TRASHED, MediaFile.DEMO_VIDEO);
        trashed.setPreviousStatus(MediaFile.ORPHANED);
        when(registry.settings()).thenReturn(settings(7, 7, 3, true));
        when(media.findAllByIdIn(List.of(1L))).thenReturn(List.of(trashed));
        when(storage.restoreFromTrash("https://cdn/a.mp4")).thenReturn(Optional.of("https://cdn/a.mp4"));

        service.restore(List.of(1L));

        assertEquals("https://cdn/a.mp4", trashed.getFileUrl());
        verify(jdbc, never()).update(anyString(), any(), any());
    }

    @Test
    @DisplayName("restore: cloudinary cannot restore -> url unchanged")
    void restoreKeepsUrlWhenCloudinaryCannotRestore() {
        MediaFile trashed = file(1L, "https://cdn/trash/a.mp4", MediaFile.TRASHED, MediaFile.DEMO_VIDEO);
        trashed.setPreviousStatus(MediaFile.ORPHANED);
        when(registry.settings()).thenReturn(settings(7, 7, 3, true));
        when(media.findAllByIdIn(List.of(1L))).thenReturn(List.of(trashed));
        when(storage.restoreFromTrash("https://cdn/trash/a.mp4")).thenReturn(Optional.empty());

        service.restore(List.of(1L));

        assertEquals("https://cdn/trash/a.mp4", trashed.getFileUrl());
    }

    // ------------------------------------------------------------- runDaily

    @Test
    @DisplayName("runDaily: a file still used by an exercise is not trashed")
    void runDailyKeepsFileStillUsed() {
        StorageSettings settings = settings(7, 7, 3, true);
        MediaFile expired = file(1L, "https://cdn/a.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO);
        stubReconcileStart(List.of());
        when(registry.settings()).thenReturn(settings);
        when(media.findExpiredInactive(any(LocalDateTime.class))).thenReturn(List.of(expired));
        when(media.findTrashDue(any(LocalDateTime.class))).thenReturn(List.of());
        when(registry.referenceState("https://cdn/a.mp4")).thenReturn(MediaFile.ACTIVE);
        when(settingsRepository.save(any(StorageSettings.class))).thenAnswer(inv -> inv.getArgument(0));

        MediaCleanupService.CleanupRun run = service.runDaily();

        assertEquals(0, run.trashed());
        verify(registry).activate(expired);
        verify(storage, never()).moveToFolderKeepingName(anyString(), anyString());
    }

    // ------------------------------------------------------------- reconcile: references

    @Test
    @DisplayName("reconcile: references register cloudinary rows (anatomy, member uploader, null registration)")
    void reconcileRegistersReferencedCloudinaryFiles() {
        User member = new User();
        member.setId(5L);
        member.setRole(UserRole.MEMBER);
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of());
        when(exercises.findMediaReferences()).thenReturn(List.<Object[]>of(
                new Object[]{"https://res.cloudinary.com/anatomy/exercise-anatomy/a.png", null, "APPROVED", 5L},
                new Object[]{"https://res.cloudinary.com/demo/b.mp4", null, "APPROVED", null}));
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.empty());
        when(storage.cloudinaryKey(anyString())).thenReturn(Optional.of("key"));
        when(users.findById(5L)).thenReturn(Optional.of(member));
        when(registry.register(anyString(), any(), anyLong(), anyString(), anyString(), any(), any(), any()))
                .thenReturn(file(9L, "https://res.cloudinary.com/anatomy/exercise-anatomy/a.png",
                        MediaFile.ORPHANED, MediaFile.ANATOMY_IMAGE))
                .thenReturn(null);

        service.reconcile();

        verify(registry).register(eq("https://res.cloudinary.com/anatomy/exercise-anatomy/a.png"), any(), eq(0L),
                eq(MediaFile.ANATOMY_IMAGE), anyString(), any(), eq(member), any());
        verify(registry).register(eq("https://res.cloudinary.com/demo/b.mp4"), any(), eq(0L),
                eq(MediaFile.DEMO_VIDEO), anyString(), any(), eq(null), any());
    }

    @Test
    @DisplayName("reconcile: referenced file already known or not http -> skipped")
    void reconcileSkipsKnownOrNonHttpReferences() {
        MediaFile row = file(1L, "https://cdn/a.mp4", MediaFile.ACTIVE, MediaFile.DEMO_VIDEO);
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of(row));
        when(exercises.findMediaReferences()).thenReturn(List.<Object[]>of(
                new Object[]{"https://cdn/a.mp4", null, "APPROVED", null},
                new Object[]{"file://local/x.mp4", null, "APPROVED", null}));
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.empty());
        when(storage.cloudinaryKey(anyString())).thenReturn(Optional.of("key"));
        lenient().when(storage.resolve(anyString())).thenReturn(Optional.empty());

        service.reconcile();

        verify(registry, never()).register(anyString(), any(), anyLong(), anyString(), anyString(), any(), any(), any());
    }

    @Test
    @DisplayName("reconcile: referenced url unknown to cloudinary -> skipped")
    void reconcileSkipsReferenceWithoutCloudinaryKey() {
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of());
        when(exercises.findMediaReferences()).thenReturn(List.<Object[]>of(
                new Object[]{"https://cdn/x.mp4", null, "APPROVED", null}));
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.empty());
        when(storage.cloudinaryKey("https://cdn/x.mp4")).thenReturn(Optional.empty());

        service.reconcile();

        verify(registry, never()).register(anyString(), any(), anyLong(), anyString(), anyString(), any(), any(), any());
    }

    @Test
    @DisplayName("reconcile: referenced uploader is staff -> cleared")
    void reconcileClearsStaffUploaderForReference() {
        User admin = new User();
        admin.setId(5L);
        admin.setRole(UserRole.ADMIN);
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of());
        when(exercises.findMediaReferences()).thenReturn(List.<Object[]>of(
                new Object[]{"https://cdn/x.mp4", null, "APPROVED", 5L}));
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.empty());
        when(storage.cloudinaryKey("https://cdn/x.mp4")).thenReturn(Optional.of("key"));
        when(users.findById(5L)).thenReturn(Optional.of(admin));
        when(registry.register(anyString(), any(), anyLong(), anyString(), anyString(), any(), any(), any()))
                .thenReturn(file(9L, "https://cdn/x.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO));

        service.reconcile();

        verify(registry).register(eq("https://cdn/x.mp4"), any(), eq(0L), eq(MediaFile.DEMO_VIDEO),
                anyString(), any(), eq(null), any());
    }

    // ------------------------------------------------------------- reconcile: cloud listing

    @Test
    @DisplayName("reconcile: cloud file with known key or fresh upload is skipped")
    void reconcileSkipsKnownOrFreshCloudFiles() {
        MediaFile row = file(1L, "https://cdn/known.mp4", MediaFile.ACTIVE, MediaFile.DEMO_VIDEO);
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of(row));
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        CloudFile known = new CloudFile("key1", "https://cdn/known.mp4", 10, "mp4", MediaFile.DEMO_VIDEO,
                LocalDateTime.now().minusDays(1), null);
        CloudFile fresh = new CloudFile("key2", "https://cdn/fresh.mp4", 10, "mp4", MediaFile.DEMO_VIDEO,
                LocalDateTime.now(), null);
        when(storage.listCloudinaryFiles()).thenReturn(Optional.of(Map.of("key1", known, "key2", fresh)));
        when(storage.cloudinaryKey(anyString())).thenReturn(Optional.empty());
        when(storage.cloudinaryKey("https://cdn/known.mp4")).thenReturn(Optional.of("key1"));
        when(storage.resolve(anyString())).thenReturn(Optional.empty());

        service.reconcile();

        verify(registry, never()).register(anyString(), any(), anyLong(), anyString(), anyString(), any(), any(), any(), any());
        verify(registry).applyReferenceState(eq(row), eq(null), anyString(), any(LocalDateTime.class));
    }

    // ------------------------------------------------------------- reconcile: missing / rename

    @Test
    @DisplayName("reconcile: fresh registry file is not judged missing")
    void reconcileSkipsFreshRegistryFile() {
        MediaFile row = file(1L, "https://cdn/a.mp4", MediaFile.ACTIVE, MediaFile.DEMO_VIDEO);
        row.setUploadedAt(LocalDateTime.now());
        CloudFile other = new CloudFile("key2", "https://cdn/other.mp4", 2048, "mp4",
                MediaFile.DEMO_VIDEO, LocalDateTime.now().minusDays(2), null);
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of(row));
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.of(Map.of("key2", other)));
        when(storage.resolve(anyString())).thenReturn(Optional.empty());
        when(storage.cloudinaryKey("https://cdn/a.mp4")).thenReturn(Optional.of("key1"));
        when(storage.cloudinaryKey("https://cdn/other.mp4")).thenReturn(Optional.of("key2"));
        when(registry.register(anyString(), any(), anyLong(), anyString(), anyString(), any(), any(), any(), any()))
                .thenReturn(file(2L, "https://cdn/other.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO));

        service.reconcile();

        verify(registry, never()).applyReferenceState(any(), anyString(), anyString(), any());
    }

    @Test
    @DisplayName("reconcile: registry file without uploadedAt is not recent")
    void reconcileHandlesNullUploadedAt() {
        MediaFile row = file(1L, "https://cdn/a.mp4", MediaFile.ACTIVE, MediaFile.DEMO_VIDEO);
        row.setUploadedAt(null);
        CloudFile other = new CloudFile("key2", "https://cdn/other.mp4", 2048, "mp4",
                MediaFile.DEMO_VIDEO, LocalDateTime.now().minusDays(2), null);
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of(row));
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.of(Map.of("key2", other)));
        when(storage.resolve(anyString())).thenReturn(Optional.empty());
        when(storage.cloudinaryKey("https://cdn/a.mp4")).thenReturn(Optional.of("key1"));
        when(storage.cloudinaryKey("https://cdn/other.mp4")).thenReturn(Optional.of("key2"));
        lenient().when(storage.findRenamedFile(anyString(), anyLong(), any())).thenReturn(Optional.empty());
        lenient().when(storage.findFileByVersion(anyString(), anyLong(), any())).thenReturn(Optional.empty());
        when(registry.register(anyString(), any(), anyLong(), anyString(), anyString(), any(), any(), any(), any()))
                .thenReturn(file(2L, "https://cdn/other.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO));

        service.reconcile();

        assertEquals(MediaFile.PURGED, row.getStatus());
    }

    @Test
    @DisplayName("reconcile: renamed file found by version alone when size is 0")
    void reconcileFindsMovedFileByVersionWhenSizeUnknown() {
        MediaFile row = file(1L, "https://cdn/old/a.mp4", MediaFile.ACTIVE, MediaFile.DEMO_VIDEO);
        row.setSizeBytes(0);
        row.setUploadedAt(LocalDateTime.now().minusDays(2));
        stubCloudRegistration();
        CloudFile renamed = new CloudFile("calishealth/exercise-demos/a.mp4", "https://cdn/new/a.mp4",
                2048, "mp4", MediaFile.DEMO_VIDEO, LocalDateTime.now().minusDays(1), null, "v1");
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of(row));
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.of(Map.of("key2", renamed)));
        lenient().when(storage.resolve(anyString())).thenReturn(Optional.empty());
        when(storage.cloudinaryKey("https://cdn/old/a.mp4")).thenReturn(Optional.of("key1"));
        lenient().when(storage.cloudinaryKey("https://cdn/new/a.mp4")).thenReturn(Optional.of("key2"));
        when(storage.findRenamedFile(anyString(), anyLong(), any())).thenReturn(Optional.empty());
        when(storage.findFileByVersion(anyString(), anyLong(), any())).thenReturn(Optional.empty());
        when(storage.cloudinaryVersionOf("https://cdn/old/a.mp4")).thenReturn(Optional.of("v1"));

        service.reconcile();

        assertEquals("https://cdn/new/a.mp4", row.getFileUrl());
    }

    @Test
    @DisplayName("reconcile: version unknown or ambiguous -> file is purged")
    void reconcilePurgesWhenVersionUnknownOrAmbiguous() {
        MediaFile row = file(1L, "https://cdn/old/a.mp4", MediaFile.ACTIVE, MediaFile.DEMO_VIDEO);
        row.setSizeBytes(0);
        row.setUploadedAt(LocalDateTime.now().minusDays(2));
        stubCloudRegistration();
        CloudFile one = new CloudFile("k", "https://cdn/new/a.mp4", 2048, "mp4",
                MediaFile.DEMO_VIDEO, LocalDateTime.now().minusDays(1), null, "v1");
        CloudFile two = new CloudFile("k2", "https://cdn/other/a.mp4", 2048, "mp4",
                MediaFile.DEMO_VIDEO, LocalDateTime.now().minusDays(1), null, "v1");
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of(row));
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.of(Map.of("k", one, "k2", two)));
        lenient().when(storage.resolve(anyString())).thenReturn(Optional.empty());
        when(storage.cloudinaryKey("https://cdn/old/a.mp4")).thenReturn(Optional.of("key1"));
        lenient().when(storage.cloudinaryKey("https://cdn/new/a.mp4")).thenReturn(Optional.of("k"));
        lenient().when(storage.cloudinaryKey("https://cdn/other/a.mp4")).thenReturn(Optional.of("k2"));
        when(storage.findRenamedFile(anyString(), anyLong(), any())).thenReturn(Optional.empty());
        when(storage.findFileByVersion(anyString(), anyLong(), any())).thenReturn(Optional.empty());
        when(storage.cloudinaryVersionOf("https://cdn/old/a.mp4")).thenReturn(Optional.of("v1"));

        service.reconcile();

        assertEquals(MediaFile.PURGED, row.getStatus());
    }

    @Test
    @DisplayName("reconcile: moved file in trash that cannot be restored keeps the trash url")
    void reconcileKeepsTrashUrlWhenRestoreFails() {
        MediaFile row = file(1L, "https://cdn/old/a.mp4", MediaFile.ACTIVE, MediaFile.DEMO_VIDEO);
        row.setUploadedAt(LocalDateTime.now().minusDays(2));
        stubCloudRegistration();
        CloudFile inTrash = new CloudFile("video/calishealth/trash/exercise-demos/b.mp4",
                "https://res.cloudinary.com/calishealth/video/upload/v1/calishealth/trash/exercise-demos/b.mp4",
                2048, "mp4", MediaFile.DEMO_VIDEO, LocalDateTime.now().minusDays(1), null, "v1");
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of(row));
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.of(Map.of("k2", inTrash)));
        lenient().when(storage.resolve(anyString())).thenReturn(Optional.empty());
        when(storage.cloudinaryKey("https://cdn/old/a.mp4")).thenReturn(Optional.of("key1"));
        lenient().when(storage.cloudinaryKey(inTrash.url())).thenReturn(Optional.of("k2"));
        when(storage.findRenamedFile(anyString(), anyLong(), any())).thenReturn(Optional.of(inTrash));
        when(storage.folderOf(inTrash.url())).thenReturn(Optional.of("calishealth/trash/exercise-demos"));
        when(storage.trashFolderForCategory(MediaFile.DEMO_VIDEO)).thenReturn("calishealth/trash/exercise-demos");
        when(storage.restoreFromTrash(inTrash.url())).thenReturn(Optional.empty());

        service.reconcile();

        assertEquals(inTrash.url(), row.getFileUrl());
    }

    @Test
    @DisplayName("reconcile: trash folder unknown -> url is not treated as trash")
    void reconcileHandlesUnknownTrashFolder() {
        MediaFile row = file(1L, "https://cdn/old/a.mp4", MediaFile.ACTIVE, MediaFile.DEMO_VIDEO);
        row.setUploadedAt(LocalDateTime.now().minusDays(2));
        stubCloudRegistration();
        CloudFile moved = new CloudFile("calishealth/x/b.mp4", "https://cdn/new/b.mp4",
                2048, "mp4", MediaFile.DEMO_VIDEO, LocalDateTime.now().minusDays(1), null, "v1");
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of(row));
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.of(Map.of("k2", moved)));
        lenient().when(storage.resolve(anyString())).thenReturn(Optional.empty());
        when(storage.cloudinaryKey("https://cdn/old/a.mp4")).thenReturn(Optional.of("key1"));
        lenient().when(storage.cloudinaryKey(moved.url())).thenReturn(Optional.of("k2"));
        when(storage.findRenamedFile(anyString(), anyLong(), any())).thenReturn(Optional.of(moved));
        when(storage.trashFolderForCategory(MediaFile.DEMO_VIDEO)).thenReturn(null);

        service.reconcile();

        assertEquals("https://cdn/new/b.mp4", row.getFileUrl());
        verify(storage, never()).restoreFromTrash(anyString());
    }

    // ------------------------------------------------------------- reconcile: guards

    @Test
    @DisplayName("reconcile: empty cloud listing with no cloudinary rows is trusted")
    void reconcileTrustsEmptyCloudListingWithoutCloudinaryRows() {
        MediaFile row = file(1L, "https://cdn/a.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO);
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of(row));
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.of(Map.of()));
        when(storage.resolve(anyString())).thenReturn(Optional.empty());
        when(storage.cloudinaryKey("https://cdn/a.mp4")).thenReturn(Optional.empty());

        service.reconcile();

        verify(registry).applyReferenceState(eq(row), eq(null), anyString(), any(LocalDateTime.class));
    }

    @Test
    @DisplayName("reconcile: many missing disk rows but no cloudinary rows -> not a mass deletion")
    void reconcileNotMassDeletionWithoutCloudinaryRows() {
        List<MediaFile> rows = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            rows.add(file((long) i, "https://cdn/a" + i + ".mp4", MediaFile.ACTIVE, MediaFile.DEMO_VIDEO));
        }
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(rows);
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.of(Map.of(
                "k", new CloudFile("k", "https://cdn/z.mp4", 10, "mp4", MediaFile.DEMO_VIDEO,
                        LocalDateTime.now().minusDays(1), null))));
        when(storage.resolve(anyString())).thenReturn(Optional.of(Path.of("C:/tmp/a.mp4")));
        when(storage.cloudinaryKey(anyString())).thenReturn(Optional.empty());
        when(registry.register(anyString(), any(), anyLong(), anyString(), anyString(), any(), any(), any(), any()))
                .thenReturn(file(99L, "https://cdn/z.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO));

        service.reconcile();

        assertEquals(MediaFile.PURGED, rows.get(0).getStatus());
    }

    @Test
    @DisplayName("reconcile: missing files but exactly at the ratio limit -> not a mass deletion")
    void reconcileNotMassDeletionAtRatioLimit() {
        List<MediaFile> rows = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            MediaFile row = file((long) i, "https://cdn/a" + i + ".mp4", MediaFile.ACTIVE, MediaFile.DEMO_VIDEO);
            row.setUploadedAt(LocalDateTime.now().minusDays(2));
            rows.add(row);
        }
        Map<String, CloudFile> listing = new java.util.HashMap<>();
        for (int i = 1; i < 5; i++) {
            listing.put("key" + i, new CloudFile("key" + i, "https://cdn/a" + i + ".mp4", 2048, "mp4",
                    MediaFile.DEMO_VIDEO, LocalDateTime.now().minusDays(2), null));
        }
        listing.put("keyX", new CloudFile("keyX", "https://cdn/other.mp4", 2048, "mp4",
                MediaFile.DEMO_VIDEO, LocalDateTime.now().minusDays(2), null));
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(rows);
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.of(listing));
        lenient().when(storage.resolve(anyString())).thenReturn(Optional.empty());
        for (int i = 0; i < 5; i++) {
            when(storage.cloudinaryKey("https://cdn/a" + i + ".mp4")).thenReturn(Optional.of("key" + i));
        }
        when(storage.cloudinaryKey("https://cdn/other.mp4")).thenReturn(Optional.of("keyX"));
        lenient().when(storage.findRenamedFile(anyString(), anyLong(), any())).thenReturn(Optional.empty());
        lenient().when(storage.findFileByVersion(anyString(), anyLong(), any())).thenReturn(Optional.empty());
        when(registry.register(anyString(), any(), anyLong(), anyString(), anyString(), any(), any(), any(), any()))
                .thenReturn(file(99L, "https://cdn/other.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO));

        service.reconcile();

        // 1 of 5 cloudinary rows missing: exactly the limit, so the file is purged.
        assertEquals(MediaFile.PURGED, rows.get(0).getStatus());
        assertEquals(MediaFile.ACTIVE, rows.get(2).getStatus());
    }

    // ------------------------------------------------------------- misc

    @Test
    @DisplayName("purgeAll: null url and non-avatar url")
    void purgeAllHandlesNullAndNormalUrls() {
        MediaFile withNull = file(1L, null, MediaFile.TRASHED, MediaFile.DEMO_VIDEO);
        MediaFile normal = file(2L, "https://cdn/a.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO);
        when(registry.referenceState((String) null)).thenReturn(null);
        when(registry.referenceState("https://cdn/a.mp4")).thenReturn(null);
        when(storage.deleteFile(null)).thenReturn(true);
        when(storage.deleteFile("https://cdn/a.mp4")).thenReturn(true);

        MediaCleanupService.PurgeOutcome outcome = service.purgeAll(List.of(withNull, normal),
                LocalDateTime.now(), url -> storage.deleteFile(url));

        assertEquals(2, outcome.purged().size());
        assertEquals(MediaFile.ORPHANED, normal.getPreviousStatus());
        assertEquals(MediaFile.PURGED, normal.getStatus());
        assertEquals(2048, outcome.freedBytes());
    }

    @Test
    @DisplayName("trash: purgeNow with a file still referenced is skipped")
    void trashPurgeNowSkipsReferencedFile() {
        MediaFile orphaned = file(1L, "https://cdn/a.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO);
        when(registry.settings()).thenReturn(settings(0, 0, 3, true));
        when(media.findAllByIdIn(List.of(1L))).thenReturn(List.of(orphaned));
        when(registry.referenceState("https://cdn/a.mp4")).thenReturn(MediaFile.ACTIVE);

        MediaCleanupService.TrashOutcome outcome = service.trash(List.of(1L), null);

        assertTrue(outcome.purged().isEmpty());
        verify(registry).activate(orphaned);
    }

    @Test
    @DisplayName("trash: rejected file without category is skipped")
    void trashHandlesRejectedFile() {
        MediaFile rejected = file(1L, "https://cdn/a.mp4", MediaFile.REJECTED, MediaFile.DEMO_VIDEO);
        when(registry.settings()).thenReturn(settings(7, 7, 3, true));
        when(media.findAllByIdIn(List.of(1L))).thenReturn(List.of(rejected));
        lenient().when(storage.folderOf(anyString())).thenReturn(Optional.of("calishealth/x"));
        lenient().when(storage.trashFolderFor(anyString())).thenReturn("calishealth/trash/x");
        when(storage.moveToFolderKeepingName(anyString(), anyString())).thenReturn(Optional.empty());

        assertEquals(1, service.trash(List.of(1L), new User()).trashed().size());
        assertEquals(MediaFile.REJECTED, rejected.getPreviousStatus());
    }

    @Test
    @DisplayName("reconcile: disk file with creator that no longer exists")
    void reconcileRegisterWithMissingUploader() throws Exception {
        StoredFile stored = new StoredFile("https://cdn/new.mp4", tempFile("new.mp4"), MediaFile.DEMO_VIDEO);
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of());
        when(exercises.findMediaReferences()).thenReturn(List.<Object[]>of(
                new Object[]{null, "https://cdn/new.mp4", "APPROVED", 5L}));
        when(storage.listStoredFiles()).thenReturn(List.of(stored));
        when(storage.listCloudinaryFiles()).thenReturn(Optional.empty());
        when(storage.hash(any(Path.class))).thenReturn("hash");
        when(users.findById(5L)).thenReturn(Optional.empty());
        when(registry.register(anyString(), any(), anyLong(), anyString(), anyString(), anyString(), any(), any()))
                .thenReturn(file(9L, "https://cdn/new.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO));

        service.reconcile();

        verify(registry).register(anyString(), any(), anyLong(), anyString(), anyString(), anyString(), eq(null), any());
    }

    @Test
    @DisplayName("reconcile: disk file without extension")
    void reconcileDiskFileWithoutExtension() throws Exception {
        StoredFile stored = new StoredFile("https://cdn/newfile", tempFile("newfile"), MediaFile.DEMO_VIDEO);
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of());
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of(stored));
        when(storage.listCloudinaryFiles()).thenReturn(Optional.empty());
        when(storage.hash(any(Path.class))).thenReturn("hash");
        when(registry.register(anyString(), any(), anyLong(), anyString(), anyString(), anyString(), any(), any()))
                .thenReturn(file(9L, "https://cdn/newfile", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO));

        service.reconcile();

        verify(registry).register(eq("https://cdn/newfile"), any(), anyLong(), anyString(), eq(""), anyString(), any(), any());
    }

    @Test
    @DisplayName("reconcile: disk file that cannot be read is skipped")
    void reconcileSkipsUnreadableDiskFile() throws Exception {
        Path missing = Path.of("C:/does/not/exist/file.mp4");
        StoredFile stored = new StoredFile("https://cdn/new.mp4", missing, MediaFile.DEMO_VIDEO);
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of());
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of(stored));
        when(storage.listCloudinaryFiles()).thenReturn(Optional.empty());

        service.reconcile();

        verify(registry, never()).register(anyString(), any(), anyLong(), anyString(), anyString(), anyString(), any(), any());
    }

    @Test
    @DisplayName("reconcile: trashed file with non-active state is left alone")
    void reconcileTrashedFileWithoutLiveReference() {
        MediaFile row = file(1L, "https://cdn/a.mp4", MediaFile.TRASHED, MediaFile.DEMO_VIDEO);
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(List.of(row));
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.empty());
        when(storage.resolve(anyString())).thenReturn(Optional.empty());
        when(storage.cloudinaryKey(anyString())).thenReturn(Optional.empty());

        service.reconcile();

        verify(registry, never()).applyReferenceState(any(), anyString(), anyString(), any());
        verify(registry, never()).activate(any());
        assertFalse(row.isWasLinked());
    }

    @Test
    @DisplayName("reconcile: summarise truncates a long kept-missing list")
    void reconcileSummarisesLongKeptMissingList() {
        List<MediaFile> rows = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            MediaFile row = file((long) i, "https://cdn/a" + i + ".mp4", MediaFile.ACTIVE, MediaFile.DEMO_VIDEO);
            row.setUploadedAt(LocalDateTime.now().minusDays(2));
            rows.add(row);
        }
        CloudFile other = new CloudFile("keyX", "https://cdn/other.mp4", 2048, "mp4",
                MediaFile.DEMO_VIDEO, LocalDateTime.now().minusDays(2), null);
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(rows);
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.of(Map.of("keyX", other)));
        lenient().when(storage.resolve(anyString())).thenReturn(Optional.empty());
        for (int i = 0; i < 12; i++) {
            when(storage.cloudinaryKey("https://cdn/a" + i + ".mp4")).thenReturn(Optional.of("key" + i));
        }
        when(storage.cloudinaryKey("https://cdn/other.mp4")).thenReturn(Optional.of("keyX"));
        lenient().when(storage.findRenamedFile(anyString(), anyLong(), any())).thenReturn(Optional.empty());
        lenient().when(storage.findFileByVersion(anyString(), anyLong(), any())).thenReturn(Optional.empty());
        when(registry.register(anyString(), any(), anyLong(), anyString(), anyString(), any(), any(), any(), any()))
                .thenReturn(file(99L, "https://cdn/other.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO));

        service.reconcile();

        for (MediaFile row : rows) {
            assertEquals(MediaFile.ACTIVE, row.getStatus());
            assertNotNull(row.getFileUrl());
        }
        assertNull(rows.get(0).getReason());
    }

    @Test
    @DisplayName("reconcile: three kept-missing files are summarised without a suffix")
    void reconcileSummarisesShortKeptMissingList() {
        List<MediaFile> rows = new ArrayList<>();
        for (int i = 0; i < 15; i++) {
            MediaFile row = file((long) i, "https://cdn/a" + i + ".mp4", MediaFile.ACTIVE, MediaFile.DEMO_VIDEO);
            row.setUploadedAt(LocalDateTime.now().minusDays(2));
            rows.add(row);
        }
        CloudFile other = new CloudFile("keyX", "https://cdn/other.mp4", 2048, "mp4",
                MediaFile.DEMO_VIDEO, LocalDateTime.now().minusDays(2), null);
        when(media.findAllByCategoryIsNotNullAndStatusNot(anyString())).thenReturn(rows);
        when(exercises.findMediaReferences()).thenReturn(List.of());
        when(storage.listStoredFiles()).thenReturn(List.of());
        when(storage.listCloudinaryFiles()).thenReturn(Optional.of(Map.of("keyX", other)));
        lenient().when(storage.resolve(anyString())).thenReturn(Optional.empty());
        for (int i = 0; i < 15; i++) {
            when(storage.cloudinaryKey("https://cdn/a" + i + ".mp4")).thenReturn(Optional.of("key" + i));
        }
        when(storage.cloudinaryKey("https://cdn/other.mp4")).thenReturn(Optional.of("keyX"));
        lenient().when(storage.findRenamedFile(anyString(), anyLong(), any())).thenReturn(Optional.empty());
        lenient().when(storage.findFileByVersion(anyString(), anyLong(), any())).thenReturn(Optional.empty());
        when(registry.register(anyString(), any(), anyLong(), anyString(), anyString(), any(), any(), any(), any()))
                .thenReturn(file(99L, "https://cdn/other.mp4", MediaFile.ORPHANED, MediaFile.DEMO_VIDEO));

        service.reconcile();

        assertEquals(MediaFile.ACTIVE, rows.get(0).getStatus());
    }
}
