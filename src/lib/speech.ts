// ব্রাউজারের ভয়েস ফিচার — ধাপ ১: কথা থেকে লেখা (STT), লেখা থেকে কথা (TTS)
// কোনো বাইরের সার্ভিস বা খরচ নেই। Chrome/Edge/Android Chrome-এ ভালো চলে।

type RecognitionAlternative = { transcript: string };
type RecognitionResult = {
  isFinal: boolean;
  length: number;
  [index: number]: RecognitionAlternative;
};
type RecognitionEvent = {
  resultIndex: number;
  results: { length: number; [index: number]: RecognitionResult };
};

export type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type RecognitionCtor = new () => SpeechRecognitionLike;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speechRecognitionSupported(): boolean {
  return recognitionCtor() !== null;
}

export function createSpeechRecognition(): SpeechRecognitionLike | null {
  const Ctor = recognitionCtor();
  return Ctor ? new Ctor() : null;
}

export function speechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

// বাংলা কণ্ঠ আগে। না পেলে null — তখন ডিফল্ট কণ্ঠই ব্যবহার হয়।
function bengaliVoice(): SpeechSynthesisVoice | null {
  if (!speechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang?.toLowerCase() === "bn-bd") ??
    voices.find((v) => v.lang?.toLowerCase().startsWith("bn")) ??
    null
  );
}

// পড়ার উপযোগী লেখা: লিংক/মার্কডাউন সরায়, বাক্যের শেষে কাটে
export function speechText(markdown: string): string {
  const cleaned = markdown
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // [লেখা](লিংক) → লেখা
    .replace(/[*_`#>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= 400) return cleaned;
  const cut = cleaned.slice(0, 400);
  const ends = [". ", "। ", "! ", "? ", "\n"];
  let end = -1;
  for (const mark of ends) {
    const at = cut.lastIndexOf(mark);
    if (at > end) end = at;
  }
  return end > 80 ? cut.slice(0, end + 1).trim() : cut.trim();
}

let currentUtterance: SpeechSynthesisUtterance | null = null;

// Chrome-এ কণ্ঠের তালিকা দেরিতে আসে — প্রথমবার খালি থাকলে অপেক্ষা করে
function whenVoicesReady(run: () => void): void {
  const synth = window.speechSynthesis;
  if (synth.getVoices().length > 0) {
    run();
    return;
  }
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    synth.removeEventListener("voiceschanged", start);
    run();
  };
  synth.addEventListener("voiceschanged", start);
  window.setTimeout(start, 700);
}

export function speak(text: string, opts?: { onEnd?: () => void }): void {
  const spoken = text.trim();
  if (!spoken || !speechSynthesisSupported()) {
    opts?.onEnd?.();
    return;
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  currentUtterance = null;

  const speakNow = () => {
    const utterance = new SpeechSynthesisUtterance(spoken);
    const voice = bengaliVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? "bn-BD";
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.onend = () => {
      currentUtterance = null;
      opts?.onEnd?.();
    };
    utterance.onerror = () => {
      currentUtterance = null;
      opts?.onEnd?.();
    };
    currentUtterance = utterance;
    synth.speak(utterance);
  };

  // cancel() এর পরপর speak() দিলে Chrome মাঝে মাঝে কিছু বলে না — ছোট বিরতি
  window.setTimeout(() => whenVoicesReady(speakNow), 60);
}

export function stopSpeaking(): void {
  if (!speechSynthesisSupported()) return;
  currentUtterance = null;
  window.speechSynthesis.cancel();
}

// মাইকের ত্রুটি সহজ বাংলায়
export function micErrorMessage(code: string): string | null {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "মাইকের অনুমতি দিন, তারপর আবার চাপুন।";
    case "no-speech":
      return "কিছু শোনা যায়নি। আবার বলুন।";
    case "audio-capture":
      return "মাইক পাওয়া যায়নি। মাইক লাগানো আছে কি দেখুন।";
    case "network":
      return "ইন্টারনেট সমস্যা। আবার চেষ্টা করুন।";
    case "aborted":
      return null;
    default:
      return "কথা বোঝা যায়নি। আবার বলুন।";
  }
}
