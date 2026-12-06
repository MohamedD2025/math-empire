import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowBigUp,
  BarChart3,
  Download,
  FileText,
  Flag,
  ImageIcon,
  Loader2,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  RotateCw,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import { MathText } from "@/components/MathText";
import { detectDir } from "@/lib/text-direction";
import {
  ALLOWED_EXT,
  MIME_BY_EXT,
  extOf,
  isPreviewableImage,
  validateLocalFile,
} from "@/lib/community-files";
import { getCommunityAttachmentUrls, verifyCommunityUpload } from "@/lib/community-files.functions";
import { AppHeader } from "@/components/AppHeader";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { Bot } from "lucide-react";
import { getHelpfulCounts } from "@/lib/community-helpful.functions";
import { getCommunityVoters } from "@/lib/community-voters.functions";
import { Avatar, AuthorChip } from "@/lib/profiles";
import { useIdentities, type Identity } from "@/lib/identity";
import {
  teacherDeleteCommunityItem,
  teacherDeleteAllCommunityContent,
} from "@/lib/community-moderation.functions";
import { TeacherLogin } from "@/components/TeacherCodeForm";
import { ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/community")({
  head: () => ({
    meta: [
      { title: "Math Students Community | Math Empire" },
      {
        name: "description",
        content: "مجتمع طلاب الرياضيات — ask math questions, share solutions and study files.",
      },
      { property: "og:title", content: "Math Students Community | Math Empire" },
      {
        property: "og:description",
        content:
          "A members-only space for math students to ask questions, share explanations and vote on helpful posts.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CommunityPage,
});

const CATEGORIES = [
  { value: "general", label: "General", ar: "عام" },
  { value: "question", label: "Question", ar: "سؤال" },
  { value: "explanation", label: "Explanation", ar: "شرح" },
  { value: "solution", label: "Solution", ar: "حل" },
  { value: "tips", label: "Study tips", ar: "نصائح مذاكرة" },
  { value: "review", label: "Exam review", ar: "مراجعة" },
] as const;

type Post = {
  id: string;
  user_id: string;
  author_name: string;
  title: string;
  body: string;
  category: string;
  tags: string[];
  created_at: string;
  updated_at: string;
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_type: string | null;
  attachment_size: number | null;
};
type Reply = {
  id: string;
  post_id: string;
  user_id: string;
  author_name: string;
  body: string;
  is_ai?: boolean;
  created_at: string;
  updated_at: string;
};
type Poll = {
  id: string;
  post_id: string;
  question: string;
  community_poll_options: { id: string; label: string; position: number }[];
};
type Helpful = { id: string; user_id: string; post_id: string | null; reply_id: string | null };

const EMPTY_POSTS: Post[] = [];
const EMPTY_REPLIES: Reply[] = [];
const EMPTY_HELPFUL: Helpful[] = [];
const EMPTY_HELPFUL_COUNTS = new Map<string, number>();
const EMPTY_VOTE_COUNTS = new Map<string, number>();
const EMPTY_MY_VOTES = new Set<string>();
const EMPTY_POLLS = new Map<string, Poll>();
const EMPTY_MY_POLL_VOTES = new Map<string, string>();
const EMPTY_POLL_COUNTS = new Map<string, number>();

const catLabel = (v: string) => {
  const c = CATEGORIES.find((x) => x.value === v);
  return c ? `${c.label} · ${c.ar}` : v;
};
const fmt = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};
const parseTags = (s: string) =>
  Array.from(
    new Set(
      s
        .split(/[,،#]/)
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
        .map((t) => t.slice(0, 30)),
    ),
  ).slice(0, 8);

const fmtSize = (n: number | null) =>
  n == null
    ? ""
    : n < 1024 * 1024
      ? `${Math.max(1, Math.round(n / 1024))} KB`
      : `${(n / 1024 / 1024).toFixed(1)} MB`;

function AttachmentCard({ post }: { post: Post }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const signAttachments = useServerFn(getCommunityAttachmentUrls);
  const attachmentPath = post.attachment_path;
  const isImage = isPreviewableImage(post.attachment_name ?? attachmentPath ?? "");

  useEffect(() => {
    let active = true;
    setPreviewUrl(null);
    setPreviewFailed(false);
    if (!attachmentPath || !isImage)
      return () => {
        active = false;
      };

    void signAttachments({ data: { paths: [attachmentPath] } })
      .then(({ urls }) => {
        if (!active) return;
        const signedUrl = urls.find((file) => file.path === attachmentPath)?.signedUrl;
        if (!signedUrl) {
          setPreviewFailed(true);
          return;
        }
        setPreviewUrl(signedUrl);
      })
      .catch(() => {
        if (active) setPreviewFailed(true);
      });

    return () => {
      active = false;
    };
  }, [attachmentPath, isImage, signAttachments]);

  if (!attachmentPath) return null;
  const open = async () => {
    const path = post.attachment_path;
    if (!path) return;
    try {
      const { urls } = await signAttachments({
        data: { paths: [path], download: post.attachment_name ?? true },
      });
      const signedUrl = urls.find((file) => file.path === path)?.signedUrl;
      if (!signedUrl) {
        toast.error("Couldn't open the file.");
        return;
      }
      window.open(signedUrl, "_blank", "noopener");
    } catch {
      toast.error("Couldn't open the file.");
    }
  };

  if (isImage && !previewFailed) {
    return (
      <figure className="mt-3 w-full max-w-2xl overflow-hidden rounded-md border border-border bg-secondary/30">
        {previewUrl ? (
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block bg-background/40"
          >
            <img
              src={previewUrl}
              alt={post.attachment_name ?? "صورة مرفقة بالمنشور"}
              className="max-h-[34rem] w-full object-contain"
              loading="lazy"
              onError={() => setPreviewFailed(true)}
            />
          </a>
        ) : (
          <div className="flex h-52 items-center justify-center" aria-label="جارٍ تحميل الصورة">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}
        <figcaption className="flex min-w-0 items-center gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground">
          <ImageIcon className="h-4 w-4 shrink-0 text-primary" />
          <span dir="auto" className="min-w-0 flex-1 truncate">
            {post.attachment_name}
          </span>
          {post.attachment_size != null && (
            <span className="shrink-0">{fmtSize(post.attachment_size)}</span>
          )}
        </figcaption>
      </figure>
    );
  }

  return (
    <button
      type="button"
      onClick={open}
      className="mt-3 flex w-full max-w-md items-center gap-3 rounded-md border border-border bg-secondary/30 p-3 text-start transition-colors hover:border-primary/60"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-primary/15 text-primary">
        <FileText className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span dir="auto" className="block truncate text-sm font-medium text-foreground">
          {post.attachment_name}
        </span>
        <span className="block text-xs uppercase text-muted-foreground">
          {post.attachment_type}
          {post.attachment_size != null && ` · ${fmtSize(post.attachment_size)}`}
        </span>
      </span>
      <Download className="h-4 w-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

const inputCls =
  "w-full rounded-md border border-border bg-background/60 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50";
const btnPrimary =
  "rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50";
const btnGhost =
  "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground";

function Text({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`whitespace-pre-wrap break-words text-sm leading-relaxed ${className}`}>
      {text.split("\n").map((l, i) => (
        <p key={i} dir="auto" className="text-start">
          {l || "\u00A0"}
        </p>
      ))}
    </div>
  );
}

function CommunityPage() {
  const { session, loading, user } = useSession();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("all");
  const [tag, setTag] = useState("");
  const [sort, setSort] = useState<"new" | "votes" | "replies">("new");
  const [mine, setMine] = useState(false);
  const [composing, setComposing] = useState(false);
  const [editing, setEditing] = useState<Post | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const fetchHelpfulCounts = useServerFn(getHelpfulCounts);
  const fetchVoters = useServerFn(getCommunityVoters);
  const teacherDeleteFn = useServerFn(teacherDeleteCommunityItem);
  const teacherDeleteAllFn = useServerFn(teacherDeleteAllCommunityContent);
  const [teacherToken, setTeacherToken] = useState<string | null>(null);
  const [showTeacherLogin, setShowTeacherLogin] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  async function teacherDelete(kind: "post" | "reply", id: string) {
    if (!teacherToken) return;
    if (!window.confirm(kind === "post" ? "حذف هذا المنشور نهائيًا؟" : "حذف هذا الرد نهائيًا؟"))
      return;
    try {
      await teacherDeleteFn({ data: { token: teacherToken, kind, id } });
      refreshRef.current?.();
    } catch {
      toast.error("انتهت جلسة المدرس أو تعذّر الحذف.");
      setTeacherToken(null);
    }
  }

  async function teacherDeleteAll() {
    if (
      !teacherToken ||
      !window.confirm(
        "سيتم حذف كل منشورات المجتمع والردود والاستطلاعات والمرفقات المرتبطة بها نهائيًا. هل تريد المتابعة؟",
      )
    )
      return;
    setDeletingAll(true);
    try {
      const result = await teacherDeleteAllFn({ data: { token: teacherToken } });
      setComposing(false);
      setEditing(null);
      setOpenId(null);
      await refreshRef.current?.();
      toast.success(
        result.count
          ? "تم حذف محتوى المجتمع بالكامل (" + result.count + " منشور)"
          : "المجتمع لا يحتوي على منشورات",
      );
    } catch {
      toast.error("انتهت جلسة المدرس أو تعذّر حذف محتوى المجتمع.");
      setTeacherToken(null);
    } finally {
      setDeletingAll(false);
    }
  }
  const refreshRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);

  const data = useQuery({
    queryKey: ["community"],
    enabled: Boolean(session),
    queryFn: async () => {
      const [p, r, h, c, v, vc] = await Promise.all([
        supabase
          .from("community_posts")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(500),
        supabase.from("community_replies").select("*").order("created_at", { ascending: true }),
        supabase.from("community_helpful").select("id,user_id,post_id,reply_id"),
        fetchHelpfulCounts().catch(() => ({ data: null, error: "failed" })),
        supabase.from("community_votes").select("post_id"),
        supabase.rpc("community_vote_counts"),
      ]);
      const [pl, pv, pc] = await Promise.all([
        supabase
          .from("community_polls")
          .select("id,post_id,question,community_poll_options(id,label,position)"),
        supabase.from("community_poll_votes").select("poll_id,option_id"),
        supabase.rpc("community_poll_counts"),
      ]);
      const polls = new Map<string, Poll>(((pl.data ?? []) as Poll[]).map((x) => [x.post_id, x]));
      const myPollVotes = new Map<string, string>(
        (pv.data ?? []).map((x) => [x.poll_id, x.option_id]),
      );
      const pollCounts = new Map<string, number>(
        (pc.data ?? []).map((x) => [x.option_id, Number(x.vote_count)]),
      );
      if (v.error) throw v.error;
      const voteCounts = new Map<string, number>();
      (vc.data ?? []).forEach((row) => voteCounts.set(row.post_id, Number(row.vote_count)));
      const myVotes = new Set((v.data ?? []).map((x) => x.post_id));
      if (p.error) throw p.error;
      if (r.error) throw r.error;
      if (h.error) throw h.error;
      const helpfulCounts = new Map<string, number>();
      if (!c.error && c.data) {
        for (const row of c.data as {
          post_id: string | null;
          reply_id: string | null;
          helpful_count: number;
        }[]) {
          const key = row.post_id ?? row.reply_id;
          if (key) helpfulCounts.set(key, Number(row.helpful_count));
        }
      }
      return {
        posts: p.data as Post[],
        replies: r.data as Reply[],
        helpful: h.data as Helpful[],
        helpfulCounts,
        voteCounts,
        myVotes,
        polls,
        myPollVotes,
        pollCounts,
      };
    },
  });

  const votersQ = useQuery({
    queryKey: ["community", "voters"],
    enabled: Boolean(session),
    queryFn: () => fetchVoters(),
  });
  const voters = useMemo(() => {
    const add = (m: Map<string, string[]>, k: string | null, u: string) => {
      if (!k) return;
      const a = m.get(k) ?? [];
      if (!a.includes(u)) a.push(u);
      m.set(k, a);
    };
    const post = new Map<string, string[]>(),
      help = new Map<string, string[]>(),
      poll = new Map<string, string[]>();
    votersQ.data?.postVotes.forEach((x) => add(post, x.post_id, x.user_id));
    votersQ.data?.helpful.forEach((x) => add(help, x.post_id ?? x.reply_id, x.user_id));
    votersQ.data?.pollVotes.forEach((x) => add(poll, x.option_id, x.user_id));
    return { post, help, poll };
  }, [votersQ.data]);

  // Realtime: posts/replies via database changes; votes/helpful/polls via a lightweight
  // "changed" broadcast (vote rows are private per-user, so their row events aren't delivered to others).
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  useEffect(() => {
    if (!session) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const bump = () => {
      clearTimeout(t);
      t = setTimeout(() => void qc.invalidateQueries({ queryKey: ["community"] }), 300);
    };
    const ch = supabase
      .channel("community-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "community_posts" }, bump)
      .on("postgres_changes", { event: "*", schema: "public", table: "community_replies" }, bump)
      .on("broadcast", { event: "changed" }, bump)
      .subscribe();
    channelRef.current = ch;
    return () => {
      clearTimeout(t);
      channelRef.current = null;
      void supabase.removeChannel(ch);
    };
  }, [session, qc]);

  const refresh = () => {
    void channelRef.current?.send({ type: "broadcast", event: "changed", payload: {} });
    return qc.invalidateQueries({ queryKey: ["community"] });
  };
  refreshRef.current = refresh;
  // The assistant reply arrives as a new reply row, delivered by the realtime subscription above.
  const refreshForAssistant = () => {};

  const posts = data.data?.posts ?? EMPTY_POSTS;
  const replies = data.data?.replies ?? EMPTY_REPLIES;
  const helpful = data.data?.helpful ?? EMPTY_HELPFUL;
  const helpfulCounts = data.data?.helpfulCounts ?? EMPTY_HELPFUL_COUNTS;
  const voteCounts = data.data?.voteCounts ?? EMPTY_VOTE_COUNTS;
  const myVotes = data.data?.myVotes ?? EMPTY_MY_VOTES;
  const polls = data.data?.polls ?? EMPTY_POLLS;
  const myPollVotes = data.data?.myPollVotes ?? EMPTY_MY_POLL_VOTES;
  const pollCounts = data.data?.pollCounts ?? EMPTY_POLL_COUNTS;

  const allTags = useMemo(() => {
    const m = new Map<string, number>();
    posts.forEach((p) => p.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
    return [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([t]) => t);
  }, [posts]);

  const { data: identities } = useIdentities([
    ...posts.map((x) => x.user_id),
    ...replies.filter((x) => !x.is_ai).map((x) => x.user_id),
    ...[...voters.post.values(), ...voters.help.values(), ...voters.poll.values()].flat(),
  ]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = posts.filter((p) => {
      if (cat !== "all" && p.category !== cat) return false;
      if (tag && !p.tags.includes(tag)) return false;
      if (mine && p.user_id !== user?.id) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.tags.some((t) => t.includes(q)) ||
        replies.some((r) => r.post_id === p.id && r.body.toLowerCase().includes(q))
      );
    });
    const vc = (id: string) => voteCounts.get(id) ?? 0;
    const rc = (id: string) => replies.filter((r) => r.post_id === id).length;
    if (sort === "votes") list.sort((a, b) => vc(b.id) - vc(a.id));
    if (sort === "replies") list.sort((a, b) => rc(b.id) - rc(a.id));
    return list;
  }, [posts, replies, voteCounts, search, cat, tag, sort, mine, user?.id]);

  if (loading || !session || !user) return <main className="hero-surface min-h-screen" />;

  const authorName =
    (user.user_metadata?.["full_name"] as string | undefined) ||
    (user.user_metadata?.["name"] as string | undefined) ||
    user.email?.split("@")[0] ||
    "Member";

  async function toggleHelpful(target: { post_id?: string; reply_id?: string }) {
    const existing = helpful.find(
      (h) =>
        h.user_id === user!.id &&
        (target.post_id ? h.post_id === target.post_id : h.reply_id === target.reply_id),
    );
    const { error } = existing
      ? await supabase.from("community_helpful").delete().eq("id", existing.id)
      : await supabase.from("community_helpful").insert({ user_id: user!.id, ...target });
    if (error) toast.error("Couldn't update. Please try again.");
    refresh();
  }

  async function toggleVote(postId: string) {
    const voted = myVotes.has(postId);
    qc.setQueryData(["community"], (old: typeof data.data) => {
      if (!old) return old;
      const votes = new Set(old.myVotes);
      const counts = new Map(old.voteCounts);
      const n = counts.get(postId) ?? 0;
      if (voted) {
        votes.delete(postId);
        counts.set(postId, Math.max(0, n - 1));
      } else {
        votes.add(postId);
        counts.set(postId, n + 1);
      }
      return { ...old, myVotes: votes, voteCounts: counts };
    });
    const { error } = voted
      ? await supabase
          .from("community_votes")
          .delete()
          .eq("post_id", postId)
          .eq("user_id", user!.id)
      : await supabase.from("community_votes").insert({ post_id: postId, user_id: user!.id });
    if (error && error.code !== "23505") toast.error("Couldn't update your vote.");
    refresh();
  }

  async function votePoll(pollId: string, optionId: string) {
    if (myPollVotes.get(pollId) === optionId) return;
    const { error } = await supabase
      .from("community_poll_votes")
      .upsert(
        { poll_id: pollId, option_id: optionId, user_id: user!.id },
        { onConflict: "poll_id,user_id" },
      );
    if (error) toast.error("Couldn't save your answer.");
    refresh();
  }

  async function report(target: { post_id?: string; reply_id?: string }) {
    const reason = window.prompt("Why are you reporting this? / لماذا تبلغ عن هذا؟");
    if (!reason?.trim()) return;
    const { error } = await supabase
      .from("community_reports")
      .insert({ user_id: user!.id, reason: reason.trim().slice(0, 1000), ...target });
    if (error) toast.error("Couldn't send report.");
    else toast.success("Report sent. Thank you.");
  }

  const helpfulProps = (target: { post_id?: string; reply_id?: string }) => {
    const key = target.post_id ?? target.reply_id ?? "";
    const active = helpful.some((h) =>
      target.post_id ? h.post_id === target.post_id : h.reply_id === target.reply_id,
    );
    return { count: helpfulCounts.get(key) ?? 0, active };
  };

  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-5xl px-5 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4" dir="rtl">
          <div>
            <h1 className="text-3xl font-semibold">المجتمع</h1>
            <p className="mt-1 text-lg font-medium text-primary" dir="rtl">
              مجتمع طلاب الرياضيات
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              اسأل عن الرياضيات، شارك الشروحات والحلول وملفات المذاكرة.
            </p>
            {teacherToken ? (
              <button
                onClick={() => setTeacherToken(null)}
                className="mt-2 flex items-center gap-1 rounded-md border border-primary/40 px-3 py-1.5 text-xs text-primary"
              >
                <ShieldCheck className="h-4 w-4" /> خروج من وضع المدرس
              </button>
            ) : (
              <button
                onClick={() => setShowTeacherLogin((v) => !v)}
                className="mt-2 flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <ShieldCheck className="h-4 w-4" /> إشراف المدرس
              </button>
            )}
            {!teacherToken && showTeacherLogin && (
              <div className="mt-2">
                <TeacherLogin
                  onOk={(t) => {
                    setTeacherToken(t);
                    setShowTeacherLogin(false);
                  }}
                />
              </div>
            )}
            {teacherToken && (
              <button
                disabled={deletingAll}
                onClick={() => void teacherDeleteAll()}
                className="mt-2 inline-flex items-center gap-2 rounded-md border border-destructive/50 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
              >
                {deletingAll ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}{" "}
                حذف المحتوى بالكامل
              </button>
            )}
          </div>
          <button
            className={btnPrimary}
            onClick={() => {
              setEditing(null);
              setComposing(true);
            }}
          >
            منشور جديد
          </button>
        </div>

        {(composing || editing) && (
          <PostForm
            key={editing?.id ?? "new"}
            initial={editing}
            onCancel={() => {
              setComposing(false);
              setEditing(null);
            }}
            userId={user.id}
            onSave={async (v, pollDraft) => {
              let newId: string | null = null;
              const { error } = editing
                ? await supabase.from("community_posts").update(v).eq("id", editing.id)
                : await supabase
                    .from("community_posts")
                    .insert({ ...v, user_id: user.id, author_name: authorName })
                    .select("id")
                    .single()
                    .then((r) => {
                      newId = r.data?.id ?? null;
                      return r;
                    });
              if (!error && newId) {
                refreshForAssistant();
              }
              if (error) {
                toast.error("Couldn't save the post.");
                return false;
              }
              if (newId && pollDraft) {
                const pr = await supabase.rpc("create_community_poll", {
                  _post_id: newId,
                  _question: pollDraft.question,
                  _options: pollDraft.options,
                });
                if (pr.error) toast.error("Post published, but the poll couldn't be created.");
              }
              toast.success(editing ? "Post updated" : "Post published");
              setComposing(false);
              setEditing(null);
              refresh();
              return true;
            }}
          />
        )}

        <div className="panel mt-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <input
            dir="auto"
            className={`${inputCls} sm:col-span-2`}
            placeholder="ابحث في المنشورات..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className={inputCls} value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">كل التصنيفات</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label} · {c.ar}
              </option>
            ))}
          </select>
          <select
            className={inputCls}
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
          >
            <option value="new">الأحدث</option>
            <option value="votes">الأكثر تصويتًا · Most voted</option>
            <option value="replies">الأكثر ردودًا · Most replies</option>
          </select>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-4">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />
              منشوراتي فقط
            </label>
            {allTags.map((t) => (
              <button
                key={t}
                dir="auto"
                onClick={() => setTag(tag === t ? "" : t)}
                className={`rounded-full border px-2.5 py-0.5 text-xs transition-colors ${
                  tag === t
                    ? "border-primary bg-primary/20 text-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                #{t}
              </button>
            ))}
          </div>
        </div>

        {data.isLoading && <p className="mt-8 text-sm text-muted-foreground">Loading…</p>}
        {data.isError && (
          <p className="mt-8 text-sm text-destructive">
            Couldn't load the community. Please refresh.
          </p>
        )}
        {!data.isLoading && filtered.length === 0 && (
          <div className="panel mt-6 p-8 text-center text-sm text-muted-foreground">
            {posts.length === 0
              ? "لا توجد منشورات حتى الآن. ابدأ أول نقاش."
              : "No posts match your filters."}
          </div>
        )}

        <div className="mt-6 space-y-4">
          {filtered.map((p) => {
            const postReplies = replies.filter((r) => r.post_id === p.id);
            const own = p.user_id === user.id;
            const votes = voteCounts.get(p.id) ?? 0;
            const voted = myVotes.has(p.id);
            const isOpen = openId === p.id;
            return (
              <article key={p.id} className="panel p-5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 text-primary">
                    {catLabel(p.category)}
                  </span>
                  <AuthorChip
                    userId={p.user_id}
                    fallback={p.author_name}
                    identity={identities?.get(p.user_id)}
                  />
                  <span>·</span>
                  <span>{fmt(p.created_at)}</span>
                  {p.updated_at !== p.created_at && <span>(edited)</span>}
                </div>
                <h2 dir="auto" className="mt-2 text-start text-lg font-semibold break-words">
                  {p.title}
                </h2>
                <Text text={p.body} className="mt-2 text-foreground/90" />
                {polls.get(p.id) && (
                  <PollCard
                    poll={polls.get(p.id)!}
                    counts={pollCounts}
                    voters={voters.poll}
                    identities={identities}
                    mine={myPollVotes.get(polls.get(p.id)!.id)}
                    onVote={(oid) => votePoll(polls.get(p.id)!.id, oid)}
                  />
                )}
                <AttachmentCard post={p} />
                {p.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {p.tags.map((t) => (
                      <button
                        key={t}
                        dir="auto"
                        onClick={() => setTag(t)}
                        className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground"
                      >
                        #{t}
                      </button>
                    ))}
                  </div>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-1">
                  <button
                    aria-pressed={voted}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      voted
                        ? "border-primary bg-primary/20 text-primary"
                        : "border-border text-muted-foreground hover:border-primary/60 hover:text-foreground"
                    }`}
                    onClick={() => toggleVote(p.id)}
                  >
                    <ArrowBigUp className={`h-4 w-4 ${voted ? "fill-current" : ""}`} /> Vote
                    <span className="tabular-nums">{votes}</span>
                  </button>
                  <button className={btnGhost} onClick={() => setOpenId(isOpen ? null : p.id)}>
                    <MessageSquare className="h-3.5 w-3.5" /> {postReplies.length} replies
                  </button>
                  {own ? (
                    <>
                      <button
                        className={btnGhost}
                        onClick={() => {
                          setComposing(false);
                          setEditing(p);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        className={btnGhost}
                        onClick={async () => {
                          if (!window.confirm("Delete this post?")) return;
                          const { error } = await supabase
                            .from("community_posts")
                            .delete()
                            .eq("id", p.id);
                          if (error) toast.error("Couldn't delete.");
                          refresh();
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </>
                  ) : (
                    <button className={btnGhost} onClick={() => report({ post_id: p.id })}>
                      <Flag className="h-3.5 w-3.5" /> Report
                    </button>
                  )}
                  {teacherToken && (
                    <button
                      className={`${btnGhost} text-destructive`}
                      onClick={() => void teacherDelete("post", p.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> حذف (المدرس)
                    </button>
                  )}
                </div>
                <VoterList
                  label="المصوّتون · Voted"
                  ids={voters.post.get(p.id) ?? []}
                  identities={identities}
                />
                {(voters.help.get(p.id)?.length ?? 0) > 0 && (
                  <VoterList
                    label="وجدوه مفيدًا · Helpful"
                    ids={voters.help.get(p.id) ?? []}
                    identities={identities}
                  />
                )}

                {isOpen && (
                  <div className="mt-4 space-y-3 border-t border-border pt-4">
                    {postReplies
                      .map((r) => (
                        <ReplyItem
                          key={r.id}
                          reply={r}
                          own={r.user_id === user.id}
                          helpful={helpfulProps({ reply_id: r.id })}
                          onHelpful={() => toggleHelpful({ reply_id: r.id })}
                          onReport={() => report({ reply_id: r.id })}
                          onChanged={refresh}
                          identity={identities?.get(r.user_id)}
                          onTeacherDelete={
                            teacherToken ? () => void teacherDelete("reply", r.id) : undefined
                          }
                        />
                      ))
                      .flatMap((el, i) => {
                        const ids = voters.help.get(postReplies[i]!.id) ?? [];
                        return ids.length
                          ? [
                              el,
                              <div key={`h-${postReplies[i]!.id}`} className="-mt-2 ps-3">
                                <VoterList
                                  label="وجدوه مفيدًا · Helpful"
                                  ids={ids}
                                  identities={identities}
                                />
                              </div>,
                            ]
                          : [el];
                      })}
                    <ReplyForm
                      onSubmit={async (body) => {
                        const { error } = await supabase.from("community_replies").insert({
                          post_id: p.id,
                          user_id: user.id,
                          author_name: authorName,
                          body,
                        });
                        if (error) {
                          toast.error("Couldn't post reply.");
                          return false;
                        }
                        refresh();
                        refreshForAssistant();
                        return true;
                      }}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </main>
    </div>
  );
}

type Attachment = {
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_type: string | null;
  attachment_size: number | null;
};
type PollDraft = { question: string; options: string[] };
type UploadState = {
  file: File;
  url: string;
  status: "uploading" | "done" | "failed";
  path: string | null;
  error?: string;
};
function PostForm({
  initial,
  userId,
  onCancel,
  onSave,
}: {
  initial: Post | null;
  userId: string;
  onCancel: () => void;
  onSave: (
    v: { title: string; body: string; category: string; tags: string[] } & Partial<Attachment>,
    poll: PollDraft | null,
  ) => Promise<boolean>;
}) {
  const verify = useServerFn(verifyCommunityUpload);
  const [upload, setUpload] = useState<UploadState | null>(null);
  const [keepExisting, setKeepExisting] = useState(Boolean(initial?.attachment_path));
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [category, setCategory] = useState(initial?.category ?? "general");
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  const [busy, setBusy] = useState(false);
  const [pollOn, setPollOn] = useState(false);
  const [poll, setPoll] = useState<PollDraft>({ question: "", options: ["", ""] });

  useEffect(
    () => () => {
      if (upload) URL.revokeObjectURL(upload.url);
    },
    [upload],
  );

  async function startUpload(file: File) {
    const url = URL.createObjectURL(file);
    setUpload({ file, url, status: "uploading", path: null });
    const ext = extOf(file.name);
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("community-files").upload(path, file, {
      contentType: MIME_BY_EXT[ext] ?? "application/octet-stream",
      upsert: false,
    });
    let ok = !error;
    if (ok) {
      const res = await verify({ data: { path, size: file.size } }).catch(() => ({
        ok: false as const,
      }));
      ok = res.ok;
    }
    setUpload((u) =>
      u && u.file === file
        ? {
            ...u,
            status: ok ? "done" : "failed",
            path: ok ? path : null,
            ...(ok ? {} : { error: "فشل الرفع · Upload failed" }),
          }
        : u,
    );
  }

  async function discardUpload() {
    if (upload?.path) await supabase.storage.from("community-files").remove([upload.path]);
    setUpload(null);
  }

  const pollValid =
    !pollOn ||
    (poll.question.trim().length > 0 && poll.options.filter((o) => o.trim()).length >= 2);
  const uploadBlocking = upload && upload.status !== "done";

  return (
    <form
      className="panel mt-6 space-y-3 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim() || !body.trim() || uploadBlocking || !pollValid) return;
        setBusy(true);
        let att: Partial<Attachment> = {};
        if (upload?.path) {
          att = {
            attachment_path: upload.path,
            attachment_name: upload.file.name.slice(0, 255),
            attachment_type: MIME_BY_EXT[extOf(upload.file.name)] ?? upload.file.type ?? null,
            attachment_size: upload.file.size,
          };
        } else if (initial?.attachment_path && !keepExisting) {
          att = {
            attachment_path: null,
            attachment_name: null,
            attachment_type: null,
            attachment_size: null,
          };
        }
        const pollData =
          pollOn && !initial
            ? {
                question: poll.question.trim().slice(0, 500),
                options: poll.options.map((o) => o.trim().slice(0, 200)).filter(Boolean),
              }
            : null;
        const saved = await onSave(
          {
            title: title.trim().slice(0, 200),
            body: body.trim().slice(0, 10000),
            category,
            tags: parseTags(tags),
            ...att,
          },
          pollData,
        );
        if (saved) setUpload(null);
        setBusy(false);
      }}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
          {initial ? "Edit post" : "منشور جديد"}
        </h2>
        <button
          type="button"
          className={btnGhost}
          onClick={() => {
            void discardUpload();
            onCancel();
          }}
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <input
        dir="auto"
        className={inputCls}
        placeholder="Title / العنوان"
        value={title}
        maxLength={200}
        onChange={(e) => setTitle(e.target.value)}
        required
      />
      <textarea
        dir="auto"
        className={`${inputCls} min-h-32`}
        placeholder="Ask a math question or share a solution… / اكتب سؤالك أو طريقة حلك…"
        value={body}
        maxLength={10000}
        onChange={(e) => setBody(e.target.value)}
        required
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label} · {c.ar}
            </option>
          ))}
        </select>
        <input
          dir="auto"
          className={inputCls}
          placeholder="Tags (e.g. قوى القوى, exponents)"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
        />
      </div>

      {!initial && (
        <div className="rounded-md border border-border p-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={pollOn} onChange={(e) => setPollOn(e.target.checked)} />
            <BarChart3 className="h-4 w-4 text-primary" /> إضافة استطلاع رأي · Add a poll
          </label>
          {pollOn && (
            <div className="mt-3 space-y-2">
              <input
                dir="auto"
                className={inputCls}
                placeholder="سؤال الاستطلاع · Poll question"
                value={poll.question}
                maxLength={500}
                onChange={(e) => setPoll({ ...poll, question: e.target.value })}
              />
              {poll.options.map((o, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    dir="auto"
                    className={inputCls}
                    placeholder={`الاختيار ${i + 1} · Choice ${i + 1}`}
                    value={o}
                    maxLength={200}
                    onChange={(e) =>
                      setPoll({
                        ...poll,
                        options: poll.options.map((x, j) => (j === i ? e.target.value : x)),
                      })
                    }
                  />
                  {poll.options.length > 2 && (
                    <button
                      type="button"
                      aria-label="Remove choice"
                      className={btnGhost}
                      onClick={() =>
                        setPoll({ ...poll, options: poll.options.filter((_, j) => j !== i) })
                      }
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {poll.options.length < 6 && (
                <button
                  type="button"
                  className={`${btnGhost} border border-border`}
                  onClick={() => setPoll({ ...poll, options: [...poll.options, ""] })}
                >
                  <Plus className="h-3.5 w-3.5" /> إضافة اختيار · Add choice
                </button>
              )}
              {!pollValid && (
                <p className="text-xs text-muted-foreground">
                  اكتب السؤال واختيارين على الأقل (2–6) · Enter a question and 2–6 choices.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <label className={`${btnGhost} cursor-pointer border border-border`}>
          <Paperclip className="h-3.5 w-3.5" /> إرفاق ملف · Attach file
          <input
            type="file"
            className="hidden"
            accept={ALLOWED_EXT.map((e) => "." + e).join(",")}
            onChange={async (e) => {
              const f = e.target.files?.[0] ?? null;
              e.target.value = "";
              if (!f) return;
              const err = await validateLocalFile(f);
              if (err) {
                toast.error(err);
                return;
              }
              await discardUpload();
              void startUpload(f);
            }}
          />
        </label>
        {!upload &&
          (initial?.attachment_path && keepExisting ? (
            <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
              <span dir="auto" className="truncate">
                {initial.attachment_name}
              </span>
              <button type="button" aria-label="Remove file" onClick={() => setKeepExisting(false)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">
              PDF, Word, PowerPoint, Excel, PNG, JPG · max 10 MB
            </span>
          ))}
      </div>
      {upload && (
        <LocalPreview
          upload={upload}
          onRemove={() => void discardUpload()}
          onRetry={() => void startUpload(upload.file)}
        />
      )}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className={btnGhost}
          onClick={() => {
            void discardUpload();
            onCancel();
          }}
        >
          Cancel
        </button>
        <button className={btnPrimary} disabled={busy || Boolean(uploadBlocking) || !pollValid}>
          {initial ? "Save" : "Publish"}
        </button>
      </div>
    </form>
  );
}

function LocalPreview({
  upload,
  onRemove,
  onRetry,
}: {
  upload: UploadState;
  onRemove: () => void;
  onRetry: () => void;
}) {
  const ext = extOf(upload.file.name);
  const isImg = ["png", "jpg", "jpeg"].includes(ext);
  const isPdf = ext === "pdf";
  return (
    <div className="max-w-md overflow-hidden rounded-md border border-border bg-secondary/30">
      {isImg && (
        <img
          src={upload.url}
          alt={upload.file.name}
          loading="lazy"
          decoding="async"
          className="max-h-64 w-full object-contain bg-background/40"
        />
      )}
      {isPdf && (
        <iframe
          src={upload.url}
          title={upload.file.name}
          className="h-56 w-full bg-background/40"
        />
      )}
      <div className="flex items-center gap-3 p-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-primary/15 text-xs font-bold uppercase text-primary">
          {isImg ? <ImageIcon className="h-4 w-4" /> : ext}
        </span>
        <span className="min-w-0 flex-1">
          <span dir="auto" className="block truncate text-sm font-medium">
            {upload.file.name}
          </span>
          <span className="block text-xs text-muted-foreground">
            {ext.toUpperCase()} · {fmtSize(upload.file.size)} ·{" "}
            {upload.status === "uploading" && <span>جارٍ الرفع… · Uploading…</span>}
            {upload.status === "done" && (
              <span className="text-primary">تم الرفع · Upload complete</span>
            )}
            {upload.status === "failed" && (
              <span className="text-destructive">{upload.error ?? "Upload failed"}</span>
            )}
          </span>
        </span>
        {upload.status === "uploading" && (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
        )}
        {upload.status === "failed" && (
          <button type="button" className={btnGhost} onClick={onRetry}>
            <RotateCw className="h-3.5 w-3.5" /> Retry
          </button>
        )}
        {isPdf && (
          <a href={upload.url} target="_blank" rel="noopener noreferrer" className={btnGhost}>
            Open
          </a>
        )}
        <button type="button" aria-label="Remove file" className={btnGhost} onClick={onRemove}>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function PollCard({
  poll,
  counts,
  voters,
  identities,
  mine,
  onVote,
}: {
  poll: Poll;
  counts: Map<string, number>;
  voters: Map<string, string[]>;
  identities: Map<string, Identity> | undefined;
  mine: string | undefined;
  onVote: (optionId: string) => void;
}) {
  const opts = [...poll.community_poll_options].sort((a, b) => a.position - b.position);
  const total = opts.reduce((s, o) => s + (counts.get(o.id) ?? 0), 0);
  const voted = Boolean(mine);
  return (
    <div
      dir={detectDir(poll.question)}
      className="mt-3 max-w-xl rounded-md border border-border bg-secondary/20 p-3"
    >
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
        <BarChart3 className="h-3.5 w-3.5" /> استطلاع رأي · Poll
      </div>
      <p className="mb-3 text-sm font-medium break-words">
        <MathText text={poll.question} />
      </p>
      <div className="space-y-2">
        {opts.map((o) => {
          const n = counts.get(o.id) ?? 0;
          const pct = total ? Math.round((n / total) * 100) : 0;
          const sel = mine === o.id;
          return (
            <div key={o.id}>
              <button
                type="button"
                aria-pressed={sel}
                onClick={() => onVote(o.id)}
                className={`relative w-full overflow-hidden rounded-md border px-3 py-2 text-start text-sm transition-colors ${
                  sel ? "border-primary" : "border-border hover:border-primary/60"
                }`}
              >
                {voted && (
                  <span
                    className="absolute inset-y-0 start-0 bg-primary/15"
                    style={{ width: `${pct}%` }}
                  />
                )}
                <span className="relative flex items-center gap-2">
                  <span
                    className={`h-3.5 w-3.5 shrink-0 rounded-full border ${sel ? "border-primary bg-primary" : "border-muted-foreground"}`}
                  />
                  <span className="min-w-0 flex-1 break-words">
                    <MathText text={o.label} />
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground" dir="ltr">
                    {n} {n === 1 ? "vote" : "votes"} — {pct}%
                  </span>
                </span>
              </button>
              {(voters.get(o.id)?.length ?? 0) > 0 && (
                <VoterList
                  label="المصوّتون · Voters"
                  ids={voters.get(o.id) ?? []}
                  identities={identities}
                />
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {voted
          ? `إجمالي الأصوات · Total votes: ${total} — يمكنك تغيير اختيارك · You can change your choice`
          : "اختر إجابة لرؤية النتائج · Choose an answer to see results"}
      </p>
    </div>
  );
}

function ReplyForm({ onSubmit }: { onSubmit: (body: string) => Promise<boolean> }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-col gap-2 sm:flex-row sm:items-start"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!body.trim()) return;
        setBusy(true);
        if (await onSubmit(body.trim().slice(0, 5000))) setBody("");
        setBusy(false);
      }}
    >
      <textarea
        dir="auto"
        className={`${inputCls} min-h-16 flex-1`}
        placeholder="Write a reply… / اكتب ردًا…"
        value={body}
        maxLength={5000}
        onChange={(e) => setBody(e.target.value)}
      />
      <button className={btnPrimary} disabled={busy || !body.trim()}>
        Reply
      </button>
    </form>
  );
}

function ReplyItem({
  reply,
  own,
  helpful,
  onHelpful,
  onReport,
  onChanged,
  identity,
  onTeacherDelete,
}: {
  reply: Reply;
  own: boolean;
  helpful: { count: number; active: boolean };
  onHelpful: () => void;
  onReport: () => void;
  onChanged: () => void;
  identity?: Identity | undefined;
  onTeacherDelete?: (() => void) | undefined;
}) {
  const [edit, setEdit] = useState(false);
  const [body, setBody] = useState(reply.body);
  return (
    <div className="rounded-md border border-border/70 bg-secondary/20 p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {reply.is_ai && (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-primary">
            <Bot className="h-3 w-3" />
          </span>
        )}
        {reply.is_ai ? (
          <span dir="auto">{reply.author_name}</span>
        ) : (
          <AuthorChip userId={reply.user_id} fallback={reply.author_name} identity={identity} />
        )}
        {reply.is_ai && (
          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
            AI Assistant
          </span>
        )}
        <span>·</span>
        <span>{fmt(reply.created_at)}</span>
        {reply.updated_at !== reply.created_at && <span>(edited)</span>}
      </div>
      {edit ? (
        <div className="mt-2 space-y-2">
          <textarea
            dir="auto"
            className={`${inputCls} min-h-16`}
            value={body}
            maxLength={5000}
            onChange={(e) => setBody(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button
              className={btnGhost}
              onClick={() => {
                setEdit(false);
                setBody(reply.body);
              }}
            >
              Cancel
            </button>
            <button
              className={btnPrimary}
              disabled={!body.trim()}
              onClick={async () => {
                const { error } = await supabase
                  .from("community_replies")
                  .update({ body: body.trim() })
                  .eq("id", reply.id);
                if (error) toast.error("Couldn't save.");
                setEdit(false);
                onChanged();
              }}
            >
              Save
            </button>
          </div>
        </div>
      ) : (
        <Text text={reply.body} className="mt-1 text-foreground/90" />
      )}
      <div className="mt-2 flex flex-wrap gap-1">
        <button
          className={`${btnGhost} ${helpful.active ? "text-primary" : ""}`}
          onClick={onHelpful}
        >
          <ThumbsUp className="h-3.5 w-3.5" /> Helpful {helpful.count > 0 && `(${helpful.count})`}
        </button>
        {own ? (
          <>
            <button className={btnGhost} onClick={() => setEdit(true)}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </button>
            <button
              className={btnGhost}
              onClick={async () => {
                if (!window.confirm("Delete this reply?")) return;
                const { error } = await supabase
                  .from("community_replies")
                  .delete()
                  .eq("id", reply.id);
                if (error) toast.error("Couldn't delete.");
                onChanged();
              }}
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          </>
        ) : (
          <button className={btnGhost} onClick={onReport}>
            <Flag className="h-3.5 w-3.5" /> Report
          </button>
        )}
        {onTeacherDelete && (
          <button className={`${btnGhost} text-destructive`} onClick={onTeacherDelete}>
            <Trash2 className="h-3.5 w-3.5" /> حذف (المدرس)
          </button>
        )}
      </div>
    </div>
  );
}

function VoterList({
  label,
  ids,
  identities,
}: {
  label: string;
  ids: string[];
  identities: Map<string, Identity> | undefined;
}) {
  if (!ids.length) return null;
  return (
    <details dir="rtl" className="group mt-2 text-xs">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-muted-foreground hover:text-foreground">
        <span className="flex -space-x-1.5 rtl:space-x-reverse">
          {ids.slice(0, 5).map((id) => {
            const it = identities?.get(id);
            return (
              <Avatar
                key={id}
                url={it?.avatar_url}
                name={it?.display_name || it?.username}
                size={20}
                userId={id}
              />
            );
          })}
        </span>
        <span>
          {label}:{" "}
          <bdi dir="ltr" className="tabular-nums">
            {ids.length}
          </bdi>
        </span>
        <span className="text-primary group-open:hidden">عرض</span>
        <span className="hidden text-primary group-open:inline">إخفاء</span>
      </summary>
      <ul className="mt-2 flex flex-col gap-1.5 rounded-md border border-border bg-secondary/20 p-2">
        {ids.map((id) => {
          const it = identities?.get(id);
          const name = it?.display_name || it?.username || "Member";
          return (
            <li key={id} className="min-w-0">
              <Link
                to="/profile/$userId"
                params={{ userId: id }}
                className="flex min-w-0 items-center gap-2 hover:text-primary"
              >
                <Avatar url={it?.avatar_url} name={name} size={24} userId={id} />
                <span dir="auto" className="truncate font-medium text-foreground">
                  {name}
                </span>
                {it?.username && (
                  <bdi dir="ltr" className="truncate text-muted-foreground">
                    @{it.username}
                  </bdi>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
