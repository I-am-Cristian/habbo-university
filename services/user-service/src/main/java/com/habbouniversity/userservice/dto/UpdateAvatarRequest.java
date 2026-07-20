package com.habbouniversity.userservice.dto;

public record UpdateAvatarRequest(
    String avatarShape,
    String avatarColor,
    boolean avatarHat,
    boolean avatarCape,
    boolean avatarGlasses,
    String gender,
    String avatarConfig
) {}
