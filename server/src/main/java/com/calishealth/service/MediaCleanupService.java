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
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Soft delete (trash), restore and hard delete (purge) of managed media, plus the daily job:
 * reconcile the registry with the disk, move expired files to the trash, purge trash past its period.
 * Storage is only freed by a purge.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MediaCleanupService {
    /**
     * The smallest number of files that may look gone at once before the run is stopped.
     *
     * <p>A handful of deleted files is a normal event. A library that empties in one run is not.
     */
    private static final int MISSING_MIN_FILES = 5;

    /** The share of the files of Cloudinary that may look gone before the run is stopped. */
    private static final double MISSING_RATIO_LIMIT = 0.2;

    private final MediaFileRepository media;
    private final StorageSettingsRepository settingsRepository;
    private final MediaRegistryService registry;
    private final ExerciseVideoStorageService storage;
    private final ProfileAvatarStorageService avatars;
    private final ExerciseRepository exercises;
    private final UserRepository users;
    private final JdbcTemplate jdbc;

    public record TrashOutcome(List<MediaFile> trashed, List<MediaFile> purged, long freedBytes, int skipped, LocalDateTime purgeAt) {}

    public record PurgeOutcome(List<MediaFile> purged, long freedBytes, int skipped) {}

    public record CleanupRun(int trashed, int purged, long freedBytes) {}

    // ---------------------------------------------------------------------------------
    // Admin actions
    // ---------------------------------------------------------------------------------

    /**
     * Soft-deletes ORPHANED / REJECTED files picked by an admin, also during their grace period: the grace
     * period only holds back the daily auto-cleanup. Purges at once when the trash period is 0.
     */
    @Transactional
    public TrashOutcome trash(Collection<Long> ids, User admin) {
        LocalDateTime now = LocalDateTime.now();
        StorageSettings settings = registry.settings();
        List<MediaFile> eligible = media.findAllByIdIn(ids).stream()
                .filter(file -> file.getCategory() != null && isInactive(file))
                .toList();
        List<MediaFile> purgeNow = new ArrayList<>();
        List<MediaFile> trashed = new ArrayList<>();
        LocalDateTime purgeAt = null;
        for (MediaFile file : eligible) {
            int days = trashDaysFor(file, settings);
            if (days == 0) {
                // The trash period is switched off: the file is deleted right away.
                purgeNow.add(file);
                continue;
            }
            LocalDateTime due = now.plusDays(days);
            moveToTrash(file, admin, now, due);
            trashed.add(file);
            purgeAt = purgeAt == null || due.isAfter(purgeAt) ? due : purgeAt;
        }
        PurgeOutcome outcome = purgeAll(purgeNow, now);
        return new TrashOutcome(trashed, outcome.purged(), outcome.freedBytes(),
                ids.size() - eligible.size(), purgeAt);
    }

    /**
     * How many days the file stays in the trash before it is deleted for good.
     *
     * <p>A file that a live exercise used gets the longer period of {@link StorageSettings}:
     * a wrong clean-up that removed it can still be undone.
     */
    private int trashDaysFor(MediaFile file, StorageSettings settings) {
        if (file.isWasLinked() && settings.getLinkedTrashRetentionDays() > 0) {
            return settings.getLinkedTrashRetentionDays();
        }
        return settings.getTrashRetentionDays();
    }

    /**
     * Puts trashed files back in their previous status; auto-cleanup skips them for the "restored file
     * protection" days of the storage settings. An admin can still move them to the trash again at any time.
     */
    @Transactional
    public List<MediaFile> restore(Collection<Long> ids) {
        LocalDateTime keepUntil = LocalDateTime.now().plusDays(registry.settings().getRestoreGraceDays());
        List<MediaFile> restored = new ArrayList<>();
        for (MediaFile file : media.findAllByIdIn(ids)) {
            if (!MediaFile.TRASHED.equals(file.getStatus())) continue;
            String previous = file.getPreviousStatus() == null ? MediaFile.ORPHANED : file.getPreviousStatus();
            // A file on Cloudinary sits in the trash folder while it waits; it goes back to its own folder.
            restoreCloudinaryFile(file);
            file.setStatus(previous);
            file.setPreviousStatus(null);
            file.setTrashedAt(null);
            file.setTrashedBy(null);
            file.setPurgeAt(null);
            if (MediaFile.ACTIVE.equals(previous)) {
                // The file was already active before it went to the trash: nothing expires on its own.
                file.setDeletableAt(null);
            } else {
                file.setDeletableAt(later(file.getDeletableAt(), keepUntil));
            }
            restored.add(file);
        }
        return restored;
    }

    /** Moves a trashed Cloudinary file back to the folder it came from and updates its URL. */
    private void restoreCloudinaryFile(MediaFile file) {
        String url = file.getFileUrl();
        if (url == null) return;
        Optional<String> restored = storage.restoreFromTrash(url);
        if (restored.isPresent() && !restored.get().equals(url)) {
            replaceReferences(url, restored.get());
            file.setFileUrl(restored.get());
        }
    }

    /** Keeps an ORPHANED / REJECTED file longer, e.g. when the member asked for more time to resubmit. */
    @Transactional
    public MediaFile extend(Long id, int days) {
        MediaFile file = media.findById(id)
                .filter(f -> f.getCategory() != null)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Media file not found"));
        if (!MediaFile.ORPHANED.equals(file.getStatus()) && !MediaFile.REJECTED.equals(file.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Only orphaned or rejected media can be extended");
        }
        file.setDeletableAt(later(file.getDeletableAt(), LocalDateTime.now()).plusDays(days));
        return file;
    }

    /** Hard delete of trashed files (only files already in the trash can be purged by hand). */
    @Transactional
    public PurgeOutcome purge(Collection<Long> ids) {
        List<MediaFile> trashed = media.findAllByIdIn(ids).stream()
                .filter(file -> MediaFile.TRASHED.equals(file.getStatus()))
                .toList();
        PurgeOutcome outcome = purgeAll(trashed, LocalDateTime.now());
        return new PurgeOutcome(outcome.purged(), outcome.freedBytes(), ids.size() - outcome.purged().size());
    }

    @Transactional
    public PurgeOutcome emptyTrash() {
        return purgeAll(media.findAllByStatus(MediaFile.TRASHED), LocalDateTime.now());
    }

    // ---------------------------------------------------------------------------------
    // Daily job
    // ---------------------------------------------------------------------------------

    /** Runs the whole cleanup. Without auto-cleanup only the registry is reconciled; nothing is deleted. */
    @Transactional
    public CleanupRun runDaily() {
        reconcile();
        StorageSettings settings = registry.settings();
        if (!settings.isAutoCleanupEnabled()) {
            return new CleanupRun(0, 0, 0);
        }
        LocalDateTime now = LocalDateTime.now();
        List<MediaFile> expired = new ArrayList<>(media.findExpiredInactive(now));

        int trashed = 0;
        List<MediaFile> toPurge = new ArrayList<>(media.findTrashDue(now));
        for (MediaFile file : expired) {
            // L3: a file that a live exercise used stays in the trash longer, so a wrong clean-up
            // can still be undone.
            int days = trashDaysFor(file, settings);
            if (days == 0) {
                toPurge.add(file);
                continue;
            }
            moveToTrash(file, null, now, now.plusDays(days));
            trashed++;
        }
        PurgeOutcome purged = purgeAll(toPurge, now);

        settings.setLastCleanupAt(now);
        settings.setLastCleanupFreedBytes(purged.freedBytes());
        settingsRepository.save(settings);
        return new CleanupRun(trashed, purged.purged().size(), purged.freedBytes());
    }

    /**
     * Brings media_files in line with the disk, Cloudinary and the exercises:
     * registers files that were stored before the registry existed, marks rows whose file disappeared
     * as PURGED, and recomputes ACTIVE / ORPHANED / REJECTED from the exercises that use each file.
     */
    @Transactional
    public void reconcile() {
        LocalDateTime now = LocalDateTime.now();
        Map<String, MediaFile> rows = media.findAllByCategoryIsNotNullAndStatusNot(MediaFile.PURGED).stream()
                .collect(Collectors.toMap(MediaFile::getFileUrl, Function.identity(), (first, second) -> first));
        Map<String, List<String>> references = new HashMap<>();
        Map<String, Long> creators = new HashMap<>();
        for (Object[] row : exercises.findMediaReferences()) {
            String status = (String) row[2];
            if ("DELETED".equalsIgnoreCase(status)) continue;
            for (int i = 0; i < 2; i++) {
                String url = (String) row[i];
                if (url == null) continue;
                references.computeIfAbsent(url, key -> new ArrayList<>()).add(status);
                if (row[3] != null) creators.putIfAbsent(url, (Long) row[3]);
            }
        }

        List<StoredFile> onDisk = storage.listStoredFiles();
        for (StoredFile stored : onDisk) {
            if (rows.containsKey(stored.url())) continue;
            try {
                User uploader = creators.containsKey(stored.url()) ? users.findById(creators.get(stored.url())).orElse(null) : null;
                if (uploader != null && uploader.getRole() != UserRole.MEMBER) uploader = null;
                MediaFile file = registry.register(stored.url(), null, Files.size(stored.path()), stored.category(),
                        extensionOf(stored.url()), storage.hash(stored.path()), uploader,
                        ExerciseVideoStorageService.lastModified(stored.path()));
                rows.put(stored.url(), file);
            } catch (IOException exception) {
                log.warn("Could not register media file {}", stored.path(), exception);
            }
        }

        // Empty when Cloudinary is off or unreachable: then no Cloudinary row is judged missing.
        Optional<Map<String, CloudFile>> cloudFiles = storage.listCloudinaryFiles();
        // L1: an empty listing is not a proof that every file is gone. It is also the answer of a
        // wrong cloud name, an expired key or a quota problem, and believing it would purge every
        // file of the account in one run. When the registry still points to Cloudinary, the listing
        // is not trusted and no file is called missing.
        boolean cloudListingUsable = cloudFiles.isPresent()
                && !(cloudFiles.get().isEmpty() && registryPointsToCloudinary(rows));
        if (cloudFiles.isPresent() && !cloudListingUsable) {
            log.warn("Cloudinary returned an empty file list while the registry still holds {} file(s): "
                    + "no file is treated as missing in this run", rows.size());
        }
        if (cloudListingUsable) {
            // Files uploaded straight to Cloudinary (not through the app) get a row too, so they show up
            // in Cleanup as ORPHANED. Fresh files are skipped: an app upload may not be registered yet.
            Set<String> knownKeys = rows.keySet().stream().map(storage::cloudinaryKey)
                    .flatMap(Optional::stream).collect(Collectors.toSet());
            // A file that only changed its public id keeps its version and its size, so it is the same
            // file as the row that holds the old URL. Without this check every rename would add a
            // second row for the same file, and the registry would fill up with duplicates.
            Set<String> knownFingerprints = rows.values().stream()
                    .map(file -> fingerprint(storage.cloudinaryVersionOf(file.getFileUrl()).orElse(null),
                            file.getSizeBytes()))
                    .flatMap(Optional::stream)
                    .collect(Collectors.toSet());
            for (CloudFile cloud : cloudFiles.get().values()) {
                if (knownKeys.contains(cloud.key()) || cloud.uploadedAt().isAfter(now.minusMinutes(10))) continue;
                if (fingerprint(cloud.version(), cloud.sizeBytes()).filter(knownFingerprints::contains).isPresent()) continue;
                MediaFile file = registry.register(cloud.url(), null, cloud.sizeBytes(), cloud.category(),
                        cloud.format(), null, null, cloud.uploadedAt(), cloud.durationSeconds());
                rows.put(cloud.url(), file);
            }
        }

        // L2: the files that Cloudinary does not know about are counted before anything is done.
        // A run where a large share of the files suddenly looks gone is a broken listing, not a
        // clean-up, so the run is stopped instead of emptying the library.
        List<MediaFile> missingCandidates = cloudListingUsable
                ? missingInCloudinary(rows, cloudFiles.get(), now)
                : List.of();
        boolean massMissing = isMassDeletion(missingCandidates, rows);
        if (massMissing) {
            log.error("{} of the {} file(s) of Cloudinary look gone at once: this run is stopped so no "
                    + "exercise loses its media. The listing of Cloudinary is probably wrong.",
                    missingCandidates.size(), cloudRowsCount(rows));
        }
        // The files that look gone are kept: their links are not cleared, so nothing is lost. The
        // list is logged as one line instead of one line per file, so a broken listing does not
        // flood the log with a hundred warnings.
        List<String> keptMissing = new ArrayList<>();

        Set<String> diskUrls = onDisk.stream().map(StoredFile::url).collect(Collectors.toSet());
        for (MediaFile file : rows.values()) {
            boolean managedHere = storage.resolve(file.getFileUrl()).isPresent();
            Optional<String> cloudKey = storage.cloudinaryKey(file.getFileUrl());
            // Fresh uploads may not show up in Cloudinary's listing yet.
            boolean recent = file.getUploadedAt() != null && file.getUploadedAt().isAfter(now.minusMinutes(10));
            boolean missingInCloud = cloudListingUsable && cloudKey.isPresent() && !recent
                    && !cloudFiles.get().containsKey(cloudKey.get());
            if (missingInCloud && !massMissing) {
                // The file may only have been moved to another folder of the account, or renamed:
                // the public id changes with that, so the old URL is dead even though the file is
                // still there. The file is looked up by its version and its size before it is called
                // missing, so a rename never takes the video of a live exercise away.
                String oldUrl = file.getFileUrl();
                Optional<CloudFile> renamed = storage.findRenamedFile(oldUrl, file.getSizeBytes(), cloudFiles.get());
                if (renamed.isEmpty()) {
                    // The version survives a rename, so it finds a file whose name changed as well.
                    renamed = storage.findFileByVersion(oldUrl, file.getSizeBytes(), cloudFiles.get());
                }
                if (renamed.isPresent()) {
                    String newUrl = renamed.get().url();
                    log.info("Media file {} was moved to {}; the links are updated", oldUrl, newUrl);
                    replaceReferences(oldUrl, newUrl);
                    file.setFileUrl(newUrl);
                    // The links of the file move with it, so the state of the file is still known.
                    List<String> movedReferences = references.remove(oldUrl);
                    if (movedReferences != null) {
                        references.computeIfAbsent(newUrl, key -> new ArrayList<>()).addAll(movedReferences);
                    }
                } else {
                    file.setStatus(MediaFile.PURGED);
                    file.setReason("File missing from storage");
                    file.setPurgedAt(now);
                    // Drop the dead link so exercises show "no media" instead of a broken file.
                    // Only for Cloudinary: its listing is trusted, while a missing disk file may just be a changed storage dir.
                    clearReferences(file.getFileUrl());
                }
                continue;
            }
            if (missingInCloud) {
                // L2: the file looks gone, but too many files look gone at once. The row keeps its
                // links, so nothing is lost; the next run with a good listing decides.
                keptMissing.add(file.getFileUrl());
                continue;
            }
            if (managedHere && !diskUrls.contains(file.getFileUrl())) {
                file.setStatus(MediaFile.PURGED);
                file.setReason("File missing from storage");
                file.setPurgedAt(now);
                continue;
            }
            String state = MediaRegistryService.referenceState(references.getOrDefault(file.getFileUrl(), List.of()));
            if (MediaFile.TRASHED.equals(file.getStatus())) {
                // Safety net: never keep a file in the trash while a live exercise uses it.
                if (MediaFile.ACTIVE.equals(state)) {
                    // The file is used again, so it is remembered as "was linked".
                    file.setWasLinked(true);
                    registry.activate(file);
                }
                continue;
            }
            registry.applyReferenceState(file, state, "Not linked to any exercise", now);
        }

        if (!keptMissing.isEmpty()) {
            // One line for the whole group: a hundred lines of the same warning help nobody.
            log.warn("{} media file(s) are not in the listing of Cloudinary and are kept until the "
                    + "listing is trustworthy again: {}", keptMissing.size(), summarise(keptMissing));
        }
    }

    /** The first few files of a group, so one log line stays readable. */
    private String summarise(List<String> urls) {
        int shown = Math.min(urls.size(), 3);
        String head = String.join(", ", urls.subList(0, shown));
        return urls.size() > shown ? head + " and " + (urls.size() - shown) + " more" : head;
    }

    /**
     * The mark that identifies a file of Cloudinary: its version and its size.
     *
     * <p>A rename on Cloudinary keeps both, so the mark of a file does not change when it only moved
     * to another folder or got another name. Two files of the same account never share it.
     */
    private Optional<String> fingerprint(String version, Long sizeBytes) {
        if (version == null || version.isBlank() || sizeBytes == null || sizeBytes <= 0) return Optional.empty();
        return Optional.of(version + "/" + sizeBytes);
    }

    /**
     * True when at least one file of the registry points to Cloudinary.
     *
     * <p>An empty listing of Cloudinary is normal for an account that never uploaded a file, and
     * alarming for an account whose files are all in the registry.
     */
    private boolean registryPointsToCloudinary(Map<String, MediaFile> rows) {
        return rows.values().stream().anyMatch(file -> storage.cloudinaryKey(file.getFileUrl()).isPresent());
    }

    /** The files of the registry that Cloudinary does not know about. */
    private List<MediaFile> missingInCloudinary(Map<String, MediaFile> rows, Map<String, CloudFile> cloudFiles,
                                                 LocalDateTime now) {
        List<MediaFile> missing = new ArrayList<>();
        for (MediaFile file : rows.values()) {
            Optional<String> cloudKey = storage.cloudinaryKey(file.getFileUrl());
            if (cloudKey.isEmpty()) continue;
            // Fresh uploads may not show up in the listing yet.
            boolean recent = file.getUploadedAt() != null && file.getUploadedAt().isAfter(now.minusMinutes(10));
            if (recent) continue;
            if (cloudFiles.containsKey(cloudKey.get())) continue;
            missing.add(file);
        }
        return missing;
    }

    /** How many files of the registry live on Cloudinary. */
    private long cloudRowsCount(Map<String, MediaFile> rows) {
        return rows.values().stream().filter(file -> storage.cloudinaryKey(file.getFileUrl()).isPresent()).count();
    }

    /**
     * True when so many files look gone at once that the listing cannot be right.
     *
     * <p>A single deleted file is a normal event and is cleaned up. A large share of the library
     * disappearing in one run means the listing is broken, and purging on that basis would take
     * the media of every exercise away.
     */
    private boolean isMassDeletion(List<MediaFile> missing, Map<String, MediaFile> rows) {
        if (missing.size() < MISSING_MIN_FILES) return false;
        long cloudRows = cloudRowsCount(rows);
        if (cloudRows <= 0) return false;
        return missing.size() > cloudRows * MISSING_RATIO_LIMIT;
    }

    // ---------------------------------------------------------------------------------

    private static boolean isInactive(MediaFile file) {
        return MediaFile.ORPHANED.equals(file.getStatus()) || MediaFile.REJECTED.equals(file.getStatus());
    }

    private void moveToTrash(MediaFile file, User by, LocalDateTime now, LocalDateTime purgeAt) {
        file.setPreviousStatus(file.getStatus());
        file.setStatus(MediaFile.TRASHED);
        file.setTrashedAt(now);
        file.setTrashedBy(by);
        file.setPurgeAt(purgeAt);
        moveFileToTrash(file);
    }

    /**
     * Moves a file into the trash folder of the Cloudinary account, so the admin sees the deleted
     * files in one place and the file can be restored later. The URL changes with the move, so the
     * row and every link to it are updated too.
     *
     * <p>The name of the file is kept inside the trash folder: a random name would break the link
     * between the row of the registry and the file on Cloudinary, and the file could not be found
     * again after a restart of the server.
     */
    private void moveFileToTrash(MediaFile file) {
        String url = file.getFileUrl();
        if (url == null) return;
        // The folder the file is in now is kept inside the trash folder, so the way back is known.
        String currentFolder = storage.folderOf(url).orElse(null);
        String target = currentFolder != null
                ? storage.trashFolderFor(currentFolder)
                : storage.trashFolderForCategory(file.getCategory());
        Optional<String> moved = storage.moveToFolderKeepingName(url, target);
        if (moved.isPresent() && !moved.get().equals(url)) {
            replaceReferences(url, moved.get());
            file.setFileUrl(moved.get());
        }
    }

    /** Points every row that links to a file at the new URL, after the file moved on Cloudinary. */
    private void replaceReferences(String oldUrl, String newUrl) {
        jdbc.update("UPDATE exercises SET video_url = ? WHERE video_url = ?", newUrl, oldUrl);
        jdbc.update("UPDATE exercises SET anatomy_image_url = ? WHERE anatomy_image_url = ?", newUrl, oldUrl);
        jdbc.update("UPDATE exercise_moderation_history SET demo_video_url = ? WHERE demo_video_url = ?", newUrl, oldUrl);
        jdbc.update("UPDATE exercise_moderation_history SET anatomy_image_url = ? WHERE anatomy_image_url = ?", newUrl, oldUrl);
    }

    /**
     * Deletes the files from disk, marks the rows PURGED and clears the URLs left on rejected exercises
     * and in the approval history (the history then shows "Media removed").
     * A file a live exercise uses again is reactivated instead of deleted.
     */
    private PurgeOutcome purgeAll(List<MediaFile> files, LocalDateTime now) {
        PurgeOutcome outcome = purgeAll(files, now, this::removeFile);
        return outcome;
    }

    /** Removes a managed file: a Cloudinary asset, an exercise file on disk or a profile photo. */
    private boolean removeFile(String mediaUrl) {
        if (mediaUrl != null && mediaUrl.startsWith(ProfileAvatarStorageService.URL_PREFIX)) {
            avatars.delete(mediaUrl);
            return true;
        }
        return storage.deleteFile(mediaUrl);
    }

    /** Same as {@link #purgeAll(List, LocalDateTime)}, but the caller decides how a file is removed. */
    PurgeOutcome purgeAll(List<MediaFile> files, LocalDateTime now, Function<String, Boolean> remover) {
        List<MediaFile> purged = new ArrayList<>();
        long freed = 0;
        for (MediaFile file : files) {
            if (MediaFile.ACTIVE.equals(registry.referenceState(file.getFileUrl()))) {
                registry.activate(file);
                continue;
            }
            if (!Boolean.TRUE.equals(remover.apply(file.getFileUrl()))) continue;
            if (!MediaFile.TRASHED.equals(file.getStatus())) file.setPreviousStatus(file.getStatus());
            file.setStatus(MediaFile.PURGED);
            file.setPurgedAt(now);
            file.setPurgeAt(null);
            clearReferences(file.getFileUrl());
            purged.add(file);
            freed += file.getSizeBytes();
        }
        return new PurgeOutcome(purged, freed, files.size() - purged.size());
    }

    private void clearReferences(String url) {
        jdbc.update("UPDATE exercises SET video_url = NULL WHERE video_url = ?", url);
        jdbc.update("UPDATE exercises SET anatomy_image_url = NULL WHERE anatomy_image_url = ?", url);
        jdbc.update("UPDATE exercise_moderation_history SET demo_video_url = NULL WHERE demo_video_url = ?", url);
        jdbc.update("UPDATE exercise_moderation_history SET anatomy_image_url = NULL WHERE anatomy_image_url = ?", url);
    }

    private static LocalDateTime later(LocalDateTime a, LocalDateTime b) {
        return a == null || b.isAfter(a) ? b : a;
    }

    private static String extensionOf(String url) {
        int dot = url.lastIndexOf('.');
        return dot < 0 ? "" : url.substring(dot + 1);
    }
}
