package com.habbouniversity.chatservice.dto;

import java.time.Instant;
import java.util.UUID;

public record MessageResponse(
    UUID id,
    UUID roomId,
    UUID userId,
    String username,
    String content,
    Instant createdAt
) {}
