package com.habbouniversity.authservice.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record VerifyEmailRequest(
    @Email String email,
    @NotBlank @Pattern(regexp = "\\d{6}", message = "El código debe tener 6 dígitos") String code
) {}
