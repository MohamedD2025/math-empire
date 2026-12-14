import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Check,
  Copy,
  CornerUpLeft,
  Smile,
  FileText,
  Loader2,
  Mic,
  Pause,
  Paperclip,
  Play,
  Send,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";
import { Avatar } from "@/lib/profiles";
import { useIdentities, type Identity } from "@/lib/identity";
import { detectDir } from "@/lib/text-direction";
import {
  ALLOWED_EXT,
  MAX_FILE,
  MIME_BY_EXT,
  extOf,
  isPreviewableImage,
  validateLocalFile,
} from "@/lib/community-files";
import {
  sendGroupChatMessage,
  signGroupChatAttachments,
  teacherDeleteGroupMessage,
  teacherDeleteAllGroupMessages,
  teacherListGroupChat,
} from "@/lib/group-chat.functions";
import { TeacherLogin } from "@/components/TeacherCodeForm";

export const Route = createFileRoute("/group-chat")({
  head: () => ({
    meta: [
      { title: "الدردشة الجماعية | Math Empire" },
      {
        name: "description",
        content: "Shared group chat for Math Empire students — messages, images and study files.",
      },
      { property: "og:title", content: "الدردشة الجماعية | Math Empire" },
      {
        property: "og:description",
        content: "A members-only group chat where Math Empire students talk and share study files.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: GroupChatPage,
});

type Msg = {
  id: string;
  user_id: string;
  body: string;
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_size: number | null;
  created_at: string;
  reply_to_id?: string | null;
  attachment_url?: string | null;
};
type Reaction = { message_id: string; user_id: string; emoji: string };
type TypingPresence = { user_id: string; is_typing: boolean };
const EMOJIS = ["❤️", "👍", "😂", "😮", "😢", "🔥"];
const CHAT_PAGE_SIZE = 50;
const CHAT_MESSAGE_COLUMNS =
  "id, user_id, body, attachment_path, attachment_name, attachment_size, created_at, reply_to_id";

const BUCKET = "group-chat-files";
const btn =
  "rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50";

const fmtTime = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
};
const fmtSize = (n: number | null) =>
  n == null
    ? ""
    : n < 1024 * 1024
      ? `${Math.ceil(n / 1024)} KB`
      : `${(n / 1024 / 1024).toFixed(1)} MB`;

async function copyToClipboard(text: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall back below */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.insetInlineStart = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function GroupChatPage() {
  const { session, loading } = useSession();
  const [teacherToken, setTeacherToken] = useState<string | null>(null);
  const [showTeacherLogin, setShowTeacherLogin] = useState(false);

  return (
    <div className="hero-surface flex min-h-screen flex-col overflow-x-hidden">
      <AppHeader />
      <main
        dir="rtl"
        className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-3 py-4 text-start sm:px-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-2xl font-semibold">الدردشة الجماعية</h1>
          {teacherToken ? (
            <button
              onClick={() => setTeacherToken(null)}
              className="flex items-center gap-1 rounded-md border border-primary/40 px-3 py-1.5 text-xs text-primary"
            >
              <ShieldCheck className="h-4 w-4" /> خروج من وضع المدرس
            </button>
          ) : (
            <button
              onClick={() => setShowTeacherLogin((v) => !v)}
              className="flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <ShieldCheck className="h-4 w-4" /> إشراف المدرس
            </button>
          )}
        </div>
        {!teacherToken && showTeacherLogin && (
          <TeacherLogin
            onOk={(t) => {
              setTeacherToken(t);
              setShowTeacherLogin(false);
            }}
          />
        )}
        {teacherToken ? (
          <TeacherChat token={teacherToken} onExpired={() => setTeacherToken(null)} />
        ) : loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : session ? (
          <StudentChat userId={session.user.id} />
        ) : (
          <div className="panel p-6 text-center">
            <p className="text-muted-foreground">سجّل الدخول للمشاركة في الدردشة الجماعية.</p>
            <Link to="/auth" className={`${btn} mt-4 inline-block`}>
              تسجيل الدخول
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}

function useAutoScroll(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [dep]);
  return ref;
}

function StudentChat({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const signAttachments = useServerFn(signGroupChatAttachments);
  const [hasOlderMessages, setHasOlderMessages] = useState(true);
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
  const { data: msgs = [], isLoading } = useQuery({
    queryKey: ["group_chat"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("group_chat_messages")
        .select(CHAT_MESSAGE_COLUMNS)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(CHAT_PAGE_SIZE);
      if (error) throw error;
      const list = (data ?? []).reverse() as Msg[];
      const paths = list.map((m) => m.attachment_path).filter((p): p is string => !!p);
      if (paths.length) {
        const { urls } = await signAttachments({ data: { paths } });
        const map = new Map(urls.map((file) => [file.path, file.signedUrl]));
        list.forEach((m) => {
          if (m.attachment_path) m.attachment_url = map.get(m.attachment_path) ?? null;
        });
      }
      return list;
    },
    staleTime: 15_000,
  });

  useEffect(() => {
    if (!isLoading && msgs.length < CHAT_PAGE_SIZE) setHasOlderMessages(false);
  }, [isLoading, msgs.length]);

  const loadOlderMessages = useCallback(async () => {
    if (!hasOlderMessages || loadingOlderMessages) return;

    const currentMessages = qc.getQueryData<Msg[]>(["group_chat"]) ?? [];
    const oldestMessage = currentMessages[0];
    if (!oldestMessage) {
      setHasOlderMessages(false);
      return;
    }

    setLoadingOlderMessages(true);
    try {
      const { data, error } = await supabase
        .from("group_chat_messages")
        .select(CHAT_MESSAGE_COLUMNS)
        .or(
          `created_at.lt.${oldestMessage.created_at},and(created_at.eq.${oldestMessage.created_at},id.lt.${oldestMessage.id})`,
        )
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(CHAT_PAGE_SIZE);
      if (error) throw error;

      const olderMessages = (data ?? []).reverse() as Msg[];
      if (olderMessages.length < CHAT_PAGE_SIZE) setHasOlderMessages(false);
      if (!olderMessages.length) return;

      const paths = olderMessages
        .map((message) => message.attachment_path)
        .filter((path): path is string => !!path);
      if (paths.length) {
        const { urls } = await signAttachments({ data: { paths } });
        const signedUrls = new Map(urls.map((file) => [file.path, file.signedUrl]));
        olderMessages.forEach((message) => {
          if (message.attachment_path) {
            message.attachment_url = signedUrls.get(message.attachment_path) ?? null;
          }
        });
      }

      qc.setQueryData<Msg[]>(["group_chat"], (current) => {
        if (!current) return olderMessages;
        const merged = new Map<string, Msg>();
        olderMessages.forEach((message) => merged.set(message.id, message));
        current.forEach((message) => merged.set(message.id, message));
        return [...merged.values()].sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime() ||
            a.id.localeCompare(b.id),
        );
      });
    } catch {
      toast.error("تعذّر تحميل الرسائل الأقدم. حاول مرة أخرى.");
    } finally {
      setLoadingOlderMessages(false);
    }
  }, [hasOlderMessages, loadingOlderMessages, qc, signAttachments]);

  const typingChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const channelReadyRef = useRef(false);
  const [typingUserIds, setTypingUserIds] = useState<string[]>([]);

  useEffect(() => {
    const ch = supabase
      .channel("group-chat", { config: { presence: { key: userId } } })
      .on("presence", { event: "sync" }, () => {
        const state = ch.presenceState<TypingPresence>();
        const typingUsers = [
          ...new Set(
            Object.values(state)
              .flat()
              .filter((presence) => presence.user_id !== userId && presence.is_typing)
              .map((presence) => presence.user_id),
          ),
        ];
        setTypingUserIds(typingUsers);
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "group_chat_messages" },
        (payload) => {
          const event = payload as unknown as { eventType: string; new: Msg; old: Partial<Msg> };
          qc.setQueryData<Msg[]>(["group_chat"], (current) => {
            if (!current) return current;
            if (event.eventType === "INSERT") {
              if (current.some((message) => message.id === event.new.id)) return current;
              const maxMessages = current.length >= 100 ? current.length + 1 : 100;
              return [...current, event.new]
                .sort(
                  (a, b) =>
                    new Date(a.created_at).getTime() - new Date(b.created_at).getTime() ||
                    a.id.localeCompare(b.id),
                )
                .slice(-maxMessages);
            }
            if (event.eventType === "DELETE")
              return current.filter((message) => message.id !== event.old.id);
            if (event.eventType === "UPDATE")
              return current.map((message) =>
                message.id === event.new.id ? { ...message, ...event.new } : message,
              );
            return current;
          });
          if (event.eventType === "INSERT" && event.new?.attachment_path) {
            const attachmentPath = event.new.attachment_path;
            void signAttachments({ data: { paths: [attachmentPath] } })
              .then(({ urls }) => {
                const signedUrl =
                  urls.find((file) => file.path === attachmentPath)?.signedUrl ?? null;
                qc.setQueryData<Msg[]>(["group_chat"], (current) =>
                  current?.map((message) =>
                    message.id === event.new.id
                      ? { ...message, attachment_url: signedUrl }
                      : message,
                  ),
                );
              })
              .catch(() => {
                // A signed-link refresh is best-effort; it must not interrupt live chat.
              });
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "group_chat_reactions" },
        () => {
          void qc.invalidateQueries({ queryKey: ["group_chat_reactions"] });
        },
      )
      .subscribe((status) => {
        channelReadyRef.current = status === "SUBSCRIBED";
      });
    typingChannelRef.current = ch;
    return () => {
      channelReadyRef.current = false;
      typingChannelRef.current = null;
      setTypingUserIds([]);
      void supabase.removeChannel(ch);
    };
  }, [qc, signAttachments, userId]);

  const publishTyping = useCallback(
    (isTyping: boolean) => {
      const channel = typingChannelRef.current;
      if (!channel || !channelReadyRef.current) return;
      if (isTyping) {
        void channel.track({ user_id: userId, is_typing: true });
      } else {
        void channel.untrack();
      }
    },
    [userId],
  );

  const { data: identities } = useIdentities([...msgs.map((m) => m.user_id), ...typingUserIds]);
  const [replyTo, setReplyTo] = useState<Msg | null>(null);
  const { data: reactions = [] } = useQuery({
    queryKey: ["group_chat_reactions"],
    enabled: msgs.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("group_chat_reactions")
        .select("message_id, user_id, emoji")
        .in(
          "message_id",
          msgs.map((m) => m.id),
        );
      if (error) throw error;
      return data as Reaction[];
    },
  });
  useEffect(() => {
    void qc.invalidateQueries({ queryKey: ["group_chat_reactions"] });
  }, [msgs.length, qc]);

  async function react(m: Msg, emoji: string) {
    const mineR = reactions.some(
      (x) => x.message_id === m.id && x.user_id === userId && x.emoji === emoji,
    );
    const { error } = mineR
      ? await supabase
          .from("group_chat_reactions")
          .delete()
          .eq("message_id", m.id)
          .eq("user_id", userId)
          .eq("emoji", emoji)
      : await supabase
          .from("group_chat_reactions")
          .insert({ message_id: m.id, user_id: userId, emoji });
    if (error) toast.error("تعذّر حفظ التفاعل.");
    void qc.invalidateQueries({ queryKey: ["group_chat_reactions"] });
  }

  async function del(m: Msg) {
    if (!confirm("حذف هذه الرسالة؟")) return;
    const { error } = await supabase.from("group_chat_messages").delete().eq("id", m.id);
    if (error) {
      toast.error("تعذّر حذف الرسالة.");
      return;
    }
    if (m.attachment_path) await supabase.storage.from(BUCKET).remove([m.attachment_path]);
    void qc.invalidateQueries({ queryKey: ["group_chat"] });
  }

  return (
    <>
      <MessageList
        msgs={msgs}
        loading={isLoading}
        identities={identities}
        canDelete={(m) => m.user_id === userId}
        onDelete={del}
        myId={userId}
        reactions={reactions}
        onReact={react}
        onReply={setReplyTo}
        hasOlder={hasOlderMessages}
        loadingOlder={loadingOlderMessages}
        onLoadOlder={() => {
          void loadOlderMessages();
        }}
      />
      <TypingIndicator userIds={typingUserIds} identities={identities} />
      <Composer
        userId={userId}
        replyTo={replyTo}
        identities={identities}
        onTypingChange={publishTyping}
        onCancelReply={() => setReplyTo(null)}
        onSent={() => {
          setReplyTo(null);
          void qc.invalidateQueries({ queryKey: ["group_chat"] });
        }}
      />
    </>
  );
}

function TeacherChat({ token, onExpired }: { token: string; onExpired: () => void }) {
  const listFn = useServerFn(teacherListGroupChat);
  const delFn = useServerFn(teacherDeleteGroupMessage);
  const delAllFn = useServerFn(teacherDeleteAllGroupMessages);
  const qc = useQueryClient();
  const [deletingAll, setDeletingAll] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ["group_chat_teacher"],
    queryFn: () => listFn({ data: { token } }),
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
    retry: false,
  });
  useEffect(() => {
    if (error) {
      toast.error("انتهت جلسة المدرس، أدخل الكود مرة أخرى.");
      onExpired();
    }
  }, [error, onExpired]);
  const identities = useMemo(
    () => new Map((data?.identities ?? []).map((i) => [i.user_id, i as Identity])),
    [data],
  );
  async function del(m: Msg) {
    if (!confirm("حذف هذه الرسالة؟")) return;
    try {
      await delFn({ data: { token, id: m.id } });
      void qc.invalidateQueries({ queryKey: ["group_chat_teacher"] });
    } catch {
      toast.error("تعذّر حذف الرسالة.");
    }
  }

  async function deleteAll() {
    if (
      !window.confirm("سيتم حذف جميع رسائل الدردشة الجماعية ومرفقاتها نهائيًا. هل تريد المتابعة؟")
    )
      return;
    setDeletingAll(true);
    try {
      const result = await delAllFn({ data: { token } });
      await qc.invalidateQueries({ queryKey: ["group_chat_teacher"] });
      await qc.invalidateQueries({ queryKey: ["group_chat"] });
      toast.success(
        result.count ? "تم حذف كل الرسائل (" + result.count + ")" : "لا توجد رسائل لحذفها",
      );
    } catch {
      toast.error("تعذّر حذف كل الرسائل.");
    } finally {
      setDeletingAll(false);
    }
  }
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary">
          وضع المدرس: يمكنك حذف أي رسالة عند الحاجة.
        </p>
        <button
          onClick={() => void deleteAll()}
          disabled={deletingAll || isLoading}
          className="inline-flex items-center gap-2 rounded-md border border-destructive/50 px-3 py-2 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
        >
          {deletingAll ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Trash2 className="h-4 w-4" />
          )}{" "}
          حذف كل الرسائل
        </button>
      </div>
      <MessageList
        msgs={(data?.messages ?? []) as Msg[]}
        loading={isLoading}
        identities={identities}
        canDelete={() => true}
        onDelete={del}
        reactions={(data?.reactions ?? []) as Reaction[]}
      />
    </>
  );
}

function Quote({
  m,
  identities,
  onClick,
}: {
  m: Msg | undefined;
  identities: Map<string, Identity> | undefined;
  onClick?: (() => void) | undefined;
}) {
  const id = m ? identities?.get(m.user_id) : undefined;
  const name = id?.display_name || id?.username || "Member";
  const preview = !m
    ? "رسالة محذوفة"
    : m.body ||
      (m.attachment_path && isPreviewableImage(m.attachment_path)
        ? "📷 صورة"
        : `📎 ${m.attachment_name ?? "ملف"}`);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!m || !onClick}
      className="mt-1 block w-full min-w-0 rounded-md border-s-4 border-primary bg-background/60 px-2 py-1 text-start text-xs"
    >
      {m && (
        <span dir="auto" className="block truncate font-semibold text-primary">
          {name}
        </span>
      )}
      <span
        dir={detectDir(preview)}
        className="block truncate text-muted-foreground"
        style={{ unicodeBidi: "plaintext" }}
      >
        {preview}
      </span>
    </button>
  );
}

