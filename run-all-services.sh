#!/bin/bash
export JAVA_HOME=/Library/Java/JavaVirtualMachines/jdk-21.jdk/Contents/Home

services=("contractor-service" "equipment-service" "rental-service" "dispatch-service" "auth-service" "gateway-1" "gateway-2")

for s in "${services[@]}"; do
  echo "Starting $s..."
  (cd "$s" && mvn spring-boot:run -Dspring-boot.run.jvmArguments="-Xms64m -Xmx128m") > "/tmp/$s.log" 2>&1 &
done

wait
