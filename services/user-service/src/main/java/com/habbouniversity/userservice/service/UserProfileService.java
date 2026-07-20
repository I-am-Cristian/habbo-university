package com.habbouniversity.userservice.service;

import com.habbouniversity.userservice.domain.UserProfile;
import com.habbouniversity.userservice.dto.CreateProfileRequest;
import com.habbouniversity.userservice.dto.UpdateAvatarRequest;
import com.habbouniversity.userservice.dto.UserProfileResponse;
import com.habbouniversity.userservice.repository.UserProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Service
public class UserProfileService {

    private final UserProfileRepository repository;

    public UserProfileService(UserProfileRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public UserProfileResponse createProfile(CreateProfileRequest request) {
        UserProfile profile = new UserProfile();
        profile.setId(UUID.fromString(request.userId()));
        profile.setUsername(request.username());
        profile.setEmail(request.email());
        profile.setDisplayName(request.username());
        profile.setCreatedAt(Instant.now());
        profile.setLastSeen(Instant.now());
        profile = repository.save(profile);
        return toResponse(profile);
    }

    public Optional<UserProfileResponse> getProfile(UUID id) {
        return repository.findById(id).map(this::toResponse);
    }

    public Optional<UserProfileResponse> getProfileByUsername(String username) {
        return repository.findByUsername(username).map(this::toResponse);
    }

    @Transactional
    public Optional<UserProfileResponse> updateAvatar(UUID id, UpdateAvatarRequest request) {
        return repository.findById(id).map(profile -> {
            profile.setAvatarShape(request.avatarShape());
            profile.setAvatarColor(request.avatarColor());
            profile.setAvatarHat(request.avatarHat());
            profile.setAvatarCape(request.avatarCape());
            profile.setAvatarGlasses(request.avatarGlasses());
            if ("male".equals(request.gender()) || "female".equals(request.gender())) profile.setGender(request.gender());
            if (request.avatarConfig() != null && request.avatarConfig().length() <= 4000) profile.setAvatarConfig(request.avatarConfig());
            return toResponse(repository.save(profile));
        });
    }

    @Transactional
    public void setOnlineStatus(UUID id, boolean online) {
        repository.findById(id).ifPresent(profile -> {
            profile.setOnline(online);
            profile.setLastSeen(Instant.now());
            repository.save(profile);
        });
    }

    private UserProfileResponse toResponse(UserProfile p) {
        return new UserProfileResponse(
            p.getId(), p.getUsername(), p.getEmail(), p.getDisplayName(), p.getBio(),
            p.getAvatarShape(), p.getAvatarColor(), p.isAvatarHat(), p.isAvatarCape(),
            p.isAvatarGlasses(), p.getGender(), p.getAvatarConfig(), p.isOnline(), p.getCreatedAt(), p.getLastSeen()
        );
    }
}
