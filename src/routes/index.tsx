import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect } from "react";
import { VolumeX } from "lucide-react";
import { DailyChallengeButton } from "@/components/DailyChallengeButton";
import { toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
import { InstallAppButton } from "@/components/InstallAppButton";
import { useSession } from "@/hooks/useSession";
const TestsView = lazy(() =>
  import("@/components/TestsView").then((module) => ({ default: module.TestsView })),
);
const AuthScreen = lazy(() => import("./auth").then((module) => ({ default: module.AuthScreen })));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Math Empire | اختبارات رياضيات الصف الثالث الإعدادي" },
      {
        name: "description",
        content:
          "Math Empire منصة لتعلم الرياضيات لطلاب الصف الثالث الإعدادي: اختبارات سهلة ومتوسطة وصعبة، ومساعد ذكي اسمه MODY، ومجتمع لطلاب الرياضيات.",
      },
      { property: "og:title", content: "Math Empire | اختبارات رياضيات الصف الثالث الإعدادي" },
      {
        property: "og:description",
        content:
          "Math Empire منصة لتعلم الرياضيات لطلاب الصف الثالث الإعدادي: اختبارات سهلة ومتوسطة وصعبة، ومساعد ذكي اسمه MODY، ومجتمع لطلاب الرياضيات.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://mathempire.lovable.app/" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Math Empire | اختبارات رياضيات الصف الثالث الإعدادي" },
      {
        name: "twitter:description",
        content:
          "Math Empire منصة لتعلم الرياضيات لطلاب الصف الثالث الإعدادي: اختبارات سهلة ومتوسطة وصعبة، ومساعد ذكي اسمه MODY، ومجتمع لطلاب الرياضيات.",
      },
    ],
    links: [{ rel: "canonical", href: "https://mathempire.lovable.app/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "Math Empire",
          url: "https://mathempire.lovable.app/",
          applicationCategory: "EducationalApplication",
          operatingSystem: "Web",
          description:
            "Math Empire منصة لتعلم الرياضيات لطلاب الصف الثالث الإعدادي: اختبارات سهلة ومتوسطة وصعبة، ومساعد ذكي اسمه MODY، ومجتمع لطلاب الرياضيات.",
        }),
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { session, loading } = useSession();

  // Warm the main test screen while Supabase restores an existing session.
  // This overlaps its small route chunk download with auth initialization.
  useEffect(() => {
    if (!loading && !session) return;
    const timer = window.setTimeout(() => {
      void import("@/components/TestsView").catch(() => undefined);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loading, session]);

  // Sign-in is rendered inline for logged-out visitors (no redirect to /auth).

  if (loading) {
    return (
      <main className="hero-surface flex min-h-screen flex-col items-center justify-center gap-3 px-5 text-center">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
        <p className="text-sm text-muted-foreground">Loading Math Empire…</p>
      </main>
    );
  }

  if (!session) {
    return (
      <Suspense
        fallback={
          <main className="hero-surface flex min-h-screen items-center justify-center px-5">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
          </main>
        }
      >
        <AuthScreen />
      </Suspense>
    );
  }

  return (
    <div className="hero-surface min-h-screen overflow-x-hidden">
      <div dir="ltr" className="mx-auto flex max-w-5xl items-center justify-between px-5 pt-3">
        <DailyChallengeButton />
        <button
          type="button"
          aria-label="الموسيقى مكتومة"
          title="الموسيقى مكتومة"
          onClick={() => toast("الموسيقى حرام")}
          className="inline-flex h-16 w-16 items-center justify-center rounded-full border border-border/60 bg-card/70 text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
        >
          <VolumeX className="h-9 w-9" aria-hidden="true" />
        </button>
      </div>
      <AppHeader />
      <main className="mx-auto max-w-5xl px-5 py-10">
        <InstallAppButton />
        <Suspense
          fallback={
            <div className="flex min-h-[300px] items-center justify-center gap-3 text-center">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-primary" />
              <span className="text-sm text-muted-foreground">جاري تجهيز الاختبارات...</span>
            </div>
          }
        >
          <TestsView />
        </Suspense>
      </main>
    </div>
  );
}
