package com.calishealth.service;

import com.cloudinary.Api;
import com.cloudinary.Cloudinary;
import com.cloudinary.api.ApiResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Extra branch coverage for {@link CloudinarySetupService}. */
class CloudinarySetupServiceBranchCoverageTest {

    private Api api;
    private Cloudinary cloudinary;
    private CloudinaryFolderService folders;
    private CloudinarySetupService service;

    @BeforeEach
    void setUp() {
        api = mock(Api.class);
        cloudinary = mock(Cloudinary.class);
        lenient().when(cloudinary.api()).thenReturn(api);
        folders = new CloudinaryFolderService("calishealth");
        service = new CloudinarySetupService("u9vojlr2", folders, cloudinary);
    }

    private static ApiResponse apiResponse(Map<String, Object> values) {
        ApiResponse response = mock(ApiResponse.class);
        lenient().doAnswer(inv -> values.get(inv.getArgument(0))).when(response).get(anyString());
        return response;
    }

    private static Map<String, Object> folder(String path) {
        Map<String, Object> map = new HashMap<>();
        map.put("path", path);
        return map;
    }

    private static Map<String, Object> resource(Object publicId, Object bytes) {
        Map<String, Object> map = new HashMap<>();
        map.put("public_id", publicId);
        map.put("bytes", bytes);
        return map;
    }

    /** Writes a Snapshot into the private cache field, so the cache branches can be reached. */
    private void cacheSnapshot(LocalDateTime readAt, boolean readOk) throws Exception {
        Field field = CloudinarySetupService.class.getDeclaredField("cached");
        field.setAccessible(true);
        Class<?> snapshotType = field.getType();
        Constructor<?> constructor = snapshotType.getDeclaredConstructors()[0];
        constructor.setAccessible(true);
        Object snapshot = constructor.newInstance(new LinkedHashSet<>(Set.of("calishealth/cached")),
                Map.of("calishealth/cached", 3), Map.of("calishealth/cached", 30L), readAt, readOk);
        field.set(service, snapshot);
    }

    @Test
    @DisplayName("constructor: cloud name null -> enabled false")
    void constructorAcceptsNullCloudName() {
        CloudinarySetupService off = new CloudinarySetupService(null, folders, cloudinary);

        assertThat(off.enabled()).isFalse();
    }

    @Test
    @DisplayName("cache: con trong thoi han -> khong goi lai API")
    void cachedSnapshotIsReusedWithinTtl() throws Exception {
        cacheSnapshot(LocalDateTime.now(), true);

        assertThat(service.folderExists("calishealth/cached")).isTrue();
        assertThat(service.fileCount("calishealth/cached")).isEqualTo(3);
        assertThat(service.folderBytes("calishealth/cached")).isEqualTo(30L);
        org.mockito.Mockito.verifyNoInteractions(api);
    }

    @Test
    @DisplayName("cache: het han -> doc lai tu API")
    void expiredSnapshotIsReadAgain() throws Exception {
        cacheSnapshot(LocalDateTime.now().minusMinutes(11), true);
        ApiResponse subFolders = apiResponse(Map.of("folders", List.of()));
        ApiResponse resources = apiResponse(Map.of("resources", List.of()));
        when(api.subFolders(anyString(), any(Map.class))).thenReturn(subFolders);
        when(api.resources(any(Map.class))).thenReturn(resources);

        assertThat(service.folderExists("calishealth/cached")).isFalse();
        org.mockito.Mockito.verify(api).subFolders(anyString(), any(Map.class));
    }

    @Test
    @DisplayName("cache: snapshot cu khong co thoi diem doc -> doc lai")
    void snapshotWithoutReadTimeIsReadAgain() throws Exception {
        cacheSnapshot(null, false);
        ApiResponse subFolders = apiResponse(Map.of("folders", List.of()));
        ApiResponse resources = apiResponse(Map.of("resources", List.of()));
        when(api.subFolders(anyString(), any(Map.class))).thenReturn(subFolders);
        when(api.resources(any(Map.class))).thenReturn(resources);

        service.folderExists("calishealth/cached");

        org.mockito.Mockito.verify(api).subFolders(anyString(), any(Map.class));
    }

    @Test
    @DisplayName("cache: doc lai that bai nhung co snapshot cu -> dung snapshot cu")
    void failedReadFallsBackToPreviousSnapshot() throws Exception {
        cacheSnapshot(LocalDateTime.now().minusMinutes(11), true);
        when(api.subFolders(anyString(), any(Map.class))).thenThrow(new RuntimeException("rate limited"));

        assertThat(service.folderExists("calishealth/cached")).isTrue();
    }

    @Test
    @DisplayName("folder tree: phan hoi khong co danh sach folder -> khong lam gi")
    void folderTreeIgnoresNonListResponse() throws Exception {
        ApiResponse subFolders = apiResponse(Map.of("folders", "nope"));
        ApiResponse resources = apiResponse(Map.of("resources", List.of()));
        when(api.subFolders(anyString(), any(Map.class))).thenReturn(subFolders);
        when(api.resources(any(Map.class))).thenReturn(resources);

        assertThat(service.targetFolders()).hasSize(6);
        assertThat(service.folderExists("calishealth/exercise-demos")).isFalse();
    }

