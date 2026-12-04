import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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
} from "lucide-react";
import { ModyIcon } from "@/components/ModyIcon";

const mainTabs = [
  { to: "/", label: "الاختبارات", icon: FileCheck, exact: true },
  { to: "/lessons", label: "الدروس", icon: BookOpen },
  { to: "/mody", label: "MODY", icon: ModyIcon },
  { to: "/group-chat", label: "الدردشة", icon: MessagesSquare },
] as const;

const moreTabs = [
  { to: "/tips", label: "تريكات", icon: Sparkles },
  { to: "/videos", label: "الفيديوهات", icon: Video },
  { to: "/models", label: "النماذج الاسترشادية", icon: FileText },
  { to: "/important-points", label: "أهم 50 نقطة", icon: BookMarked },
  { to: "/community", label: "المجتمع", icon: Users },
  { to: "/profile", label: "بروفايلي", icon: UserCircle },
  { to: "/history", label: "السجل", icon: History },
  { to: "/leaderboard", label: "المتصدرين", icon: Trophy },
  { to: "/feedback", label: "ملاحظات", icon: Lightbulb },
  { to: "/teacher", label: "المدرس", icon: GraduationCap },
  { to: "/top-students", label: "ازاي تبقى من الأوائل", icon: Trophy },
  { to: "/about", label: "عن المنصة", icon: Info },
] as const;

const itemCls =
  "flex flex-1 flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground [&.active]:bg-primary/15 [&.active]:text-primary";

export function BottomTabs() {
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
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
                <Icon className="h-5 w-5" />
                <span className="whitespace-nowrap leading-none">{label}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
      <nav
        dir="rtl"
        aria-label="التابات"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/90 backdrop-blur-md"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto flex max-w-5xl gap-1 px-2 py-1.5">
          {mainTabs.map(({ to, label, icon: Icon, ...rest }) => (
            <Link key={to} to={to} activeOptions={{ exact: "exact" in rest }} className={itemCls}>
              <Icon className="h-5 w-5" />
              <span className="whitespace-nowrap leading-none">{label}</span>
            </Link>
          ))}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className={itemCls + (open || moreActive ? " bg-primary/15 text-primary" : "")}
          >
            {open ? <X className="h-5 w-5" /> : <LayoutGrid className="h-5 w-5" />}
            <span className="whitespace-nowrap leading-none">المزيد</span>
          </button>
        </div>
      </nav>
    </>
  );
}
