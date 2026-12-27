import { useCallback, useEffect, useRef, useState } from 'react';

export type VoiceLangMode = 'auto' | 'ta' | 'en';

type SpeechRecognitionResultLike = {
  isFinal?: boolean;
  0?: { transcript: string };
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives?: number;
  onresult: ((event: { results: ArrayLike<SpeechRecognitionResultLike> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

const FRIENDLY_ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone permission denied. Please allow microphone access in your browser settings.',
  'service-not-allowed': 'Speech recognition service is blocked in this browser. Please type your search instead.',
  'audio-capture': 'No microphone detected. Check your audio input device and try again.',
  network: 'Speech recognition requires an active internet connection. Please try again or type your query.',
  'no-speech': 'Did not hear anything clearly. Tap the mic and speak closer to your microphone.',
  'language-not-supported': 'Tamil voice recognition is unavailable in this browser; switching to English/Tanglish mode.',
};

interface UseVoiceSearchOptions {
  onTranscript: (text: string, isFinal: boolean) => void;
  onError?: (message: string, severity?: 'warning' | 'error' | 'info') => void;
  defaultMode?: VoiceLangMode;
}

/**
 * Reusable bilingual Tamil + English + Tanglish voice input hook.
 *
 * Defaults to `auto` (uses `ta-IN` which recognizes spoken Tamil scripts as well as
 * common English food names & numerals; the backend normalizes Tamil, Tanglish, and English).
 * Falls back gracefully to `en-IN` if the browser reports `language-not-supported`.
 */
export function useVoiceSearch({
  onTranscript,
  onError,
  defaultMode = 'auto',
}: UseVoiceSearchOptions) {
  const [mode, setMode] = useState<VoiceLangMode>(defaultMode);
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [lastLangUsed, setLastLangUsed] = useState<string>('ta-IN');
  const [interimText, setInterimText] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fallbackAttemptedRef = useRef(false);

  const onTranscriptRef = useRef(onTranscript);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onTranscriptRef.current = onTranscript;
    onErrorRef.current = onError;
  }, [onTranscript, onError]);

  useEffect(() => {
    const w = window as SpeechWindow;
    setSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    setListening(false);
    setInterimText('');
  }, []);

  const startWithLang = useCallback((langCode: string) => {
    const w = window as SpeechWindow;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      onErrorRef.current?.(
        'Voice input is not supported in this browser. Try Chrome or Edge, or type your request.',
        'warning'
      );
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = langCode;
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 3;
      setLastLangUsed(langCode);

      recognition.onresult = (event) => {
        let finalText = '';
        let interim = '';
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          const chunk = res[0]?.transcript || '';
          if (res.isFinal) finalText += `${chunk} `;
          else interim += `${chunk} `;
        }
        const combined = `${finalText}${interim}`.trim();
        setInterimText(interim.trim());
        if (combined) {
          onTranscriptRef.current(combined, Boolean(finalText && !interim.trim()));
        }
      };

      recognition.onerror = (event) => {
        const code = event.error || 'unknown';
        if (code === 'aborted') {
          setListening(false);
          setInterimText('');
          return;
        }
        if (code === 'language-not-supported' && langCode === 'ta-IN' && !fallbackAttemptedRef.current) {
          fallbackAttemptedRef.current = true;
          onErrorRef.current?.(FRIENDLY_ERRORS[code], 'info');
          setTimeout(() => startWithLang('en-IN'), 150);
          return;
        }
        setListening(false);
        setInterimText('');
        const msg = FRIENDLY_ERRORS[code] || `Voice recognition error (${code}). Please try again or type your search.`;
        onErrorRef.current?.(msg, code === 'no-speech' ? 'warning' : 'error');
      };

      recognition.onend = () => {
        setListening(false);
        setInterimText('');
      };

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setInterimText('');
      onErrorRef.current?.('Could not access microphone. Please check browser permissions.', 'error');
    }
  }, []);

  const toggle = useCallback(() => {
    if (listening) {
      stop();
      return;
    }
    fallbackAttemptedRef.current = false;
    // In 'auto' mode default to ta-IN so Tamil + Tanglish + English food words all transcribe accurately
    const targetLang = mode === 'en' ? 'en-IN' : 'ta-IN';
    startWithLang(targetLang);
  }, [listening, mode, startWithLang, stop]);

  return {
    mode,
    setMode,
    listening,
    supported,
    lastLangUsed,
    interimText,
    toggle,
    stop,
  };
}
