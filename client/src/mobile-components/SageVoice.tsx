import React, { useEffect, useState, useRef, useCallback } from 'react';
import { X, Mic, MicOff, Volume2, VolumeX, Loader2, Sparkles, Send } from 'lucide-react';

interface SageVoiceProps {
  onClose: () => void;
}

type VoiceStatus = 'idle' | 'listening' | 'thinking' | 'speaking';

interface HistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

export const SageVoice: React.FC<SageVoiceProps> = ({ onClose }) => {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [transcription, setTranscription] = useState('');
  const [promptInput, setPromptInput] = useState('');
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const recognitionRef = useRef<any>(null);
  const historyRef = useRef<HistoryItem[]>([]);
  const mountedRef = useRef(true);

  const speakReply = useCallback(
    (text: string) => {
      if (isMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (mountedRef.current) setStatus('idle');
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-IN';
        utterance.rate = 1.0;
        utterance.onstart = () => {
          if (mountedRef.current) setStatus('speaking');
        };
        utterance.onend = () => {
          if (mountedRef.current) setStatus('idle');
        };
        utterance.onerror = () => {
          if (mountedRef.current) setStatus('idle');
        };
        setStatus('speaking');
        window.speechSynthesis.speak(utterance);
      } catch {
        if (mountedRef.current) setStatus('idle');
      }
    },
    [isMuted]
  );

  const submitTranscript = useCallback(
    async (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned || status === 'thinking') return;

      setStatus('thinking');
      setTranscription(`You: ${cleaned}`);

      try {
        const resp = await fetch('/api/mobile/voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            transcript: cleaned,
            history: historyRef.current.slice(-6),
          }),
        });
        const data = await resp.json().catch(() => ({}));
        const replyText =
          typeof data?.reply === 'string' && data.reply.trim()
            ? data.reply.trim()
            : typeof data?.text === 'string' && data.text.trim()
              ? data.text.trim()
              : 'Our team can help right away on WhatsApp at +91 6284925684.';

        historyRef.current = [
          ...historyRef.current.slice(-6),
          { role: 'user', text: cleaned },
          { role: 'assistant', text: replyText },
        ];
        if (mountedRef.current) {
          setTranscription(`You: ${cleaned}\nSage: ${replyText}`);
          speakReply(replyText);
        }
      } catch {
        const fallback = 'Could not reach the voice assistant right now. Try again or message WhatsApp +91 6284925684.';
        if (mountedRef.current) {
          setTranscription(fallback);
          setStatus('idle');
        }
      }
    },
    [speakReply, status]
  );

  const startListening = useCallback(() => {
    if (typeof window === 'undefined') return;
    const SpeechRecognitionCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setSpeechSupported(false);
      setStatus('idle');
      return;
    }

    try {
      window.speechSynthesis?.cancel();
      recognitionRef.current?.stop?.();
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => {
        if (mountedRef.current) setStatus('listening');
      };
      recognition.onresult = (event: any) => {
        const spoken = String(event?.results?.[0]?.[0]?.transcript || '').trim();
        if (spoken) {
          void submitTranscript(spoken);
        } else if (mountedRef.current) {
          setStatus('idle');
        }
      };
      recognition.onerror = () => {
        if (mountedRef.current) setStatus('idle');
      };
      recognition.onend = () => {
        if (mountedRef.current && status === 'listening') {
          setStatus('idle');
        }
      };
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setStatus('idle');
    }
  }, [status, submitTranscript]);

  useEffect(() => {
    mountedRef.current = true;
    const hasSpeech =
      typeof window !== 'undefined' &&
      Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    setSpeechSupported(hasSpeech);
    if (hasSpeech) {
      startListening();
    }
    return () => {
      mountedRef.current = false;
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // Ignore speech stop errors on unmount
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleMic = () => {
    if (!speechSupported) return;
    if (status === 'listening') {
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // Ignore stop errors
      }
      setStatus('idle');
    } else {
      startListening();
    }
  };

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (nextMuted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      if (status === 'speaking') setStatus('idle');
    }
  };

  const handleClose = () => {
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // Ignore stop errors
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    onClose();
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptInput.trim() || status === 'thinking') return;
    const text = promptInput;
    setPromptInput('');
    void submitTranscript(text);
  };

  const headline =
    status === 'listening'
      ? "I'm Listening..."
      : status === 'thinking'
        ? 'Thinking...'
        : status === 'speaking'
          ? 'Speaking...'
          : speechSupported
            ? 'Tap Mic to Speak'
            : 'Type to Talk to Sage';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bruno Voice Assistant"
      className="fixed inset-0 z-[300] bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-between py-8 px-5 overflow-y-auto"
    >
      <div className="w-full max-w-md flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-red-400 animate-pulse" />
          <span className="text-[11px] font-black uppercase tracking-[0.2em] text-red-400">
            Bruno Voice
          </span>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close voice assistant"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-white/10 rounded-full text-white border border-white/15 active:scale-90 transition-all"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex flex-col items-center justify-center relative my-3">
        <div
          className={`w-24 h-24 rounded-full flex items-center justify-center border-2 transition-all duration-500 ${
            status === 'listening'
              ? 'bg-red-500/20 border-red-400 shadow-[0_0_40px_rgba(239,68,68,0.4)] animate-pulse'
              : status === 'speaking'
                ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_40px_rgba(16,185,129,0.35)] animate-pulse'
                : 'bg-white/5 border-white/15'
          }`}
        >
          {status === 'thinking' ? (
            <Loader2 className="w-8 h-8 text-white animate-spin" />
          ) : (
            <Volume2 className="w-8 h-8 text-white" />
          )}
        </div>

        <div className="mt-5 text-center space-y-1.5">
          <h2 className="text-xl font-black text-white tracking-tight">{headline}</h2>
          <p className="text-neutral-400 font-mono text-[11px] uppercase tracking-wider">
            {speechSupported ? 'Tap mic or type below' : 'Type below to ask by voice API'}
          </p>
        </div>
      </div>

      <div className="w-full max-w-md space-y-4">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 min-h-[88px] flex items-center justify-center text-center">
          <p className="text-gray-200 text-sm font-medium whitespace-pre-line">
            {transcription || "Ask 'What does SEO Fix cost?' or 'How do I get more leads?'"}
          </p>
        </div>

        <form onSubmit={handleFormSubmit} className="flex gap-2">
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            maxLength={1000}
            placeholder="Or type your question here..."
            className="flex-1 min-h-[44px] rounded-full bg-white/10 border border-white/15 px-4 py-2.5 text-sm text-white placeholder:text-gray-400 focus:outline-none focus:border-red-400"
          />
          <button
            type="submit"
            disabled={!promptInput.trim() || status === 'thinking'}
            aria-label="Send voice question"
            className="min-w-[44px] min-h-[44px] px-4 rounded-full bg-red-600 text-white disabled:opacity-40 flex items-center justify-center"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

        <div className="flex justify-center gap-4 pt-1">
          <button
            type="button"
            onClick={toggleMic}
            disabled={!speechSupported || status === 'thinking'}
            aria-label={status === 'listening' ? 'Stop microphone' : 'Start microphone'}
            className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-gray-200 border border-white/15 disabled:opacity-40"
          >
            {status === 'listening' ? <Mic className="w-5 h-5 text-red-400" /> : <MicOff className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[48px] px-8 rounded-full bg-red-600 text-white font-bold text-xs uppercase tracking-wider"
          >
            End Voice
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute voice output' : 'Mute voice output'}
            className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-gray-200 border border-white/15"
          >
            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
