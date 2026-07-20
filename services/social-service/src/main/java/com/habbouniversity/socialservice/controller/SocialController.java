package com.habbouniversity.socialservice.controller;

import com.habbouniversity.socialservice.dto.FriendshipResponse;
import com.habbouniversity.socialservice.service.SocialService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/friends")
@CrossOrigin(origins = "*")
public class SocialController {

    private final SocialService service;

    public SocialController(SocialService service) {
        this.service = service;
    }

    @PostMapping("/request/{addresseeId}")
    public ResponseEntity<FriendshipResponse> sendRequest(
            @RequestHeader("X-User-Id") String userId,
            @PathVariable("addresseeId") String addresseeId) {
        return ResponseEntity.ok(service.sendFriendRequest(UUID.fromString(userId), UUID.fromString(addresseeId)));
    }

    @PutMapping("/{friendshipId}/accept")
    public ResponseEntity<FriendshipResponse> accept(@PathVariable("friendshipId") String friendshipId, @RequestHeader("X-User-Id") String userId) {
        return ResponseEntity.ok(service.respondToRequest(UUID.fromString(friendshipId), UUID.fromString(userId), true));
    }

    @PutMapping("/{friendshipId}/reject")
    public ResponseEntity<FriendshipResponse> reject(@PathVariable("friendshipId") String friendshipId, @RequestHeader("X-User-Id") String userId) {
        return ResponseEntity.ok(service.respondToRequest(UUID.fromString(friendshipId), UUID.fromString(userId), false));
    }

    @GetMapping
    public ResponseEntity<List<FriendshipResponse>> getFriends(@RequestHeader("X-User-Id") String userId) {
        return ResponseEntity.ok(service.getFriends(UUID.fromString(userId)));
    }

    @GetMapping("/pending")
    public ResponseEntity<List<FriendshipResponse>> getPending(@RequestHeader("X-User-Id") String userId) {
        return ResponseEntity.ok(service.getPendingRequests(UUID.fromString(userId)));
    }
}
