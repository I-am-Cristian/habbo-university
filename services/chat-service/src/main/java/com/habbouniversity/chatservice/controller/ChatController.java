package com.habbouniversity.chatservice.controller;

import com.habbouniversity.chatservice.dto.MessageResponse;
import com.habbouniversity.chatservice.dto.SendMessageRequest;
import com.habbouniversity.chatservice.service.ChatService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/rooms")
@CrossOrigin(origins = "*")
public class ChatController {

    private final ChatService service;

    public ChatController(ChatService service) {
        this.service = service;
    }

    @PostMapping("/{roomId}/messages")
    public ResponseEntity<MessageResponse> sendMessage(
            @PathVariable("roomId") UUID roomId,
            @RequestHeader("X-User-Id") String userId,
            @RequestHeader("X-User-Name") String username,
            @RequestBody SendMessageRequest request) {
        return ResponseEntity.ok(service.sendMessage(roomId, UUID.fromString(userId), username, request));
    }

    @GetMapping("/{roomId}/messages")
    public ResponseEntity<List<MessageResponse>> getMessages(
            @PathVariable("roomId") UUID roomId,
            @RequestParam(defaultValue = "50") int limit) {
        return ResponseEntity.ok(service.getMessages(roomId, limit));
    }
}
