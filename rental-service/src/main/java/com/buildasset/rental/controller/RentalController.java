package com.buildasset.rental.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@RestController
@RequestMapping("/api/rentals")
public class RentalController {

    @Value("${server.port}")
    private int serverPort;

    @Value("${spring.application.name}")
    private String appName;

    private final Map<Long, Map<String, Object>> store = new ConcurrentHashMap<>();
    private final AtomicLong seq = new AtomicLong(2);

    public RentalController() {
        LocalDate today = LocalDate.now();
        seed(1L, 1L, "Rajesh Kumar", 1L, "CAT 320D Excavator", 12500.0, today.minusDays(2).toString(), today.plusDays(3).toString(), "ONGOING");
        seed(2L, 2L, "Ananya Sharma", 2L, "Komatsu PC210-10", 11000.0, today.minusDays(10).toString(), today.minusDays(5).toString(), "COMPLETED");
    }

    private void seed(Long id, Long contractorId, String contractorName, Long equipmentId, String equipmentName, double dailyPrice, String startDate, String endDate, String status) {
        long days = ChronoUnit.DAYS.between(LocalDate.parse(startDate), LocalDate.parse(endDate)) + 1;
        Map<String, Object> rec = new LinkedHashMap<>();
        rec.put("id", id);
        rec.put("contractorId", contractorId);
        rec.put("contractorName", contractorName);
        rec.put("equipmentId", equipmentId);
        rec.put("equipmentName", equipmentName);
        rec.put("dailyPrice", dailyPrice);
        rec.put("startDate", startDate);
        rec.put("endDate", endDate);
        rec.put("rentalDays", days);
        rec.put("totalCost", dailyPrice * days);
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
                    .body(Map.of("error", "Rental not found", "id", id));
        }
        return okHeaders().body(item);
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, Object> dto) {
        if (dto.get("contractorId") == null || dto.get("equipmentId") == null || dto.get("startDate") == null || dto.get("endDate") == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "contractorId, equipmentId, startDate, and endDate are required"));
        }

        Long contractorId = ((Number) dto.get("contractorId")).longValue();
        Long equipmentId = ((Number) dto.get("equipmentId")).longValue();
        LocalDate start = LocalDate.parse(String.valueOf(dto.get("startDate")));
        LocalDate end = LocalDate.parse(String.valueOf(dto.get("endDate")));

        if (end.isBefore(start)) {
            return ResponseEntity.badRequest().body(Map.of("message", "endDate must be on or after startDate"));
        }

        // Check overlapping ONGOING bookings for the same equipment
        for (Map<String, Object> existing : store.values()) {
            if ("ONGOING".equals(existing.get("status")) &&
                    equipmentId.equals(((Number) existing.get("equipmentId")).longValue())) {
                LocalDate exStart = LocalDate.parse(String.valueOf(existing.get("startDate")));
                LocalDate exEnd = LocalDate.parse(String.valueOf(existing.get("endDate")));
                if (!end.isBefore(exStart) && !start.isAfter(exEnd)) {
                    return ResponseEntity.status(HttpStatus.CONFLICT)
                            .body(Map.of("message", "Equipment is already booked for overlapping dates (Rental #" + existing.get("id") + ")"));
                }
            }
        }

        long days = ChronoUnit.DAYS.between(start, end) + 1;
        double dailyPrice = dto.get("dailyPrice") instanceof Number n ? n.doubleValue() : 10000.0;

        long id = seq.incrementAndGet();
        Map<String, Object> rec = new LinkedHashMap<>();
        rec.put("id", id);
        rec.put("contractorId", contractorId);
        rec.put("contractorName", dto.getOrDefault("contractorName", "Contractor #" + contractorId));
        rec.put("equipmentId", equipmentId);
        rec.put("equipmentName", dto.getOrDefault("equipmentName", "Equipment #" + equipmentId));
        rec.put("dailyPrice", dailyPrice);
        rec.put("startDate", start.toString());
        rec.put("endDate", end.toString());
        rec.put("rentalDays", days);
        rec.put("totalCost", dailyPrice * days);
        rec.put("status", "ONGOING");
        rec.put("createdAt", Instant.now().toString());

        store.put(id, rec);
        return ResponseEntity.status(HttpStatus.CREATED)
                .header("X-Handled-By", appName + ":" + serverPort)
                .header("X-Instance-Port", String.valueOf(serverPort))
                .body(rec);
    }

    @PutMapping("/{id}/cancel")
    public ResponseEntity<?> cancel(@PathVariable Long id) {
        Map<String, Object> existing = store.get(id);
        if (existing == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Rental not found", "id", id));
        }
        Map<String, Object> updated = new LinkedHashMap<>(existing);
        updated.put("status", "CANCELLED");
        store.put(id, updated);
        return okHeaders().body(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        Map<String, Object> removed = store.remove(id);
        if (removed == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Rental not found", "id", id));
        }
        return okHeaders().body(Map.of("deleted", true, "id", id));
    }
}
