#!/bin/bash
set -e

# Sobe o Ollama
if [ ! $(docker ps -q -f name=ollama) ]; then
  echo "Iniciando o container Ollama..."
  docker-compose up -d
else
  echo "Ollama já está rodando."
fi

# Aguarda o Ollama ficar pronto
until curl -s http://localhost:11434 > /dev/null; do
  echo "Aguardando Ollama iniciar..."
  sleep 3
done

echo "Baixando o modelo Qwen2.5:7b-instruct..."
docker exec ollama ollama pull qwen2.5-7b-instruct

echo "Tudo pronto! Ollama rodando com o modelo Qwen2.5:7b-instruct."
echo "Agora rode: npm install && npm run dev"
