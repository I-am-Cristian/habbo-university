package com.habbouniversity.apigateway.config;

import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import reactor.core.publisher.Mono;

@Configuration
public class UserHeaderFilter {

    @Bean
    public GlobalFilter userHeaderForwardingFilter() {
        return (exchange, chain) -> ReactiveSecurityContextHolder.getContext()
            .map(ctx -> {
                if (ctx.getAuthentication() != null && ctx.getAuthentication().getPrincipal() instanceof Jwt jwt) {
                    String userId = jwt.getSubject();
                    String username = jwt.getClaimAsString("username");
                    return exchange.mutate().request(exchange.getRequest().mutate()
                        .header("X-User-Id", userId != null ? userId : "")
                        .header("X-User-Name", username != null ? username : "")
                        .build()).build();
                }
                return exchange;
            })
            .defaultIfEmpty(exchange)
            .flatMap(chain::filter);
    }
}
