import React, { useState, useEffect, useCallback } from 'react';
import FileUpload from './components/FileUpload';
import ReaderView from './components/ReaderView';
import { parseFile, Chapter } from './services/fileParser';
import { translateText } from './services/geminiService';
import useTextToSpeech from './hooks/useTextToSpeech';
import useDebounce from './hooks/useDebounce';
import OllamaStatusBar from './components/OllamaStatusBar';
import useOllamaStatus from './hooks/useOllamaStatus';

type View = 'upload' | 'reading';

const App: React.FC = () => {
  const [view, setView] = useState<View>('upload');
  const [chunks, setChunks] = useState<string[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [currentChunkIndex, setCurrentChunkIndex] = useState(0);
  const [translatedText, setTranslatedText] = useState('');
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [targetLanguage, setTargetLanguage] = useState({ code: 'pt-BR', name: 'Português (Brasil)' });
  const [fileName, setFileName] = useState('');

  // Cache for translations to avoid repeated API calls.
  // Key: `${chunkIndex}-${languageCode}`, Value: translated text
  const [translationCache, setTranslationCache] = useState<Map<string, string>>(new Map());

  const { speak, pause, resume, stop, isSpeaking, isPaused, supportedVoices, speechProgress } = useTextToSpeech();
  const ollamaStatus = useOllamaStatus();
  
  // Debounce rapid navigation to prevent hitting API rate limits.
  const debouncedChunkIndex = useDebounce(currentChunkIndex, 500);

  const handleFileChange = async (file: File) => {
    if (!file) return;

    setIsLoadingFile(true);
    setError(null);
    setFileName(file.name);
    setTranslationCache(new Map()); // Clear cache for new file

    try {
      const { textChunks, chapters: fileChapters } = await parseFile(file);
      
      if (textChunks.length === 0) {
        throw new Error("Não foi possível extrair texto do arquivo ou o arquivo está vazio.");
      }
      
      setChunks(textChunks);
      setChapters(fileChapters);
      setCurrentChunkIndex(0);
      setView('reading');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocorreu um erro desconhecido ao processar o arquivo.');
      setView('upload');
    } finally {
      setIsLoadingFile(false);
    }
  };
  
  // This effect handles translation requests.
  // It uses a cache to avoid re-translating and debounces to prevent rapid-fire requests.
  useEffect(() => {
    if (view === 'reading' && chunks.length > 0) {
      stop(); // Stop any ongoing speech when the chunk or language changes.

      const cacheKey = `${debouncedChunkIndex}-${targetLanguage.code}`;

      // First, check if the translation is already in the cache.
      if (translationCache.has(cacheKey)) {
        setTranslatedText(translationCache.get(cacheKey)!);
        setError(null);
        setIsTranslating(false);
        return;
      }

      const translateChunk = async () => {
        setIsTranslating(true);
        setError(null);
        try {
          const textToTranslate = chunks[debouncedChunkIndex];
          const translation = await translateText(textToTranslate, targetLanguage.name);
          setTranslatedText(translation);
          
          // Store the new translation in the cache.
          setTranslationCache(prevCache => new Map(prevCache).set(cacheKey, translation));

        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : 'Falha ao traduzir.';
          // Provide a user-friendly error for rate limiting.
          if (errorMessage.includes("429") || errorMessage.includes("RESOURCE_EXHAUSTED")) {
            setError("Muitas solicitações de tradução. Por favor, aguarde um momento.");
          } else {
            setError("Falha ao traduzir. Verifique sua conexão e tente novamente.");
          }
          setTranslatedText('');
        } finally {
          setIsTranslating(false);
        }
      };

      translateChunk();
    }
  }, [view, debouncedChunkIndex, targetLanguage.code, targetLanguage.name, chunks, stop, translationCache]);


  const handleNext = () => {
    if (currentChunkIndex < chunks.length - 1) {
      setCurrentChunkIndex(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentChunkIndex > 0) {
      setCurrentChunkIndex(prev => prev - 1);
    }
  };
  
  const handleChapterSelect = (index: number) => {
    if (index >= 0 && index < chunks.length) {
      setCurrentChunkIndex(index);
    }
  };

  const handleSpeakControl = () => {
    if (isSpeaking && !isPaused) {
      pause();
    } else if (isSpeaking && isPaused) {
      resume();
    } else if (translatedText) {
      speak(translatedText, targetLanguage.code);
    }
  };

  const handleReset = () => {
    stop();
    setView('upload');
    setChunks([]);
    setChapters([]);
    setCurrentChunkIndex(0);
    setTranslatedText('');
    setError(null);
    setFileName('');
    setTranslationCache(new Map()); // Clear cache
  };

  return (
    <div className="bg-primary text-text-primary min-h-screen font-sans flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-7xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-bold text-white">
            Leitor Assistido com <span className="text-accent">IA</span>
          </h1>
          <p className="text-text-secondary mt-2 text-lg">
            Traduza e ouça seus documentos em qualquer idioma.
          </p>
        </header>
        <main className="bg-secondary rounded-xl shadow-2xl p-6 sm:p-8 transition-all duration-500 ease-in-out">
          <OllamaStatusBar />
          {view === 'upload' ? (
            <FileUpload 
              onFileChange={handleFileChange} 
              isLoading={isLoadingFile} 
              error={error}
            />
          ) : (
            <ReaderView
              originalText={chunks[currentChunkIndex]}
              translatedText={translatedText}
              isTranslating={isTranslating}
              isSpeaking={isSpeaking}
              isPaused={isPaused}
              currentChunk={currentChunkIndex + 1}
              totalChunks={chunks.length}
              onNext={handleNext}
              onPrev={handlePrev}
              onSpeakControl={handleSpeakControl}
              onReset={handleReset}
              targetLanguage={targetLanguage}
              setTargetLanguage={setTargetLanguage}
              supportedVoices={supportedVoices}
              fileName={fileName}
              chapters={chapters}
              onChapterSelect={handleChapterSelect}
              speechProgress={speechProgress}
            />
          )}
        </main>
      </div>
    </div>
  );
};

export default App;