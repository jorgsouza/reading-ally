import axios from 'axios';

const OLLAMA_BASE = (process.env.OLLAMA_URL as string) || 'http://localhost:11434';
const DEFAULT_MODEL = (process.env.OLLAMA_MODEL as string) || 'qwen2.5:7b-instruct';
const AUTO_PULL = (process.env.OLLAMA_AUTO_PULL as string) === 'true';
let FALLBACK_MODELS: string[] = ((process.env.OLLAMA_FALLBACK_MODELS as string) || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

// Se não foram fornecidos fallbacks via env, use uma lista de exemplos de modelos menores
if (FALLBACK_MODELS.length === 0) {
  FALLBACK_MODELS = [
    // Exemplos: ajustar conforme disponibilidade no seu repositório Ollama
    'qwen2.1-small',
    'mistral-small',
    'ggml-alpaca-3b'
  ];
}

async function getTags() {
  const resp = await axios.get(`${OLLAMA_BASE}/api/tags`);
  return resp.data.models || [];
}

async function pullModel(model: string) {
  return axios.post(`${OLLAMA_BASE}/api/pull`, { model });
}

async function waitForModel(model: string, timeoutMs = 120_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const tags = await getTags();
    if (tags.some((m: any) => (m.name || m.model) === model)) return true;
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}

function parseMemoryError(msg: string) {
  // Exemplo de mensagem: "model requires more system memory (5.1 GiB) than is available (2.0 GiB)"
  const rx = /requires more system memory \(([\d.]+)\s*GiB\) than is available \(([\d.]+)\s*GiB\)/i;
  const m = rx.exec(msg);
  if (!m) return null;
  return {
    requiredGiB: parseFloat(m[1]),
    availableGiB: parseFloat(m[2]),
  };
}

async function tryGenerateModel(model: string, prompt: string) {
  const resp = await axios.post(`${OLLAMA_BASE}/api/generate`, {
    model,
    prompt,
    stream: false,
  });
  return resp.data.response && resp.data.response.trim();
}

// Função principal para traduzir texto usando Ollama com fallback automático
export async function translateText(text: string, targetLanguage: string): Promise<string> {
  if (!text) return '';

  const prompt = `Traduza o texto abaixo para ${targetLanguage}. Forneça apenas a tradução, sem comentários ou explicações.\n\nTexto: ${text}`;

  const preferred = DEFAULT_MODEL;

  // 1) Tenta gerar com modelo preferido
  try {
    const out = await tryGenerateModel(preferred, prompt);
    if (out) return out;
  } catch (err: any) {
    const msg = err?.response?.data?.error || err?.message || String(err);
    console.warn('[ollamaService] generate error:', msg);

    // 2) Se for erro de memória, tenta encontrar um modelo local que caiba
    const parsed = typeof msg === 'string' ? parseMemoryError(msg) : null;
    if (parsed) {
      const availableBytes = parsed.availableGiB * 1024 * 1024 * 1024;
      try {
        const tags = await getTags();
        // Filtra modelos locais que caibam na memória disponível
        const candidates = (tags as any[])
          .filter((t) => typeof t.size === 'number' && t.size <= availableBytes)
          .sort((a, b) => b.size - a.size); // prefere o maior que caiba

        if (candidates.length > 0) {
          const chosen = candidates[0];
          const chosenName = chosen.name || chosen.model;
          console.info(`[ollamaService] usando modelo local compatível: ${chosenName}`);
          try {
            const out2 = await tryGenerateModel(chosenName, prompt);
            if (out2) return out2;
          } catch (err2: any) {
            console.warn('[ollamaService] falha ao gerar com modelo local escolhido:', err2?.response?.data?.error || err2?.message || err2);
          }
        }
      } catch (e) {
        console.warn('[ollamaService] erro ao consultar /api/tags:', e);
      }

      // 3) Se config permitir auto-pull, tenta puxar modelos fallback configurados
      if (AUTO_PULL && FALLBACK_MODELS.length > 0) {
        for (const m of FALLBACK_MODELS) {
          try {
            console.info(`[ollamaService] solicitando pull do modelo fallback: ${m}`);
            await pullModel(m);
            const ok = await waitForModel(m, 2 * 60_000);
            if (ok) {
              try {
                const out3 = await tryGenerateModel(m, prompt);
                if (out3) return out3;
              } catch (err3: any) {
                console.warn(`[ollamaService] geração falhou com modelo pullado ${m}:`, err3?.response?.data?.error || err3?.message || err3);
                // se falhar por memória, continue para próximo fallback
              }
            } else {
              console.warn(`[ollamaService] timeout esperando modelo ${m} aparecer em /api/tags`);
            }
          } catch (pullErr) {
            console.warn(`[ollamaService] pull falhou para ${m}:`, pullErr?.response?.data || pullErr?.message || pullErr);
          }
        }
      }

      // 4) sem fallback disponível/funcionando, reportar erro detalhado
      throw new Error(`Modelo '${preferred}' requer ${parsed.requiredGiB} GiB mas apenas ${parsed.availableGiB} GiB disponíveis. Nenhum fallback automático funcionou.`);
    }

    // Se não for erro de memória, ou parse falhou, lança erro genérico
    throw new Error(`Erro ao gerar com Ollama: ${msg}`);
  }

  // Caso nenhum retorno tenha sido obtido (comportamento improvável), lança erro
  throw new Error('Nenhuma resposta do Ollama ao tentar traduzir o texto.');
}
