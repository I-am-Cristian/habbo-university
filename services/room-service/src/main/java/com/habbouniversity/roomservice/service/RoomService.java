package com.habbouniversity.roomservice.service;

import com.habbouniversity.roomservice.domain.Room;
import com.habbouniversity.roomservice.dto.CreateRoomRequest;
import com.habbouniversity.roomservice.dto.RoomResponse;
import com.habbouniversity.roomservice.dto.RoomStateRequest;
import com.habbouniversity.roomservice.repository.RoomRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.util.List;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class RoomService {

    private final RoomRepository repository;
    private final ObjectMapper mapper;
    private final JdbcTemplate jdbcTemplate;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public RoomService(RoomRepository repository, ObjectMapper mapper, JdbcTemplate jdbcTemplate) {
        this.repository = repository;
        this.mapper = mapper;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional
    public RoomResponse createRoom(UUID ownerId, String ownerUsername, CreateRoomRequest request) {
        if (repository.existsByOwnerId(ownerId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Solo puedes tener una sala. Elimina la actual antes de crear otra.");
        }
        Room room = new Room();
        room.setName(request.name());
        room.setDescription(request.description());
        room.setOwnerId(ownerId);
        room.setOwnerUsername(ownerUsername);
        room.setMaxPlayers(request.maxPlayers() > 0 ? request.maxPlayers() : 20);
        room.setPrivate(request.isPrivate());
        room.setRoomSize(Math.max(6, Math.min(25, request.roomSize() > 0 ? request.roomSize() : 15)));
        if (request.isPrivate() && request.password() != null && !request.password().isBlank()) {
            room.setPasswordHash(passwordEncoder.encode(request.password()));
        }
        room.setAllowedUsers(write(List.of(ownerId.toString())));
        room.setCreatedAt(Instant.now());
        room.setUpdatedAt(Instant.now());
        return toResponse(repository.save(room));
    }

    public List<RoomResponse> listPublicRooms() {
        return repository.findByIsPrivateFalseOrderByCreatedAtDesc()
            .stream().map(this::toResponse).collect(Collectors.toList());
    }

    public List<RoomResponse> listVisibleRooms(UUID userId) {
        return repository.findAll().stream()
            .filter(room -> !readList(room.getBlockedUsers()).contains(userId.toString()))
            .sorted((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()))
            .map(this::toResponse).collect(Collectors.toList());
    }

    public Optional<RoomResponse> getRoom(UUID id) {
        return repository.findById(id).map(this::toResponse);
    }

    @Transactional
    public boolean grantAccess(UUID id, UUID userId, String password) {
        return repository.findById(id).map(room -> {
            if (readList(room.getBlockedUsers()).contains(userId.toString())) return false;
            boolean accepted = !room.isPrivate() || room.getOwnerId().equals(userId)
                || readList(room.getAllowedUsers()).contains(userId.toString())
                || (room.getPasswordHash() != null && password != null && passwordEncoder.matches(password, room.getPasswordHash()));
            if (accepted && room.isPrivate()) {
                List<String> allowed = readList(room.getAllowedUsers());
                if (!allowed.contains(userId.toString())) allowed.add(userId.toString());
                room.setAllowedUsers(write(allowed));
                repository.save(room);
            }
            return accepted;
        }).orElse(false);
    }

    @Transactional
    public boolean invite(UUID id, UUID ownerId, UUID invitedId) {
        return repository.findById(id).map(room -> {
            if (!room.getOwnerId().equals(ownerId)) return false;
            List<String> allowed = readList(room.getAllowedUsers());
            if (!allowed.contains(invitedId.toString())) allowed.add(invitedId.toString());
            room.setAllowedUsers(write(allowed));
            repository.save(room);
            return true;
        }).orElse(false);
    }

    public Optional<ObjectNode> getState(UUID id, UUID userId) {
        return repository.findById(id).filter(room -> canRead(room, userId)).map(room -> {
            ObjectNode state = mapper.createObjectNode();
            state.set("objects", readTree(room.getObjectsJson(), true));
            state.set("theme", readTree(room.getThemeJson(), false));
            state.set("scores", readTree(room.getScoresJson(), false));
            state.set("moderators", readTree(room.getModerators(), true));
            state.set("blockedUsers", readTree(room.getBlockedUsers(), true));
            state.set("allowedUsers", readTree(room.getAllowedUsers(), true));
            state.put("ownerId", room.getOwnerId().toString());
            return state;
        });
    }

    @Transactional
    public boolean saveState(UUID id, UUID userId, RoomStateRequest request) {
        return repository.findById(id).map(room -> {
            boolean moderator = readList(room.getModerators()).contains(userId.toString());
            if (!room.getOwnerId().equals(userId) && !moderator) return false;
            if (request.objects() != null) room.setObjectsJson(request.objects().toString());
            if (request.theme() != null) room.setThemeJson(request.theme().toString());
            if (request.scores() != null) room.setScoresJson(request.scores().toString());
            if (room.getOwnerId().equals(userId)) {
                if (request.moderators() != null) room.setModerators(request.moderators().toString());
                if (request.blockedUsers() != null) room.setBlockedUsers(request.blockedUsers().toString());
                if (request.allowedUsers() != null) room.setAllowedUsers(request.allowedUsers().toString());
            }
            room.setUpdatedAt(Instant.now());
            repository.save(room);
            return true;
        }).orElse(false);
    }

    @Transactional
    public boolean saveScore(UUID id, UUID userId, int score) {
        return repository.findById(id).filter(room -> canRead(room, userId)).map(room -> {
            Map<String, Integer> scores;
            try { scores = mapper.readValue(room.getScoresJson(), new TypeReference<Map<String, Integer>>() {}); }
            catch (Exception ignored) { scores = new LinkedHashMap<>(); }
            scores.put(userId.toString(), Math.max(0, score));
            room.setScoresJson(write(scores));
            repository.save(room);
            return true;
        }).orElse(false);
    }

    @Transactional
    public boolean deleteRoom(UUID id, UUID requesterId) {
        return jdbcTemplate.update(
            "DELETE FROM rooms WHERE id = CAST(? AS uuid) AND owner_id = CAST(? AS uuid)",
            id.toString(), requesterId.toString()) > 0;
    }

    private RoomResponse toResponse(Room r) {
        return new RoomResponse(r.getId(), r.getName(), r.getDescription(),
            r.getOwnerId(), r.getOwnerUsername(), r.getMaxPlayers(), r.isPrivate(),
            r.getPasswordHash() != null, r.getRoomSize(), r.getCreatedAt());
    }

    private boolean canRead(Room room, UUID userId) {
        return !readList(room.getBlockedUsers()).contains(userId.toString())
            && (!room.isPrivate() || room.getOwnerId().equals(userId) || readList(room.getAllowedUsers()).contains(userId.toString()));
    }

    private List<String> readList(String value) {
        try { return new ArrayList<>(mapper.readValue(value == null ? "[]" : value, new TypeReference<List<String>>() {})); }
        catch (Exception ignored) { return new ArrayList<>(); }
    }

    private JsonNode readTree(String value, boolean array) {
        try { return mapper.readTree(value == null ? (array ? "[]" : "{}") : value); }
        catch (Exception ignored) { return array ? mapper.createArrayNode() : mapper.createObjectNode(); }
    }

    private String write(Object value) {
        try { return mapper.writeValueAsString(value); }
        catch (Exception ignored) { return "[]"; }
    }
}
