#!/usr/bin/env bash
set -euo pipefail

# start_all.sh
# Versão compatível com macOS (abre Docker Desktop se necessário) e Linux.

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

echo "[start_all] Iniciando stack de serviços..."

function ensure_docker_running() {
  if ! command -v docker >/dev/null 2>&1; then
    echo "[start_all] docker não encontrado no PATH. Instale o Docker primeiro." >&2
    return 1
  fi

  if docker info >/dev/null 2>&1; then
    return 0
  fi

  if [ "$(uname)" = "Darwin" ]; then
    echo "[start_all] Docker não está respondendo. Tentando abrir Docker Desktop..."
    if open -a Docker >/dev/null 2>&1; then
      echo "[start_all] Aguardando Docker Desktop iniciar (até 120s)..."
      waited=0
      while ! docker info >/dev/null 2>&1; do
        sleep 2
        waited=$((waited+2))
        if [ $waited -ge 120 ]; then
          echo "[start_all] Timeout esperando Docker Desktop. Por favor abra o Docker manualmente." >&2
          return 2
        fi
      done
      return 0
    else
      echo "[start_all] Não foi possível abrir Docker Desktop automaticamente. Inicie o Docker manualmente." >&2
      return 2
    fi
  fi

  # Em sistemas Linux, tentamos systemctl, mas falha é aceitável
  if command -v systemctl >/dev/null 2>&1; then
    if ! systemctl is-active --quiet docker 2>/dev/null; then
      echo "[start_all] docker não está ativo. Tentando iniciar via systemctl (pode pedir sudo)"
      sudo systemctl start docker || true
    fi
  fi

  # Se ainda não respondeu, falhe
  if ! docker info >/dev/null 2>&1; then
    echo "[start_all] Docker ainda não responde. Inicie o Docker e reexecute este script." >&2
    return 3
  fi
  return 0
}

function dc_down() {
  if docker compose version >/dev/null 2>&1; then
    docker compose down || true
  else
    docker-compose down || true
  fi
}

function dc_up() {
  if docker compose version >/dev/null 2>&1; then
    docker compose up -d
  else
    docker-compose up -d
  fi
}

ensure_docker_running || exit 1

echo "[start_all] Recriando containers com docker compose..."
dc_down
if ! dc_up; then
  echo "[start_all] Erro ao subir containers com docker compose." >&2
  if docker compose version >/dev/null 2>&1; then
    docker compose logs --tail 50 || true
  else
    docker-compose logs --tail 50 || true
  fi
  echo "[start_all] Continuando para tentativa de iniciar frontend local mesmo assim..."
fi

# 3) Aguardar Ollama responder (timeout configurável)
MAX_WAIT=300
SLEEPT=2
WAITED=0
echo -n "[start_all] Aguardando Ollama (http://127.0.0.1:11434) "
while ! curl -sSf http://127.0.0.1:11434/ >/dev/null 2>&1; do
  printf "."
  sleep "$SLEEPT"
  WAITED=$((WAITED + SLEEPT))
  if [ "$WAITED" -ge "$MAX_WAIT" ]; then
    echo
    echo "[start_all] Timeout esperando Ollama ($MAX_WAIT s). Ver logs para diagnosticar." >&2
    docker logs --tail 200 ollama || true
    break
  fi
done
echo

# 4) Tentar puxar modelo Qwen2.5:7b-instruct (com detecção de erro e retries)
MODEL_CANDIDATES=(
  "qwen2.5-7b-instruct"
  "qwen-2.5-7b-instruct"
  "qwen2.5:7b-instruct"
  "Qwen2.5:7b-instruct"
)

function try_pull_api() {
  local model="$1"
  echo "[start_all] Solicitando pull via API: $model"
  resp=$(curl -sS -X POST http://127.0.0.1:11434/api/pull -H 'Content-Type: application/json' -d "{\"model\":\"$model\"}") || return 1
  echo "$resp"
  if echo "$resp" | grep -qi 'error\|file does not exist' ; then
    return 2
  fi
  return 0
}

if curl -sSf http://127.0.0.1:11434/ >/dev/null 2>&1; then
  echo "[start_all] Ollama online. Tentando puxar modelo via API (candidates: ${MODEL_CANDIDATES[*]})..."
  pulled=false
  for m in "${MODEL_CANDIDATES[@]}"; do
    if try_pull_api "$m"; then
      echo "[start_all] Pull solicitado via API com sucesso para $m (verifique os logs para progresso)."
      target_model="$m"
      pulled=true
      break
    else
      echo "[start_all] Pull falhou para $m, tentando próximo candidato..."
    fi
  done

  if [ "$pulled" = false ]; then
    echo "[start_all] Pull via API falhou para todos os candidatos. Tentando via docker exec (fallback)."
    for m in "${MODEL_CANDIDATES[@]}"; do
      if docker exec -i ollama ollama pull "$m"; then
        echo "[start_all] Pull via docker exec iniciado com sucesso para $m."
        target_model="$m"
        pulled=true
        break
      else
        echo "[start_all] Pull via docker exec falhou para $m"
      fi
    done
  fi

  if [ "$pulled" = true ]; then
    # Aguarda até o modelo aparecer em /api/tags (timeout), mostrando logs periódicos
    echo "[start_all] Aguardando o modelo aparecer em /api/tags... (timeout=$MAX_WAIT s)"
    max_wait=1200
    waited=0
    found=false
    while [ $waited -lt $max_wait ]; do
      if curl -sS http://127.0.0.1:11434/api/tags | grep -qi "$target_model" ; then
        found=true
        break
      fi

      # Mostrar progresso de logs (últimas linhas) para o usuário
      echo "[start_all] --- últimos logs do Ollama (esperando modelo) ---"
      docker logs --tail 30 ollama || true
      echo "[start_all] -----------------------------------------------"

      sleep 3
      waited=$((waited+3))
    done
    if [ "$found" = true ]; then
      echo "[start_all] Modelo $target_model disponível no Ollama."
    else
      echo "[start_all] Timeout aguardando o modelo $target_model ($max_wait s). Verifique os logs do Ollama." >&2
      docker logs --tail 200 ollama || true
    fi
  else
    echo "[start_all] Não foi possível iniciar pull do modelo por API nem por docker exec. Continuando sem modelo." >&2
  fi
else
  echo "[start_all] Ollama não está disponível — não foi possível puxar o modelo automaticamente." >&2
fi

# 5) Instalar dependências e iniciar frontend
echo "[start_all] Instalando dependências (npm install) e iniciando frontend (npm run dev)."
if ! command -v npm >/dev/null 2>&1; then
  echo "[start_all] npm não encontrado. Instale Node.js e npm." >&2
  exit 1
fi

npm install

# Inicia o dev server em foreground (você pode executar em outro terminal se preferir)
npm run dev

# fim
