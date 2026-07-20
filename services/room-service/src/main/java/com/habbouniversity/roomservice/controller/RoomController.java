package com.habbouniversity.roomservice.controller;

import com.habbouniversity.roomservice.dto.CreateRoomRequest;
import com.habbouniversity.roomservice.dto.RoomResponse;
import com.habbouniversity.roomservice.dto.RoomStateRequest;
import com.habbouniversity.roomservice.dto.AccessRequest;
import com.habbouniversity.roomservice.dto.InviteRequest;
import com.habbouniversity.roomservice.dto.ScoreRequest;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.habbouniversity.roomservice.service.RoomService;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/rooms")
@CrossOrigin(origins = "*")
public class RoomController {

    private final RoomService service;
    private final JdbcTemplate jdbcTemplate;

    public RoomController(RoomService service, JdbcTemplate jdbcTemplate) {
        this.service = service;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public ResponseEntity<List<RoomResponse>> listRooms(@RequestHeader(value = "X-User-Id", required = false) String userId) {
        return ResponseEntity.ok(userId == null || userId.isBlank()
            ? service.listPublicRooms()
            : service.listVisibleRooms(UUID.fromString(userId)));
    }

    @PostMapping("/{id}/access")
    public ResponseEntity<Void> accessRoom(@PathVariable("id") UUID id,
            @RequestHeader("X-User-Id") String userId,
            @RequestBody AccessRequest request) {
        return service.grantAccess(id, UUID.fromString(userId), request.password())
            ? ResponseEntity.noContent().build() : ResponseEntity.status(403).build();
    }

    @PostMapping("/{id}/invite")
    public ResponseEntity<Void> invite(@PathVariable("id") UUID id,
            @RequestHeader("X-User-Id") String userId,
            @RequestBody InviteRequest request) {
        return service.invite(id, UUID.fromString(userId), UUID.fromString(request.userId()))
            ? ResponseEntity.noContent().build() : ResponseEntity.status(403).build();
    }

    @GetMapping("/{id}/state")
    public ResponseEntity<ObjectNode> getState(@PathVariable("id") UUID id,
            @RequestHeader("X-User-Id") String userId) {
        return service.getState(id, UUID.fromString(userId)).map(ResponseEntity::ok)
            .orElse(ResponseEntity.status(403).build());
    }

    @PutMapping("/{id}/state")
    public ResponseEntity<Void> saveState(@PathVariable("id") UUID id,
            @RequestHeader("X-User-Id") String userId,
            @RequestBody RoomStateRequest request) {
        return service.saveState(id, UUID.fromString(userId), request)
            ? ResponseEntity.noContent().build() : ResponseEntity.status(403).build();
    }

    @PutMapping("/{id}/score")
    public ResponseEntity<Void> saveScore(@PathVariable("id") UUID id,
            @RequestHeader("X-User-Id") String userId,
            @RequestBody ScoreRequest request) {
        return service.saveScore(id, UUID.fromString(userId), request.score())
            ? ResponseEntity.noContent().build() : ResponseEntity.status(403).build();
    }

    @GetMapping("/{id}")
    public ResponseEntity<RoomResponse> getRoom(@PathVariable("id") UUID id) {
        return service.getRoom(id)
            .map(ResponseEntity::ok)
            .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<RoomResponse> createRoom(
            @RequestHeader("X-User-Id") String userId,
            @RequestHeader("X-User-Name") String username,
            @RequestBody CreateRoomRequest request) {
        return ResponseEntity.ok(service.createRoom(UUID.fromString(userId), username, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteRoom(
            @PathVariable("id") UUID id,
            @RequestHeader("X-User-Id") String userId) {
        int deleted = jdbcTemplate.update(
            "DELETE FROM rooms WHERE id = CAST(? AS uuid) AND owner_id = CAST(? AS uuid)",
            id.toString(), UUID.fromString(userId).toString());
        return deleted > 0 ? ResponseEntity.noContent().build() : ResponseEntity.status(403).build();
    }

    @PostMapping("/delete")
    public ResponseEntity<Void> deleteOwnedRoomByBody(
            @RequestBody Map<String, String> request,
            @RequestHeader("X-User-Id") String userId) {
        int deleted = jdbcTemplate.update(
            "DELETE FROM rooms WHERE id = CAST(? AS uuid) AND owner_id = CAST(? AS uuid)",
            request.get("id"), userId);
        return deleted > 0 ? ResponseEntity.noContent().build() : ResponseEntity.status(403).build();
    }
}
