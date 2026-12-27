package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.ProfileDtos;
import com.calishealth.dtos.ProfileDtos.ChangeOwnPasswordRequest;
import com.calishealth.dtos.ProfileDtos.MemberSummary;
import com.calishealth.dtos.ProfileDtos.ProfileResponse;
import com.calishealth.dtos.ProfileDtos.SecurityInfo;
import com.calishealth.dtos.ProfileDtos.UpdateProfileRequest;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.User;
import com.calishealth.models.UserRole;
import com.calishealth.repository.AssessmentAnswerRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.UserActivityRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.service.survey.SurveyJson;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

/**
 * Backs the Profile Information screen of every role.
 * <p>
 * The account facts (name, phone, avatar, role, security) live on {@code users}. The personal
 * details (gender, date of birth, bio) live on {@code member_profiles}, which is the single owner
 * of those columns since V81: the onboarding survey, the dashboard and the admin screens all read
 * them from there, so there is no second copy to keep in step.
 * <p>
 * Every account owns exactly one {@code member_profiles} row (the staff accounts too, so the shared
 * screen can store their gender, birthday and bio); the fitness columns of that row stay empty for
 * staff accounts.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ProfileService {
    private final UserRepository users;
    private final MemberProfileRepository memberProfiles;
    private final FitnessLevelRepository fitnessLevels;
    private final AssessmentAnswerRepository answers;
    private final ProfileAvatarStorageService avatars;
    private final MediaRegistryService registry;
    private final PasswordEncoder encoder;
    private final UserActivityRepository activity;
    private final MemberFitnessLevelService fitnessLevelsService;
    private final MemberPlanBuilderService planBuilder;
    private final MemberPlanSettingsService planSettings;

    private static final String AGE_QUESTION = "AGE";

    /** Same fallback {@code member_profiles.days_per_week} declares as its column default. */
    private static final int DEFAULT_DAYS_PER_WEEK = 0;

    /** Fixed levels of the onboarding question TRAINING_MINUTES_PER_SESSION. */
    private static final java.util.Set<Integer> ALLOWED_MINUTES_PER_SESSION =
            java.util.Set.of(15, 30, 45, 60);

    private static ResponseStatusException err(HttpStatus status, String message) {
        return new ResponseStatusException(status, message);
    }

    private User require(String email) {
        return users.findByEmail(email.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> err(HttpStatus.UNAUTHORIZED, "Not logged in"));
    }

    @Transactional(readOnly = true)
    public ProfileResponse get(String email) {
        return build(require(email));
    }

    @Transactional
    public ProfileResponse update(String email, UpdateProfileRequest r) {
        User u = require(email);

        if (r.fullName() != null) {
            String fullName = r.fullName().trim();
            if (fullName.isEmpty()) throw err(HttpStatus.BAD_REQUEST, "Please enter your full name");
            u.setFullName(fullName);
        }
        if (r.phone() != null) u.setPhone(blankToNull(r.phone()));
        users.save(u);

        // The personal details live on the profile row, which every account owns.
        syncProfile(u, r);
        return build(u);
    }

    @Transactional
    public ProfileResponse updateAvatar(String email, MultipartFile file) {
        User u = require(email);
        String previous = u.getAvatarUrl();
        String url = avatars.store(file);
        u.setAvatarUrl(url);
        users.save(u);
        // The photo is written to the registry too, so it counts toward the storage of the system.
        registry.registerAvatar(url, file.getOriginalFilename(), avatars.sizeOf(url), u);
        // Only remove our own uploads; a legacy external URL is left alone.
        avatars.delete(previous);
        registry.purgeAvatar(previous);
        return build(u);
    }

    @Transactional
    public ProfileResponse removeAvatar(String email) {
        User u = require(email);
        avatars.delete(u.getAvatarUrl());
        registry.purgeAvatar(u.getAvatarUrl());
        u.setAvatarUrl(null);
        users.save(u);
        return build(u);
    }

    /**
     * Change password from the profile screen. Like the auth endpoint, replacing the password clears
     * the "must change on next sign-in" flag and stamps {@code password_changed_at}.
     */
    @Transactional
    public ProfileResponse changePassword(String email, ChangeOwnPasswordRequest r) {
        User u = require(email);
        if (!encoder.matches(r.currentPassword(), u.getPassword()))
            throw err(HttpStatus.BAD_REQUEST, "Your current password is incorrect");
        if (encoder.matches(r.newPassword(), u.getPassword()))
            throw err(HttpStatus.BAD_REQUEST, "The new password must be different from the current one");
        u.setPassword(encoder.encode(r.newPassword()));
        u.setMustChangePassword(false);
        u.setPasswordChangedAt(LocalDateTime.now());
        users.save(u);
        activity.logEvent(u.getId(), "ACCOUNT", "Password changed from the profile screen", "SUCCESS");
        return build(u);
    }

    // ---------------------------------------------------------------------------------
    // Assembly
    // ---------------------------------------------------------------------------------

    private ProfileResponse build(User u) {
        MemberProfile memberProfile = memberProfiles.findByUser_Id(u.getId()).orElse(null);
        Integer age = surveyAge(u, memberProfile);
        ProfileResponse base = ProfileResponse.of(u, securityOf(u), memberSummary(u), memberProfile, age);
        // The profile row stores the gender already normalised; "Prefer not to say" is the fallback
        // for legacy free text.
        String gender = memberProfile == null ? null : normaliseGender(memberProfile.getGender());
        List<String> levels = fitnessLevels.findAll(
                        Sort.by(Sort.Order.asc("scoreMin"), Sort.Order.asc("id")))
                .stream()
                .filter(level -> "ACTIVE".equalsIgnoreCase(level.getStatus()))
                .map(FitnessLevel::getName)
                .toList();
        return new ProfileResponse(
                base.id(), base.userCode(), base.fullName(), base.username(), base.email(), base.phone(),
                gender, base.dateOfBirth(), base.age(), base.bio(), base.avatarUrl(), base.role(),
                base.roleLabel(), base.emailVerified(), base.active(), base.memberSince(), base.security(),
                base.member(), base.genderOptions(), levels, EquipmentCodes.ALL);
    }

    /**
     * The age the member typed in the onboarding survey (question {@value #AGE_QUESTION}). It is read as
     * answered, never derived from {@code date_of_birth}, because the survey only knows the age and the
     * profile screen must show the same number the member entered. Falls back to the date of birth only
     * when the survey was never completed (a staff account, or a member who skipped it).
     */
    private Integer surveyAge(User u, MemberProfile profile) {
        for (String json : answers.findLatestAnswerValues(u.getId(), AGE_QUESTION)) {
            Integer age = asAge(json);
            if (age != null) return age;
        }
        return ProfileResponse.ageFrom(profile == null ? null : profile.getDateOfBirth());
    }

    /** Answer JSON is a bare number for a NUMBER question; 1..120 keeps obviously broken data out. */
    private static Integer asAge(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            int age = SurveyJson.parse(json).asInt(-1);
            return age >= 1 && age <= 120 ? age : null;
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    /**
     * A staff account created by an admin starts on the shared temporary password and must replace it
     * on first sign-in, so the screen flags it as temporary until that happens.
     */
    private static SecurityInfo securityOf(User u) {
        boolean temporary = u.isMustChangePassword();
        return new SecurityInfo(u.getPasswordChangedAt(), temporary, temporary);
    }

    private MemberSummary memberSummary(User u) {
        if (u.getRole() != UserRole.MEMBER) return null;
        MemberProfile profile = memberProfiles.findByUser_Id(u.getId()).orElse(null);
        if (profile == null) {
            return new MemberSummary(null, null, null, null, null, 0, 0, DEFAULT_DAYS_PER_WEEK,
                    List.of(), DEFAULT_DAYS_PER_WEEK, false, null, List.of(), 0);
        }
        MemberSummary base = MemberSummary.of(profile);
        Integer rank = null;
        try {
            rank = levelRank(profile);
        } catch (Exception e) {
            // Fitness level may not exist or be properly configured
            rank = null;
        }
        // Ke hoach tap dang hieu luc: so buoi/tuan ap dung cho lich + trang thai
        // cho thay doi (chi doi so buoi/tuan giua tuan -> cho sang tuan sau).
        int effective = planSettings.effectiveDaysPerWeek(profile.getId());
        boolean pending = planSettings.hasPendingChange(profile.getId());
        java.time.LocalDate effectiveFrom = planSettings.effectiveFrom(profile.getId());
        return new MemberSummary(base.levelName(), rank, base.goal(), base.heightCm(),
                base.weightKg(), base.streakDays(), base.longestStreak(), base.daysPerWeek(),
                base.availableEquipment(), effective, pending, effectiveFrom,
                base.effectiveEquipment(), base.minutesPerSession());
    }

    /** 1-based position of the member's level in the ordered ladder; null when it has no level yet. */
    private Integer levelRank(MemberProfile profile) {
        if (profile == null) return null;
        FitnessLevel level = profile.getFitnessLevel();
        if (level == null) return null;
        List<String> names = fitnessLevels
                .findAll(Sort.by(Sort.Order.asc("scoreMin"), Sort.Order.asc("id")))
                .stream()
                .map(FitnessLevel::getName)
                .toList();
        int index = names.indexOf(level.getName());
        return index < 0 ? null : index + 1;
    }

    /**
     * Writes the editable personal details onto the profile row of the account.
     * <p>
     * The row is created when it does not exist yet: every account owns one, so the shared screen can
     * store a gender, a birthday and a bio for staff accounts too. The fitness columns are only
     * meaningful for a MEMBER, so they are written for that role only.
     */
    private void syncProfile(User u, UpdateProfileRequest r) {
        boolean equipmentChanged = false;
        boolean criteriaChanged = false;
        MemberProfile profile = memberProfiles.findByUser_Id(u.getId()).orElseGet(() -> {
            MemberProfile created = new MemberProfile();
            created.setUser(u);
            return created;
        });
        if (r.gender() != null) profile.setGender(normaliseGender(r.gender()));
        if (Boolean.TRUE.equals(r.clearDateOfBirth())) profile.setDateOfBirth(null);
        else if (r.dateOfBirth() != null) profile.setDateOfBirth(validateDateOfBirth(r.dateOfBirth()));
        if (r.bio() != null) profile.setBio(blankToNull(r.bio()));
        if (u.getRole() == UserRole.MEMBER) {
            if (r.fitnessLevel() != null) {
                // "Unknown" là trạng thái mặc định khi chưa có trình độ, không phải level
                // để tự chọn: member muốn có trình độ thì phải làm bài kiểm tra.
                if (r.fitnessLevel().trim().equalsIgnoreCase("Unknown")) {
                    throw err(HttpStatus.BAD_REQUEST, "You cannot set your fitness level to Unknown; take the level test instead");
                }
                FitnessLevel level = fitnessLevels.findByNameIgnoreCase(r.fitnessLevel().trim())
                        .filter(item -> "ACTIVE".equalsIgnoreCase(item.getStatus()))
                        .orElseThrow(() -> err(HttpStatus.BAD_REQUEST, "Choose a valid active fitness level"));
                if (profile.getFitnessLevel() == null || !level.getName().equalsIgnoreCase(profile.getFitnessLevel().getName())) {
                    criteriaChanged = true;
                }
                fitnessLevelsService.changeLevel(profile, level);
            }
            // The onboarding answer is only the starting value; once saved here it wins.
            if (r.daysPerWeek() != null && !r.daysPerWeek().equals(profile.getDaysPerWeek())) {
                criteriaChanged = true;
            }
            if (r.daysPerWeek() != null) profile.setDaysPerWeek(r.daysPerWeek());
            if (r.minutesPerSession() != null) {
                if (ALLOWED_MINUTES_PER_SESSION.contains(r.minutesPerSession())) {
                    if (!Integer.valueOf(r.minutesPerSession()).equals(profile.getMinutesPerSession())) {
                        criteriaChanged = true;
                    }
                    profile.setMinutesPerSession(r.minutesPerSession());
                } else {
                    throw err(HttpStatus.BAD_REQUEST,
                            "Minutes per session must be one of 15, 30, 45 or 60");
                }
            }
            if (r.goal() != null && !r.goal().isBlank()) {
                String newGoal = r.goal().trim().toUpperCase(Locale.ROOT);
                if (!newGoal.equals(profile.getGoals())) criteriaChanged = true;
                profile.setGoals(newGoal);
            }
            // Dụng cụ sẵn có: null = giữ nguyên, danh sách rỗng = bỏ hết.
            if (r.availableEquipment() != null) {
                List<String> oldEquipment = EquipmentCodes.parse(profile.getAvailableEquipment());
                List<String> newEquipment = EquipmentCodes.sanitise(r.availableEquipment());
                equipmentChanged = !oldEquipment.equals(newEquipment);
                if (equipmentChanged) criteriaChanged = true;
                profile.setAvailableEquipment(EquipmentCodes.toJson(newEquipment));
            }
            // Thời gian luyện tập mỗi buổi: cùng bộ mức cố định với khảo sát và
            // nhịp tuần (15 / 30 / 45 / 60 phút, 60 = "60 phút trở lên").
            if (r.minutesPerSession() != null) {
                if (!WeeklyRhythmRuleService.ESTIMATED_MINUTES.contains(r.minutesPerSession())) {
                    throw err(HttpStatus.BAD_REQUEST,
                            "Training time must be one of " + WeeklyRhythmRuleService.ESTIMATED_MINUTES + " minutes");
                }
                profile.setMinutesPerSession(r.minutesPerSession());
            }
        }
        memberProfiles.save(profile);
        // Đổi số buổi/tuần: chỉ áp dụng ngay khi hôm nay là thứ 2 (tuan mới bắt đầu).
        // Nếu giữa tuần thì thay đổi chờ tuần sau, tuần này giữ theo kế hoạch cũ.
        if (u.getRole() == UserRole.MEMBER && r.daysPerWeek() != null) {
            planSettings.changeDaysPerWeek(profile, r.daysPerWeek());
        }
        // Member điền đủ level + số buổi/tuần + mục tiêu ở hồ sơ thì có kế hoạch tập
        // ngay, không cần làm khảo sát: dựng lịch tuần theo đúng tiêu chí chọn template
        // mà đường khảo sát dùng (level + số buổi/tuần + mục tiêu).
        //
        // Mục đích / level / dụng cụ / số phút áp dụng NGAY nên luôn dựng lại kế
        // hoạch, kể cả khi số buổi/tuần đang chờ tuần sau: `buildFromProfile` dùng
        // số buổi ĐANG áp dụng (`effectiveDaysPerWeek`) nên tuần này vẫn giữ đúng
        // số buổi cũ, chỉ đổi nội dung bài theo cấu hình mới.
        if (u.getRole() == UserRole.MEMBER) {
            try {
                if (criteriaChanged || equipmentChanged) {
                    planBuilder.buildFromProfile(u.getEmail(), true);
                }
            } catch (RuntimeException exception) {
                // Không có template phù hợp / lỗi dữ liệu -> member vẫn dùng được hệ
                // thống, chỉ là chưa có lịch tự động. Không chặn việc lưu hồ sơ.
                log.warn("Could not build the training plan for member {}: {}", u.getId(), exception.getMessage());
            }
        }
    }

    // ---------------------------------------------------------------------------------
    // Validation
    // ---------------------------------------------------------------------------------

    private static String blankToNull(String value) {
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    /**
     * Accepts only the offered options; legacy free text from the survey becomes "Prefer not to say".
     * <p>
     * Both the option CODE and the option LABEL are accepted, because the two readings of the survey
     * answer disagree on which one to use: the code is {@code MALE}/{@code FEMALE}/{@code OTHER},
     * the label is {@code Male}/{@code Female}/{@code Other / prefer not to say}. The code is mapped
     * first so "Other" is not swallowed by the fallback.
     * <p>
     * Public because the onboarding survey writes the same column (see {@code SurveyProfileSync}).
     */
    public static String normaliseGender(String raw) {
        String value = raw == null ? "" : raw.trim();
        if (value.isEmpty()) return null;
        for (String option : ProfileDtos.GENDERS) {
            if (option.equalsIgnoreCase(value)) return option;
        }
        // The option code of the survey, e.g. MALE / FEMALE / OTHER.
        switch (value.toUpperCase(Locale.ROOT)) {
            case "MALE" -> {
                return "Male";
            }
            case "FEMALE" -> {
                return "Female";
            }
            case "OTHER" -> {
                return "Other";
            }
            default -> {
                // The option label, e.g. "Other / prefer not to say".
                if (value.toLowerCase(Locale.ROOT).startsWith("other")) return "Other";
                if (value.toLowerCase(Locale.ROOT).startsWith("prefer")) return "Prefer not to say";
                return "Prefer not to say";
            }
        }
    }

    private static LocalDate validateDateOfBirth(LocalDate dateOfBirth) {
        if (dateOfBirth.isAfter(LocalDate.now()))
            throw err(HttpStatus.BAD_REQUEST, "Date of birth must be in the past");
        if (dateOfBirth.isBefore(LocalDate.now().minusYears(120)))
            throw err(HttpStatus.BAD_REQUEST, "Please enter a valid date of birth");
        return dateOfBirth;
    }
}
