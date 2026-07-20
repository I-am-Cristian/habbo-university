package com.habbouniversity.userservice.controller;

import com.habbouniversity.userservice.dto.CreateProfileRequest;
import com.habbouniversity.userservice.dto.UpdateAvatarRequest;
import com.habbouniversity.userservice.dto.UserProfileResponse;
import com.habbouniversity.userservice.service.UserProfileService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users")
@CrossOrigin(origins = "*")
public class UserController {

    private final UserProfileService service;

    public UserController(UserProfileService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<UserProfileResponse> createProfile(@RequestBody CreateProfileRequest request) {
        return ResponseEntity.ok(service.createProfile(request));
    }

    @GetMapping("/{id}")
    public ResponseEntity<UserProfileResponse> getProfile(@PathVariable("id") UUID id) {
        return service.getProfile(id)
            .map(ResponseEntity::ok)
            .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/by-username/{username}")
    public ResponseEntity<UserProfileResponse> getByUsername(@PathVariable("username") String username) {
        return service.getProfileByUsername(username)
            .map(ResponseEntity::ok)
            .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/avatar")
    public ResponseEntity<UserProfileResponse> updateAvatar(
            @PathVariable("id") UUID id,
            @RequestBody UpdateAvatarRequest request) {
        return service.updateAvatar(id, request)
            .map(ResponseEntity::ok)
            .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/online")
    public ResponseEntity<Void> setOnline(@PathVariable("id") UUID id, @RequestParam boolean status) {
        service.setOnlineStatus(id, status);
        return ResponseEntity.ok().build();
    }
}
