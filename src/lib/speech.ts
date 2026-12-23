import type { Language } from './languages';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const KEY = 'wordplay-speech';
const RECORDING_WAIT_MS = 3000;
interface Settings {
  /** Chosen voice for each language. */
  voices: Partial<Record<Language, string>>;
  rate: number;
}

function readSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings> & { voice?: string };
    const voices = s.voices && typeof s.voices === 'object' ? s.voices : s.voice ? { en: s.voice } : {};
    return { voices, rate: s.rate === 0.7 ? 0.7 : 1 };
  } catch {
    return { voices: {}, rate: 1 };
  }
}

/** On-device voices first, because online ones send the sentence to the browser's maker. */
export function sortVoices(voices: SpeechSynthesisVoice[], language: Language = 'en'): SpeechSynthesisVoice[] {
  const rank = (v: SpeechSynthesisVoice) => (v.localService ? 0 : 2) + (/^(?:en[-_](?:US|GB)|es[-_]ES|fr[-_]FR|de[-_]DE)/i.test(v.lang) ? 0 : 1);
  return voices.filter((v) => v.lang.toLowerCase().split(/[-_]/)[0] === language).sort((a, b) => rank(a) - rank(b));
}

export function voiceLabel(v: SpeechSynthesisVoice): string {
  const name = v.name.replace(/^(Microsoft|Google)\s+/i, '').replace(/\s+(Online\b.*|-\s.*)$/i, '');
  const region = v.lang.split(/[-_]/)[1]?.toUpperCase();
  const short = region === 'GB' ? 'UK' : region;
  return short && !name.toUpperCase().split(' ').includes(short) ? `${short}, ${name}` : name;
}

export interface Speech {
  voices: SpeechSynthesisVoice[];
  voice: SpeechSynthesisVoice | undefined;
  rate: number;
  /** Id of the button that is currently talking. */
  speaking: string | null;
  toggle: (id: string, text: string, recording?: string) => void;
  stop: () => void;
  setVoice: (uri: string) => void;
  setRate: (rate: number) => void;
}

export function useSpeech(language: Language): Speech {
  const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis;
  const [all, setAll] = useState<SpeechSynthesisVoice[]>(() => synth?.getVoices() ?? []);
  const [settings, setSettings] = useState(readSettings);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const current = useRef<{ id: string; audio?: HTMLAudioElement } | null>(null);

  useEffect(() => {
    if (!synth) return;
    const load = () => setAll(synth.getVoices());
    load();
    synth.addEventListener('voiceschanged', load);
    return () => {
      synth.removeEventListener('voiceschanged', load);
      synth.cancel();
    };
  }, [synth]);
  useEffect(() => () => current.current?.audio?.pause(), []);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // Not remembered, but still usable.
    }
  }, [settings]);

  const voices = useMemo(() => sortVoices(all, language), [all, language]);
  const voice = voices.find((v) => v.voiceURI === settings.voices[language]) ?? voices[0];

  const stop = useCallback(() => {
    current.current?.audio?.pause();
    current.current = null;
    setSpeaking(null);
    synth?.cancel();
  }, [synth]);

  const toggle = (id: string, text: string, recording?: string) => {
    const wasPlaying = current.current?.id === id;
    stop();
    if (wasPlaying || !text.trim()) return;
    if (!recording) return speak(id, text);
    const audio = new Audio(recording);
    audio.playbackRate = settings.rate;
    const mine = { id, audio };
    current.current = mine;
    setSpeaking(id);
    audio.onended = () => current.current === mine && stop();
    // If the recording fails or is slow to start, the device voice takes over.
    const giveUp = () => {
      if (current.current !== mine) return;
      audio.pause();
      speak(id, text);
    };
    const timer = setTimeout(giveUp, RECORDING_WAIT_MS);
    audio.play().then(() => clearTimeout(timer), () => {
      clearTimeout(timer);
      giveUp();
    });
  };

  const speak = (id: string, text: string) => {
    if (!synth || !voice) return stop();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = settings.rate;
    const mine = { id };
    // A replaced sentence reports its end late, so only the current one may clear the button.
    utterance.onend = utterance.onerror = () => {
      if (current.current !== mine) return;
      current.current = null;
      setSpeaking(null);
    };
    current.current = mine;
    setSpeaking(id);
    synth.speak(utterance);
  };

  const change = (patch: Partial<Settings>) => {
    stop();
    setSettings((s) => ({ ...s, ...patch }));
  };

  return {
    voices,
    voice,
    rate: settings.rate,
    speaking,
    toggle,
    stop,
    setVoice: (uri) => change({ voices: { ...settings.voices, [language]: uri } }),
    setRate: (rate) => change({ rate }),
  };
}
