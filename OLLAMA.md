Instruções de integração com Ollama

Resumo
- O serviço `services/ollamaService.ts` foi atualizado para detectar erros de memória retornados pelo Ollama, procurar por modelos locais compatíveis (que caibam na memória disponível) e, se configurado, solicitar pull automático de modelos fallback via API.

Variáveis de ambiente
- `OLLAMA_URL` (opcional): URL base do Ollama. Padrão: `http://localhost:11434`.
- `OLLAMA_MODEL` (opcional): modelo preferido a ser usado. Padrão: `qwen2.5:7b-instruct`.
- `OLLAMA_AUTO_PULL` (opcional): `true` para permitir que o serviço solicite pulls de modelos fallback automaticamente. Padrão: `false`.
- `OLLAMA_FALLBACK_MODELS` (opcional): lista separada por vírgulas de modelos (identificadores) a tentar puxar como fallback, por exemplo: `mistral-small:latest, vicuna-7b:latest`.

Comportamento do fallback
1. Tenta gerar com o `OLLAMA_MODEL`.
2. Se a API retornar um erro indicando falta de memória, o serviço:
   - Consulta `/api/tags` e tenta escolher um modelo local cujo `size` seja menor ou igual à memória disponível reportada pelo erro.
   - Se não achar um modelo local adequado e `OLLAMA_AUTO_PULL=true`, solicita `POST /api/pull` para cada modelo listado em `OLLAMA_FALLBACK_MODELS`, aguarda o modelo aparecer em `/api/tags` e tenta gerar com ele.
3. Se tudo falhar, o serviço lança erro com detalhes sobre memória necessária/ disponível.

Como testar manualmente (recomendações)
1. Inicie o Ollama (ex.: `./start_ollama.sh` ou `./start_all.sh`).
2. Verifique que o Ollama responde:

```bash
curl -i $OLLAMA_URL/
```

3. Liste modelos locais:

```bash
curl -sS $OLLAMA_URL/api/tags | jq '.'
```

4. Para testar o fluxo de fallback automático (exemplo):

```bash
export OLLAMA_AUTO_PULL=true
export OLLAMA_FALLBACK_MODELS="qwen2.1-small:latest, some-other-small:latest"
export OLLAMA_MODEL="qwen2.5:7b-instruct"
# Em seguida rode a sua aplicação (ou um script que invoque translateText) para acionar o comportamento
npm run dev
```

Notas
- O serviço depende da resposta textual de erro do Ollama para detectar a situação de falta de memória — a regex usada procura por mensagens no formato `requires more system memory (X GiB) than is available (Y GiB)`.
- Se você preferir que o `start_all.sh` já configure valores padrão para os fallbacks, posso atualizar o script para exportar `OLLAMA_AUTO_PULL` e `OLLAMA_FALLBACK_MODELS` com exemplos.
- Se quiser, posso também implementar um fallback mais agressivo: tentar baixar automaticamente uma lista pública de modelos menores e testar até encontrar um que rode — isso exige internet no host e pode levar tempo.

Se precisar que eu configure `start_all.sh` para tentar pull automático de um modelo menor por padrão, diga qual(s) modelo(s) você prefere tentar como fallback e eu atualizo o script e testo o pull aqui.
