package com.habbouniversity.chatservice.service;

import com.habbouniversity.chatservice.domain.Message;
import com.habbouniversity.chatservice.dto.MessageResponse;
import com.habbouniversity.chatservice.dto.SendMessageRequest;
import com.habbouniversity.chatservice.repository.MessageRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ChatService {

    private final MessageRepository repository;

    public ChatService(MessageRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public MessageResponse sendMessage(UUID roomId, UUID userId, String username, SendMessageRequest request) {
        Message message = new Message();
        message.setRoomId(roomId);
        message.setUserId(userId);
        message.setUsername(username);
        message.setContent(request.content());
        message.setCreatedAt(Instant.now());
        message = repository.save(message);
        return toResponse(message);
    }

    public List<MessageResponse> getMessages(UUID roomId, int limit) {
        List<MessageResponse> messages = repository
            .findByRoomIdOrderByCreatedAtDesc(roomId, PageRequest.of(0, limit))
            .stream().map(this::toResponse).collect(Collectors.toList());
        Collections.reverse(messages);
        return messages;
    }

    private MessageResponse toResponse(Message m) {
        return new MessageResponse(m.getId(), m.getRoomId(), m.getUserId(),
            m.getUsername(), m.getContent(), m.getCreatedAt());
    }
}
