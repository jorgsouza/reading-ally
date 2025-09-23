
import React from 'react';
import Loader from './Loader';
import { ChevronLeftIcon, ChevronRightIcon, SpeakerIcon, CloseIcon, FileIcon, PauseIcon, PlayIcon } from './Icons';
import { Chapter } from '../services/fileParser';
import ChapterList from './ChapterList';
import { SpeechProgress } from '../hooks/useTextToSpeech';
import TextViewer from './TextViewer';

interface Language {
  code: string;
  name: string;
}

interface ReaderViewProps {
  originalText: string;
  translatedText: string;
  isTranslating: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  currentChunk: number;
  totalChunks: number;
  fileName: string;
  onNext: () => void;
  onPrev: () => void;
  onSpeakControl: () => void;
  onReset: () => void;
  targetLanguage: Language;
  setTargetLanguage: (language: Language) => void;
  supportedVoices: SpeechSynthesisVoice[];
  chapters: Chapter[];
  onChapterSelect: (index: number) => void;
  speechProgress: SpeechProgress | null;
}

const LANGUAGES: Language[] = [
    { code: 'pt-BR', name: 'Português (Brasil)' },
    { code: 'en-US', name: 'English (US)' },
    { code: 'es-ES', name: 'Español (España)' },
    { code: 'fr-FR', name: 'Français' },
    { code: 'de-DE', name: 'Deutsch' },
    { code: 'it-IT', name: 'Italiano' },
    { code: 'ja-JP', name: '日本語' },
    { code: 'ko-KR', name: '한국어' },
    { code: 'ru-RU', name: 'Русский' },
];

const ReaderView: React.FC<ReaderViewProps> = ({
  originalText,
  translatedText,
  isTranslating,
  isSpeaking,
  isPaused,
  currentChunk,
  totalChunks,
  fileName,
  onNext,
  onPrev,
  onSpeakControl,
  onReset,
  targetLanguage,
  setTargetLanguage,
  supportedVoices,
  chapters,
  onChapterSelect,
  speechProgress
}) => {
    
    const availableLanguages = LANGUAGES.filter(lang => 
        supportedVoices.some(voice => voice.lang.startsWith(lang.code.split('-')[0]))
    );
    
    const hasChapters = chapters && chapters.length > 0;

    const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const selectedLang = availableLanguages.find(l => l.code === e.target.value);
        if (selectedLang) {
            setTargetLanguage(selectedLang);
        }
    }

    const getSpeakIcon = () => {
        if (isSpeaking && !isPaused) return <PauseIcon className="w-6 h-6" />;
        if (isSpeaking && isPaused) return <PlayIcon className="w-6 h-6" />;
        return <SpeakerIcon className="w-6 h-6" />;
    };

    const progressPercent = speechProgress && speechProgress.textLength > 0
        ? speechProgress.charIndex / speechProgress.textLength
        : null;

  return (
    <div className="flex flex-col space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div className="flex items-center gap-2 text-text-secondary min-w-0">
          <FileIcon className="w-5 h-5 flex-shrink-0"/>
          <p className="font-mono text-sm truncate" title={fileName}>{fileName}</p>
        </div>
        <button
          onClick={onReset}
          className="flex items-center gap-2 px-4 py-2 text-sm bg-red-600/20 text-red-400 rounded-md hover:bg-red-600/40 transition-colors"
        >
          <CloseIcon className="w-4 h-4" />
          <span>Fechar Arquivo</span>
        </button>
      </div>

      <div className={`grid grid-cols-1 ${hasChapters ? 'lg:grid-cols-3' : 'md:grid-cols-2'} gap-6`}>
        {/* Chapter List (conditionally rendered) */}
        {hasChapters && (
            <ChapterList
                chapters={chapters}
                currentChunkIndex={currentChunk - 1} // Pass 0-based index
                onChapterSelect={onChapterSelect}
            />
        )}

        {/* Original Text */}
        <div className="bg-primary p-6 rounded-lg h-80 flex flex-col">
          <h3 className="text-lg font-bold text-text-secondary mb-3">Original</h3>
          <div className="overflow-y-auto flex-grow pr-2 font-serif text-lg leading-relaxed">
             <TextViewer
                text={originalText}
                progressPercent={progressPercent}
                highlightColor="bg-orange-400/30"
             />
          </div>
        </div>

        {/* Translated Text */}
        <div className="bg-primary p-6 rounded-lg h-80 flex flex-col">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-lg font-bold text-text-secondary">Tradução</h3>
            <select
                value={targetLanguage.code}
                onChange={handleLanguageChange}
                className="bg-secondary border border-border-color rounded-md px-3 py-1 text-sm focus:ring-2 focus:ring-accent focus:outline-none"
                >
                {availableLanguages.map(lang => (
                    <option key={lang.code} value={lang.code}>{lang.name}</option>
                ))}
            </select>
          </div>
          <div className="overflow-y-auto flex-grow pr-2 font-serif text-lg leading-relaxed">
            {isTranslating ? (
              <div className="flex items-center justify-center h-full">
                <Loader />
              </div>
            ) : (
                <TextViewer
                    text={translatedText}
                    progressPercent={progressPercent}
                    highlightColor="bg-blue-400/30"
                />
            )}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-primary p-4 rounded-lg flex justify-between items-center">
        <button
          onClick={onPrev}
          disabled={currentChunk <= 1}
          className="p-3 rounded-full bg-secondary hover:bg-accent disabled:bg-border-color disabled:text-text-secondary disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeftIcon className="w-6 h-6" />
        </button>
        <div className="flex flex-col items-center">
          <p className="font-semibold">{currentChunk} / {totalChunks}</p>
          <div className="w-32 h-1 bg-border-color rounded-full mt-2">
            <div className="h-1 bg-accent rounded-full" style={{ width: `${(currentChunk / totalChunks) * 100}%` }}></div>
          </div>
        </div>
        <div className="flex items-center gap-4">
            <button
            onClick={onSpeakControl}
            disabled={(isTranslating || !translatedText) && !isSpeaking}
            className={`p-3 rounded-full bg-secondary hover:bg-accent disabled:bg-border-color disabled:text-text-secondary disabled:cursor-not-allowed transition-colors ${isSpeaking && !isPaused ? 'animate-pulse bg-accent' : ''}`}
            >
                {getSpeakIcon()}
            </button>
            <button
            onClick={onNext}
            disabled={currentChunk >= totalChunks}
            className="p-3 rounded-full bg-secondary hover:bg-accent disabled:bg-border-color disabled:text-text-secondary disabled:cursor-not-allowed transition-colors"
            >
                <ChevronRightIcon className="w-6 h-6" />
            </button>
        </div>
      </div>
    </div>
  );
};

export default ReaderView;
