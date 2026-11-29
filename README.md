# PS048 — On-Demand Construction Equipment Rental & Asset Dispatch System

**buildasset-logistics** — Spring Boot Microservices project.

Manages construction equipment, contractors, rental bookings, and equipment dispatch with service discovery and load-balanced API gateways.

---

## 1. Tech Stack

| Layer | Technology | Version |
|---|---|---|
| Language | Java | **21 (LTS)** |
| Framework | Spring Boot | **3.5.16** |
| Cloud | Spring Cloud | **2025.0.3** |
| Discovery | Netflix Eureka | via Spring Cloud |
| Routing | Spring Cloud Gateway | via Spring Cloud |
| Security | Spring Security + JWT | via Spring Boot |
| Persistence | Spring Data JPA + MySQL | MySQL 9.x |
| Build | Maven | 3.9+ |
| Tests | JUnit 5 + Mockito | via Spring Boot |

---

## 2. Architecture & Load Balancing

```
                      ┌───────────────────────────────────────────┐
   Client ──────────► │             gateway-1 (:9000)             │  PRIMARY entry point
                      │   Contractor / Equipment / Auth APIs      │
                      └─────────────────────┬─────────────────────┘
                                            │  lb://contractor-service
                                            │  lb://equipment-service
                                            │  lb://auth-service
                      ┌─────────────────────▼─────────────────────┐
                      │            eureka-server (:8761)          │  Service registry
                      └─────────────────────┬─────────────────────┘
                                            │  lb://rental-service
                                            │  lb://dispatch-service
   Internal client ─► ┌─────────────────────▼─────────────────────┐
                      │             gateway-2 (:9001)             │  Secondary entry point
                      │        Rental / Dispatch APIs             │
                      └───────────────────────────────────────────┘
```

### Microservices

| Service | Name (Eureka) | Port | Responsibility | Database |
|---|---|---|---|---|
| contractor-service | `contractor-service` | 8081 | Contractor Management | `contractor_db` |
| equipment-service | `equipment-service` | 8082 | Equipment Inventory & CRUD | `equipment_db` |
| rental-service | `rental-service` | 8083 | Equipment Rental & Booking | `rental_db` |
| dispatch-service | `dispatch-service` | 8084 | Equipment Dispatch & Tracking | `dispatch_db` |
| auth-service | `auth-service` | 8085 | User Authentication & JWT | `auth_db` |
| eureka-server | `eureka-server` | 8761 | Service Discovery Registry | — |
| gateway-1 | `gateway-1` | 9000 | Main API Gateway | — |
| gateway-2 | `gateway-2` | 9001 | Secondary API Gateway | — |

---

## 3. Project Structure

```
buildasset-logistics/
│
├── eureka-server/          # Service Registry (Eureka Server :8761)
├── gateway-1/              # Primary Gateway (:9000) -> auth, contractor, equipment
├── gateway-2/              # Secondary Gateway (:9001) -> rental, dispatch
├── contractor-service/     # Contractor Management (:8081)
├── equipment-service/      # Equipment Inventory & Catalog (:8082)
├── rental-service/         # Rental Bookings & Duration/Cost (:8083)
├── dispatch-service/       # Dispatch State Machine & Tracking (:8084)
├── auth-service/           # User Auth & JWT Token Management (:8085)
├── frontend/               # React + Vite UI (mock ↔ live modes)
│
├── start-fleet.sh          # Script to run all services + LB replicas
├── run-all-services.sh     # Maven runner for all services
├── README.md
└── .gitignore
```

---

## 4. Prerequisites

- **Java 21** (`export JAVA_HOME=/Library/Java/JavaVirtualMachines/jdk-21.jdk/Contents/Home`)
- **Maven 3.9+**
- **Node.js 18+** (for frontend)

---

## 5. How to Run Each Service

### 1. Eureka Server (Start First)
```bash
cd eureka-server
mvn spring-boot:run
```
* Dashboard: http://localhost:8761/
* Health: `curl http://localhost:8761/actuator/health`

### 2. Microservices
Run each service in its respective folder:
```bash
# Contractor Service (:8081)
cd contractor-service && mvn spring-boot:run

# Equipment Service (:8082)
cd equipment-service && mvn spring-boot:run

# Rental Service (:8083)
cd rental-service && mvn spring-boot:run

# Dispatch Service (:8084)
cd dispatch-service && mvn spring-boot:run

# Auth Service (:8085)
cd auth-service && mvn spring-boot:run
```

### 3. API Gateways
```bash
# Gateway 1 (:9000)
cd gateway-1 && mvn spring-boot:run

# Gateway 2 (:9001)
cd gateway-2 && mvn spring-boot:run
```

### 4. Or Run the Entire Fleet (with Load Balancing Replica)
```bash
./start-fleet.sh
```

### 5. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run preview   # serves on http://localhost:5173
```

---

## 6. Load Balancing Demo

`contractor-service` supports running multiple replicas simultaneously. Start a second instance on port `8091`:
```bash
cd contractor-service
mvn spring-boot:run -Dspring-boot.run.arguments="--server.port=8091"
```

Verify Eureka shows **2 instances** for `CONTRACTOR-SERVICE`:
* http://localhost:8761/

Verify Round-Robin Load Balancing through `gateway-1`:
```bash
for i in {1..4}; do
  curl -s http://localhost:9000/api/contractors/lb-check | jq '{instancePort, message}'
done
```
Requests will alternate between port `8081` and port `8091`.
