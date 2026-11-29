package com.buildasset.contractor.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@RestController
@RequestMapping("/api/contractors")
public class ContractorController {

    @Value("${server.port}")
    private int serverPort;

    @Value("${spring.application.name}")
    private String appName;

    private final Map<Long, Map<String, Object>> store = new ConcurrentHashMap<>();
    private final AtomicLong seq = new AtomicLong(3);

    public ContractorController() {
        seed(1L, "Rajesh Kumar", "Apex Infra", "rajesh@apexinfra.in", "+91 98765 43210", "LIC-2026-1001", "Bengaluru", "ACTIVE");
        seed(2L, "Ananya Sharma", "BluePeak Builders", "ananya@bluepeak.in", "+91 98111 22334", "LIC-2026-1002", "Hyderabad", "ACTIVE");
        seed(3L, "Vikram Malhotra", "BuildTech Ventures", "vikram@buildtech.in", "+91 99223 34455", "LIC-2026-1003", "Mumbai", "INACTIVE");
    }

    private void seed(Long id, String name, String company, String email, String phone, String licenseNumber, String city, String status) {
        Map<String, Object> rec = new LinkedHashMap<>();
        rec.put("id", id);
        rec.put("name", name);
        rec.put("company", company);
        rec.put("email", email);
        rec.put("phone", phone);
        rec.put("licenseNumber", licenseNumber);
        rec.put("city", city);
        rec.put("status", status);
        rec.put("createdAt", Instant.now().toString());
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
                    .body(Map.of("error", "Contractor not found", "id", id));
        }
        return okHeaders().body(item);
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, Object> dto) {
        Map<String, String> fields = new LinkedHashMap<>();
        if (isBlank(dto.get("name"))) fields.put("name", "Name is required");
        if (isBlank(dto.get("company"))) fields.put("company", "Company is required");
        if (isBlank(dto.get("email"))) fields.put("email", "Email is required");
        if (isBlank(dto.get("phone"))) fields.put("phone", "Phone is required");
        if (!fields.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Validation failed", "fields", fields));
        }

        long id = seq.incrementAndGet();
        Map<String, Object> record = new LinkedHashMap<>();
        record.put("id", id);
        record.put("name", String.valueOf(dto.get("name")).trim());
        record.put("company", String.valueOf(dto.get("company")).trim());
        record.put("email", String.valueOf(dto.get("email")).trim());
        record.put("phone", String.valueOf(dto.get("phone")).trim());
        record.put("licenseNumber", isBlank(dto.get("licenseNumber")) ? "—" : String.valueOf(dto.get("licenseNumber")).trim());
        record.put("city", isBlank(dto.get("city")) ? "" : String.valueOf(dto.get("city")).trim());
        record.put("status", isBlank(dto.get("status")) ? "ACTIVE" : String.valueOf(dto.get("status")).trim());
        record.put("createdAt", Instant.now().toString());

        store.put(id, record);
        return ResponseEntity.status(HttpStatus.CREATED)
                .header("X-Handled-By", appName + ":" + serverPort)
                .header("X-Instance-Port", String.valueOf(serverPort))
                .body(record);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody Map<String, Object> dto) {
        Map<String, Object> existing = store.get(id);
        if (existing == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Contractor not found", "id", id));
        }
        Map<String, Object> updated = new LinkedHashMap<>(existing);
        for (String key : List.of("name", "company", "email", "phone", "licenseNumber", "city", "status")) {
            if (dto.containsKey(key) && dto.get(key) != null) {
                updated.put(key, String.valueOf(dto.get(key)).trim());
            }
        }
        store.put(id, updated);
        return okHeaders().body(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        Map<String, Object> removed = store.remove(id);
        if (removed == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Contractor not found", "id", id));
        }
        return okHeaders().body(Map.of("deleted", true, "id", id));
    }

    private boolean isBlank(Object val) {
        return val == null || String.valueOf(val).trim().isEmpty();
    }
}
