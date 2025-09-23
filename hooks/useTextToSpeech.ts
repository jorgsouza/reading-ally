
import { useState, useEffect, useCallback } from 'react';

export interface SpeechProgress {
  charIndex: number;
  textLength: number;
}

const useTextToSpeech = () => {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [supportedVoices, setSupportedVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speechProgress, setSpeechProgress] = useState<SpeechProgress | null>(null);

  const pause = useCallback(() => {
    if (window.speechSynthesis && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, []);

  const resume = useCallback(() => {
    if (window.speechSynthesis && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  }, []);

  const stop = useCallback(() => {
    if (typeof window.speechSynthesis === 'undefined') return;
    window.speechSynthesis.cancel();
    // Reset state immediately and forcefully.
    setIsSpeaking(false);
    setIsPaused(false);
    setSpeechProgress(null);
  }, []);

  useEffect(() => {
    const loadVoices = () => {
      if (typeof window.speechSynthesis !== 'undefined') {
        setSupportedVoices(window.speechSynthesis.getVoices());
      }
    };

    loadVoices();
    if (typeof window.speechSynthesis !== 'undefined' && window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    const handleBeforeUnload = () => {
        if (typeof window.speechSynthesis !== 'undefined') {
            window.speechSynthesis.cancel();
        }
    }
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      stop();
    };
  }, [stop]);

  const speak = useCallback((text: string, lang: string) => {
    if (!text || typeof window.speechSynthesis === 'undefined') {
      return;
    }
    stop();

    const voice = supportedVoices.find(v => v.lang === lang) || 
                  supportedVoices.find(v => v.lang.startsWith(lang.split('-')[0]));
    
    const utteranceQueue: SpeechSynthesisUtterance[] = [];
    // This regex matches sequences of non-terminator characters followed by one or more terminators,
    // or sequences of non-terminators at the end of the string.
    const sentenceRegex = /[^.!?\n]+(?:[.!?\n]|$)+/g;
    let match;

    // Use a regex loop to get sentences and their exact start indices, which is more robust than indexOf.
    while ((match = sentenceRegex.exec(text)) !== null) {
      const sentenceText = match[0];
      const sentenceStartIndex = match.index;
      const trimmedSentence = sentenceText.trim();

      if (trimmedSentence.length === 0) {
        continue;
      }
      
      const utterance = new SpeechSynthesisUtterance(trimmedSentence);
      if (voice) {
        utterance.voice = voice;
      }
      utterance.lang = lang;
      utterance.pitch = 1;
      utterance.rate = 1;
      utterance.volume = 1;

      // Calculate the offset of the trimmed sentence within its original (untrimmed) substring.
      const leadingSpaces = sentenceText.indexOf(trimmedSentence);

      utterance.onboundary = (event) => {
        // The global index is the start of the original sentence substring,
        // plus the offset of the trimmed sentence within that substring, plus the word's char index.
        const globalCharIndex = sentenceStartIndex + leadingSpaces + event.charIndex;
        setSpeechProgress({ charIndex: globalCharIndex, textLength: text.length });
      };

      utterance.onerror = (event) => {
        const synthesisError = event as SpeechSynthesisErrorEvent;
        // The 'interrupted' error is expected when speech is cancelled manually.
        if (synthesisError.error === 'interrupted') {
          return;
        }
        console.error(
          'SpeechSynthesisUtterance.onerror - Error:', synthesisError.error, 
          'Text:', `"${synthesisError.utterance.text}"`
        );
        stop();
      };
      
      utteranceQueue.push(utterance);
    }

    if (utteranceQueue.length === 0) {
      return;
    }

    // Set start and end handlers on the first and last utterances in the queue.
    utteranceQueue[0].onstart = () => {
      setIsSpeaking(true);
      setIsPaused(false);
    };
    
    utteranceQueue[utteranceQueue.length - 1].onend = () => {
      setIsSpeaking(false);
      setIsPaused(false);
      setSpeechProgress(null); // Clear highlight when finished
    };

    // Speak all utterances in the queue
    utteranceQueue.forEach(utterance => {
      window.speechSynthesis.speak(utterance);
    });

  }, [supportedVoices, stop]);


  return { speak, pause, resume, stop, isSpeaking, isPaused, supportedVoices, speechProgress };
};

export default useTextToSpeech;