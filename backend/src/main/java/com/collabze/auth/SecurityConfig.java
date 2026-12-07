package com.collabze.auth;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.servlet.HandlerExceptionResolver;

/**
 * HTTP security rules.
 * <p>
 * The API is stateless: no server session, no login form. Requests authenticate with a JWT in the
 * {@code Authorization: Bearer} header, checked by Spring's OAuth2 resource server support. CSRF protection is off
 * because browsers never attach that header on their own; the two endpoints that rely on the refresh cookie
 * check the {@code Origin} header instead (see {@code AuthController}).
 * <p>
 * Security errors happen in a servlet filter, before Spring MVC runs, so {@code @RestControllerAdvice}
 * would never see them. We forward them to MVC's exception resolver, which returns the same
 * {@code ProblemDetail} body as every other error.
 */
@Configuration(proxyBeanMethods = false)
class SecurityConfig {

    private static final String CHANGE_PASSWORD = "/api/v1/auth/change-password";

    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver exceptionResolver) throws Exception {
        AuthenticationEntryPoint toProblemDetail =
                (request, response, ex) -> exceptionResolver.resolveException(request, response, null, ex);
        http
                .csrf(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                        .requestMatchers("/error").permitAll()
                        // WebSocket handshake; the STOMP CONNECT frame carries the token (StompAuthInterceptor).
                        .requestMatchers("/ws").permitAll()
                        .requestMatchers(HttpMethod.POST, CHANGE_PASSWORD).authenticated()
                        .requestMatchers("/api/v1/auth/**").permitAll()
                        // Public reads: skills, member profiles and their projects, uploaded files (avatars), ideas.
                        .requestMatchers(HttpMethod.GET, "/api/v1/skills", "/api/v1/users/*", "/api/v1/users/*/projects",
                                "/api/v1/files/**", "/api/v1/ideas", "/api/v1/ideas/*")
                        .permitAll()
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth -> oauth
                        .bearerTokenResolver(bearerTokenResolver())
                        .authenticationEntryPoint(toProblemDetail)
                        .jwt(Customizer.withDefaults()))
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint(toProblemDetail)
                        .accessDeniedHandler((request, response, ex) ->
                                exceptionResolver.resolveException(request, response, null, ex)));
        return http.build();
    }

    /**
     * Ignores the bearer header on the public auth endpoints. Otherwise an expired access token, which the client
     * may still send, would make {@code /refresh} fail with 401 before it could issue a new one.
     */
    private static BearerTokenResolver bearerTokenResolver() {
        DefaultBearerTokenResolver standard = new DefaultBearerTokenResolver();
        return request -> {
            String path = request.getRequestURI();
            if (path.startsWith("/api/v1/auth/") && !path.equals(CHANGE_PASSWORD)) {
                return null;
            }
            return standard.resolve(request);
        };
    }
}
