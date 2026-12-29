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
import java.math.BigDecimal;
import java.math.RoundingMode;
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

    /**
     * What one reconcile pass did.
     *
     * @param relinked          registry rows whose dead URL was pointed at the file that only moved folder / renamed
     * @param restoredFromTrash of the relinked files, how many sat in the Cloudinary trash folder and were moved back
     * @param purged            rows whose file is really gone (link cleared so exercises show "no media")
     * @param keptMissing       rows that look gone but were kept because a mass disappearance was suspected
     * @param listingUsable     whether the Cloudinary listing could be trusted in this pass
     */
    public record ReconcileOutcome(int relinked, int restoredFromTrash, int purged, int keptMissing,
                                   boolean listingUsable) {}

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
            if (!moveToTrash(file, admin, now, due)) continue;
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
    public CleanupRun runDaily() {
        if (!isAutoCleanupEnabled()) {
            return new CleanupRun(0, 0, 0);
        }
        reconcile();
        StorageSettings settings = registry.settings();
        LocalDateTime now = LocalDateTime.now();
        List<MediaFile> expired = new ArrayList<>(media.findExpiredInactive(now));

        int trashed = 0;
        List<MediaFile> toPurge = new ArrayList<>(media.findTrashDue(now));
        for (MediaFile file : expired) {
            // L3: a file that a live exercise used stays in the trash longer, so a wrong clean-up
            // can still be undone.
            int days = trashDaysFor(file, settings);
            if (days == 0) {
                // The trash period is switched off, but a file a live exercise still uses must
                // not be deleted: it is kept and marked active again.
                if (MediaFile.ACTIVE.equals(registry.referenceState(file.getFileUrl()))) {
                    registry.activate(file);
                    continue;
                }
                toPurge.add(file);
                continue;
            }
            if (!moveToTrash(file, null, now, now.plusDays(days))) continue;
            trashed++;
        }
        PurgeOutcome purged = purgeAll(toPurge, now);

        settings.setLastCleanupAt(now);
        settings.setLastCleanupFreedBytes(purged.freedBytes());
        settingsRepository.save(settings);
        return new CleanupRun(trashed, purged.purged().size(), purged.freedBytes());
    }

    /** True when the daily auto-cleanup is enabled in the admin storage settings. */
    public boolean isAutoCleanupEnabled() {
        return registry.settings().isAutoCleanupEnabled();
    }

    /**
     * Brings media_files in line with the disk, Cloudinary and the exercises:
     * registers files that were stored before the registry existed, marks rows whose file disappeared
     * as PURGED, and recomputes ACTIVE / ORPHANED / REJECTED from the exercises that use each file.
     */
    /**
     * Not wrapped in a single @Transactional: a run can make hundreds of slow Cloudinary
     * rename calls (minutes). Holding a MySQL transaction across all of them locks the
     * exercises table for the whole run and causes lock wait timeouts (HTTP 500) when the
     * admin clicks twice or another request updates an exercise. Each DB write below commits
     * on its own instead, and our safety guards prevent destructive work on a bad listing.
     */
    public ReconcileOutcome reconcile() {
        log.info("Media reconcile started (Cloudinary enabled: {})", storage.cloudinaryEnabled());
        LocalDateTime now = LocalDateTime.now();
        // The registry has no unique index on file_url, so a URL can occur more than once
        // (for example after a link was repaired while an older ORPHANED/TRASHED row still held
        // the same URL). Keep the row with the strongest status: ACTIVE first, then TRASHED,
        // REJECTED, ORPHANED; never let a duplicate crash the whole reconcile.
        Map<String, MediaFile> rows = new HashMap<>();
        for (MediaFile candidate : media.findAllByCategoryIsNotNullAndStatusNot(MediaFile.PURGED)) {
            if (candidate.getFileUrl() == null) continue;
            MediaFile current = rows.get(candidate.getFileUrl());
            if (current == null || statusRank(candidate.getStatus()) > statusRank(current.getStatus())) {
                rows.put(candidate.getFileUrl(), candidate);
            }
        }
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

        // Media that an exercise points at but the registry does not know yet (e.g. the demo videos
        // inserted by a seed migration, which never went through an upload) gets a row too. Without
        // one, the file is invisible to the cleanup: it cannot be matched with its Cloudinary asset,
        // and a later run could trash it while an exercise still shows it.
        for (Map.Entry<String, List<String>> reference : references.entrySet()) {
            String url = reference.getKey();
            if (rows.containsKey(url) || !url.startsWith("http")) continue;
            Optional<String> cloudKey = storage.cloudinaryKey(url);
            if (cloudKey.isEmpty()) continue;
            User uploader = creators.containsKey(url) ? users.findById(creators.get(url)).orElse(null) : null;
            if (uploader != null && uploader.getRole() != UserRole.MEMBER) uploader = null;
            String category = url.contains("/exercise-anatomy/") ? MediaFile.ANATOMY_IMAGE : MediaFile.DEMO_VIDEO;
            MediaFile file = registry.register(url, null, 0L, category,
                    extensionOf(url), null, uploader, now);
            if (file == null) continue;
            file.setReason("Registered from an exercise link");
            rows.put(url, file);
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
        int relinked = 0;
        int restoredFromTrash = 0;
        int purged = 0;

        Set<String> diskUrls = onDisk.stream().map(StoredFile::url).collect(Collectors.toSet());
        for (MediaFile file : rows.values()) {
            boolean managedHere = storage.resolve(file.getFileUrl()).isPresent();
            Optional<String> cloudKey = storage.cloudinaryKey(file.getFileUrl());
            // Fresh uploads may not show up in Cloudinary's listing yet.
            boolean recent = file.getUploadedAt() != null && file.getUploadedAt().isAfter(now.minusMinutes(10));
            boolean missingInCloud = cloudListingUsable && cloudKey.isPresent() && !recent
                    && !cloudFiles.get().containsKey(cloudKey.get());
            if (missingInCloud) {
                // The file may only have been moved to another folder of the account, or renamed:
                // the public id changes with that, so the old URL is dead even though the file is
                // still there. The file is looked up by its version and its size before it is called
                // missing, so a rename never takes the video of a live exercise away.
                //
                // A file that IS found again is relinked even when massMissing stopped this run:
                // relinking only points a link at a file Cloudinary just listed, it destroys
                // nothing. massMissing only holds back the destructive half below (purging rows
                // and clearing links), which is the part a broken listing could abuse.
                String oldUrl = file.getFileUrl();
                Optional<CloudFile> renamed = findMovedFile(file, cloudFiles.get());
                if (renamed.isPresent()) {
                    String newUrl = renamed.get().url();
                    // A file that sits in the trash folder is put back where it came from: pointing the
                    // exercise at the trash copy would keep the video alive only until the trash expires.
                    if (isInTrashFolder(newUrl)) {
                        Optional<String> back = storage.restoreFromTrash(newUrl);
                        if (back.isPresent()) {
                            log.info("Media file {} was in the trash; it is restored to {}", oldUrl, back.get());
                            newUrl = back.get();
                            restoredFromTrash++;
                        }
                    }
                    log.info("Media file {} was moved to {}; the links are updated", oldUrl, newUrl);
                    replaceReferences(oldUrl, newUrl);
                    file.setFileUrl(newUrl);
                    // Seed rows were registered with size 0, which is why they could not be
                    // matched by size above. Fill the real size in now so the next run finds
                    // this row by size like every other row.
                    if (file.getSizeBytes() <= 0 && renamed.get().sizeBytes() > 0) {
                        file.setSizeBytes(renamed.get().sizeBytes());
                        file.setSizeMb(BigDecimal.valueOf(renamed.get().sizeBytes())
                                .divide(BigDecimal.valueOf(1024L * 1024L), 2, RoundingMode.HALF_UP));
                    }
                    relinked++;
                    // The links of the file move with it, so the state of the file is still known.
                    List<String> movedReferences = references.remove(oldUrl);
                    if (movedReferences != null) {
                        references.computeIfAbsent(newUrl, key -> new ArrayList<>()).addAll(movedReferences);
                    }
                } else if (!massMissing) {
                    file.setStatus(MediaFile.PURGED);
                    file.setReason("File missing from storage");
                    file.setPurgedAt(now);
                    purged++;
                    // Drop the dead link so exercises show "no media" instead of a broken file.
                    // Only for Cloudinary: its listing is trusted, while a missing disk file may just be a changed storage dir.
                    clearReferences(file.getFileUrl());
                } else {
                    // L2: the file looks gone, but too many files look gone at once. The row keeps its
                    // links, so nothing is lost; the next run with a good listing decides.
                    keptMissing.add(oldUrl);
                }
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
        // Persist the row changes (URL, size, status) without a long-lived transaction.
        // media.save() is @Transactional on Spring Data's SimpleJpaRepository, so each row
        // commits on its own; failures on one row do not roll back the whole repair.
        for (MediaFile file : rows.values()) {
            try {
                media.save(file);
            } catch (RuntimeException exception) {
                log.warn("Could not save media row {}: {}", file.getFileUrl(), exception.getMessage());
            }
        }
        return new ReconcileOutcome(relinked, restoredFromTrash, purged, keptMissing.size(), cloudListingUsable);
    }

    /** Priority of a registry row when the same URL appears more than once. */
    private static int statusRank(String status) {
        return switch (status == null ? "" : status) {
            case MediaFile.ACTIVE -> 4;
            case MediaFile.TRASHED -> 3;
            case MediaFile.REJECTED -> 2;
            case MediaFile.ORPHANED -> 1;
            default -> 0;
        };
    }

    /** True when the URL points inside the trash folder of the Cloudinary account. */
    private boolean isInTrashFolder(String url) {
        String categoryFolder = storage.trashFolderForCategory(MediaFile.DEMO_VIDEO);
        if (categoryFolder == null) return false;
        String trashRoot = categoryFolder.replaceAll("/[^/]+$", "") + "/";
        return storage.folderOf(url).map(folder -> folder.startsWith(trashRoot)).orElse(false);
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
            // The file may only have been renamed or moved (to the trash, for example): it keeps its
            // version and its size, so it is found again and is not counted as gone. Counting it
            // here would trip the mass-deletion guard and block the restore of exactly those files.
            if (findMovedFile(file, cloudFiles).isPresent()) continue;
            missing.add(file);
        }
        return missing;
    }

    /**
     * The Cloudinary file behind a registry row whose URL no longer exists, found by name, version
     * and size. A rename keeps the version and the size, so a file that only changed its public id
     * is still found.
     */
    private Optional<CloudFile> findMovedFile(MediaFile file, Map<String, CloudFile> cloudFiles) {
        Optional<CloudFile> moved = storage.findRenamedFile(file.getFileUrl(), file.getSizeBytes(), cloudFiles);
        if (moved.isPresent()) return moved;
        Optional<CloudFile> byVersion = storage.findFileByVersion(file.getFileUrl(), file.getSizeBytes(), cloudFiles);
        if (byVersion.isPresent()) return byVersion;
        // Seed rows carry a wrong version and a wrong size (or none at all), so the size-based
        // checks above can never match them. They are matched by file name + category: this
        // app names its files with UUIDs, so a name that exists exactly once in its category
        // on the whole account can only be the same file, and a move to the trash folder keeps
        // the name. The category keeps a video and an image that share a name apart. Only a
        // single match is trusted; an ambiguous name stays unmatched and keeps its link.
        String version = storage.cloudinaryVersionOf(file.getFileUrl()).orElse(null);
        String name = baseNameOf(file.getFileUrl());
        if (name.isEmpty()) return Optional.empty();
        List<CloudFile> byName = cloudFiles.values().stream()
                .filter(cloud -> name.equals(baseNameOf(cloud.url())))
                .filter(cloud -> file.getCategory() == null || cloud.category() == null
                        || file.getCategory().equals(cloud.category()))
                .toList();
        if (byName.size() == 1) return Optional.of(byName.get(0));
        if (file.getSizeBytes() > 0) return Optional.empty();
        List<CloudFile> byNameAndVersion = byName.stream()
                .filter(cloud -> version == null || version.equals(cloud.version()))
                .toList();
        if (byNameAndVersion.size() == 1) return Optional.of(byNameAndVersion.get(0));
        // Fall back to the version alone, only when it names a single file.
        if (version == null) return Optional.empty();
        List<CloudFile> matches = cloudFiles.values().stream()
                .filter(cloud -> version.equals(cloud.version()))
                .toList();
        return matches.size() == 1 ? Optional.of(matches.get(0)) : Optional.empty();
    }

    /** The file name inside a media URL, without its extension; empty when there is none. */
    private static String baseNameOf(String url) {
        if (url == null) return "";
        String clean = url.split("[?#]", 2)[0];
        int slash = clean.lastIndexOf('/');
        String name = slash < 0 ? clean : clean.substring(slash + 1);
        int dot = name.lastIndexOf('.');
        return dot > 0 ? name.substring(0, dot) : name;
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

    /**
     * Moves a file into the trash folder.
     *
     * @return true when the file was moved; false when a live exercise still uses it, so it was
     *         kept (and reactivated) instead
     */
    private boolean moveToTrash(MediaFile file, User by, LocalDateTime now, LocalDateTime purgeAt) {
        // A file that a live exercise still uses is never moved to the trash, whatever the row
        // says: a wrong status must not take the demo video away from an exercise.
        if (MediaFile.ACTIVE.equals(registry.referenceState(file.getFileUrl()))) {
            registry.activate(file);
            return false;
        }
        file.setPreviousStatus(file.getStatus());
        file.setStatus(MediaFile.TRASHED);
        file.setTrashedAt(now);
        file.setTrashedBy(by);
        file.setPurgeAt(purgeAt);
        moveFileToTrash(file);
        return true;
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
        if (oldUrl.equals(newUrl)) return;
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
