package com.habbouniversity.userservice.dto;

public record CreateProfileRequest(
    String userId,
    String username,
    String email
) {}
