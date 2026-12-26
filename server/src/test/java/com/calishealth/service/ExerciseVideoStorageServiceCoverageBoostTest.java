package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.models.MediaFile;
import com.calishealth.models.StorageSettings;
import com.cloudinary.Api;
import com.cloudinary.Cloudinary;
import com.cloudinary.Search;
import com.cloudinary.Uploader;
import com.cloudinary.api.ApiResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Coverage boost for the remaining branches of {@link ExerciseVideoStorageService}. */
class ExerciseVideoStorageServiceCoverageBoostTest {
    private static final String CLOUD = "u9vojlr2";
    private static final String URL = "https://res.cloudinary.com/" + CLOUD
            + "/video/upload/v1795962827/calishealth/exercise-demos/demo.mp4";
    private static final String RENAMED_URL = "https://res.cloudinary.com/" + CLOUD
            + "/video/upload/v1795962827/calishealth/exercise-demos/renamed.mp4";

    private MediaRegistryService registry;
    private Cloudinary cloudinary;
    private Uploader uploader;
    private Api api;
    private Search search;
    private Path videoDir;
    private Path anatomyDir;
    private ExerciseVideoStorageService service;

    @BeforeEach
    void setUp() throws Exception {
        videoDir = Files.createTempDirectory("calis-video-boost");
        anatomyDir = Files.createTempDirectory("calis-anatomy-boost");
        registry = mock(MediaRegistryService.class);
        cloudinary = mock(Cloudinary.class);
        uploader = mock(Uploader.class);
        api = mock(Api.class);
        search = mock(Search.class);
        lenient().when(cloudinary.uploader()).thenReturn(uploader);
        lenient().when(cloudinary.api()).thenReturn(api);
        lenient().when(cloudinary.search()).thenReturn(search);
        lenient().when(search.expression(anyString())).thenReturn(search);
        lenient().when(search.maxResults(any())).thenReturn(search);
        lenient().when(search.nextCursor(anyString())).thenReturn(search);
        service = newService(CLOUD);
    }

    private ExerciseVideoStorageService newService(String cloudName) {
        return new ExerciseVideoStorageService(videoDir.toString(), anatomyDir.toString(), cloudName,
                registry, new CloudinaryFolderService("calishealth"),
                new CloudinaryOptimizationService(true, 1600, 1280, "auto:good", "auto:good", "", ""),
                cloudinary);
    }

    private static StorageSettings settings() {
        StorageSettings s = new StorageSettings();
        s.setMaxVideoMb(50);
        s.setMaxImageMb(50);
        s.setDemoMaxSeconds(60);
        s.setVideoFormats("MP4,MOV,WEBM");
        s.setImageFormats("JPG,PNG,WEBP");
        return s;
    }

    private static MultipartFile video(String name) {
        return new MockMultipartFile("file", name, "video/mp4", new byte[]{11, 22, 33});
    }

    /** Creates the ApiResponse outside any surrounding when()/thenReturn() stubbing. */
    private ApiResponse searchResult(Map<String, Object> resource) {
        ApiResponse response = mock(ApiResponse.class);
        lenient().when(response.get("resources")).thenReturn(new ArrayList<>(List.of(resource)));
        lenient().when(response.get("next_cursor")).thenReturn(null);
        return response;
    }

