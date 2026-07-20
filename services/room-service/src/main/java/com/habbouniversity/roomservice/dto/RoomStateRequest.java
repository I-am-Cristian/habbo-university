package com.habbouniversity.roomservice.dto;

import com.fasterxml.jackson.databind.JsonNode;

public record RoomStateRequest(
    JsonNode objects,
    JsonNode theme,
    JsonNode scores,
    JsonNode moderators,
    JsonNode blockedUsers,
    JsonNode allowedUsers
) {}
