package com.calishealth.config;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.BufferedReader;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.GZIPInputStream;

/**
 * Nap quy dao tham chieu (reference trajectory) cua 58 bai tap he thong tu file
 * seed khoi dong server.
 *
 * <p>VI SAO CO FILE SEED (khong dung migration SQL)
 * <ul>
 *   <li>Du lieu frame la toa do 3D cua 33 diem BlazePose cho ~10.000 frame ->
 *       ~12MB uncompressed, ~2.8MB gzip. Dong vao mot file SQL migration se
 *       lam file migration khong doc duoc va dua len Git se nang.</li>
 *   <li>Du lieu nay KHONG can "theo doi thu tu version" nhu schema — no la
 *       du lieu sinh ra tu video, co the nap lai bat cu luc nao.</li>
 * </ul>
 *
 * <p>File: {@code db/seed/reference-trajectories.json.gz}, sinh boi
 * {@code server/analysis-worker} sau khi quet video demo bang MediaPipe.
 *
 * <p>CO CHE IDEMPOTENT
 * <ul>
 *   <li>Chi nap bai nao CHUA co du lieu tham chieu -> chay lai nhieu lan
 *       khong ghi de du lieu moi (neu da re-quet bang worker).</li>
 *   <li>Bai khong ton tai trong `exercises` (vi du DB cu chua chay V98) ->
 *       bo qua, khong lam fail startup.</li>
 * </ul>
 */
