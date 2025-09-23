#!/usr/bin/env bash
set -euo pipefail

# start_ollama.sh
# Versão adaptada para macOS (abre Docker Desktop se necessário) e Linux.

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

function ensure_docker_running() {
  if ! command -v docker >/dev/null 2>&1; then
    echo "docker não encontrado no PATH. Instale o Docker primeiro." >&2
    return 1
  fi

  if docker info >/dev/null 2>&1; then
    return 0
  fi

  if [ "$(uname)" = "Darwin" ]; then
    echo "Docker não está respondendo. Tentando abrir Docker Desktop..."
    # Tenta abrir o Docker Desktop no macOS
    if open -a Docker >/dev/null 2>&1; then
      echo "Aguardando Docker Desktop iniciar (até 120s)..."
      waited=0
      while ! docker info >/dev/null 2>&1; do
        sleep 2
        waited=$((waited+2))
        if [ $waited -ge 120 ]; then
          echo "Timeout esperando Docker Desktop. Por favor abra o Docker manualmente." >&2
          return 1
        fi
      done
      return 0
    else
      echo "Não foi possível abrir Docker Desktop automaticamente. Inicie o Docker manualmente." >&2
      return 1
    fi
  fi

  echo "Docker não está ativo. Inicie o serviço Docker e tente novamente." >&2
  return 1
}

function dc_up() {
  if docker compose version >/dev/null 2>&1; then
    docker compose up -d
  else
    docker-compose up -d
  fi
}

ensure_docker_running || exit 1

# Sobe o Ollama se necessário
if [ -z "$(docker ps -q -f name=ollama)" ]; then
  echo "Iniciando o container Ollama..."
  dc_up
else
  echo "Ollama já está rodando."
fi

# Aguarda o Ollama ficar pronto
echo "Aguardando Ollama em http://127.0.0.1:11434 ..."
until curl -s http://127.0.0.1:11434/ >/dev/null 2>&1; do
  echo "Aguardando Ollama iniciar..."
  sleep 3
done

echo "Solicitando pull do modelo Qwen2.5-7b-instruct (se aplicável)..."
set +e
docker exec ollama ollama pull qwen2.5-7b-instruct
rc=$?
set -e
if [ $rc -ne 0 ]; then
  echo "Aviso: falha ao solicitar pull do modelo via docker exec (código $rc). Verifique logs no container 'ollama'."
else
  echo "Pull do modelo iniciado com sucesso (ou já presente)."
fi

echo "Tudo pronto! Ollama rodando (se o container iniciou corretamente)."
npm install
npm run dev