    @Test
    @DisplayName("store: local temp creation fails with IOException -> 500")
    void storeLocalMoveIoFailureReturns500() throws Exception {
        Path blocker = Files.createTempFile("calis-blocker", ".bin");
        ExerciseVideoStorageService local = new ExerciseVideoStorageService(
                blocker.toString(), anatomyDir.toString(), "", registry,
                new CloudinaryFolderService("calishealth"),
                new CloudinaryOptimizationService(true, 1600, 1280, "auto:good", "auto:good", "", ""),
                cloudinary);
        when(registry.checkUpload(anyString(), anyString(), anyLong(), anyString())).thenReturn(null);

        assertThatThrownBy(() -> local.store(video("demo.mp4"), "cm@calishealth.vn"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode())
                        .isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR));
        assertThat(Files.list(videoDir).count()).isZero();
    }

    @Test
    @DisplayName("moveToFolderKeepingName: Cloudinary rename throws -> empty")
    void moveToFolderKeepingNameHandlesException() throws Exception {
        when(uploader.rename(anyString(), anyString(), any(Map.class)))
                .thenThrow(new IOException("Cloudinary unavailable"));

        assertThat(service.moveToFolderKeepingName(URL, "calishealth/trash")).isEmpty();
    }

    @Test
    @DisplayName("restoreFromTrash: strips nested trash levels and restores original folder")
    void restoreFromTrashStripsNestedTrashLevels() throws Exception {
        String nestedUrl = "https://res.cloudinary.com/" + CLOUD
                + "/video/upload/v1795962827/calishealth/trash/trash/exercise-demos/demo.mp4";
        Map<String, Object> renamed = Map.of("secure_url",
                "https://res.cloudinary.com/" + CLOUD
                        + "/video/upload/v1795962827/calishealth/exercise-demos/demo.mp4");
        when(uploader.rename(eq("calishealth/trash/trash/exercise-demos/demo"),
                eq("calishealth/exercise-demos/demo"), any(Map.class))).thenReturn(renamed);

        Optional<String> restored = service.restoreFromTrash(nestedUrl);

        assertThat(restored).contains(renamed.get("secure_url").toString());
    }

    @Test
    @DisplayName("findRenamedFile: single match by file name and size, overload delegates to search")
    void findRenamedFileMatchesSingleCandidate() throws Exception {
        ExerciseVideoStorageService.CloudFile candidate = new ExerciseVideoStorageService.CloudFile(
                "video/calishealth/trash/exercise-demos/demo",
                "https://res.cloudinary.com/" + CLOUD + "/video/upload/v1/calishealth/trash/exercise-demos/demo.mp4",
                4096L, "mp4", MediaFile.DEMO_VIDEO,
                LocalDateTime.of(2026, 12, 1, 10, 0), 12, "1795962827");
        Map<String, ExerciseVideoStorageService.CloudFile> files = Map.of(candidate.key(), candidate);
        ApiResponse candidatePage = searchResult(Map.of(
                "public_id", "calishealth/trash/exercise-demos/demo",
                "secure_url", candidate.url(),
                "bytes", 4096,
                "format", "mp4",
                "version", 1795962827,
                "created_at", "2026-12-01T10:00:00Z"));
        ApiResponse emptyPage = mock(ApiResponse.class);
        lenient().when(emptyPage.get("resources")).thenReturn(new ArrayList<>());
        lenient().when(emptyPage.get("next_cursor")).thenReturn(null);
        when(search.execute()).thenReturn(candidatePage, emptyPage, candidatePage, emptyPage);
        when(cloudinary.search()).thenReturn(search);

        assertThat(service.findRenamedFile(URL, 4096L, files)).contains(candidate);
        assertThat(service.findRenamedFile(URL, 4096L))
                .isPresent()
                .get()
                .satisfies(found -> {
                    assertThat(found.key()).isEqualTo(candidate.key());
                    assertThat(found.sizeBytes()).isEqualTo(candidate.sizeBytes());
                });
    }

    @Test
    @DisplayName("findFileByVersion: matches unique version and size through search overload")
    void findFileByVersionMatchesCandidate() throws Exception {
        ExerciseVideoStorageService.CloudFile candidate = new ExerciseVideoStorageService.CloudFile(
                "video/calishealth/exercise-demos/renamed",
                "https://res.cloudinary.com/" + CLOUD + "/video/upload/v1795962827/calishealth/exercise-demos/renamed.mp4",
                8192L, "mp4", MediaFile.DEMO_VIDEO,
                LocalDateTime.of(2026, 12, 1, 10, 0), 12, "1795962827");
        Map<String, ExerciseVideoStorageService.CloudFile> files = Map.of(candidate.key(), candidate);
        ApiResponse candidatePage = searchResult(Map.of(
                "public_id", "calishealth/exercise-demos/renamed",
                "secure_url", candidate.url(),
                "bytes", 8192,
                "format", "mp4",
                "version", 1795962827,
                "created_at", "2026-12-01T10:00:00Z"));
        ApiResponse emptyPage = mock(ApiResponse.class);
        lenient().when(emptyPage.get("resources")).thenReturn(new ArrayList<>());
        lenient().when(emptyPage.get("next_cursor")).thenReturn(null);
        when(search.execute()).thenReturn(candidatePage, emptyPage, candidatePage, emptyPage);
        when(cloudinary.search()).thenReturn(search);

        assertThat(service.findFileByVersion(RENAMED_URL, 8192L, files)).contains(candidate);
        assertThat(service.findFileByVersion(RENAMED_URL, 8192L))
                .isPresent()
                .get()
                .satisfies(found -> {
                    assertThat(found.key()).isEqualTo(candidate.key());
                    assertThat(found.version()).isEqualTo(candidate.version());
                });
    }

    @Test
    @DisplayName("listCloudinaryFiles: unknown app folder suffix falls back to DEMO_VIDEO category")
    void categoryOfFolderFallsBackToDemoVideo() throws Exception {
        ApiResponse page = searchResult(Map.of(
                "public_id", "calishealth/unknown-folder/clip",
                "secure_url", "https://res.cloudinary.com/" + CLOUD + "/video/upload/v1/calishealth/unknown-folder/clip.mp4",
                "bytes", 128,
                "format", "mp4"));
        ApiResponse emptyPage = mock(ApiResponse.class);
        lenient().when(emptyPage.get("resources")).thenReturn(new ArrayList<>());
        lenient().when(emptyPage.get("next_cursor")).thenReturn(null);
        when(search.execute()).thenReturn(page, emptyPage);

        Map<String, ExerciseVideoStorageService.CloudFile> files = service.listCloudinaryFiles().orElseThrow();
        assertThat(files).containsKey("video/calishealth/unknown-folder/clip");
        assertThat(files.get("video/calishealth/unknown-folder/clip").category())
                .isEqualTo(MediaFile.DEMO_VIDEO);
    }

    @Test
    @DisplayName("store: duplicate content on Cloudinary is verified via api().resource and reused")
    void storeReusesVerifiedCloudinaryDuplicate() throws Exception {
        when(registry.checkUpload(anyString(), anyString(), anyLong(), anyString())).thenReturn(null);
        when(registry.settings()).thenReturn(settings());
        MediaFile existing = new MediaFile();
        existing.setId(31L);
        existing.setFileUrl(URL);
        when(registry.findSameContent(anyString(), eq(MediaFile.DEMO_VIDEO)))
                .thenReturn(Optional.of(existing));
        when(api.resource(eq("calishealth/exercise-demos/demo"), any(Map.class)))
                .thenReturn(mock(ApiResponse.class));
        when(registry.reuse(31L)).thenReturn(URL);

        String reused = service.store(video("demo.mp4"), "cm@calishealth.vn");

        assertThat(reused).isEqualTo(URL);
        verify(api).resource("calishealth/exercise-demos/demo", Map.of("resource_type", "video"));
    }

    @Test
    @DisplayName("store: unreachable duplicate asset is uploaded again")
    void storeReuploadsWhenCloudinaryAssetUnreachable() throws Exception {
        when(registry.checkUpload(anyString(), anyString(), anyLong(), anyString())).thenReturn(null);
        when(registry.settings()).thenReturn(settings());
        MediaFile existing = new MediaFile();
        existing.setId(31L);
        existing.setFileUrl(URL);
        when(registry.findSameContent(anyString(), eq(MediaFile.DEMO_VIDEO)))
                .thenReturn(Optional.of(existing));
        when(api.resource(anyString(), any(Map.class))).thenThrow(new IOException("not found"));
        when(uploader.uploadLarge(any(java.io.File.class), any(Map.class)))
                .thenReturn(Map.of("secure_url", URL, "bytes", 1234, "format", "mp4"));

        String uploaded = service.store(video("demo.mp4"), "cm@calishealth.vn");

        assertThat(uploaded).isEqualTo(URL);
        verify(uploader).uploadLarge(any(java.io.File.class), any(Map.class));
    }

    @Test
    @DisplayName("deleteFile: local directory whose deletion fails returns false")
    void deleteFileReturnsFalseOnLocalIoFailure() throws Exception {
        Path bundle = Files.createDirectories(videoDir.resolve("bundle"));
        Files.writeString(bundle.resolve("child.mp4"), "payload");

        assertThat(service.deleteFile(ExerciseVideoStorageService.VIDEO_PREFIX + "bundle")).isFalse();
    }

    @Test
    @DisplayName("listStoredFiles: unreadable media directory is skipped without throwing")
    void listStoredFilesSkipsUnreadableDirectory() throws Exception {
        Files.delete(videoDir);
        Files.createFile(videoDir);

        assertThat(service.listStoredFiles()).isEmpty();
    }
}