@Component
@Order(0)
@ConditionalOnProperty(name = "app.demo-reference.seed.enabled", havingValue = "true", matchIfMissing = true)
public class DemoReferenceSeedLoader implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoReferenceSeedLoader.class);

    /** Duong dan file seed trong classpath. */
    private static final String SEED_RESOURCE = "db/seed/reference-trajectories.json.gz";

    /** So frame ghi trong mot lan `addBatch` (dong qua ram). */
    private static final int BATCH_SIZE = 500;

    private final DataSource dataSource;
    private final JsonMapper jsonMapper;

    public DemoReferenceSeedLoader(DataSource dataSource) {
        this.dataSource = dataSource;
        this.jsonMapper = JsonMapper.builder().build();
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!new ClassPathResource(SEED_RESOURCE).exists()) {
            log.info("Demo reference seed khong co trong classpath ({}) - bo qua", SEED_RESOURCE);
            return;
        }
        try {
            JsonNode root = readSeed();
            JsonNode exercises = root.get("exercises");
            JsonNode frames = root.get("frames");
            if (exercises == null || frames == null) {
                log.warn("Demo reference seed sai dinh dang (thieu 'exercises' hoac 'frames') - bo qua");
                return;
            }
            int seeded = seedExercises(exercises, frames);
            log.info("Demo reference seed: nap {} bai tap", seeded);
        } catch (Exception ex) {
            // Seed la du lieu phu -> khong duoc lam fail toan bo server.
            log.warn("Khong nap duoc demo reference seed: {}", ex.getMessage());
        }
    }

    /**
     * Doc file gzip va parse JSON.
     *
     * @return cay JSON goc
     * @throws Exception loi doc file
     */
    private JsonNode readSeed() throws Exception {
        try (InputStream raw = new ClassPathResource(SEED_RESOURCE).getInputStream();
             GZIPInputStream gz = new GZIPInputStream(raw);
             BufferedReader reader = new BufferedReader(
                     new InputStreamReader(gz, StandardCharsets.UTF_8))) {
            return jsonMapper.readTree(reader);
        }
    }

    /**
     * Nap reps + frames cho tung bai tap.
     *
     * @param exercises danh sach bai trong file seed
     * @param frames frames theo ma bai
     * @return so bai da nap
     * @throws Exception loi truy cap DB
     */
    private int seedExercises(JsonNode exercises, JsonNode frames) throws Exception {
        int seeded = 0;
        try (Connection connection = dataSource.getConnection()) {
            connection.setAutoCommit(false);
            try {
                for (JsonNode exercise : exercises) {
                    String code = exercise.path("code").asText(null);
                    if (code == null || code.isBlank()) {
                        continue;
                    }
                    Long exerciseId = findExerciseId(connection, code);
                    if (exerciseId == null) {
                        // Bai tap chua ton tai (DB cu chua chay V98) -> bo qua.
                        continue;
                    }
                    if (hasReferenceData(connection, exerciseId)) {
                        // Da co du lieu (worker da quet) -> giu nguyen.
                        continue;
                    }
                    writeReps(connection, exerciseId, exercise.path("reps"));
                    writeFrames(connection, exerciseId, frames.path(code));
                    updateExerciseFlags(connection, exerciseId, exercise.path("demoScore"));
                    connection.commit();
                    seeded++;
                }
            } catch (Exception ex) {
                connection.rollback();
                throw ex;
            }
        }
        return seeded;
    }

    /**
     * Tim id cua bai tap theo ma.
     *
     * @param connection ket noi DB
     * @param code ma bai tap
     * @return id hoac null
     * @throws Exception loi truy cap DB
     */
    private Long findExerciseId(Connection connection, String code) throws Exception {
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT id FROM exercises WHERE code = ?")) {
            statement.setString(1, code);
            try (var result = statement.executeQuery()) {
                return result.next() ? result.getLong(1) : null;
            }
        }
    }

    /**
     * Bat co {@code has_reference} + gan {@code demo_score} cho bai tap vua nap.
     *
     * <p>Co nho kiem tra {@code has_reference} de khong ghi de quyet dinh cua CM.
     *
     * @param connection ket noi DB
     * @param exerciseId id bai tap
     * @param demoScore diem chat luong demo (null -> bo qua)
     * @throws Exception loi truy cap DB
     */
    private void updateExerciseFlags(Connection connection, Long exerciseId, JsonNode demoScore) throws Exception {
        try (PreparedStatement statement = connection.prepareStatement(
                "UPDATE exercises SET has_reference = 1, demo_score = COALESCE(?, demo_score), "
                        + "demo_analyzed_at = NOW(6) WHERE id = ?")) {
            if (demoScore == null || demoScore.isNull()) {
                statement.setNull(1, java.sql.Types.DECIMAL);
            } else {
                statement.setBigDecimal(1, demoScore.decimalValue());
            }
            statement.setLong(2, exerciseId);
            statement.executeUpdate();
        }
    }

    /**
     * Bai tap da co du lieu tham chieu chua.
     *
     * @param connection ket noi DB
     * @param exerciseId id bai tap
     * @return true neu da co rep
     * @throws Exception loi truy cap DB
     */
    private boolean hasReferenceData(Connection connection, Long exerciseId) throws Exception {
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT COUNT(*) FROM exercise_reference_reps WHERE exercise_id = ?")) {
            statement.setLong(1, exerciseId);
            try (var result = statement.executeQuery()) {
                result.next();
                return result.getLong(1) > 0;
            }
        }
    }

    /**
     * Ghi cac rep (gom ca) cua mot bai tap.
     *
     * @param connection ket noi DB
     * @param exerciseId id bai tap
     * @param reps mang rep tu file seed
     * @throws Exception loi truy cap DB
     */
    private void writeReps(Connection connection, Long exerciseId, JsonNode reps) throws Exception {
        if (reps == null || !reps.isArray() || reps.isEmpty()) {
            return;
        }
        String sql = "INSERT INTO exercise_reference_reps "
                + "(exercise_id, rep_index, joint, top_angle, bottom_angle, avg_angle, start_ms, end_ms) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode rep : reps) {
                statement.setLong(1, exerciseId);
                statement.setInt(2, rep.path("repIndex").asInt());
                statement.setString(3, rep.path("joint").asText());
                statement.setBigDecimal(4, rep.path("topAngle").decimalValue());
                statement.setBigDecimal(5, rep.path("bottomAngle").decimalValue());
                statement.setBigDecimal(6, rep.path("avgAngle").decimalValue());
                statement.setInt(7, rep.path("startMs").asInt());
                statement.setInt(8, rep.path("endMs").asInt());
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    /**
     * Ghi cac frame tho cua mot bai tap.
     *
     * <p>Khoa frame trong file seed la {@code "repIndex,frameIndex"} ->
     * {@code landmarksJson}.
     *
     * @param connection ket noi DB
     * @param exerciseId id bai tap
     * @param frames cac frame cua bai (object "repIndex,frameIndex" -> json)
     * @throws Exception loi truy cap DB
     */
    private void writeFrames(Connection connection, Long exerciseId, JsonNode frames) throws Exception {
        if (frames == null || !frames.isObject() || frames.isEmpty()) {
            return;
        }
        String sql = "INSERT INTO exercise_reference_frames "
                + "(exercise_id, rep_index, frame_index, landmarks_json) VALUES (?, ?, ?, ?)";
        List<int[]> keys = new ArrayList<>();
        List<String> payloads = new ArrayList<>();
        frames.properties().forEach(entry -> {
            String[] parts = entry.getKey().split(",");
            if (parts.length != 2) {
                return;
            }
            keys.add(new int[]{Integer.parseInt(parts[0]), Integer.parseInt(parts[1])});
            payloads.add(entry.getValue().toString());
        });

        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            int pending = 0;
            for (int i = 0; i < keys.size(); i++) {
                statement.setLong(1, exerciseId);
                statement.setInt(2, keys.get(i)[0]);
                statement.setInt(3, keys.get(i)[1]);
                statement.setString(4, payloads.get(i));
                statement.addBatch();
                pending++;
                if (pending >= BATCH_SIZE) {
                    statement.executeBatch();
                    pending = 0;
                }
            }
            if (pending > 0) {
                statement.executeBatch();
            }
        }
    }
}
