package com.habbouniversity.socialservice.dto;

import java.time.Instant;
import java.util.UUID;

public record FriendshipResponse(
    UUID id,
    UUID requesterId,
    UUID addresseeId,
    String status,
    Instant createdAt
) {}
