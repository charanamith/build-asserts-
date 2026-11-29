package com.buildasset.equipment.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@RestController
@RequestMapping("/api/equipment")
public class EquipmentController {

    @Value("${server.port}")
    private int serverPort;

    @Value("${spring.application.name}")
    private String appName;

    private final Map<Long, Map<String, Object>> store = new ConcurrentHashMap<>();
    private final AtomicLong seq = new AtomicLong(3);

    public EquipmentController() {
        seed(1L, "CAT 320D Excavator", "Excavator", "Caterpillar", "CAT-320D", 12500.0, "Whitefield, Bengaluru", "AVAILABLE");
        seed(2L, "Komatsu PC210-10", "Excavator", "Komatsu", "KOM-210", 11000.0, "Hinjewadi, Pune", "AVAILABLE");
        seed(3L, "JCB 3DX Super Backhoe", "Backhoe", "JCB", "JCB-3DX", 6500.0, "Sector 62, Noida", "RESERVED");
    }

    private void seed(Long id, String name, String type, String manufacturer, String modelCode, double dailyPrice, String location, String status) {
        Map<String, Object> rec = new LinkedHashMap<>();
        rec.put("id", id);
        rec.put("name", name);
        rec.put("type", type);
        rec.put("manufacturer", manufacturer);
        rec.put("modelCode", modelCode);
        rec.put("dailyPrice", dailyPrice);
        rec.put("location", location);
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
                    .body(Map.of("error", "Equipment not found", "id", id));
        }
        return okHeaders().body(item);
    }

    @GetMapping("/search")
    public ResponseEntity<List<Map<String, Object>>> search(@RequestParam(defaultValue = "") String q) {
        String term = q.trim().toLowerCase();
        List<Map<String, Object>> matches = store.values().stream()
                .filter(e -> term.isEmpty() ||
                        String.valueOf(e.getOrDefault("name", "")).toLowerCase().contains(term) ||
                        String.valueOf(e.getOrDefault("type", "")).toLowerCase().contains(term) ||
                        String.valueOf(e.getOrDefault("manufacturer", "")).toLowerCase().contains(term) ||
                        String.valueOf(e.getOrDefault("location", "")).toLowerCase().contains(term))
                .toList();
        return okHeaders().body(matches);
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, Object> dto) {
        Map<String, String> fields = new LinkedHashMap<>();
        if (isBlank(dto.get("name"))) fields.put("name", "Equipment name is required");
        double price = parseDouble(dto.get("dailyPrice"));
        if (price <= 0) fields.put("dailyPrice", "Daily price must be greater than 0");
        if (!fields.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Validation failed", "fields", fields));
        }

        long id = seq.incrementAndGet();
        Map<String, Object> record = new LinkedHashMap<>();
        record.put("id", id);
        record.put("name", String.valueOf(dto.get("name")).trim());
        record.put("type", isBlank(dto.get("type")) ? "Excavator" : String.valueOf(dto.get("type")).trim());
        record.put("manufacturer", isBlank(dto.get("manufacturer")) ? "Caterpillar" : String.valueOf(dto.get("manufacturer")).trim());
        record.put("modelCode", isBlank(dto.get("modelCode")) ? "" : String.valueOf(dto.get("modelCode")).trim());
        record.put("dailyPrice", price);
        record.put("location", isBlank(dto.get("location")) ? "" : String.valueOf(dto.get("location")).trim());
        record.put("status", isBlank(dto.get("status")) ? "AVAILABLE" : String.valueOf(dto.get("status")).trim());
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
                    .body(Map.of("error", "Equipment not found", "id", id));
        }
        Map<String, Object> updated = new LinkedHashMap<>(existing);
        for (String key : List.of("name", "type", "manufacturer", "modelCode", "location", "status")) {
            if (dto.containsKey(key) && dto.get(key) != null) {
                updated.put(key, String.valueOf(dto.get(key)).trim());
            }
        }
        double updatedPrice = parseDouble(dto.get("dailyPrice"));
        if (updatedPrice > 0) {
            updated.put("dailyPrice", updatedPrice);
        }
        store.put(id, updated);
        return okHeaders().body(updated);
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateStatus(@PathVariable Long id, @RequestBody Map<String, Object> dto) {
        Map<String, Object> existing = store.get(id);
        if (existing == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Equipment not found", "id", id));
        }
        if (isBlank(dto.get("status"))) {
            return ResponseEntity.badRequest().body(Map.of("message", "status is required"));
        }
        Map<String, Object> updated = new LinkedHashMap<>(existing);
        updated.put("status", String.valueOf(dto.get("status")).trim());
        store.put(id, updated);
        return okHeaders().body(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        Map<String, Object> removed = store.remove(id);
        if (removed == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Equipment not found", "id", id));
        }
        return okHeaders().body(Map.of("deleted", true, "id", id));
    }

    private boolean isBlank(Object val) {
        return val == null || String.valueOf(val).trim().isEmpty();
    }

    private double parseDouble(Object val) {
        if (val instanceof Number n) return n.doubleValue();
        if (val == null) return 0;
        try {
            return Double.parseDouble(String.valueOf(val).trim());
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
