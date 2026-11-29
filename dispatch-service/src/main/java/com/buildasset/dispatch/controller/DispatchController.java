package com.buildasset.dispatch.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@RestController
@RequestMapping("/api/dispatch")
public class DispatchController {

    @Value("${server.port}")
    private int serverPort;

    @Value("${spring.application.name}")
    private String appName;

    private final Map<Long, Map<String, Object>> store = new ConcurrentHashMap<>();
    private final AtomicLong seq = new AtomicLong(2);

    private static final Map<String, List<String>> ALLOWED_TRANSITIONS = Map.of(
            "PENDING", List.of("APPROVED", "CANCELLED"),
            "APPROVED", List.of("IN_TRANSIT", "CANCELLED"),
            "IN_TRANSIT", List.of("DELIVERED", "CANCELLED"),
            "DELIVERED", List.of("RETURNED"),
            "RETURNED", List.of(),
            "CANCELLED", List.of()
    );

    public DispatchController() {
        seed(1L, 1L, "CAT 320D Excavator", "Rajesh Kumar", "Whitefield, Bengaluru", "PENDING", "Gate 2 delivery before 10 AM");
        seed(2L, 2L, "Komatsu PC210-10", "Ananya Sharma", "Hinjewadi, Pune", "RETURNED", "Returned in good condition");
    }

    private void seed(Long id, Long rentalId, String equipmentName, String contractorName, String siteLocation, String status, String notes) {
        String now = Instant.now().toString();
        Map<String, Object> rec = new LinkedHashMap<>();
        rec.put("id", id);
        rec.put("rentalId", rentalId);
        rec.put("equipmentName", equipmentName);
        rec.put("contractorName", contractorName);
        rec.put("siteLocation", siteLocation);
        rec.put("status", status);
        rec.put("notes", notes);
        rec.put("createdAt", now);
        rec.put("updatedAt", now);
        store.put(id, rec);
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

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> list() {
        List<Map<String, Object>> result = new ArrayList<>(store.values());
        result.sort((a, b) -> Long.compare(((Number) b.get("id")).longValue(), ((Number) a.get("id")).longValue()));
        return okHeaders().body(result);
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getById(@PathVariable Long id) {
        Map<String, Object> item = store.get(id);
        if (item == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Dispatch not found", "id", id));
        }
        return okHeaders().body(item);
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, Object> dto) {
        if (dto.get("rentalId") == null || dto.get("siteLocation") == null || String.valueOf(dto.get("siteLocation")).trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "rentalId and siteLocation are required"));
        }

        long id = seq.incrementAndGet();
        long rentalId = ((Number) dto.get("rentalId")).longValue();
        String now = Instant.now().toString();

        Map<String, Object> rec = new LinkedHashMap<>();
        rec.put("id", id);
        rec.put("rentalId", rentalId);
        rec.put("equipmentName", dto.getOrDefault("equipmentName", "Rental #" + rentalId + " Equipment"));
        rec.put("contractorName", dto.getOrDefault("contractorName", "Rental #" + rentalId + " Contractor"));
        rec.put("siteLocation", String.valueOf(dto.get("siteLocation")).trim());
        rec.put("status", "PENDING");
        rec.put("notes", dto.get("notes") != null ? String.valueOf(dto.get("notes")).trim() : "");
        rec.put("createdAt", now);
        rec.put("updatedAt", now);

        store.put(id, rec);
        return ResponseEntity.status(HttpStatus.CREATED)
                .header("X-Handled-By", appName + ":" + serverPort)
                .header("X-Instance-Port", String.valueOf(serverPort))
                .body(rec);
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateStatus(@PathVariable Long id, @RequestBody Map<String, Object> dto) {
        Map<String, Object> existing = store.get(id);
        if (existing == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Dispatch not found", "id", id));
        }

        String currentStatus = String.valueOf(existing.get("status"));
        String nextStatus = dto.get("status") != null ? String.valueOf(dto.get("status")).trim() : "";

        List<String> allowed = ALLOWED_TRANSITIONS.getOrDefault(currentStatus, List.of());
        if (!allowed.contains(nextStatus)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Invalid state transition: " + currentStatus + " -> " + nextStatus));
        }

        Map<String, Object> updated = new LinkedHashMap<>(existing);
        updated.put("status", nextStatus);
        if (dto.get("notes") != null) {
            updated.put("notes", String.valueOf(dto.get("notes")).trim());
        }
        updated.put("updatedAt", Instant.now().toString());
        store.put(id, updated);
        return okHeaders().body(updated);
    }

    @PutMapping("/{id}/return")
    public ResponseEntity<?> completeReturn(@PathVariable Long id) {
        return updateStatus(id, Map.of("status", "RETURNED"));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        Map<String, Object> removed = store.remove(id);
        if (removed == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Dispatch not found", "id", id));
        }
        return okHeaders().body(Map.of("deleted", true, "id", id));
    }
}
