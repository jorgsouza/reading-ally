import React, { useState } from 'react';
import useOllamaStatus from '../hooks/useOllamaStatus';

const OllamaStatusBar: React.FC = () => {
  const { online, models, lastError } = useOllamaStatus(5000);
  const [showLogs, setShowLogs] = useState(false);

  const primaryModel = models && models.length > 0 ? models[0] : null;

  return (
    <div className="w-full mb-4">
      <div className="flex items-center justify-between bg-secondary p-3 rounded-md">
        <div className="flex items-center gap-3">
          <div className={`w-3 h-3 rounded-full ${online ? 'bg-green-400' : 'bg-red-500'}`} />
          <div>
            <div className="text-sm font-medium">Ollama: {online ? 'Online' : 'Offline'}</div>
            <div className="text-xs text-text-secondary">{primaryModel ? `Modelo: ${primaryModel}` : 'Nenhum modelo disponível'}</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowLogs(v => !v)}
            className="text-sm px-3 py-1 bg-primary/30 rounded-md hover:bg-primary/50 transition-colors"
          >
            {showLogs ? 'Ocultar logs' : 'Mostrar diagnóstico'}
          </button>
        </div>
      </div>

      {showLogs && (
        <div className="mt-2 bg-primary p-3 rounded-md text-sm text-text-secondary">
          <div className="mb-2">
            <strong>Diagnóstico rápido:</strong>
          </div>
          <div className="mb-1">Online: {String(online)}</div>
          <div className="mb-1">Modelos disponíveis: {models.length > 0 ? models.join(', ') : 'nenhum'}</div>
          <div className="mb-2">Último erro: {lastError || '—'}</div>

          <div className="text-xs text-text-secondary/80">
            Nota: por segurança o frontend não busca logs do container diretamente. Para ver logs completos do Ollama no host, execute:
            <pre className="mt-2 p-2 bg-secondary rounded text-xs">docker logs -f ollama</pre>
            Ou, se estiver usando Docker Desktop, abra a interface do Docker e procure o container <code>ollama</code>.
          </div>
        </div>
      )}
    </div>
  );
};

export default OllamaStatusBar;
