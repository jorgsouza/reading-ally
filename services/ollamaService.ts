import axios from 'axios';

// Função para traduzir texto usando o modelo Qwen2.5:7b-instruct via Ollama
export async function translateText(text: string, targetLanguage: string): Promise<string> {
  if (!text) return '';

  // Prompt para tradução
  const prompt = `Traduza o texto abaixo para ${targetLanguage}. Forneça apenas a tradução, sem comentários ou explicações.\n\nTexto: ${text}`;

  try {
    const response = await axios.post('http://localhost:11434/api/generate', {
      model: 'qwen2.5-7b-instruct',
      prompt,
      stream: false
    });
    // O Ollama retorna a resposta em response.data.response
    return response.data.response.trim();
  } catch (error) {
    console.error('Erro ao chamar Ollama:', error);
    throw new Error('Erro ao traduzir com Ollama');
  }
}
