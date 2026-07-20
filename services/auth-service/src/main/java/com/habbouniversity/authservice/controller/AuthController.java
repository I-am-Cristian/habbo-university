package com.habbouniversity.authservice.controller;

import com.habbouniversity.authservice.dto.AuthRequest;
import com.habbouniversity.authservice.dto.AuthResponse;
import com.habbouniversity.authservice.dto.RegisterRequest;
import com.habbouniversity.authservice.dto.VerifyEmailRequest;
import com.habbouniversity.authservice.dto.ResendVerificationRequest;
import com.habbouniversity.authservice.domain.UserEntity;
import com.habbouniversity.authservice.service.JwtService;
import com.habbouniversity.authservice.service.RefreshTokenService;
import com.habbouniversity.authservice.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.http.HttpStatus;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/auth")
@Validated
public class AuthController {

    private final UserService userService;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;

    public AuthController(UserService userService, JwtService jwtService, RefreshTokenService refreshTokenService) {
        this.userService = userService;
        this.jwtService = jwtService;
        this.refreshTokenService = refreshTokenService;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody AuthRequest request) throws Exception {

        UserEntity user = userService.findByEmail(request.email());
        if (user == null || !userService.checkPassword(request.password(), user.getPasswordHash())) {
            return ResponseEntity.status(401).build();
        }
        if (!user.isEmailVerified()) {
            return ResponseEntity.status(403).build();
        }

        String accessToken = jwtService.generateAccessToken(user.getId(), user.getEmail(), user.getUsername());
        String refreshToken = refreshTokenService.createRefreshToken(user).getToken();

        return ResponseEntity.ok(new AuthResponse(accessToken, refreshToken));
    }

    @PostMapping("/register")
    public ResponseEntity<Void> register(@Valid @RequestBody RegisterRequest request) {
        if (userService.findByEmail(request.email()) != null) {
            return ResponseEntity.badRequest().build();
        }

        userService.createUser(request.email(), request.username(), request.password());
        return ResponseEntity.status(HttpStatus.ACCEPTED).build();
    }

    @PostMapping("/verify-email")
    public ResponseEntity<AuthResponse> verifyEmail(@Valid @RequestBody VerifyEmailRequest request) throws Exception {
        UserEntity user = userService.verifyEmail(request.email(), request.code());
        String accessToken = jwtService.generateAccessToken(user.getId(), user.getEmail(), user.getUsername());
        String refreshToken = refreshTokenService.createRefreshToken(user).getToken();
        return ResponseEntity.ok(new AuthResponse(accessToken, refreshToken));
    }

    @PostMapping("/resend-verification")
    public ResponseEntity<Void> resendVerification(@Valid @RequestBody ResendVerificationRequest request) {
        userService.resendVerification(request.email());
        return ResponseEntity.accepted().build();
    }
}
