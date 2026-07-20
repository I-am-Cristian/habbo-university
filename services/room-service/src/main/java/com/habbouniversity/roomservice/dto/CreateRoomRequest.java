package com.habbouniversity.roomservice.dto;

public record CreateRoomRequest(
    String name,
    String description,
    int maxPlayers,
    boolean isPrivate,
    String password,
    int roomSize
) {}
