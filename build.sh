#!/bin/bash
git pull && docker build -t kits:latest . && docker stack deploy -c docker-compose.yml kits && docker service update --force --image kits:latest kits_kits
