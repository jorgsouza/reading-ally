import { useState, useEffect } from 'react';
import axios from 'axios';

export interface OllamaStatus {
  online: boolean;
  models: string[];
  lastError?: string | null;
}

const DEFAULT_POLL = 5000;

export default function useOllamaStatus(pollInterval = DEFAULT_POLL) {
  const [status, setStatus] = useState<OllamaStatus>({ online: false, models: [], lastError: null });

  useEffect(() => {
    let mounted = true;

    async function fetchStatus() {
      try {
        const root = await axios.get('http://127.0.0.1:11434/', { timeout: 2000 });
        if (!mounted) return;
        if (root && root.status === 200) {
          // fetch tags
          try {
            const tags = await axios.get('http://127.0.0.1:11434/api/tags', { timeout: 4000 });
            if (!mounted) return;
            const models: string[] = (tags.data?.models || []).map((m: any) => m.name || m.model).filter(Boolean);
            setStatus({ online: true, models, lastError: null });
          } catch (err: any) {
            if (!mounted) return;
            setStatus({ online: true, models: [], lastError: `Erro ao listar modelos: ${err?.message || err}` });
          }
        } else {
          setStatus({ online: false, models: [], lastError: 'Ollama retornou status inesperado' });
        }
      } catch (err: any) {
        if (!mounted) return;
        setStatus({ online: false, models: [], lastError: err?.message || String(err) });
      }
    }

    fetchStatus();
    const id = setInterval(fetchStatus, pollInterval);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, [pollInterval]);

  return status;
}
