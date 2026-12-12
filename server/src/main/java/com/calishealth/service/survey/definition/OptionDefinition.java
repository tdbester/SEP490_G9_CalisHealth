package com.calishealth.service.survey.definition;

public record OptionDefinition(String code, String label, String labelVi, String value, int sortOrder, boolean active) {

    /** Tương thích ngược: lựa chọn chưa có bản tiếng Việt. */
    public OptionDefinition(String code, String label, String value, int sortOrder, boolean active) {
        this(code, label, null, value, sortOrder, active);
    }
}
