package com.calishealth.controllers;

import com.calishealth.dtos.ExerciseTreeResponseDTO;
import com.calishealth.service.ExerciseTreeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/library/exercise-tree")
@RequiredArgsConstructor
public class ExerciseTreeController {
    private final ExerciseTreeService exerciseTreeService;

    /**
     * Cây progression.
     *
     * @param equipment mã dụng cụ member đang có (phân cách bằng dấu phẩy) — dùng để
     *                 gắn cờ "bị chặn vì thiếu dụng cụ" cho các bài member không làm được.
     */
    @GetMapping
    public ResponseEntity<ExerciseTreeResponseDTO> getTree(
            @RequestParam(defaultValue = "EASY_TO_HARD") ExerciseTreeService.TreeOrder order,
            @RequestParam(required = false) String equipment,
            Authentication authentication
    ) {
        List<String> owned = (equipment == null || equipment.isBlank())
                ? null
                : List.of(equipment.split(","));
        return ResponseEntity.ok(exerciseTreeService.getTree(
                order,
                authentication.getName(),
                owned));
    }
}
