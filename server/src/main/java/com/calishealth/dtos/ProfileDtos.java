package com.calishealth.dtos;

import com.calishealth.models.MemberProfile;
import com.calishealth.models.User;
import com.calishealth.validation.StrongPassword;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.util.List;

/** Payloads of the Profile Information screen, shared by MEMBER, CONTENT_MANAGER and ADMIN. */
public class ProfileDtos {

    /** Gender choices offered by the select. "Prefer not to say" is the fallback for legacy free text. */
    public static final List<String> GENDERS = List.of("Male", "Female", "Other", "Prefer not to say");

    /**
     * Everything the screen renders.
     * <p>
     * username/email/role/emailVerified are account facts and read-only on the page.
     * member holds the fitness summary and is null for CONTENT_MANAGER and ADMIN.
     * security backs the "Security &amp; sign-in" card; changing the password lives on
     * {@code POST /api/profile/password}.
     */
    public record ProfileResponse(
            Long id,
            String userCode,
            String fullName,
            String username,
            String email,
            String phone,
            String gender,
            LocalDate dateOfBirth,
            Integer age,
            String bio,
            String avatarUrl,
            String role,
            String roleLabel,
            boolean emailVerified,
            boolean active,
            LocalDateTime memberSince,
            SecurityInfo security,
            MemberSummary member,
            List<String> genderOptions,
            List<String> fitnessLevelOptions,
            /** Các mã dụng cụ hợp lệ (câu hỏi AVAILABLE_EQUIPMENT) để client vẽ checkbox. */
            List<String> equipmentOptions) {

        /**
         * The payload of the profile screen. The personal details come from the profile row that owns
         * them ({@code member_profiles}); the account facts come from {@code users}.
         */
        public static ProfileResponse of(User u, SecurityInfo security, MemberSummary member,
                                          MemberProfile profile, Integer age) {
            return new ProfileResponse(
                    u.getId(), userCode(u.getId()), u.getFullName(), username(u), u.getEmail(),
                    u.getPhone(),
                    profile == null ? null : profile.getGender(),
                    profile == null ? null : profile.getDateOfBirth(),
                    age,
                    profile == null ? null : profile.getBio(),
                    u.getAvatarUrl(), u.getRole().name(), roleLabel(u),
                    u.isEnabled(), u.isActive(), u.getCreatedAt(), security, member, GENDERS, List.of(),
                    EquipmentCodes.ALL);
        }

        /** USR-00042, the same display id the admin user table uses. */
        public static String userCode(Long id) {
            return String.format("USR-%05d", id);
        }

        /** The local part of the email; the mockup calls it "Username" and it cannot be edited. */
        static String username(User u) {
            String email = u.getEmail() == null ? "" : u.getEmail();
            int at = email.indexOf('@');
            return at > 0 ? email.substring(0, at) : email;
        }

        static Integer age(LocalDate dateOfBirth) {
            return dateOfBirth == null ? null : Period.between(dateOfBirth, LocalDate.now()).getYears();
        }

        /** Same calculation, callable from the service so a survey answer can take precedence. */
        public static Integer ageFrom(LocalDate dateOfBirth) {
            return age(dateOfBirth);
        }

        static String roleLabel(User u) {
            return switch (u.getRole()) {
                case ADMIN -> "Administrator";
                case CONTENT_MANAGER -> "Content Manager";
                default -> "Member";
            };
        }
    }

    /** "Security & sign-in" card: when the password changed and whether a temporary one is still in use. */
    public record SecurityInfo(
            LocalDateTime passwordChangedAt,
            boolean mustChangePassword,
            boolean temporaryPassword) {}

    /**
     * Fitness summary of a MEMBER; null for the other roles.
     * <p>
     * daysPerWeek is the training frequency the member picked in the onboarding survey
     * ({@code HOW_MANY_DAYS_PER_WEEK_DO_YOU_WANT_TO_TRAIN_WITH_CALISHE}), which
     * {@code SurveyProfileSync} copies onto {@code member_profiles.days_per_week}. It seeds the
     * "Training days per week" field on the profile screen and can be changed there afterwards.
     * <p>
     * availableEquipment holds the option codes of the survey question
     * {@code AVAILABLE_EQUIPMENT} ("Dụng cụ bạn đang sẵn có"), copied onto
     * {@code member_profiles.available_equipment}. The profile screen shows them as checkboxes
     * and can change them.
     */
    public record MemberSummary(
            String levelName,
            Integer levelRank,
            String goal,
            java.math.BigDecimal heightCm,
            java.math.BigDecimal weightKg,
            int streakDays,
            int longestStreak,
            /** So buoi/tuan member da khai (gia tri dang chay tren man Profile). */
            int daysPerWeek,
            List<String> availableEquipment,
            /** So buoi/tuan DANG ap dung cho lich — chi doi khi bat dau tuan moi. */
            int effectiveDaysPerWeek,
            /** Dang co thay doi so buoi/tuan cho tuan sau khong? */
            boolean pendingChange,
            /** Ngay ap dung gia tri dang cho (thu 2 cua tuan toi); null khi khong cho. */
            java.time.LocalDate effectiveFrom,
            /** Ma dung cu member dang chon — dung cho dieu chinh ke hoach tap. */
            List<String> effectiveEquipment,
            /** So phut uoc tinh moi buoi tap member da chon (15/30/45/60); 0 = chua chon. */
            int minutesPerSession) {

        /** Raw row values; levelRank is filled in by ProfileService from the ordered level ladder. */
        public static MemberSummary of(MemberProfile p) {
            if (p == null) return null;
            return new MemberSummary(
                    p.getFitnessLevel() == null ? null : p.getFitnessLevel().getName(),
                    null, goalCode(p.getGoals()), p.getHeight(), p.getWeight(),
                    p.getStreakCount(), p.getLongestStreak(), p.getDaysPerWeek(),
                    EquipmentCodes.parse(p.getAvailableEquipment()),
                    p.getDaysPerWeek(), false, null,
                    EquipmentCodes.parse(p.getAvailableEquipment()),
                    p.getMinutesPerSession());
        }

        /**
         * Ban ghi co day du thong tin ke hoach tap dang hieu luc.
         *
         * @param effective so buoi/tuan dang ap dung cho lich
         * @param pending   dang co thay doi cho tuan sau khong
         * @param from      ngay ap dung gia tri dang cho
         */
        public MemberSummary withPlanSettings(int effective, boolean pending, java.time.LocalDate from) {
            return new MemberSummary(levelName, levelRank, goal, heightCm, weightKg,
                    streakDays, longestStreak, daysPerWeek, availableEquipment,
                    effective, pending, from, effectiveEquipment, minutesPerSession);
        }

        /** Keeps the profile select compatible with both survey codes and legacy display labels. */
        private static String goalCode(String value) {
            if (value == null) return null;
            String normalized = value.trim().toUpperCase(java.util.Locale.ROOT);
            if (normalized.contains("SKILL")) return "SKILLS";
            if (normalized.contains("HEALTH")) return "HEALTH";
            return value;
        }
    }

