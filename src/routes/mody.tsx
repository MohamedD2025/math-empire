import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ImagePlus, MessageSquarePlus, Send, User2, X } from "lucide-react";
import { ModyIcon } from "@/components/ModyIcon";
import { z } from "zod";
import { AppHeader } from "@/components/AppHeader";
import { MarkdownText } from "@/components/MarkdownText";
import { detectDir } from "@/lib/text-direction";
import { CopyButton } from "@/components/CopyButton";
import { VoiceTextarea } from "@/components/VoiceTextarea";
import { useSession } from "@/hooks/useSession";
import { getModyChat, sendModyMessage, startModyChat } from "@/lib/mody.functions";

export const Route = createFileRoute("/mody")({
  head: () => ({
    meta: [
      { title: "MODY | مساعدك الذكي في الرياضيات" },
      {
        name: "description",
        content:
          "اسأل MODY، مساعد الرياضيات الذكي في Math Empire، عن أي مسألة في منهج الصف الثالث الإعدادي واحصل على شرح خطوة بخطوة.",
      },
      { property: "og:title", content: "MODY | مساعدك الذكي في الرياضيات" },
      {
        property: "og:description",
        content: "اكتب مسألتك لـ MODY واحصل على طريقة الحل والشرح والأخطاء الشائعة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [
      { rel: "icon", href: "/mody-favicon.png", type: "image/png", sizes: "48x48" },
      { rel: "shortcut icon", href: "/mody-favicon.png", type: "image/png" },
    ],
  }),
  component: ModyPage,
});

type ChatMessage = {
  id: string;
  role: string;
  content: string;
  created_at: string;
};

const STARTERS: { text: string; math?: string; before?: boolean }[] = [
  { text: "اشرح لي قوانين قوى القوى بمثال من الحياة." },
  { text: "إذا كان", math: "2^(x+1) = 32", before: false },
  { text: "أوجد مجموعة أصفار الدالة", math: "x² - 5x + 6", before: false },
  { text: "كيف أوجد مجال دالة كسرية جبرية؟" },
  { text: "احسب", math: "sin 30° × cos 60° + tan 45°", before: false },
];
const starterPrompt = (s: (typeof STARTERS)[number]) =>
  s.math ? (s.text === "إذا كان" ? `إذا كان ${s.math}، أوجد x.` : `${s.text} ${s.math}`) : s.text;

function ModyPage() {
  const { session, loading } = useSession();
  const navigate = useNavigate();

  const loadChat = useServerFn(getModyChat);
  const startChat = useServerFn(startModyChat);
  const sendMessage = useServerFn(sendModyMessage);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [failedMessage, setFailedMessage] = useState<string | null>(null);
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);
  const [quizAssistMode, setQuizAssistMode] = useState(false);
  const [quizAnswerReady, setQuizAnswerReady] = useState(false);
  const [image, setImageState] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem("mody-pending-image");
    } catch {
      return null;
    }
  });
  const setImage = useCallback((value: string | null) => {
    setImageState(value);
    try {
      if (value) sessionStorage.setItem("mody-pending-image", value);
      else sessionStorage.removeItem("mody-pending-image");
    } catch {
      /* storage full or unavailable */
    }
  }, []);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const pickImage = async (file?: File) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 15 * 1024 * 1024) {
      setError("ارفع صورة JPG أو PNG أو WEBP أقل من 15 ميجابايت.");
      return;
    }
    try {
      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise((ok, bad) => {
        img.onload = ok;
        img.onerror = bad;
        img.src = url;
      });
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      setImage(c.toDataURL("image/jpeg", 0.85));
      setError(null);
    } catch {
      setError("تعذّر قراءة الصورة.");
    }
  };

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);

  const chatQuery = useQuery({
    queryKey: ["mody-chat"],
    queryFn: () => loadChat(),
    enabled: Boolean(session),
  });

  useEffect(() => {
    if (!chatQuery.data) return;
    setConversationId(chatQuery.data.conversation.id);
    setMessages(chatQuery.data.messages as ChatMessage[]);
  }, [chatQuery.data]);

  const sendMutation = useMutation({
    mutationFn: async (content: string) => {
      if (!conversationId) throw new Error("Chat is still loading. Please try again.");
      return sendMessage({ data: { conversationId, content, ...(image ? { image } : {}) } });
    },
    onSuccess: (result, content) => {
      setImage(null);
      setMessages((prev) => [...prev, ...(result.messages as ChatMessage[])]);
      setFailedMessage(null);
      setError(null);
      setQuizAnswerReady(true);
    },
    onError: (err: unknown, content) => {
      setFailedMessage(content);
      setInput(content);
      setError(
        err instanceof Error && err.message
          ? err.message
          : "MODY couldn't answer that. Please try again.",
      );
    },
  });

  const newChatMutation = useMutation({
    mutationFn: () => startChat(),
    onSuccess: (result) => {
      setConversationId(result.conversation.id);
      setMessages([]);
      setInput("");
      setError(null);
      setFailedMessage(null);
      inputRef.current?.focus();
    },
  });

  const pending = sendMutation.isPending;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, pending]);

  useEffect(() => {
    if (!pending) inputRef.current?.focus();
  }, [pending, conversationId]);

  const submit = useCallback(
    (text?: string) => {
      const content = (text ?? input).trim();
      if ((!content && !image) || pending || !conversationId) return;
      setInput("");
      setError(null);
      sendMutation.mutate(content);
    },
    [input, image, pending, conversationId, sendMutation],
  );

  useEffect(() => {
    try {
      setQuizAssistMode(sessionStorage.getItem("mody-return-to-test") === "1");
      const pendingQuestion = sessionStorage.getItem("mody-pending-question");
      if (!pendingQuestion) return;
      sessionStorage.removeItem("mody-pending-question");
      setQueuedPrompt(pendingQuestion);
    } catch {
      /* Session storage may be unavailable. */
    }
  }, []);

  useEffect(() => {
    if (!queuedPrompt || !conversationId || pending) return;
    setQueuedPrompt(null);
    submit(queuedPrompt);
  }, [queuedPrompt, conversationId, pending, submit]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const isEmpty = messages.length === 0 && !pending;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pb-4 pt-4 sm:px-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card/60 px-4 py-3 shadow-sm backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/40 bg-primary/10 text-primary shadow-[0_0_20px_-6px_hsl(var(--primary))]">
              <ModyIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-semibold leading-tight tracking-tight">
                MODY
              </h1>
              <p className="text-xs text-muted-foreground">مساعدك الذكي في الرياضيات</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary sm:inline-flex">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-70" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
              </span>
              الذكاء الاصطناعي متصل
            </span>
            <button
              type="button"
              onClick={() => newChatMutation.mutate()}
              disabled={pending || newChatMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              محادثة جديدة
            </button>
          </div>
        </div>

        {/* Chat area */}
        <div className="mt-3 flex-1 overflow-y-auto rounded-xl border border-border/60 bg-card/30 p-4 sm:p-6">
          {chatQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading your conversation…</p>
          ) : isEmpty ? (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/40 bg-primary/10 text-primary shadow-[0_0_35px_-10px_hsl(var(--primary))]">
                <ModyIcon className="h-7 w-7" />
              </div>
              <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight">MODY</h2>
              <p dir="rtl" className="mt-1 w-full text-center text-sm font-medium text-primary">
                مساعدك الذكي في الرياضيات
              </p>
              <p dir="rtl" className="mt-3 max-w-md text-center text-sm text-muted-foreground">
                اسأل <bdi dir="ltr">MODY</bdi> عن أي مسألة رياضيات من منهج الصف الثالث الإعدادي،
                وهيشرح لك طريقة الحل خطوة بخطوة.
              </p>

              <div className="mt-6 flex w-full max-w-2xl flex-wrap justify-center gap-2">
                {STARTERS.map((starter) => (
                  <button
                    key={starter.text + (starter.math ?? "")}
                    type="button"
                    dir="rtl"
                    onClick={() => submit(starterPrompt(starter))}
                    className="rounded-full border border-border/80 bg-card px-3.5 py-2 text-right text-xs text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {starter.math ? (
                      starter.text === "إذا كان" ? (
                        <>
                          إذا كان{" "}
                          <bdi dir="ltr" className="font-mono">
                            {starter.math}
                          </bdi>
                          ، أوجد{" "}
                          <bdi dir="ltr" className="font-mono">
                            x
                          </bdi>
                          .
                        </>
                      ) : (
                        <>
                          {starter.text}{" "}
                          <bdi dir="ltr" className="font-mono">
                            {starter.math}
                          </bdi>
                        </>
                      )
                    ) : (
                      starter.text
                    )}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((message) =>
                message.role === "user" ? (
                  <div
                    key={message.id}
                    className="flex animate-in fade-in slide-in-from-bottom-2 justify-end gap-2 duration-300"
                  >
                    <div
                      className="max-w-[85%] rounded-2xl rounded-br-sm border border-primary/30 bg-primary/15 px-4 py-2.5 text-sm leading-relaxed text-foreground shadow-sm"
                      dir={detectDir(message.content)}
                    >
                      {message.content.split("\n").map((line, i) => (
                        <p
                          key={i}
                          dir={line.trim() ? detectDir(line) : undefined}
                          className="text-start"
                        >
                          {line || "\u00A0"}
                        </p>
                      ))}
                    </div>
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
                      <User2 className="h-3.5 w-3.5" />
                    </div>
                  </div>
                ) : (
                  <div
                    key={message.id}
                    className="flex animate-in fade-in slide-in-from-bottom-2 gap-2 duration-300"
                  >
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary">
                      <ModyIcon className="h-3.5 w-3.5" />
                    </div>
                    <div className="max-w-[90%] rounded-2xl rounded-bl-sm border border-border/70 bg-card px-4 py-3 shadow-sm">
                      <MarkdownText text={message.content} perLineDir />
                      <div className="mt-2.5 flex justify-end border-t border-border/40 pt-2">
                        <CopyButton text={message.content} />
                      </div>
                    </div>
                  </div>
                ),
              )}

              {pending ? (
                <div className="flex gap-2">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary">
                    <ModyIcon className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-border/70 bg-card px-4 py-3.5">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
                    <span className="ml-2 text-xs text-muted-foreground">MODY is thinking…</span>
                  </div>
                </div>
              ) : null}

              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {error ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground">
            <span>{error}</span>
            {failedMessage ? (
              <button
                type="button"
                onClick={() => submit(failedMessage)}
                disabled={pending}
                className="rounded-md border border-border bg-card px-2.5 py-1 text-xs transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
              >
                Retry
              </button>
            ) : null}
          </div>
        ) : null}

        {quizAssistMode && quizAnswerReady && !pending && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
            <p className="text-sm text-muted-foreground">
              بعد ما عرفت الإجابة، ارجع للاختبار واختارها بنفسك. هذا السؤال لن يمنحك نقاطًا.
            </p>
            <button
              type="button"
              onClick={() => {
                sessionStorage.removeItem("mody-return-to-test");
                setQuizAssistMode(false);
                setQuizAnswerReady(false);
                void navigate({ to: "/" });
              }}
              className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              العودة للاختبار
            </button>
          </div>
        )}

        {/* Input */}
        <div className="mt-3 rounded-xl border border-border/70 bg-card/60 p-3 shadow-sm backdrop-blur">
          {image ? (
            <div className="relative mb-2 inline-block">
              <img
                src={image}
                alt="الصورة المرفقة"
                loading="lazy"
                decoding="async"
                className="max-h-32 rounded-lg border border-border"
              />
              <button
                type="button"
                onClick={() => setImage(null)}
                aria-label="إزالة الصورة"
                className="absolute -top-2 -end-2 flex h-6 w-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}
          <div className="flex items-end gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                void pickImage(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={pending}
              aria-label="رفع صورة"
              title="رفع صورة"
              className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-40"
            >
              <ImagePlus className="h-4 w-4" />
            </button>
            <div className="flex-1">
              <VoiceTextarea
                id="mody-input"
                value={input}
                onChange={setInput}
                onKeyDown={handleKeyDown}
                textareaRef={inputRef}
                rows={2}
                fieldLabel="سؤالك لـ MODY عن مسألة رياضيات"
                disabled={pending}
                placeholder="اكتب مسألتك أو سؤالك في الرياضيات…"
                className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
              />
            </div>
            <button
              type="button"
              onClick={() => submit()}
              disabled={pending || (!input.trim() && !image) || !conversationId}
              aria-label="Send message"
              className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Enter to send · Shift + Enter for a new line
          </p>
        </div>
      </main>
    </div>
  );
}
