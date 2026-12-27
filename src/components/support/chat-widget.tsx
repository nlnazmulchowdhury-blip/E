"use client";

import { useTranslations } from "next-intl";

import { useState, useRef, useEffect } from "react";
import { MessageCircle, X, Send, Loader2, Mic, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { AddToCartButton } from "@/components/product/add-to-cart-button";
import {
  createSpeechRecognition,
  micErrorMessage,
  speak,
  speechRecognitionSupported,
  speechText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from "@/lib/speech";

function renderContent(content: string) {
  const parts = content.split(/(\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (m) {
      const [, text, url] = m;
      if (url.startsWith("/")) {
        return (
          <Link key={i} href={url} className="underline font-medium">
            {text}
          </Link>
        );
      }
      return (
        <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="underline font-medium">
          {text}
        </a>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

type ChatProduct = {
  id: string;
  title: string;
  slug: string;
  price: number;
  imageUrl: string | null;
};
type Msg = { role: "user" | "assistant"; content: string; products?: ChatProduct[] };

const SUGGESTIONS = [
  "অর্ডার কিভাবে ট্র্যাক করব?",
  "রিটার্ন পলিসি কী?",
  "পেমেন্ট মেথড কী কী?",
  "ডেলিভারি কতদিন লাগে?",
  "একটা প্রোডাক্ট দেখাও",
];

export function ChatWidget() {
  const t = useTranslations("Common");
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content:
        "হ্যালো! 👋 আমি TemoBay-এর ভার্চুয়াল সহায়তা কর্মী। আপনাকে কীভাবে সাহায্য করতে পারি?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [micSupported, setMicSupported] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceOnRef = useRef(true);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    } else {
      recognitionRef.current?.abort();
      setListening(false);
      stopSpeaking();
      setSpeaking(false);
    }
  }, [open]);

  // ব্রাউজার সাপোর্ট শুধু ক্লায়েন্টে জানা যায় — SSR mismatch এড়াতে effect-এ
  useEffect(() => {
    setMicSupported(speechRecognitionSupported());
  }, []);

  useEffect(() => {
    voiceOnRef.current = voiceOn;
    if (!voiceOn) {
      stopSpeaking();
      setSpeaking(false);
    }
  }, [voiceOn]);

  // উইজেট বন্ধ বা আনমাউন্ট হলে মাইক ও কণ্ঠ বন্ধ
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  function speakReply(text: string) {
    if (!voiceOnRef.current) return;
    const spoken = speechText(text);
    if (!spoken) return;
    setSpeaking(true);
    speak(spoken, { onEnd: () => setSpeaking(false) });
  }

  function toggleMic() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = createSpeechRecognition();
    if (!rec) {
      setVoiceNotice("এই ব্রাউজারে ভয়েস কাজ করে না। Chrome ব্যবহার করুন।");
      return;
    }
    setVoiceNotice(null);
    if (voiceOnRef.current) {
      stopSpeaking();
      setSpeaking(false);
    }
    rec.lang = "bn-BD";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      let finalText = "";
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        const said = result[0]?.transcript ?? "";
        if (result.isFinal) finalText += said;
        else interim += said;
      }
      setInput(finalText || interim);
      if (finalText.trim()) {
        rec.stop();
        setListening(false);
        setInput("");
        void send(finalText.trim());
      }
    };
    rec.onerror = (e) => {
      setListening(false);
      setVoiceNotice(micErrorMessage(e.error));
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/support/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = await res.json();
      const reply = data.reply || "দুঃখিত, উত্তর পাওয়া যায়নি।";
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: reply,
          products: Array.isArray(data.products) ? data.products : undefined,
        },
      ]);
      speakReply(reply);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "নেটওয়ার্ক সমস্যা। আবার চেষ্টা করুন।" },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("chatOpen")}
          className="fixed bottom-20 right-4 z-50 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 md:bottom-6"
        >
          <MessageCircle className="size-6" />
        </button>
      )}

      {/* Chat window */}
      {open && (
        <div className="fixed bottom-20 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl md:bottom-6">
          {/* Header */}
          <div className="flex items-center justify-between bg-primary px-4 py-3 text-primary-foreground">
            <div className="flex items-center gap-2">
              <MessageCircle className="size-5" />
              <div>
                <p className="text-sm font-semibold">TemoBay সহায়তা</p>
                <p className="text-[11px] opacity-80">ভার্চুয়াল কাস্টমার সার্ভিস</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setVoiceOn((v) => !v)}
                aria-label={voiceOn ? "কণ্ঠ বন্ধ করুন" : "কণ্ঠ চালু করুন"}
                title={voiceOn ? "উত্তর শোনানো চালু" : "উত্তর শোনানো বন্ধ"}
                className="rounded-full p-1 hover:bg-white/20"
              >
                {voiceOn ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="বন্ধ করুন"
                className="rounded-full p-1 hover:bg-white/20"
              >
                <X className="size-5" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="h-80 overflow-y-auto bg-muted/30 px-3 py-3 space-y-3"
          >
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-background border"
                  }`}
                >
                  {renderContent(m.content)}
                </div>
                {m.role === "assistant" && m.products && m.products.length > 0 && (
                  <div className="mt-2 flex w-[85%] max-w-[85%] flex-col gap-2">
                    {m.products.map((p) => (
                      <div
                        key={p.id}
                        className="overflow-hidden rounded-xl border bg-white shadow-sm"
                      >
                        <Link href={`/products/${p.slug}`} className="block">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={p.imageUrl || "/placeholder.svg"}
                            alt={p.title}
                            className="aspect-[4/3] w-full object-cover"
                          />
                        </Link>
                        <div className="flex flex-col gap-1.5 p-3">
                          <Link
                            href={`/products/${p.slug}`}
                            className="line-clamp-2 text-sm font-medium leading-5 text-[#1e3a5f] hover:underline"
                          >
                            {p.title}
                          </Link>
                          <span className="text-base font-bold text-warning-hover">
                            ৳{p.price.toLocaleString("en-IN")}
                          </span>
                          <AddToCartButton
                            productId={p.id}
                            fullWidth
                            variant="outline"
                            label="Add to Cart"
                            className="h-9 border-warning text-warning-hover hover:bg-primary"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl border bg-background px-3 py-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  টাইপ করছে...
                </div>
              </div>
            )}
            {messages.length === 1 && !loading && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="rounded-full border bg-background px-3 py-1 text-xs hover:bg-muted"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* কণ্ঠের অবস্থা */}
          {(listening || speaking || voiceNotice) && (
            <div className="flex items-center gap-2 border-t bg-muted/40 px-3 py-1.5 text-[11px] text-muted-foreground">
              {(listening || speaking) && (
                <span
                  className={`size-2 rounded-full ${listening ? "animate-pulse bg-danger" : "bg-primary"}`}
                />
              )}
              <span>
                {voiceNotice ?? (listening ? "শুনছি… বাংলায় বলুন" : "উত্তর শোনানো হচ্ছে…")}
              </span>
              {speaking && (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setSpeaking(false);
                  }}
                  className="ml-auto rounded-full border px-2 py-0.5 hover:bg-background"
                >
                  থামাও
                </button>
              )}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-center gap-2 border-t bg-background p-2"
          >
            {micSupported && (
              <Button
                type="button"
                size="icon"
                variant={listening ? "destructive" : "outline"}
                onClick={toggleMic}
                disabled={loading}
                aria-label={listening ? "শোনা বন্ধ করুন" : "মাইকে বলুন"}
                title={listening ? "শোনা বন্ধ করুন" : "মাইকে বলুন"}
                className="size-9 shrink-0 rounded-full"
              >
                <Mic className="size-4" />
              </Button>
            )}
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="আপনার প্রশ্ন লিখুন..."
              disabled={loading}
              className="flex-1 rounded-full border bg-muted/40 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
            />
            <Button
              type="submit"
              size="icon"
              disabled={loading || !input.trim()}
              className="size-9 rounded-full"
            >
              <Send className="size-4" />
            </Button>
          </form>
        </div>
      )}
    </>
  );
}