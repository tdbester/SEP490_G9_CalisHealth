package com.calishealth.security;

import com.calishealth.service.MaintenanceScheduleService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class MaintenanceEnforcementFilter extends OncePerRequestFilter {
    private static final String MEMBER_ROLE = "ROLE_MEMBER";
    private static final String CONTENT_MANAGER_ROLE = "ROLE_CONTENT_MANAGER";
    private static final String ADMIN_ROLE = "ROLE_ADMIN";

    /**
     * Danh sách endpoint ĐỌC danh mục công khai (guest cũng xem được).
     *
     * <p>Chỉ endpoint trả về dữ liệu chung của thư viện, đúng với các route
     * {@code permitAll} trong {@code SecurityConfig}. Endpoint riêng của member
     * (bài tập cá nhân {@code /api/library/member-exercises}, chi tiết bài tập
     * {@code /api/library/exercises/&#123;id&#125;}) vẫn phải bị chặn khi bảo trì —
     * nếu không thì member vẫn đọc được dữ liệu cá nhân trong lúc toàn bộ app
     * member đang bảo trì.</p>
     */
    private static final java.util.Set<String> PUBLIC_CATALOG_PATHS = java.util.Set.of(
            "/api/library/levels",
            "/api/library/summary",
            "/api/library/counts",
            "/api/library/exercises"
    );

    private static final Map<String, String> SERVICE_MESSAGES = Map.ofEntries(
            Map.entry("MEMBER_APP_ACCESS", "Ứng dụng thành viên đang trong thời gian bảo trì."),
            Map.entry("MEMBER_DASHBOARD", "Trang tổng quan của thành viên đang bảo trì."),
            Map.entry("MEMBER_LIBRARY", "Thư viện bài tập đang bảo trì."),
            Map.entry("MEMBER_FAVORITES", "Danh sách bài tập yêu thích đang bảo trì."),
            Map.entry("MEMBER_LEADERBOARD", "Bảng xếp hạng đang bảo trì."),
            Map.entry("MEMBER_FEEDBACK", "Mục góp ý & khiếu nại đang bảo trì."),
            Map.entry("MEMBER_TRACKING", "Mục theo dõi tiến độ đang bảo trì."),
            Map.entry("MEMBER_VIDEO_UPLOADS", "Dịch vụ tải lên video bài tập đang trong thời gian bảo trì."),
            Map.entry("AI_POSE_ASSESSMENT", "Dịch vụ đánh giá tư thế AI đang bảo trì."),
            Map.entry("CM_ADMIN_PORTAL", "Khu quản trị nội dung đang bảo trì."),
            Map.entry("CM_DASHBOARD", "Bảng điều khiển quản lý nội dung đang bảo trì."),
            Map.entry("CM_DAILY_PLANS", "Kế hoạch tập hằng ngày đang bảo trì."),
            Map.entry("CM_LIBRARY", "Kho nội dung đang bảo trì."),
            Map.entry("SYSTEM_STORAGE_CDN", "Dịch vụ lưu trữ và phân phối media đang bảo trì."),
            Map.entry("ADMIN_MANAGEMENT_PORTAL", "Cổng quản trị đang bảo trì.")
    );

    private final MaintenanceScheduleService schedules;

    public MaintenanceEnforcementFilter(MaintenanceScheduleService schedules) {
        this.schedules = schedules;
    }
    private final JsonMapper objectMapper = JsonMapper.builder().build();

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
            String path = request.getRequestURI();
            for (String serviceKey : servicesForRequest(request, path)) {
                if (schedules.isServiceUnderMaintenance(serviceKey)) {
                    response.setStatus(HttpServletResponse.SC_SERVICE_UNAVAILABLE);
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    response.setCharacterEncoding("UTF-8");
                    objectMapper.writeValue(response.getWriter(), Map.of(
                            "code", "SERVICE_UNDER_MAINTENANCE",
                            "serviceKey", serviceKey,
                            "message", SERVICE_MESSAGES.get(serviceKey)
                    ));
                    return;
                }
            }
            filterChain.doFilter(request, response);
    }

    private List<String> servicesForRequest(HttpServletRequest request, String path) {
            if ("OPTIONS".equalsIgnoreCase(request.getMethod())) return List.of();

            if (path.startsWith("/media/")) return List.of("SYSTEM_STORAGE_CDN");

            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            boolean member = hasRole(authentication, MEMBER_ROLE);
            boolean contentManager = hasRole(authentication, CONTENT_MANAGER_ROLE);
            boolean admin = hasRole(authentication, ADMIN_ROLE);

            if (!member && !contentManager && !admin) {
                return isMediaUpload(request, path) ? List.of("SYSTEM_STORAGE_CDN") : List.of();
            }

            List<String> serviceKeys = new ArrayList<>(5);
            if (member) {
                // Danh mục công khai của thư viện vẫn đọc được khi bảo trì (giống trước đây).
                if (!isPublicPath(request, path)) {
                    serviceKeys.add("MEMBER_APP_ACCESS");
                    serviceKeys.addAll(memberFeatureLocks(path));
                }
                if (isMemberVideoUpload(request, path)) serviceKeys.add("MEMBER_VIDEO_UPLOADS");
                // POST /api/member/progression/results only stores rep results;
                // it must not be blocked by the AI pose-assessment lock, otherwise
                // members lose a finished set whenever AI assessment is paused.
            }
            if (contentManager) {
                serviceKeys.addAll(contentManagerFeatureLocks(path));
            }
            if (admin) {
                // Cổng quản trị bị khoá thì chặn toàn bộ API admin của ADMIN PHỤ,
                // TRỪ chính các endpoint quản lý khoá (mở lại được cửa). Admin tổng
                // (ROLE_SUPER_ADMIN) vẫn dùng được mọi API admin lúc cổng đang đóng.
                if (path.startsWith("/api/admin/") && !isMaintenanceConsole(path)
                        && !hasRole(authentication, "ROLE_SUPER_ADMIN")) {
                    serviceKeys.add("ADMIN_MANAGEMENT_PORTAL");
                }
            }
            if (isMediaUpload(request, path)) serviceKeys.add("SYSTEM_STORAGE_CDN");
            return serviceKeys;
    }

    private static boolean hasRole(Authentication authentication, String role) {
        return authentication != null
                && authentication.getAuthorities().stream()
                .anyMatch(authority -> role.equals(authority.getAuthority()));
    }

    /** Endpoint tự quản lý khoá bảo trì — luôn phải gọi được để admin mở khoá. */
    private static boolean isMaintenanceConsole(String path) {
        return path.startsWith("/api/admin/maintenance");
    }

    /**
     * Khoá theo TỪNG chức năng của member: dashboard, library, favorites, leaderboard,
     * feedback, tracking. Khoá chung {@code MEMBER_APP_ACCESS} vẫn áp dụng như cũ.
     */
    private static List<String> memberFeatureLocks(String path) {
        List<String> keys = new ArrayList<>(2);
        if (path.equals("/api/dashboard") || path.startsWith("/api/dashboard/")) {
            keys.add("MEMBER_DASHBOARD");
        } else if (path.startsWith("/api/v1/library/favorites") || path.startsWith("/api/library/favorites")) {
            keys.add("MEMBER_FAVORITES");
        } else if (path.startsWith("/api/v1/library/feedback") || path.startsWith("/api/library/feedback")) {
            keys.add("MEMBER_FEEDBACK");
        } else if (path.startsWith("/api/leaderboard")) {
            keys.add("MEMBER_LEADERBOARD");
        } else if (path.startsWith("/api/member/tracking")
                || path.startsWith("/api/member/progression")
                || path.startsWith("/api/member/schedule")) {
            keys.add("MEMBER_TRACKING");
        } else if (path.startsWith("/api/library") || path.startsWith("/api/v1/library")) {
            keys.add("MEMBER_LIBRARY");
        }
        return keys;
    }

    /** Khoá theo TỪNG chức năng của Content Manager. */
    private static List<String> contentManagerFeatureLocks(String path) {
        if (path.startsWith("/api/admin/")) return List.of("CM_ADMIN_PORTAL");
        if (!path.startsWith("/api/content/")) return List.of();
        if (path.startsWith("/api/content/dashboard")) return List.of("CM_DASHBOARD");
        if (path.startsWith("/api/content/daily-plan-templates")) return List.of("CM_DAILY_PLANS");
        return List.of("CM_LIBRARY");
    }

    private static boolean isPublicPath(HttpServletRequest request, String path) {
        String method = request.getMethod();
        if (path.startsWith("/api/public/")) return true;
        // Chỉ những endpoint ĐỌC danh mục công khai mới được miễn bảo trì.
        // Trước đây mọi GET dưới /api/library/ đều bị bỏ qua, kể cả các endpoint
        // riêng của member (danh sách bài tập cá nhân, chi tiết bài tập) — sai vì
        // các endpoint đó đã bị SecurityConfig yêu cầu role MEMBER.
        if ("GET".equalsIgnoreCase(method) && PUBLIC_CATALOG_PATHS.contains(path)) return true;
        if ("/api/dashboard".equals(path) && "GET".equalsIgnoreCase(method)) return true;
        return switch (path) {
            case "/api/auth/me", "/api/auth/change-password",
                    "/api/auth/register",
                    "/api/auth/verify",
                    "/api/auth/login",
                    "/api/auth/forgot-password",
                    "/api/auth/verify-reset-token",
                    "/api/auth/reset-password" -> true;
            default -> false;
        };
    }

    private static boolean isMemberVideoUpload(HttpServletRequest request, String path) {
        String method = request.getMethod();
        if (path.equals("/api/v1/library/personal-exercises")) {
            return "POST".equalsIgnoreCase(method);
        }
        if (path.startsWith("/api/v1/library/personal-exercises/")) {
            return "PUT".equalsIgnoreCase(method);
        }
        return false;
    }

    private static boolean isMediaUpload(HttpServletRequest request, String path) {
        String method = request.getMethod();
        boolean exerciseApi = path.equals("/api/content/exercises")
                || path.startsWith("/api/content/exercises/")
                || path.equals("/api/v1/library/personal-exercises")
                || path.startsWith("/api/v1/library/personal-exercises/");
        return exerciseApi
                && ("POST".equalsIgnoreCase(method) || "PUT".equalsIgnoreCase(method));
    }
}
