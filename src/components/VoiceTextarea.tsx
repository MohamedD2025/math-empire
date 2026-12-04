import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { Loader2, Mic, MicOff, Square } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { transcribeAudio } from "@/lib/transcription.functions";

type SpeechRecognitionAlternativeLike = { transcript: string };
type SpeechRecognitionResultLike = {
  readonly 0: SpeechRecognitionAlternativeLike;
  readonly isFinal: boolean;
};
type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
};
type SpeechRecognitionErrorEventLike = { error: string };

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
};

type BrowserWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  webkitAudioContext?: typeof AudioContext;
};

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const browserWindow = window as BrowserWindow;
  return browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition ?? null;
}

function canRecord() {
  if (typeof window === "undefined") return false;
  const browserWindow = window as BrowserWindow;
  const hasMic = typeof navigator.mediaDevices?.getUserMedia === "function";
  return hasMic && Boolean(window.AudioContext ?? browserWindow.webkitAudioContext);
}

function joinText(existing: string, addition: string) {
  const add = addition.trim();
  if (!add) return existing;
  if (!existing.trim()) return add;
  const needsSpace = !/\s$/.test(existing);
  const needsPeriod = /[A-Za-z0-9,)"']$/.test(existing.trimEnd());
  return `${existing.trimEnd()}${needsPeriod ? "." : ""}${needsSpace ? " " : ""}${add}`;
}

/** Deterministic fixes applied to any transcript before it is committed. */
const REPLACEMENTS: Array<[RegExp, string]> = [
  [/\b(um+|uh+|erm+|hmm+)\b[,.]?\s*/gi, ""],
  [/\byou know\b,?\s*/gi, ""],
  [/\bin voice\b/gi, "invoice"],
  [/\bre tainer\b/gi, "retainer"],
  [/\bdead line\b/gi, "deadline"],
  [/\bmile stone\b/gi, "milestone"],
  [/\bde liverables\b/gi, "deliverables"],
  [/\bup work\b/gi, "Upwork"],
  [/\bfive er\b/gi, "Fiverr"],
  [/\bpay pal\b/gi, "PayPal"],
  [/\bfig ma\b/gi, "Figma"],
  [/\bword press\b/gi, "WordPress"],
  [/\bn d a\b/gi, "NDA"],
  [/\bs e o\b/gi, "SEO"],
  [/\s+([,.;:!?])/g, "$1"],
  [/([,.;:!?])([A-Za-z])/g, "$1 $2"],
  [/\s{2,}/g, " "],
];

function cleanTranscript(text: string) {
  let out = text;
  for (const [pattern, replacement] of REPLACEMENTS) out = out.replace(pattern, replacement);
  out = out.trim();
  if (!out) return out;
  out = out.charAt(0).toUpperCase() + out.slice(1);
  return out;
}

/** Downsample mono float PCM and encode a standard 16-bit WAV file. */
function encodeWav(chunks: Float32Array[], sampleRate: number, targetRate = 16000) {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const merged = new Float32Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  const ratio = sampleRate / targetRate;
  const outLength = ratio > 1 ? Math.floor(merged.length / ratio) : merged.length;
  const samples = new Float32Array(outLength);
  if (ratio > 1) {
    for (let i = 0; i < outLength; i += 1) {
      const start = Math.floor(i * ratio);
      const end = Math.min(merged.length, Math.floor((i + 1) * ratio));
      let sum = 0;
      let count = 0;
      for (let j = start; j < end; j += 1) {
        sum += merged[j] ?? 0;
        count += 1;
      }
      samples[i] = count ? sum / count : 0;
    }
  } else {
    samples.set(merged);
  }

  const rate = ratio > 1 ? targetRate : sampleRate;
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeString = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(pos + i, str.charCodeAt(i));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let pos = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    pos += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

async function blobToBase64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

type Props = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  className: string;
  /** Short description of the field, used to improve transcription accuracy. */
  fieldLabel?: string;
  /** Optional key handler on the textarea (e.g. Enter to submit). */
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  /** Disables typing (voice input stays available unless also listening). */
  disabled?: boolean;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
};