function MessageList({
  msgs,
  loading,
  identities,
  canDelete,
  onDelete,
  myId,
  reactions = [],
  onReact,
  onReply,
  hasOlder = false,
  loadingOlder = false,
  onLoadOlder,
}: {
  msgs: Msg[];
  loading: boolean;
  identities: Map<string, Identity> | undefined;
  canDelete: (m: Msg) => boolean;
  onDelete: (m: Msg) => void;
  myId?: string;
  reactions?: Reaction[];
  onReact?: (m: Msg, e: string) => void;
  onReply?: (m: Msg) => void;
  hasOlder?: boolean;
  loadingOlder?: boolean;
  onLoadOlder?: () => void;
}) {
  const firstMessageId = msgs[0]?.id ?? null;
  const lastMessageId = msgs[msgs.length - 1]?.id ?? null;
  const messageCount = msgs.length;
  const ref = useAutoScroll(lastMessageId);
  const pendingOlderScroll = useRef<{
    scrollHeight: number;
    firstMessageId: string | null;
  } | null>(null);

  useLayoutEffect(() => {
    const pending = pendingOlderScroll.current;
    const element = ref.current;
    if (!pending || !element || firstMessageId === pending.firstMessageId) return;
    element.scrollTop += element.scrollHeight - pending.scrollHeight;
    pendingOlderScroll.current = null;
  }, [firstMessageId, messageCount, ref]);

  useEffect(() => {
    const pending = pendingOlderScroll.current;
    if (!loadingOlder && pending && firstMessageId === pending.firstMessageId) {
      pendingOlderScroll.current = null;
    }
  }, [firstMessageId, loadingOlder]);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [picker, setPicker] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const byId = useMemo(() => new Map(msgs.map((m) => [m.id, m])), [msgs]);
  const jump = (id: string) => {
    document.getElementById(`gcm-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlight(id);
    setTimeout(() => setHighlight(null), 1500);
  };
  async function copy(m: Msg) {
    if (!m.body) return;
    if (await copyToClipboard(m.body)) {
      toast.success("تم النسخ");
      setCopied(m.id);
      setTimeout(() => setCopied((c) => (c === m.id ? null : c)), 1500);
    } else {
      toast.error("تعذّر نسخ الرسالة.");
    }
  }
  return (
    <div
      ref={ref}
      className="panel mb-3 h-[60vh] min-h-[320px] overflow-y-auto overflow-x-hidden p-3 sm:p-4"
    >
      {hasOlder && onLoadOlder && msgs.length > 0 && (
        <div className="mb-3 flex justify-center">
          <button
            type="button"
            onClick={() => {
              pendingOlderScroll.current = {
                scrollHeight: ref.current?.scrollHeight ?? 0,
                firstMessageId: msgs[0]?.id ?? null,
              };
              onLoadOlder();
            }}
            disabled={loadingOlder}
            className="rounded-full border border-border bg-background px-4 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-50"
          >
            {loadingOlder ? "جاري تحميل الرسائل الأقدم..." : "تحميل رسائل أقدم"}
          </button>
        </div>
      )}
      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : msgs.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          لا توجد رسائل بعد. ابدأ المحادثة!
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {msgs.map((m) => {
            const id = identities?.get(m.user_id);
            const name = id?.display_name || id?.username || "Member";
            const mine = m.user_id === myId;
            return (
              <li
                key={m.id}
                id={`gcm-${m.id}`}
                className={`flex min-w-0 items-start gap-2 rounded-lg transition-shadow ${highlight === m.id ? "ring-2 ring-primary" : ""}`}
              >
                <Link to="/profile/$userId" params={{ userId: m.user_id }} className="shrink-0">
                  <Avatar url={id?.avatar_url} name={name} size={36} userId={m.user_id} />
                </Link>
                <div
                  className={`min-w-0 flex-1 rounded-lg border px-3 py-2 ${mine ? "border-primary/40 bg-primary/10" : "border-border bg-secondary/40"}`}
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <Link
                      to="/profile/$userId"
                      params={{ userId: m.user_id }}
                      dir="auto"
                      className="truncate font-semibold text-foreground hover:text-primary"
                    >
                      {name}
                    </Link>
                    {id?.username && (
                      <bdi dir="ltr" className="text-muted-foreground">
                        @{id.username}
                      </bdi>
                    )}
                    <bdi dir="ltr" className="text-muted-foreground">
                      {fmtTime(m.created_at)}
                    </bdi>
                    <div className="ms-auto flex shrink-0 items-center gap-0.5">
                      {m.body && (
                        <button
                          onClick={() => void copy(m)}
                          aria-label="نسخ الرسالة"
                          className="rounded p-1 text-muted-foreground hover:text-primary"
                        >
                          {copied === m.id ? (
                            <Check className="h-3.5 w-3.5 text-primary" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                      {onReply && (
                        <button
                          onClick={() => onReply(m)}
                          aria-label="رد"
                          className="rounded p-1 text-muted-foreground hover:text-primary"
                        >
                          <CornerUpLeft className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {onReact && (
                        <button
                          onClick={() => setPicker(picker === m.id ? null : m.id)}
                          aria-label="تفاعل"
                          className="rounded p-1 text-muted-foreground hover:text-primary"
                        >
                          <Smile className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canDelete(m) && (
                        <button
                          onClick={() => onDelete(m)}
                          aria-label="حذف الرسالة"
                          className="rounded p-1 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {m.reply_to_id !== undefined && m.reply_to_id !== null && (
                    <Quote
                      m={byId.get(m.reply_to_id)}
                      identities={identities}
                      onClick={byId.has(m.reply_to_id) ? () => jump(m.reply_to_id!) : undefined}
                    />
                  )}
                  {picker === m.id && onReact && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {EMOJIS.map((e) => (
                        <button
                          key={e}
                          onClick={() => {
                            onReact(m, e);
                            setPicker(null);
                          }}
                          className="rounded-full border border-border bg-background px-2 py-0.5 text-base hover:border-primary"
                        >
                          {e}
                        </button>
                      ))}
                    </div>
                  )}
                  {m.body && (
                    <p
                      dir={detectDir(m.body)}
                      className="mt-1 whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]"
                      style={{ unicodeBidi: "plaintext" }}
                    >
                      {m.body}
                    </p>
                  )}
                  {m.attachment_path && <Attachment m={m} />}
                  <Reactions
                    list={reactions.filter((x) => x.message_id === m.id)}
                    myId={myId}
                    onToggle={onReact ? (e) => onReact(m, e) : undefined}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Reactions({
  list,
  myId,
  onToggle,
}: {
  list: Reaction[];
  myId?: string | undefined;
  onToggle?: ((e: string) => void) | undefined;
}) {
  if (!list.length) return null;
  const groups = EMOJIS.map((e) => ({
    e,
    n: list.filter((x) => x.emoji === e).length,
    mine: list.some((x) => x.emoji === e && x.user_id === myId),
  })).filter((g) => g.n);
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {groups.map((g) => (
        <button
          key={g.e}
          type="button"
          disabled={!onToggle}
          onClick={() => onToggle?.(g.e)}
          className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${g.mine ? "border-primary bg-primary/15" : "border-border bg-background/60"}`}
        >
          <span>{g.e}</span>
          <bdi dir="ltr">{g.n}</bdi>
        </button>
      ))}
    </div>
  );
}

