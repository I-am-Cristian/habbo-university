package com.habbouniversity.roomservice.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "rooms")
public class Room {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @Column(nullable = false)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "owner_id", nullable = false)
    private UUID ownerId;

    @Column(name = "owner_username", nullable = false)
    private String ownerUsername;

    @Column(name = "max_players")
    private int maxPlayers = 20;

    @Column(name = "is_private")
    private boolean isPrivate = false;

    @Column(name = "password_hash")
    private String passwordHash;

    @Column(name = "room_size")
    private int roomSize = 15;

    @Column(name = "allowed_users", columnDefinition = "TEXT")
    private String allowedUsers = "[]";

    @Column(name = "blocked_users", columnDefinition = "TEXT")
    private String blockedUsers = "[]";

    @Column(name = "moderators", columnDefinition = "TEXT")
    private String moderators = "[]";

    @Column(name = "objects_json", columnDefinition = "TEXT")
    private String objectsJson = "[]";

    @Column(name = "theme_json", columnDefinition = "TEXT")
    private String themeJson = "{}";

    @Column(name = "scores_json", columnDefinition = "TEXT")
    private String scoresJson = "{}";

    @Column(name = "created_at")
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at")
    private Instant updatedAt = Instant.now();

    public Room() {}

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public UUID getOwnerId() { return ownerId; }
    public void setOwnerId(UUID ownerId) { this.ownerId = ownerId; }
    public String getOwnerUsername() { return ownerUsername; }
    public void setOwnerUsername(String ownerUsername) { this.ownerUsername = ownerUsername; }
    public int getMaxPlayers() { return maxPlayers; }
    public void setMaxPlayers(int maxPlayers) { this.maxPlayers = maxPlayers; }
    public boolean isPrivate() { return isPrivate; }
    public void setPrivate(boolean aPrivate) { isPrivate = aPrivate; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public int getRoomSize() { return roomSize; }
    public void setRoomSize(int roomSize) { this.roomSize = roomSize; }
    public String getAllowedUsers() { return allowedUsers; }
    public void setAllowedUsers(String allowedUsers) { this.allowedUsers = allowedUsers; }
    public String getBlockedUsers() { return blockedUsers; }
    public void setBlockedUsers(String blockedUsers) { this.blockedUsers = blockedUsers; }
    public String getModerators() { return moderators; }
    public void setModerators(String moderators) { this.moderators = moderators; }
    public String getObjectsJson() { return objectsJson; }
    public void setObjectsJson(String objectsJson) { this.objectsJson = objectsJson; }
    public String getThemeJson() { return themeJson; }
    public void setThemeJson(String themeJson) { this.themeJson = themeJson; }
    public String getScoresJson() { return scoresJson; }
    public void setScoresJson(String scoresJson) { this.scoresJson = scoresJson; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
