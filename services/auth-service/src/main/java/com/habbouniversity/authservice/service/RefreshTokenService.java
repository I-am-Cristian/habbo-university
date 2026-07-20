package com.habbouniversity.authservice.service;

import com.habbouniversity.authservice.domain.RefreshTokenEntity;
import com.habbouniversity.authservice.domain.UserEntity;
import com.habbouniversity.authservice.repository.RefreshTokenRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
public class RefreshTokenService {

    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtService jwtService;

    public RefreshTokenService(RefreshTokenRepository refreshTokenRepository, JwtService jwtService) {
        this.refreshTokenRepository = refreshTokenRepository;
        this.jwtService = jwtService;
    }

    public RefreshTokenEntity createRefreshToken(UserEntity user) {
        String token = jwtService.generateRefreshToken();
        RefreshTokenEntity refreshToken = new RefreshTokenEntity(
                UUID.randomUUID(),
                user,
                token,
                Instant.now().plusSeconds(7L * 24 * 60 * 60)
        );
        return refreshTokenRepository.save(refreshToken);
    }
}