    /**
     * Editable part of the screen. A null/absent text field means "leave unchanged"; the page always
     * sends the whole form, so clearing a value needs an empty string (which is stored as null).
     * A date cannot tell "unchanged" from "cleared" in JSON, hence the explicit clearDateOfBirth flag.
     */
    public record UpdateProfileRequest(
            @Size(max = 255, message = "Full name is too long") String fullName,

            // Vietnamese numbers: digits, spaces, dashes, dots, parentheses and the "+" prefix.
            @Pattern(regexp = "^$|^[+]?[0-9 ()\\-.]{6,30}$",
                    message = "Enter a valid phone number, e.g. 0912345678 or +84912345678")
            String phone,

            String gender,

            @Past(message = "Date of birth must be in the past")
            LocalDate dateOfBirth,

            /**
             * Xoá ngày sinh đã lưu. Kiểu Boolean (không phải boolean) vì client gửi cả
             * trường này lẫn ngày sinh trong cùng một payload: nếu là boolean nguyên
             * thuỷ thì JSON {@code null} (khi client gửi ngày sinh) làm cả request
             * hỏng — member không lưu được hồ sơ.
             */
            Boolean clearDateOfBirth,

            @Size(max = 500, message = "Bio must be 500 characters or fewer")
            String bio,

            String fitnessLevel,

            /**
             * Training days per week, 1..7. Null means "leave unchanged"; the survey answer is the
             * starting value, so a member who never opens this field keeps what onboarding stored.
             */
            @Min(value = 1, message = "Train at least 1 day per week")
            @Max(value = 7, message = "Train at most 7 days per week")
            Integer daysPerWeek,

            /**
             * Minutes per training session chosen in the onboarding survey
             * ({@code TRAINING_MINUTES_PER_SESSION}). Null means "leave unchanged".
             * Fixed levels only: 15 / 30 / 45 / 60.
             */
            @Min(value = 15, message = "Training time must be one of 15, 30, 45, 60")
            @Max(value = 60, message = "Training time must be one of 15, 30, 45, 60")
            Integer minutesPerSession,

            @Pattern(regexp = "^$|^(?i:HEALTH|SKILLS)$",
                    message = "Goal must be HEALTH or SKILLS")
            String goal,

            /**
             * Mã dụng cụ member đang sẵn có (câu hỏi {@code AVAILABLE_EQUIPMENT}).
             * Null = giữ nguyên; danh sách rỗng = bỏ hết dụng cụ đã chọn.
             */
            @Size(max = 16, message = "Too many equipment entries")
            List<String> availableEquipment) {

        /** Backward-compatible constructor for callers that predate minutesPerSession. */
        public UpdateProfileRequest(String fullName, String phone, String gender,
                                    LocalDate dateOfBirth, Boolean clearDateOfBirth, String bio,
                                    String fitnessLevel, Integer daysPerWeek, String goal,
                                    List<String> availableEquipment) {
            this(fullName, phone, gender, dateOfBirth, clearDateOfBirth, bio, fitnessLevel,
                    daysPerWeek, null, goal, availableEquipment);
        }
    }

    /**
     * Change password from the profile screen. Unlike the first-login endpoint in AuthDtos, the
     * current password is mandatory here: the account owner is already inside the app.
     */
    public record ChangeOwnPasswordRequest(
            @NotBlank(message = "Please enter your current password") String currentPassword,
            @NotBlank(message = "Please enter a new password") @StrongPassword String newPassword,
            @NotBlank(message = "Please confirm your new password") String confirmNewPassword) {

        @AssertTrue(message = "The confirmation password does not match")
        public boolean isNewPasswordConfirmed() {
            return newPassword != null && newPassword.equals(confirmNewPassword);
        }
    }
}
