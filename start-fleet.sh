#!/bin/bash
JAVA_BIN="/Library/Java/JavaVirtualMachines/jdk-21.jdk/Contents/Home/bin/java"

echo "Starting contractor-service (instance 1, port 8081)..."
$JAVA_BIN -Xms64m -Xmx128m -jar contractor-service/target/contractor-service-1.0.0.jar --server.port=8081 > /tmp/contractor-service-8081.log 2>&1 &

echo "Starting contractor-service (instance 2, port 8091 - load balancer replica)..."
$JAVA_BIN -Xms64m -Xmx128m -jar contractor-service/target/contractor-service-1.0.0.jar --server.port=8091 > /tmp/contractor-service-8091.log 2>&1 &

echo "Starting equipment-service (port 8082)..."
$JAVA_BIN -Xms64m -Xmx128m -jar equipment-service/target/equipment-service-1.0.0.jar --server.port=8082 > /tmp/equipment-service-8082.log 2>&1 &

echo "Starting rental-service (port 8083)..."
$JAVA_BIN -Xms64m -Xmx128m -jar rental-service/target/rental-service-1.0.0.jar --server.port=8083 > /tmp/rental-service-8083.log 2>&1 &

echo "Starting dispatch-service (port 8084)..."
$JAVA_BIN -Xms64m -Xmx128m -jar dispatch-service/target/dispatch-service-1.0.0.jar --server.port=8084 > /tmp/dispatch-service-8084.log 2>&1 &

echo "Starting auth-service (port 8085)..."
$JAVA_BIN -Xms64m -Xmx128m -jar auth-service/target/auth-service-1.0.0.jar --server.port=8085 > /tmp/auth-service-8085.log 2>&1 &

sleep 3

echo "Starting gateway-1 (port 9000)..."
$JAVA_BIN -Xms64m -Xmx128m -jar gateway-1/target/gateway-1-1.0.0.jar --server.port=9000 > /tmp/gateway-1-9000.log 2>&1 &

echo "Starting gateway-2 (port 9001)..."
$JAVA_BIN -Xms64m -Xmx128m -jar gateway-2/target/gateway-2-1.0.0.jar --server.port=9001 > /tmp/gateway-2-9001.log 2>&1 &

wait