const AUDIO_EXTS = ["webm", "ogg", "m4a"];
function fmtDur(s: number) {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

function VoicePlayer({ url, name }: { url: string; name: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [cur, setCur] = useState(0);
  const total = Number(/voice-(\d+)s/.exec(name)?.[1] ?? 0);
  return (
    <div
      dir="ltr"
      className="mt-2 flex w-56 max-w-full items-center gap-2 rounded-full border border-border bg-background/60 px-2 py-1 text-xs"
    >
      <button
        type="button"
        aria-label={playing ? "إيقاف" : "تشغيل"}
        onClick={() => {
          const a = ref.current;
          if (!a) return;
          if (a.paused) void a.play();
          else a.pause();
        }}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
      >
        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      </button>
      <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-border">
        <div
          className="h-full bg-primary"
          style={{ width: total ? `${Math.min(100, (cur / total) * 100)}%` : "0%" }}
        />
      </div>
      <span className="shrink-0 text-muted-foreground">{fmtDur(playing || cur ? cur : total)}</span>
      <audio
        ref={ref}
        src={url}
        preload="metadata"
        className="hidden"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCur(0);
        }}
        onTimeUpdate={(e) => setCur(e.currentTarget.currentTime)}
      />
    </div>
  );
}

function Attachment({ m }: { m: Msg }) {
  const name = m.attachment_name ?? "file";
  if (!m.attachment_url) return <p className="mt-2 text-xs text-muted-foreground">{name}</p>;
  if (AUDIO_EXTS.includes(extOf(m.attachment_path!)))
    return <VoicePlayer url={m.attachment_url} name={name} />;
  if (isPreviewableImage(m.attachment_path!)) {
    return (
      <a href={m.attachment_url} target="_blank" rel="noopener noreferrer" className="mt-2 block">
        <img
          src={m.attachment_url}
          alt={name}
          loading="lazy"
          decoding="async"
          className="max-h-64 max-w-full rounded-md border border-border object-contain"
        />
      </a>
    );
  }
  return (
    <a
      href={m.attachment_url}
      target="_blank"
      rel="noopener noreferrer"
      download={name}
      className="mt-2 flex min-w-0 items-center gap-2 rounded-md border border-border bg-background/60 px-3 py-2 text-xs hover:border-primary"
    >
      <FileText className="h-4 w-4 shrink-0 text-primary" />
      <bdi dir="auto" className="truncate">
        {name}
      </bdi>
      <span className="ms-auto shrink-0 text-muted-foreground">{fmtSize(m.attachment_size)}</span>
    </a>
  );
}

