# Como rodar com Ollama (Qwen2.5:7b-instruct)

## Pré-requisitos
- Docker instalado
- Node.js e npm instalados

## Subindo o Ollama com o modelo Qwen2.5:7b-instruct

1. Puxe a imagem do Ollama:
   ```bash
   docker pull ollama/ollama:latest
   ```
2. Rode o container Ollama:
   ```bash
   docker run -d --name ollama -p 11434:11434 ollama/ollama:latest
   ```
3. Baixe o modelo Qwen2.5:7b-instruct dentro do container:
   ```bash
   docker exec -it ollama ollama pull qwen2.5-7b-instruct
   ```

## Rodando a aplicação

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Inicie a aplicação:
   ```bash
   npm run dev
   ```

A aplicação irá se conectar ao Ollama via http://localhost:11434/api/generate para tradução.

---

**Observação:** O modelo Qwen2.5:7b-instruct requer ~7–10 GB de RAM para funcionar.