    @Test
    @DisplayName("folder tree: bo qua item khong phai map, path null hoac rong")
    void folderTreeSkipsInvalidEntries() throws Exception {
        Map<String, Object> nullPath = new HashMap<>();
        nullPath.put("path", null);
        ApiResponse empty = apiResponse(Map.of("folders", List.of()));
        ApiResponse root = apiResponse(Map.of("folders", List.of("not a map", nullPath, folder("  "),
                folder("calishealth/exercise-demos"))));
        when(api.subFolders(anyString(), any(Map.class))).thenAnswer(inv -> {
            String parent = inv.getArgument(0, String.class);
            if (!"calishealth".equals(parent)) return empty;
            return root;
        });
        ApiResponse resources = apiResponse(Map.of("resources", List.of()));
        when(api.resources(any(Map.class))).thenReturn(resources);

        assertThat(service.folderExists("calishealth/exercise-demos")).isTrue();
        // The folder outside the app root is listed but not walked into.
        org.mockito.Mockito.verify(api, org.mockito.Mockito.never())
                .subFolders(org.mockito.ArgumentMatchers.eq("other/folder"), any(Map.class));
    }

    @Test
    @DisplayName("folder tree: folder ngoai goc app khong bi de quy")
    void folderTreeDoesNotRecurseOutsideRoot() throws Exception {
        ApiResponse empty = apiResponse(Map.of("folders", List.of()));
        ApiResponse root = apiResponse(Map.of("folders", List.of(folder("other/folder"))));
        when(api.subFolders(anyString(), any(Map.class))).thenAnswer(inv -> {
            String parent = inv.getArgument(0, String.class);
            if (!"calishealth".equals(parent)) return empty;
            return root;
        });
        ApiResponse resources = apiResponse(Map.of("resources", List.of()));
        when(api.resources(any(Map.class))).thenReturn(resources);

        service.folderExists("calishealth/exercise-demos");

        org.mockito.Mockito.verify(api, org.mockito.Mockito.never())
                .subFolders(org.mockito.ArgumentMatchers.eq("other/folder"), any(Map.class));
    }

    @Test
    @DisplayName("files: phan hoi khong co danh sach resource -> khong dem")
    void filesIgnoreNonListResponse() throws Exception {
        ApiResponse subFolders = apiResponse(Map.of("folders", List.of()));
        ApiResponse resources = apiResponse(Map.of("resources", "nope"));
        when(api.subFolders(anyString(), any(Map.class))).thenReturn(subFolders);
        when(api.resources(any(Map.class))).thenReturn(resources);

        assertThat(service.fileCount("calishealth/exercise-demos")).isZero();
    }

    @Test
    @DisplayName("files: bo qua item khong phai map, public_id null, bytes khong phai so")
    void filesSkipInvalidEntries() throws Exception {
        ApiResponse empty = apiResponse(Map.of("folders", List.of()));
        ApiResponse root = apiResponse(Map.of("folders", List.of(folder("calishealth/exercise-demos"))));
        when(api.subFolders(anyString(), any(Map.class))).thenAnswer(inv -> {
            String parent = inv.getArgument(0, String.class);
            return "calishealth".equals(parent) ? root : empty;
        });
        ApiResponse resources = apiResponse(Map.of("resources", List.of(
                "not a map", resource(null, 10), resource("calishealth/exercise-demos/a.mp4", "big"))));
        when(api.resources(any(Map.class))).thenReturn(resources);

        // The file with a null public id has no folder, the one with a text size counts as 0 bytes.
        assertThat(service.fileCount("calishealth/exercise-demos")).isEqualTo(2);
        assertThat(service.folderBytes("calishealth/exercise-demos")).isZero();
    }

    @Test
    @DisplayName("files: public_id khong co folder -> khong thuoc folder nao")
    void filesWithoutFolderAreIgnored() throws Exception {
        ApiResponse subFolders = apiResponse(Map.of("folders", List.of()));
        ApiResponse resources = apiResponse(Map.of("resources", List.of(
                resource("file.mp4", 10), resource("/leading/slash.mp4", 5))));
        when(api.subFolders(anyString(), any(Map.class))).thenReturn(subFolders);
        when(api.resources(any(Map.class))).thenReturn(resources);

        assertThat(service.fileCount("calishealth/exercise-demos")).isZero();
    }

    @Test
    @DisplayName("files: folder cha cua file duoc cong don khi nam trong cay")
    void filesCountEveryParentFolder() throws Exception {
        ApiResponse empty = apiResponse(Map.of("folders", List.of()));
        ApiResponse root = apiResponse(Map.of("folders", List.of(folder("calishealth/member-exercises"),
                folder("calishealth/member-exercises/exercise-demos"))));
        when(api.subFolders(anyString(), any(Map.class))).thenAnswer(inv -> {
            String parent = inv.getArgument(0, String.class);
            if (!"calishealth".equals(parent)) return empty;
            return root;
        });
        ApiResponse resources = apiResponse(Map.of("resources", List.of(
                resource("calishealth/member-exercises/exercise-demos/a.mp4", 7))));
        when(api.resources(any(Map.class))).thenReturn(resources);

        assertThat(service.fileCount("calishealth/member-exercises")).isEqualTo(2);
        assertThat(service.fileCount("calishealth/member-exercises/exercise-demos")).isEqualTo(2);
        assertThat(service.folderBytes("calishealth/member-exercises/exercise-demos")).isEqualTo(14L);
    }
}