function TypingIndicator({
  userIds,
  identities,
}: {
  userIds: string[];
  identities: Map<string, Identity> | undefined;
}) {
  if (!userIds.length) return <div className="min-h-6" aria-live="polite" />;

  const names = userIds.map((id) => {
    const identity = identities?.get(id);
    return identity?.display_name?.trim() || identity?.username || "طالب";
  });
  const label =
    names.length === 1
      ? `${names[0]} بيكتب...`
      : names.length === 2
        ? `${names[0]} و ${names[1]} بيكتبوا...`
        : `${names[0]} و ${names[1]} و ${names.length - 2} آخرين بيكتبون...`;

  return (
    <div
      className="flex min-h-6 items-center gap-2 px-2 text-xs text-muted-foreground"
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        <span className="h-1 w-1 animate-bounce rounded-full bg-primary [animation-delay:-0.2s]" />
        <span className="h-1 w-1 animate-bounce rounded-full bg-primary [animation-delay:-0.1s]" />
        <span className="h-1 w-1 animate-bounce rounded-full bg-primary" />
      </span>
      <span>{label}</span>
    </div>
  );
}

function Composer({
  userId,
  onSent,
  replyTo,
  identities,
  onTypingChange,
  onCancelReply,
}: {
  userId: string;
  onSent: () => void;
  replyTo: Msg | null;
  identities: Map<string, Identity> | undefined;
  onTypingChange: (isTyping: boolean) => void;
  onCancelReply: () => void;
}) {
  const send = useServerFn(sendGroupChatMessage);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingActiveRef = useRef(false);
  const onTypingChangeRef = useRef(onTypingChange);

  useEffect(() => {
    onTypingChangeRef.current = onTypingChange;
  }, [onTypingChange]);

  const stopTyping = useCallback(() => {
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = null;
    if (typingActiveRef.current) {
      typingActiveRef.current = false;
      onTypingChangeRef.current(false);
    }
  }, []);

  useEffect(() => () => stopTyping(), [stopTyping]);

  function handleTextChange(value: string) {
    setText(value);
    if (!value.trim() || busy) {
      stopTyping();
      return;
    }
    if (!typingActiveRef.current) {
      typingActiveRef.current = true;
      onTypingChangeRef.current(true);
    }
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(stopTyping, 2200);
  }

  async function pick(f: File | undefined) {
    if (!f) return;
    const err = await validateLocalFile(f);
    if (err) {
      toast.error(err);
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setFile(f);
  }

  const [recording, setRecording] = useState(false);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function toggleRecording() {
    if (busy) return;
    if (recording) {
      recRef.current?.stop();
      return;
    }
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.error("التسجيل الصوتي غير مدعوم في هذا المتصفح.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast.error("تم رفض إذن الميكروفون. اسمح بالوصول من إعدادات المتصفح.");
      return;
    }
    const mime =
      ["audio/webm", "audio/ogg", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    chunksRef.current = [];
    rec.ondataavailable = (e) => {
      if (e.data.size) chunksRef.current.push(e.data);
    };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      setRecording(false);
      const type = rec.mimeType || mime || "audio/webm";
      const ext = type.includes("ogg") ? "ogg" : type.includes("mp4") ? "m4a" : "webm";
      const blob = new Blob(chunksRef.current, { type });
      chunksRef.current = [];
      if (blob.size < 1000) {
        toast.message("التسجيل قصير جدًا. حاول مرة أخرى.");
        return;
      }
      if (blob.size > MAX_FILE) {
        toast.error("التسجيل أطول من الحد المسموح (10 ميجابايت).");
        return;
      }
      setFile(new File([blob], `voice-${Date.now()}.${ext}`, { type }));
    };
    recRef.current = rec;
    rec.start();
    setRecording(true);
  }

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if ((!body && !file) || busy) return;
    stopTyping();
    setBusy(true);
    let path: string | null = null;
    try {
      let attachment = null;
      if (file) {
        const ext = extOf(file.name);
        path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
          contentType: MIME_BY_EXT[ext] ?? "application/octet-stream",
          upsert: false,
        });
        if (error) throw new Error("upload");
        attachment = { path, name: file.name.slice(0, 200), size: file.size };
      }
      const r = await send({ data: { body, attachment, replyTo: replyTo?.id ?? null } });
      if (!r.ok) {
        toast.error(
          r.error === "bad_signature" || r.error === "invalid_type"
            ? "الملف غير آمن أو غير مدعوم."
            : "تعذّر إرسال الرسالة.",
        );
        return;
      }
      setText("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      onSent();
    } catch {
      if (path) await supabase.storage.from(BUCKET).remove([path]);
      toast.error("تعذّر إرسال الرسالة.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="panel p-2 sm:p-3">
      {replyTo && (
        <div className="mb-2 flex min-w-0 items-start gap-2">
          <div className="min-w-0 flex-1">
            <Quote m={replyTo} identities={identities} />
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            aria-label="إلغاء الرد"
            className="mt-2 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {file && (
        <div className="mb-2 flex min-w-0 items-center gap-2 rounded-md border border-border px-2 py-1 text-xs">
          <Paperclip className="h-3.5 w-3.5 shrink-0 text-primary" />
          <bdi dir="auto" className="truncate">
            {file.name}
          </bdi>
          <button
            type="button"
            onClick={() => {
              setFile(null);
              if (fileRef.current) fileRef.current.value = "";
            }}
            aria-label="إزالة الملف"
            className="ms-auto shrink-0 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="إرفاق ملف"
          className="shrink-0 rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <Paperclip className="h-5 w-5" />
        </button>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          accept={ALLOWED_EXT.map((e) => `.${e}`).join(",")}
          onChange={(e) => void pick(e.target.files?.[0])}
        />
        <textarea
          value={text}
          onChange={(e) => handleTextChange(e.target.value.slice(0, 2000))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void submit();
            }
          }}
          dir="auto"
          rows={1}
          placeholder="اكتب رسالة… / Type a message…"
          className="max-h-32 min-h-[40px] min-w-0 flex-1 resize-none rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
        />
        <button
          type="button"
          onClick={() => void toggleRecording()}
          disabled={busy}
          aria-pressed={recording}
          aria-label={recording ? "إيقاف التسجيل" : "تسجيل رسالة صوتية"}
          title={recording ? "إيقاف التسجيل" : "تسجيل رسالة صوتية"}
          className={`shrink-0 rounded-md p-2 transition-colors ${recording ? "bg-destructive/20 text-destructive animate-pulse" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
        >
          {recording ? <Square className="h-5 w-5 fill-current" /> : <Mic className="h-5 w-5" />}
        </button>
        <button
          type="submit"
          disabled={busy || (!text.trim() && !file)}
          aria-label="إرسال"
          className={`${btn} shrink-0 px-3`}
        >
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Send className="h-5 w-5 rtl:-scale-x-100" />
          )}
        </button>
      </div>
      {recording && (
        <p className="mt-1 flex items-center gap-2 px-1 text-xs text-destructive">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-destructive" />
          جارٍ التسجيل… اضغط الزر مرة أخرى للإيقاف.
        </p>
      )}
      <p className="mt-1 px-1 text-[10px] text-muted-foreground">
        صور وملفات دراسية (PDF, Word, PowerPoint, Excel, PNG, JPG) — حتى 10 ميجابايت.
      </p>
    </form>
  );
}
