package com.habbouniversity.userservice.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_profiles")
public class UserProfile {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true)
    private String username;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "display_name")
    private String displayName;

    @Column(columnDefinition = "TEXT")
    private String bio;

    @Column(name = "avatar_shape")
    private String avatarShape = "circle";

    @Column(name = "avatar_color")
    private String avatarColor = "#00aaff";

    @Column(name = "avatar_hat")
    private boolean avatarHat = false;

    @Column(name = "avatar_cape")
    private boolean avatarCape = false;

    @Column(name = "avatar_glasses")
    private boolean avatarGlasses = false;

    @Column(length = 10)
    private String gender;

    @Column(name = "avatar_config", columnDefinition = "TEXT")
    private String avatarConfig;

    @Column(name = "is_online")
    private boolean isOnline = false;

    @Column(name = "created_at")
    private Instant createdAt = Instant.now();

    @Column(name = "last_seen")
    private Instant lastSeen = Instant.now();

    public UserProfile() {}

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public String getBio() { return bio; }
    public void setBio(String bio) { this.bio = bio; }
    public String getAvatarShape() { return avatarShape; }
    public void setAvatarShape(String avatarShape) { this.avatarShape = avatarShape; }
    public String getAvatarColor() { return avatarColor; }
    public void setAvatarColor(String avatarColor) { this.avatarColor = avatarColor; }
    public boolean isAvatarHat() { return avatarHat; }
    public void setAvatarHat(boolean avatarHat) { this.avatarHat = avatarHat; }
    public boolean isAvatarCape() { return avatarCape; }
    public void setAvatarCape(boolean avatarCape) { this.avatarCape = avatarCape; }
    public boolean isAvatarGlasses() { return avatarGlasses; }
    public void setAvatarGlasses(boolean avatarGlasses) { this.avatarGlasses = avatarGlasses; }
    public String getGender() { return gender; }
    public void setGender(String gender) { this.gender = gender; }
    public String getAvatarConfig() { return avatarConfig; }
    public void setAvatarConfig(String avatarConfig) { this.avatarConfig = avatarConfig; }
    public boolean isOnline() { return isOnline; }
    public void setOnline(boolean online) { isOnline = online; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getLastSeen() { return lastSeen; }
    public void setLastSeen(Instant lastSeen) { this.lastSeen = lastSeen; }
}
