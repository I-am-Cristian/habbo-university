package com.habbouniversity.socialservice.service;

import com.habbouniversity.socialservice.domain.Friendship;
import com.habbouniversity.socialservice.dto.FriendshipResponse;
import com.habbouniversity.socialservice.repository.FriendshipRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.Map;
import java.sql.Timestamp;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Service
public class SocialService {

    private final FriendshipRepository repository;
    private final JdbcTemplate jdbcTemplate;

    public SocialService(FriendshipRepository repository, JdbcTemplate jdbcTemplate) {
        this.repository = repository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional
    public FriendshipResponse sendFriendRequest(UUID requesterId, UUID addresseeId) {
        if (requesterId.equals(addresseeId)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No puedes enviarte una solicitud a ti mismo.");
        List<Map<String, Object>> existing = jdbcTemplate.queryForList(
            "SELECT id, requester_id, addressee_id, status, created_at FROM friendships " +
            "WHERE (requester_id = CAST(? AS uuid) AND addressee_id = CAST(? AS uuid)) " +
            "OR (requester_id = CAST(? AS uuid) AND addressee_id = CAST(? AS uuid)) LIMIT 1",
            requesterId.toString(), addresseeId.toString(), addresseeId.toString(), requesterId.toString());
        if (!existing.isEmpty()) {
            Map<String, Object> row = existing.get(0);
            UUID id = (UUID) row.get("id");
            String status = String.valueOf(row.get("status"));
            if ("REJECTED".equals(status)) {
                jdbcTemplate.update(
                    "UPDATE friendships SET requester_id=CAST(? AS uuid), addressee_id=CAST(? AS uuid), status='PENDING', updated_at=now() WHERE id=CAST(? AS uuid)",
                    requesterId.toString(), addresseeId.toString(), id.toString());
                status = "PENDING";
            }
            Timestamp created = (Timestamp) row.get("created_at");
            return new FriendshipResponse(id, requesterId, addresseeId, status, created.toInstant());
        }
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
            "INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at) " +
            "VALUES (CAST(? AS uuid), CAST(? AS uuid), CAST(? AS uuid), 'PENDING', now(), now())",
            id.toString(), requesterId.toString(), addresseeId.toString());
        return new FriendshipResponse(id, requesterId, addresseeId, "PENDING", java.time.Instant.now());
    }

    @Transactional
    public FriendshipResponse respondToRequest(UUID friendshipId, UUID userId, boolean accept) {
        return repository.findById(friendshipId).map(f -> {
            if (!f.getAddresseeId().equals(userId) || f.getStatus() != Friendship.Status.PENDING) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Esta solicitud no te pertenece o ya fue respondida.");
            }
            f.setStatus(accept ? Friendship.Status.ACCEPTED : Friendship.Status.REJECTED);
            return toResponse(repository.save(f));
        }).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitud no encontrada."));
    }

    public List<FriendshipResponse> getFriends(UUID userId) {
        return repository.findFriends(userId).stream().map(this::toResponse).collect(Collectors.toList());
    }

    public List<FriendshipResponse> getPendingRequests(UUID userId) {
        return repository.findPendingRequests(userId).stream().map(this::toResponse).collect(Collectors.toList());
    }

    private FriendshipResponse toResponse(Friendship f) {
        return new FriendshipResponse(f.getId(), f.getRequesterId(), f.getAddresseeId(),
            f.getStatus().name(), f.getCreatedAt());
    }
}
