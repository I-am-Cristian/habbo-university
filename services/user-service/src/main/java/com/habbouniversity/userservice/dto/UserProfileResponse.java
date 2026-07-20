package com.habbouniversity.userservice.dto;

import java.time.Instant;
import java.util.UUID;

public record UserProfileResponse(
    UUID id,
    String username,
    String email,
    String displayName,
    String bio,
    String avatarShape,
    String avatarColor,
    boolean avatarHat,
    boolean avatarCape,
    boolean avatarGlasses,
    String gender,
    String avatarConfig,
    boolean isOnline,
    Instant createdAt,
    Instant lastSeen
) {}
