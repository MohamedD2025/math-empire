import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";
import {
  FileCheck,
  BookOpen,
  Users,
  MessagesSquare,
  Video,
  UserCircle,
  History,
  Trophy,
  Lightbulb,
  GraduationCap,
  Info,
  LayoutGrid,
  X,
  Sparkles,
  FileText,
  BookMarked,
  Landmark,
  Timer,
} from "lucide-react";
import { ModyIcon } from "@/components/ModyIcon";
import { syncApplicationBadge } from "@/lib/push-notifications";

const mainTabs = [
  { to: "/", label: "الاختبارات", icon: FileCheck, exact: true },
  { to: "/comprehensive-exam", label: "امتحان بمؤقت", icon: Timer },
  { to: "/vault", label: "البنك", icon: Landmark },
  { to: "/lessons", label: "الدروس", icon: BookOpen },
  { to: "/mody", label: "MODY", icon: ModyIcon },
  { to: "/group-chat", label: "الدردشة", icon: MessagesSquare },
  { to: "/profile", label: "بروفايل", icon: UserCircle },
  { to: "/leaderboard", label: "المتصدرين", icon: Trophy },
  { to: "/models", label: "النماذج", icon: FileText },
] as const;

const moreTabs = [
  { to: "/tips", label: "تريكات", icon: Sparkles },
  { to: "/videos", label: "الفيديوهات", icon: Video },
  { to: "/important-points", label: "أهم 50 نقطة", icon: BookMarked },
  { to: "/community", label: "المجتمع", icon: Users },
  { to: "/history", label: "السجل", icon: History },
  { to: "/feedback", label: "ملاحظات", icon: Lightbulb },
  { to: "/teacher", label: "المدرس", icon: GraduationCap },
  { to: "/top-students", label: "ازاي تبقى من الأوائل", icon: Trophy },
  { to: "/about", label: "عن المنصة", icon: Info },
] as const;

const itemCls =
  "flex flex-1 flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground [&.active]:bg-primary/15 [&.active]:text-primary";
const mainItemCls =
  "flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-lg px-0.5 py-1.5 text-[9px] text-muted-foreground transition-colors hover:text-foreground sm:text-[11px] [&.active]:bg-primary/15 [&.active]:text-primary";

