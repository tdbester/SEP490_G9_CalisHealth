package com.calishealth.dtos;

import java.util.List;

public record PageResponseDTO<T>(
        List<T> content,
        int currentPage,
        int pageSize,
        long totalElements,
        int totalPages,
        boolean hasNext,
        boolean hasPrevious,
        java.util.Map<String, Long> muscleGroupCounts
) {
    public PageResponseDTO(List<T> content, int currentPage, int pageSize, long totalElements, int totalPages,
                           boolean hasNext, boolean hasPrevious) {
        this(content, currentPage, pageSize, totalElements, totalPages, hasNext, hasPrevious, null);
    }
}
