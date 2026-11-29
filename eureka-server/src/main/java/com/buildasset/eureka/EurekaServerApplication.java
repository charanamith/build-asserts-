package com.buildasset.eureka;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.netflix.eureka.server.EnableEurekaServer;

/**
 * Eureka Server - the "phone book" of the buildasset-logistics system.
 *
 * <p>Every microservice (contractor-service, equipment-service, rental-service,
 * dispatch-service, auth-service, gateway-1, gateway-2) registers here on startup.
 * Services then look each other up by NAME (e.g. "contractor-service") instead of a hardcoded URL,
 * which is what makes load balancing and dynamic scaling possible.</p>
 */
@SpringBootApplication
@EnableEurekaServer
public class EurekaServerApplication {

    public static void main(String[] args) {
        SpringApplication.run(EurekaServerApplication.class, args);
    }
}
