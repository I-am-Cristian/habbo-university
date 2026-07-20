package com.habbouniversity.authservice.service;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.UUID;

@Service
public class JwtService {

    private final PrivateKey privateKey;
    private final long accessTokenExpirationMinutes;
    private final long refreshTokenExpirationDays;

    public JwtService(
            @Value("${jwt.private-key-path}") String privateKeyPath,
            @Value("${jwt.access-token-expiration-minutes}") long accessTokenExpirationMinutes,
            @Value("${jwt.refresh-token-expiration-days}") long refreshTokenExpirationDays
    ) throws Exception {
        this.privateKey = loadPrivateKey(Path.of(privateKeyPath));
        this.accessTokenExpirationMinutes = accessTokenExpirationMinutes;
        this.refreshTokenExpirationDays = refreshTokenExpirationDays;
    }

    public String generateAccessToken(UUID userId, String email, String username) throws JOSEException {
        Instant now = Instant.now();
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .subject(userId.toString())
                .claim("email", email)
                .claim("username", username)
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plusSeconds(accessTokenExpirationMinutes * 60)))
                .build();

        SignedJWT signedJwt = new SignedJWT(new com.nimbusds.jose.JWSHeader(JWSAlgorithm.RS256), claims);
        signedJwt.sign(new RSASSASigner(privateKey));
        return signedJwt.serialize();
    }

    public String generateRefreshToken() {
        return UUID.randomUUID().toString();
    }

    private PrivateKey loadPrivateKey(Path path) throws IOException {
        Path resolvedPath = resolveKeyPath(path);
        if (!Files.exists(resolvedPath)) {
            throw new IOException("JWT private key file not found: " + resolvedPath);
        }

        String content = Files.readString(resolvedPath, StandardCharsets.US_ASCII);
        content = content.replaceAll("-----BEGIN [A-Z ]+-----", "")
                .replaceAll("-----END [A-Z ]+-----", "")
                .replaceAll("\\s+", "");
        byte[] decoded = Base64.getDecoder().decode(content);
        PKCS8EncodedKeySpec keySpec = new PKCS8EncodedKeySpec(decoded);
        try {
            return KeyFactory.getInstance("RSA").generatePrivate(keySpec);
        } catch (Exception e) {
            throw new IOException("Failed to load RSA private key", e);
        }
    }

    private Path resolveKeyPath(Path path) {
        if (path.isAbsolute()) {
            return path.toAbsolutePath().normalize();
        }

        List<Path> candidates = new ArrayList<>();
        Path cwd = Path.of(System.getProperty("user.dir")).toAbsolutePath().normalize();
        candidates.add(cwd.resolve(path).normalize());

        Path current = cwd;
        for (int i = 0; i < 4 && current != null; i++) {
            current = current.getParent();
            if (current != null) {
                candidates.add(current.resolve(path).normalize());
            }
        }

        candidates.add(path.toAbsolutePath().normalize());

        return candidates.stream()
                .filter(Files::exists)
                .findFirst()
                .orElse(candidates.get(0));
    }
}
