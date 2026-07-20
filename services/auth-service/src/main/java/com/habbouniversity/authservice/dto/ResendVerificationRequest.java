package com.habbouniversity.authservice.dto;

import jakarta.validation.constraints.Email;

public record ResendVerificationRequest(@Email String email) {}