export function BottomTabs() {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const { session } = useSession();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const pathnameRef = useRef(pathname);
  const lastReadRef = useRef<string | null>(null);
  const refreshUnreadRef = useRef<(() => Promise<void>) | null>(null);

  // Keep one unread-message subscription alive while the root navigation persists.
  useEffect(() => {
    const previousPath = pathnameRef.current;
    pathnameRef.current = pathname;

    if (pathname === "/group-chat") {
      const userId = session?.user.id;
      const readAt = new Date().toISOString();
      if (userId) {
        const storageKey = `group-chat-last-read:${userId}`;
        lastReadRef.current = readAt;
        try {
          localStorage.setItem(storageKey, readAt);
        } catch {
          // Keep the in-memory read cursor when storage is unavailable.
        }
      }
      setUnreadCount(0);
    } else if (previousPath === "/group-chat") {
      void refreshUnreadRef.current?.();
    }
  }, [pathname, session?.user.id]);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) {
      lastReadRef.current = null;
      refreshUnreadRef.current = null;
      setUnreadCount(0);
      return;
    }

    const storageKey = `group-chat-last-read:${userId}`;
    try {
      lastReadRef.current = localStorage.getItem(storageKey);
      if (!lastReadRef.current) {
        lastReadRef.current = new Date().toISOString();
        localStorage.setItem(storageKey, lastReadRef.current);
      }
      // A direct load into the chat marks the current timeline as read.
      if (pathnameRef.current === "/group-chat") {
        lastReadRef.current = new Date().toISOString();
        localStorage.setItem(storageKey, lastReadRef.current);
      }
    } catch {
      lastReadRef.current = new Date().toISOString();
    }

    let active = true;
    const refreshUnread = async () => {
      if (pathnameRef.current === "/group-chat") return;
      const lastRead = lastReadRef.current;
      if (!lastRead) return;

      const { count, error } = await supabase
        .from("group_chat_messages")
        .select("id", { count: "exact", head: true })
        .gt("created_at", lastRead)
        .neq("user_id", userId);

      if (!error && active && pathnameRef.current !== "/group-chat") {
        setUnreadCount(count ?? 0);
      }
    };

    refreshUnreadRef.current = refreshUnread;
    void refreshUnread();

    const channel = supabase
      .channel(`group-chat-unread:${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "group_chat_messages" },
        (payload) => {
          const message = payload.new as { user_id?: string; created_at?: string };
          if (!message.created_at || message.user_id === userId) return;

          if (pathnameRef.current === "/group-chat") {
            lastReadRef.current = message.created_at;
            try {
              localStorage.setItem(storageKey, message.created_at);
            } catch {
              // Keep the latest read cursor in memory.
            }
            setUnreadCount(0);
            return;
          }

          if (message.created_at > (lastReadRef.current ?? "")) {
            setUnreadCount((count) => count + 1);
          }
        },
      )
      .subscribe();

    const syncReadState = (event: StorageEvent) => {
      if (event.key !== storageKey || !event.newValue || !active) return;
      lastReadRef.current = event.newValue;
      void refreshUnread();
    };
    window.addEventListener("storage", syncReadState);

    return () => {
      active = false;
      window.removeEventListener("storage", syncReadState);
      if (refreshUnreadRef.current === refreshUnread) refreshUnreadRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [session?.user.id]);
  useEffect(() => {
    syncApplicationBadge(session?.user.id ? unreadCount : 0);
  }, [session?.user.id, unreadCount]);

  const moreActive = moreTabs.some((t) => pathname.startsWith(t.to));

  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    const prev = document.body.style.paddingBottom;
    document.body.style.paddingBottom = "calc(5rem + env(safe-area-inset-bottom))";
    return () => {
      document.body.style.paddingBottom = prev;
    };
  }, []);

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-background/60 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        />
      )}
      {open && (
        <div
          dir="rtl"
          className="fixed inset-x-2 z-50 mx-auto max-w-md rounded-2xl border border-border bg-card p-3 shadow-lg"
          style={{ bottom: "calc(4.75rem + env(safe-area-inset-bottom))" }}
        >
          <div className="grid grid-cols-4 gap-2">
            {moreTabs.map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} className={itemCls + " py-2.5"}>
                <Icon className={to === "/comprehensive-exam" ? "h-4 w-4" : "h-5 w-5"} />
                <span className="whitespace-nowrap leading-[1.6] pb-1">{label}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
      <nav
        dir="rtl"
        aria-label="التابات"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/90 backdrop-blur-md"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 4px)" }}
      >
        <div className="mx-auto flex max-w-5xl gap-1 px-2 py-1.5">
          {mainTabs.map(({ to, label, icon: Icon, ...rest }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: "exact" in rest }}
              className={mainItemCls}
            >
              <span className="relative inline-flex">
                {to === "/vault" || to === "/comprehensive-exam" ? (
                  <span
                    aria-label="جديد"
                    title="جديد"
                    className="absolute -top-4 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-rose-600 px-1.5 py-0.5 text-[8px] font-black leading-none text-white shadow-sm"
                  >
                    جديد
                  </span>
                ) : null}
                <Icon className="h-5 w-5" />
                {to === "/group-chat" && unreadCount > 0 ? (
                  <span
                    aria-label={`${unreadCount} رسائل جديدة`}
                    className="absolute -right-2 -top-2 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-background bg-red-600 px-1 text-[9px] font-bold leading-none text-white shadow-sm"
                  >
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                ) : null}
              </span>
              <span
                className={
                  to === "/comprehensive-exam"
                    ? "max-w-full whitespace-normal text-center text-[8px] leading-tight sm:text-[11px] sm:leading-[1.6]"
                    : "max-w-full overflow-visible whitespace-nowrap leading-[1.6] pb-1"
                }
              >
                {label}
              </span>
            </Link>
          ))}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className={itemCls + (open || moreActive ? " bg-primary/15 text-primary" : "")}
          >
            {open ? <X className="h-5 w-5" /> : <LayoutGrid className="h-5 w-5" />}
            <span className="whitespace-nowrap leading-[1.6] pb-1">المزيد</span>
          </button>
        </div>
      </nav>
    </>
  );
}
