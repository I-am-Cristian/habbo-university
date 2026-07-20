package com.habbouniversity.roomservice.dto;

import java.time.Instant;
import java.util.UUID;

public record RoomResponse(
    UUID id,
    String name,
    String description,
    UUID ownerId,
    String ownerUsername,
    int maxPlayers,
    boolean isPrivate,
    boolean requiresPassword,
    int roomSize,
    Instant createdAt
) {}
