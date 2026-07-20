package com.habbouniversity.authservice.service;

import com.habbouniversity.authservice.domain.UserEntity;
import com.habbouniversity.authservice.repository.UserRepository;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.UUID;
import java.security.SecureRandom;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final JavaMailSender mailSender;
    private final SecureRandom secureRandom = new SecureRandom();

    @Value("${app.mail.from}")
    private String mailFrom;

    public UserService(UserRepository userRepository, JavaMailSender mailSender) {
        this.userRepository = userRepository;
        this.mailSender = mailSender;
        this.passwordEncoder = new BCryptPasswordEncoder(12);
    }

    public UserEntity createUser(String email, String username, String password) {
        String normalizedEmail = email.trim().toLowerCase();
        UserEntity user = new UserEntity(
                UUID.randomUUID(),
                normalizedEmail,
                passwordEncoder.encode(password),
                username,
                Instant.now(),
                true
        );
        user.setEmailVerified(false);
        UserEntity saved = userRepository.save(user);
        sendVerificationCode(saved, false);
        return saved;
    }

    public UserEntity createVerifiedUser(String email, String username, String password) {
        UserEntity user = new UserEntity(UUID.randomUUID(), email.trim().toLowerCase(),
                passwordEncoder.encode(password), username, Instant.now(), true);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    public UserEntity findByEmail(String email) {
        return userRepository.findByEmail(email.trim().toLowerCase()).orElse(null);
    }

    public boolean checkPassword(String rawPassword, String encodedPassword) {
        if (rawPassword == null) return false;
        String cleanedPassword = rawPassword.trim();
        return passwordEncoder.matches(cleanedPassword, encodedPassword);
    }

    public UserEntity updatePassword(UserEntity user, String password) {
        user.setPasswordHash(passwordEncoder.encode(password));
        return userRepository.save(user);
    }

    public void resendVerification(String email) {
        UserEntity user = findByEmail(email);
        if (user == null || user.isEmailVerified()) return;
        sendVerificationCode(user, true);
    }

    public UserEntity verifyEmail(String email, String code) {
        UserEntity user = findByEmail(email);
        if (user == null || user.isEmailVerified()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Código inválido.");
        }
        if (user.getVerificationCodeExpiresAt() == null || user.getVerificationCodeExpiresAt().isBefore(Instant.now())
                || user.getVerificationCodeHash() == null || !passwordEncoder.matches(code, user.getVerificationCodeHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El código es inválido o expiró.");
        }
        user.setEmailVerified(true);
        user.setVerificationCodeHash(null);
        user.setVerificationCodeExpiresAt(null);
        return userRepository.save(user);
    }

    private void sendVerificationCode(UserEntity user, boolean enforceCooldown) {
        Instant now = Instant.now();
        if (enforceCooldown && user.getVerificationCodeSentAt() != null
                && user.getVerificationCodeSentAt().plusSeconds(60).isAfter(now)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Espera un minuto antes de solicitar otro código.");
        }
        String code = String.format("%06d", secureRandom.nextInt(1_000_000));
        user.setVerificationCodeHash(passwordEncoder.encode(code));
        user.setVerificationCodeExpiresAt(now.plusSeconds(15 * 60));
        user.setVerificationCodeSentAt(now);
        userRepository.save(user);

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(mailFrom);
        message.setTo(user.getEmail());
        message.setSubject("Código de verificación - Habbo University");
        message.setText("Tu código de verificación es: " + code + "\n\nExpira en 15 minutos. Si no creaste esta cuenta, ignora este correo.");
        mailSender.send(message);
    }
}
