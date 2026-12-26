package com.calishealth.controllers;

import com.calishealth.dtos.AuthDtos;
import com.calishealth.models.Exercise;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberFavorite;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.User;
import com.calishealth.models.UserRole;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.MemberFavoriteRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WorkoutRepository;
import com.calishealth.security.JwtService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiem chung HTTP /api/auth va /api/v1/library/favorites tu dau den cuoi
 * voi JWT that, MySQL that va kiem tra hop dong truong cua FavoriteItemResponseDTO (5a0a728).
 */
@SpringBootTest
@AutoConfigureMockMvc
class FavoriteAndAuthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private MemberProfileRepository profiles;

    @Autowired
    private FitnessLevelRepository fitnessLevels;

    @Autowired
    private ExerciseRepository exercises;

    @Autowired
    private WorkoutRepository workouts;

    @Autowired
    private MemberFavoriteRepository favorites;

    @Autowired
    private JwtService jwt;

    @Autowired
    private PasswordEncoder encoder;

    @Autowired
    private JdbcTemplate jdbc;

    private final com.fasterxml.jackson.databind.ObjectMapper objectMapper =
            new com.fasterxml.jackson.databind.ObjectMapper();

    private User member;
    private Exercise systemExercise;
    private WorkoutEntry systemWorkout;
    private String token;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);

        member = new User();
        member.setEmail("it-fav-" + suffix + "@calishealth.test");
        member.setPassword(encoder.encode("StrongPass@123"));
        member.setFullName("Favorite Integration Member");
        member.setRole(UserRole.MEMBER);
        member.setEnabled(true);
        member = users.save(member);

        FitnessLevel intermediate = fitnessLevels.findByNameIgnoreCase("Intermediate").orElseThrow();
        MemberProfile profile = new MemberProfile();
        profile.setUser(member);
        profile.setFitnessLevel(intermediate);
        profiles.save(profile);

        systemExercise = new Exercise();
        systemExercise.setCode("IT_FAV_" + suffix.toUpperCase());
        systemExercise.setName("Integration Favorite Handstand Prep");
        systemExercise.setType("SKILL");
        systemExercise.setCategory("HOLD");
        systemExercise.setDifficultyLevel("Intermediate");
        systemExercise.setLevel("Intermediate");
        systemExercise.setSource("SYSTEM");
        systemExercise.setActive(true);
        systemExercise.setDefaultSets(3);
        systemExercise.setDefaultDuration(30);
        systemExercise.setUpdatedAt(LocalDateTime.now());
        systemExercise = exercises.save(systemExercise);

        systemWorkout = new WorkoutEntry();
        systemWorkout.setName("Integration Favorite System Workout");
        systemWorkout.setCode("IT_FAV_W_" + suffix.toUpperCase());
        systemWorkout.setType("HEALTH");
        systemWorkout.setLevel("Beginner");
        systemWorkout.setSource("SYSTEM");
        systemWorkout.setTemplateStatus("PUBLISHED");
        systemWorkout.setEstimatedDuration(15);
        systemWorkout.setTotalSets(6);
        systemWorkout = workouts.save(systemWorkout);

        token = jwt.generate(member.getEmail());
    }

    @AfterEach
    void tearDown() {
        favorites.deleteAll(favorites.findAllByMemberId(member.getId()));
        jdbc.update("DELETE FROM workout_entries WHERE id = ?", systemWorkout.getId());
        jdbc.update("DELETE FROM exercises WHERE id = ?", systemExercise.getId());
        profiles.findByUserId(member.getId()).ifPresent(profiles::delete);
        jdbc.update("DELETE FROM user_activity_logs WHERE user_id = ?", member.getId());
        users.delete(member);
    }

    private String bearer() {
        return "Bearer " + token;
    }

    @Test
    @DisplayName("POST /api/auth/login tra JWT hop le va /api/auth/me tra dung email, role")
    void loginThenMeReturnsRealJwtIdentity() throws Exception {
        String loginBody = objectMapper.writeValueAsString(
                new AuthDtos.LoginRequest(member.getEmail(), "StrongPass@123"));
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType("application/json")
                        .content(loginBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(member.getEmail()))
                .andExpect(jsonPath("$.role").value("MEMBER"))
                .andExpect(jsonPath("$.token").isString())
                .andReturn();

        String issuedToken = objectMapper.readTree(loginResult.getResponse().getContentAsString())
                .get("token").asText();
        assertThat(jwt.extractEmail(issuedToken)).isEqualTo(member.getEmail());

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + issuedToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(member.getEmail()))
                .andExpect(jsonPath("$.role").value("MEMBER"));
    }

    @Test
    @DisplayName("Guest khong truy cap duoc /api/v1/library/favorites (401)")
    void guestCannotReadFavorites() throws Exception {
        mockMvc.perform(get("/api/v1/library/favorites"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Toggle system exercise + system workout: CRUD va day du truong cua FavoriteItemResponseDTO")
    void toggleAndListFavoritesExposeCompleteDtoFields() throws Exception {
        mockMvc.perform(post("/api/v1/library/favorites/SYSTEM_EXERCISE/{id}/toggle", systemExercise.getId())
                        .header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itemType").value("SYSTEM_EXERCISE"))
                .andExpect(jsonPath("$.itemId").value(systemExercise.getId()))
                .andExpect(jsonPath("$.favorite").value(true))
                .andExpect(jsonPath("$.count").value(1));

        mockMvc.perform(post("/api/v1/library/favorites/SYSTEM_WORKOUT/{id}/toggle", systemWorkout.getId())
                        .header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itemType").value("SYSTEM_WORKOUT"))
                .andExpect(jsonPath("$.itemId").value(systemWorkout.getId()))
                .andExpect(jsonPath("$.favorite").value(true))
                .andExpect(jsonPath("$.count").value(1));

        MvcResult listResult = mockMvc.perform(get("/api/v1/library/favorites")
                        .header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[?(@.itemType == 'SYSTEM_EXERCISE')].title",
                        org.hamcrest.Matchers.hasItem(systemExercise.getName())))
                .andExpect(jsonPath("$[?(@.itemType == 'SYSTEM_EXERCISE')].level",
                        org.hamcrest.Matchers.hasItem("Intermediate")))
                .andExpect(jsonPath("$[?(@.itemType == 'SYSTEM_EXERCISE')].source",
                        org.hamcrest.Matchers.hasItem("SYSTEM")))
                .andExpect(jsonPath("$[?(@.itemType == 'SYSTEM_EXERCISE')].category",
                        org.hamcrest.Matchers.hasItem("HOLD")))
                .andExpect(jsonPath("$[?(@.itemType == 'SYSTEM_EXERCISE')].code",
                        org.hamcrest.Matchers.hasItem(systemExercise.getCode())))
                .andExpect(jsonPath("$[?(@.itemType == 'SYSTEM_EXERCISE')].defaultSets",
                        org.hamcrest.Matchers.hasItem(3)))
                .andExpect(jsonPath("$[?(@.itemType == 'SYSTEM_EXERCISE')].defaultDuration",
                        org.hamcrest.Matchers.hasItem(30)))
                .andExpect(jsonPath("$[?(@.itemType == 'SYSTEM_EXERCISE')].levelLocked",
                        org.hamcrest.Matchers.hasItem(false)))
                .andExpect(jsonPath("$[?(@.itemType == 'SYSTEM_WORKOUT')].totalItems",
                        org.hamcrest.Matchers.hasItem(0)))
                .andExpect(jsonPath("$[?(@.itemType == 'SYSTEM_WORKOUT')].estimatedDuration",
                        org.hamcrest.Matchers.hasItem(15)))
                .andExpect(jsonPath("$[?(@.itemType == 'SYSTEM_WORKOUT')].levelLocked",
                        org.hamcrest.Matchers.hasItem(false)))
                .andReturn();

        var rows = objectMapper.readTree(listResult.getResponse().getContentAsString());
        for (var row : rows) {
            assertThat(row.has("id")).isTrue();
            assertThat(row.has("itemType")).isTrue();
            assertThat(row.has("itemId")).isTrue();
            assertThat(row.has("title")).isTrue();
            assertThat(row.has("level")).isTrue();
            assertThat(row.has("authorName")).isTrue();
            assertThat(row.has("source")).isTrue();
            assertThat(row.has("meta")).isTrue();
            assertThat(row.has("totalItems")).isTrue();
            assertThat(row.has("estimatedDuration")).isTrue();
            assertThat(row.has("code")).isTrue();
            assertThat(row.has("category")).isTrue();
            assertThat(row.has("defaultSets")).isTrue();
            assertThat(row.has("defaultReps")).isTrue();
            assertThat(row.has("defaultDuration")).isTrue();
            assertThat(row.has("createdAt")).isTrue();
            assertThat(row.has("locked")).isTrue();
            assertThat(row.has("levelLocked")).isTrue();
        }

        mockMvc.perform(post("/api/v1/library/favorites/SYSTEM_EXERCISE/{id}/toggle", systemExercise.getId())
                        .header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.favorite").value(false))
                .andExpect(jsonPath("$.count").value(0));

        mockMvc.perform(get("/api/v1/library/favorites").header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        assertThat(favorites.findAllByMemberId(member.getId()))
                .extracting(MemberFavorite::getItemType)
                .containsExactly(MemberFavorite.ItemType.SYSTEM_WORKOUT);
    }

    @Test
    @DisplayName("Cannot toggle another member's custom content as SYSTEM (404)")
    void invalidItemTypeMappingReturnsNotFound() throws Exception {
        mockMvc.perform(post("/api/v1/library/favorites/MEMBER_EXERCISE/{id}/toggle", systemExercise.getId())
                        .header("Authorization", bearer()))
                .andExpect(status().isNotFound());

        assertThat(favorites.findAllByMemberId(member.getId())).isEmpty();
    }
}
