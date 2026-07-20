package com.habbouniversity.authservice.config;

import com.habbouniversity.authservice.domain.UserEntity;
import com.habbouniversity.authservice.service.UserService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class AuthDataSeeder implements ApplicationRunner {

    private final UserService userService;

    @Value("${app.seed.admin.enabled:true}")
    private boolean enabled;

    @Value("${app.seed.admin.email:admin@habbo.com}")
    private String email;

    @Value("${app.seed.admin.username:admin}")
    private String username;

    @Value("${app.seed.admin.password:Habbo123!}")
    private String password;

    public AuthDataSeeder(UserService userService) {
        this.userService = userService;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled) {
            return;
        }

        UserEntity user = userService.findByEmail(email);
        if (user == null) {
            userService.createVerifiedUser(email, username, password);
            return;
        }

        if (!userService.checkPassword(password, user.getPasswordHash())) {
            userService.updatePassword(user, password);
        }
    }
}
