import { Link, useNavigate } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { ModyIcon } from "@/components/ModyIcon";
import { lazy, Suspense, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { PushNotificationsButton } from "@/components/PushNotificationsButton";

const mItem =
  "rounded-md px-4 py-3 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:bg-secondary [&.active]:text-foreground";

const TipOfTheDay = lazy(() =>
  import("@/components/TipOfTheDay").then((module) => ({ default: module.TipOfTheDay })),
);

export function AppHeader() {
  const { session } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const activeUserId = session?.user.id;
  const { data: myPoints } = useQuery({
    queryKey: ["my_points", activeUserId],
    enabled: !!activeUserId,
    queryFn: async () => {
      if (!activeUserId) return 0;
      const { data } = await supabase
        .from("user_points")
        .select("points")
        .eq("user_id", activeUserId)
        .maybeSingle();
      return data?.points ?? 0;
    },
  });
  const pointsBadge = (
    <span
      dir="rtl"
      className="inline-block whitespace-nowrap text-[11px] leading-none text-primary"
    >
      النقاط: <bdi dir="ltr">{myPoints ?? 0}</bdi>
    </span>
  );
  const [isRtl, setIsRtl] = useState(false);
  useEffect(() => {
    setIsRtl(document.documentElement.dir === "rtl");
  }, [menuOpen]);

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <>
      <header className="border-b border-border/70">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex min-w-0 flex-col items-start gap-1">
            <span className="flex min-w-0 items-center gap-2">
              <img
                src="/icon-192-82.webp"
                alt="Math Empire logo"
                width={192}
                height={192}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="h-10 w-auto"
              />
              <span
                data-text="Math Empire"
                className="brand-diamond font-display text-lg font-semibold tracking-tight"
              >
                Math Empire
              </span>
            </span>
            {session ? pointsBadge : null}
          </Link>

          {session ? <PushNotificationsButton /> : null}

          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Open menu"
                className={`rounded-md p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground md:hidden ${session ? "hidden" : ""}`}
              >
                <Menu className="h-6 w-6" />
              </button>
            </SheetTrigger>
            <SheetContent
              side={isRtl ? "left" : "right"}
              className="w-[80vw] max-w-xs overflow-y-auto"
            >
              <SheetHeader>
                <SheetTitle className="font-display">Math Empire</SheetTitle>
              </SheetHeader>
              <nav
                className="mt-6 flex flex-col gap-1 text-base"
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("a")) setMenuOpen(false);
                }}
              >
                {session ? (
                  <>
                    <div className="mb-2 px-4">{pointsBadge}</div>
                    <Link to="/" activeOptions={{ exact: true }} className={mItem}>
                      الاختبارات
                    </Link>
                    <Link to="/lessons" className={mItem}>
                      الدرس في نقط
                    </Link>
                    <Link to="/community" className={mItem}>
                      المجتمع
                    </Link>
                    <Link to="/group-chat" className={mItem}>
                      الدردشة الجماعية
                    </Link>
                    <Link to="/videos" className={mItem}>
                      الفيديوهات
                    </Link>
                    <Link to="/models" className={mItem}>
                      النماذج الاسترشادية
                    </Link>
                    <Link to="/important-points" className={mItem}>
                      أهم 50 نقطة في المنهج
                    </Link>
                    <Link to="/mody" className={`${mItem} flex items-center gap-2`}>
                      <ModyIcon className="h-5 w-5" />
                      MODY
                    </Link>
                    <Link to="/profile" className={mItem}>
                      بروفايلي
                    </Link>
                    <Link to="/history" className={mItem}>
                      السجل
                    </Link>
                    <Link to="/leaderboard" className={mItem}>
                      لوحة المتصدرين
                    </Link>
                    <Link to="/feedback" className={mItem}>
                      إرسال ملاحظات
                    </Link>
                    <Link to="/teacher" className={mItem}>
                      المدرس
                    </Link>
                    <Link to="/top-students" className={mItem}>
                      ازاي تبقى من الأوائل
                    </Link>
                    <Link to="/about" className={mItem}>
                      عن المنصة
                    </Link>
                    <Link to="/privacy" className={mItem}>
                      الأمان والخصوصية
                    </Link>
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        handleSignOut();
                      }}
                      className={`${mItem} text-start`}
                    >
                      تسجيل الخروج
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/about" className={mItem}>
                      عن المنصة
                    </Link>
                    <Link to="/privacy" className={mItem}>
                      الأمان والخصوصية
                    </Link>
                    <Link
                      to="/auth"
                      className="mt-2 rounded-md bg-primary px-4 py-3 text-center font-medium text-primary-foreground"
                    >
                      Sign in
                    </Link>
                  </>
                )}
              </nav>
            </SheetContent>
          </Sheet>

          {session ? (
            <button
              onClick={handleSignOut}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              تسجيل الخروج
            </button>
          ) : null}
          <nav className={`hidden items-center gap-1 text-sm ${session ? "" : "md:flex"}`}>
            {session ? (
              <>
                <Link
                  to="/"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  الاختبارات
                </Link>
                <Link
                  to="/lessons"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  الدرس في نقط
                </Link>
                <Link
                  to="/community"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  المجتمع
                </Link>
                <Link
                  to="/group-chat"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  الدردشة الجماعية
                </Link>
                <Link
                  to="/videos"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  الفيديوهات
                </Link>
                <Link
                  to="/models"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  النماذج الاسترشادية
                </Link>
                <Link
                  to="/important-points"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  أهم 50 نقطة
                </Link>
                <Link
                  to="/mody"
                  className="flex items-center gap-1.5 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  <ModyIcon className="h-5 w-5" />
                  MODY
                </Link>
                <Link
                  to="/profile"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  بروفايلي
                </Link>
                <Link
                  to="/history"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  السجل
                </Link>
                <Link
                  to="/leaderboard"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  لوحة المتصدرين
                </Link>
                <Link
                  to="/feedback"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  إرسال ملاحظات
                </Link>
                <Link
                  to="/teacher"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  المدرس
                </Link>
                <Link
                  to="/top-students"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  ازاي تبقى من الأوائل
                </Link>
                <Link
                  to="/about"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  عن المنصة
                </Link>
                <Link
                  to="/privacy"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  الأمان والخصوصية
                </Link>
                <button
                  onClick={handleSignOut}
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  تسجيل الخروج
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/about"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  عن المنصة
                </Link>
                <Link
                  to="/privacy"
                  className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-foreground"
                >
                  الأمان والخصوصية
                </Link>
                <Link
                  to="/auth"
                  className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Sign in
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <Suspense fallback={null}>
        <TipOfTheDay />
      </Suspense>
    </>
  );
}
