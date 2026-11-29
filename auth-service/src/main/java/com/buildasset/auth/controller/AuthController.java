package com.buildasset.auth.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    @Value("${server.port}")
    private int serverPort;

    @Value("${spring.application.name}")
    private String appName;

    private final Map<String, Map<String, String>> users = new ConcurrentHashMap<>();
    private final Map<String, Map<String, String>> tokens = new ConcurrentHashMap<>();

    public AuthController() {
        users.put("admin", Map.of("username", "admin", "password", "admin123", "role", "ADMIN"));
        users.put("contractor", Map.of("username", "contractor", "password", "contractor123", "role", "CONTRACTOR"));
        users.put("staff", Map.of("username", "staff", "password", "staff123", "role", "STAFF"));
    }

    private ResponseEntity.BodyBuilder okHeaders() {
        return ResponseEntity.ok()
                .header("X-Handled-By", appName + ":" + serverPort)
                .header("X-Instance-Port", String.valueOf(serverPort));
    }

    @GetMapping("/lb-check")
    public ResponseEntity<Map<String, Object>> loadBalanceCheck() {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("service", appName);
        response.put("instancePort", serverPort);
        response.put("instanceId", appName + ":" + serverPort);
        response.put("timestamp", System.currentTimeMillis());
        response.put("message", "Request routed successfully to " + appName + " on port " + serverPort);
        return okHeaders().body(response);
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> dto) {
        String username = dto.get("username") != null ? dto.get("username").trim() : "";
        String password = dto.get("password") != null ? dto.get("password") : "";

        Map<String, String> user = users.get(username);
        if (user == null || !user.get("password").equals(password)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Invalid username or password"));
        }

        String token = "jwt-" + UUID.randomUUID();
        Map<String, String> profile = Map.of(
                "username", user.get("username"),
                "role", user.get("role"),
                "token", token
        );
        tokens.put(token, profile);
        return okHeaders().body(profile);
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody Map<String, String> dto) {
        String username = dto.get("username") != null ? dto.get("username").trim() : "";
        String password = dto.get("password") != null ? dto.get("password") : "";
        String role = dto.getOrDefault("role", "CONTRACTOR").toUpperCase();

        if (username.isEmpty() || password.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "username and password are required"));
        }
        if (users.containsKey(username)) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Username already exists"));
        }

        users.put(username, Map.of("username", username, "password", password, "role", role));
        return ResponseEntity.status(HttpStatus.CREATED)
                .header("X-Handled-By", appName + ":" + serverPort)
                .header("X-Instance-Port", String.valueOf(serverPort))
                .body(Map.of("username", username, "role", role));
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Missing or invalid token"));
        }
        String token = authHeader.substring(7);
        Map<String, String> profile = tokens.get(token);
        if (profile == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Token expired or invalid"));
        }
        return okHeaders().body(profile);
    }
}