export function VoiceTextarea({
  id,
  value,
  onChange,
  rows = 4,
  placeholder,
  className,
  fieldLabel,
  onKeyDown,
  disabled,
  textareaRef,
}: Props) {
  const transcribe = useServerFn(transcribeAudio);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [interim, setInterim] = useState("");
  const [supported, setSupported] = useState(true);
  const [mode, setMode] = useState<"record" | "browser" | "none">("record");

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseRef = useRef("");
  const finalRef = useRef("");
  const valueRef = useRef(value);
  valueRef.current = value;

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const nodeRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const pcmRef = useRef<Float32Array[]>([]);

  useEffect(() => {
    if (canRecord()) {
      setMode("record");
      setSupported(true);
    } else if (getRecognitionCtor()) {
      setMode("browser");
      setSupported(true);
    } else {
      setMode("none");
      setSupported(false);
    }
  }, []);

  const teardownRecording = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    try {
      nodeRef.current?.disconnect();
      sourceRef.current?.disconnect();
    } catch {
      /* ignore */
    }
    nodeRef.current = null;
    sourceRef.current = null;
    const ctx = ctxRef.current;
    ctxRef.current = null;
    ctx?.close().catch(() => undefined);
  };

  useEffect(() => {
    return () => {
      const rec = recognitionRef.current;
      if (rec) {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        try {
          rec.abort();
        } catch {
          /* ignore */
        }
      }
      teardownRecording();
    };
  }, []);

  // ---------- High-accuracy path: record + AI transcription ----------

  const startRecording = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch {
      toast.error(
        "Microphone access was blocked. Allow microphone permission in your browser settings to use voice input.",
      );
      return;
    }

    try {
      const browserWindow = window as BrowserWindow;
      const AudioContextCtor = window.AudioContext ?? browserWindow.webkitAudioContext;
      if (!AudioContextCtor) throw new Error("Audio recording is not supported in this browser.");
      const ctx = new AudioContextCtor();
      const source = ctx.createMediaStreamSource(stream);
      const node = ctx.createScriptProcessor(4096, 1, 1);
      pcmRef.current = [];
      node.onaudioprocess = (e) => {
        pcmRef.current.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      };
      source.connect(node);
      node.connect(ctx.destination);

      streamRef.current = stream;
      ctxRef.current = ctx;
      sourceRef.current = source;
      nodeRef.current = node;
      setListening(true);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      toast.error("Voice input could not start. Please try again or type your answer.");
    }
  };

  const stopRecording = async () => {
    const sampleRate = ctxRef.current?.sampleRate ?? 48000;
    const chunks = pcmRef.current;
    pcmRef.current = [];
    teardownRecording();
    setListening(false);

    const blob = encodeWav(chunks, sampleRate);
    if (blob.size < 4096) {
      toast.message("We didn't hear anything. Tap the microphone and try again.");
      return;
    }

    setTranscribing(true);
    try {
      const audioBase64 = await blobToBase64(blob);
      const result = await transcribe({
        data: {
          audioBase64,
          context: fieldLabel,
          previousText: valueRef.current.slice(-600),
        },
      });
      const text = cleanTranscript(result?.text ?? "");
      if (!text) {
        toast.message("We couldn't make out any speech. Tap the microphone and try again.");
        return;
      }
      onChange(joinText(valueRef.current, text));
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Voice transcription failed. You can keep typing normally.";
      toast.error(message);
    } finally {
      setTranscribing(false);
    }
  };

  // ---------- Fallback path: browser speech recognition ----------

  const startBrowser = () => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setSupported(false);
      toast.error(
        "Voice input is not supported in this browser. Please type your answer, or try Chrome, Edge, or Safari.",
      );
      return;
    }

    let rec: SpeechRecognitionLike;
    try {
      rec = new Ctor();
    } catch {
      toast.error(
        "Voice input could not be started in this browser. Please type your answer instead.",
      );
      return;
    }

    rec.lang = "en-US";
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    baseRef.current = valueRef.current;
    finalRef.current = "";
    setInterim("");

    rec.onresult = (event: SpeechRecognitionEventLike) => {
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (!result) continue;
        const transcript = result[0]?.transcript ?? "";
        if (result.isFinal) {
          finalRef.current = joinText(finalRef.current, transcript);
        } else {
          interimText += transcript;
        }
      }
      setInterim(interimText.trim());
      onChange(joinText(baseRef.current, cleanTranscript(finalRef.current)));
    };

    rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
      const code = event.error;
      if (code === "not-allowed" || code === "service-not-allowed") {
        toast.error(
          "Microphone access was blocked. Allow microphone permission in your browser settings to use voice input.",
        );
      } else if (code === "no-speech") {
        toast.message("We didn't hear anything. Tap the microphone and try again.");
      } else if (code === "audio-capture") {
        toast.error("No microphone was found. Connect a microphone and try again.");
      } else if (code !== "aborted") {
        toast.error("Voice input stopped unexpectedly. You can keep typing normally.");
      }
      setListening(false);
    };

    rec.onend = () => {
      if (finalRef.current.trim()) {
        onChange(joinText(baseRef.current, cleanTranscript(finalRef.current)));
      }
      setInterim("");
      setListening(false);
      recognitionRef.current = null;
    };

    try {
      rec.start();
      recognitionRef.current = rec;
      setListening(true);
    } catch {
      toast.error("Voice input could not start. Please try again.");
      setListening(false);
    }
  };

  const stopBrowser = () => {
    const rec = recognitionRef.current;
    if (!rec) {
      setListening(false);
      return;
    }
    try {
      rec.stop();
    } catch {
      setListening(false);
    }
  };

  const toggle = () => {
    if (transcribing) return;
    if (mode === "none") {
      toast.error(
        "Voice input is not supported in this browser. Please type your answer, or try Chrome, Edge, or Safari.",
      );
      return;
    }
    if (mode === "record") {
      if (listening) void stopRecording();
      else void startRecording();
      return;
    }
    if (listening) stopBrowser();
    else startBrowser();
  };

  return (
    <div className="relative">
      <textarea
        id={id}
        ref={textareaRef}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        disabled={disabled}
        className={`${className} pr-12`}
        placeholder={placeholder}
      />
      <button
        type="button"
        onClick={toggle}
        aria-pressed={listening}
        aria-label={listening ? "Stop voice input" : "Start voice input"}
        disabled={transcribing}
        title={
          !supported
            ? "Voice input is not supported in this browser"
            : transcribing
              ? "Converting your speech to text…"
              : listening
                ? "Stop listening"
                : "Speak your answer (English)"
        }
        className={`absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
          listening
            ? "border-primary bg-primary/20 text-primary animate-pulse"
            : "border-border bg-card text-muted-foreground hover:border-primary hover:text-primary disabled:opacity-60"
        }`}
      >
        {!supported ? (
          <MicOff className="h-4 w-4" />
        ) : transcribing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : listening ? (
          <Square className="h-3.5 w-3.5 fill-current" />
        ) : (
          <Mic className="h-4 w-4" />
        )}
      </button>

      {listening && (
        <div className="mt-2 flex items-start gap-2 text-xs text-primary">
          <span className="mt-1 inline-block h-2 w-2 shrink-0 animate-pulse rounded-full bg-primary" />
          <span>
            Listening… speak in English, then tap the icon to stop.
            {interim ? <span className="text-muted-foreground"> {interim}</span> : null}
          </span>
        </div>
      )}

      {transcribing && (
        <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>Converting your speech to text…</span>
        </div>
      )}

      {!supported && (
        <p className="mt-2 text-xs text-muted-foreground">
          Voice input is not supported in this browser. Please type your answer, or use Chrome,
          Edge, or Safari.
        </p>
      )}
    </div>
  );
}
