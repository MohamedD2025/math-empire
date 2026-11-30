import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";

import { InstallAppButton } from "@/components/InstallAppButton";
import { useSession } from "@/hooks/useSession";
const LazyAuthScreen = lazy(() =>
  import("@/components/AuthScreen").then((module) => ({ default: module.AuthScreen })),
);

const HomeTests = lazy(async () => {
  const [{ ScheduledExams }, { TestsView }] = await Promise.all([
    import("@/components/ScheduledExams"),
    import("@/components/TestsView"),
  ]);
  return {
    default: function HomeTestsContent() {
      return (
        <ScheduledExams>
          <TestsView />
        </ScheduledExams>
      );
    },
  };
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Math Empire | اختبارات رياضيات الصف الثالث الإعدادي" },
      { name: "description", content: "Math Empire منصة لتعلم الرياضيات لطلاب الصف الثالث الإعدادي: اختبارات سهلة ومتوسطة وصعبة، ومساعد ذكي اسمه MODY، ومجتمع لطلاب الرياضيات." },
      { property: "og:title", content: "Math Empire | اختبارات رياضيات الصف الثالث الإعدادي" },
      { property: "og:description", content: "Math Empire منصة لتعلم الرياضيات لطلاب الصف الثالث الإعدادي: اختبارات سهلة ومتوسطة وصعبة، ومساعد ذكي اسمه MODY، ومجتمع لطلاب الرياضيات." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://mathempire.lovable.app/" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Math Empire | اختبارات رياضيات الصف الثالث الإعدادي" },
      { name: "twitter:description", content: "Math Empire منصة لتعلم الرياضيات لطلاب الصف الثالث الإعدادي: اختبارات سهلة ومتوسطة وصعبة، ومساعد ذكي اسمه MODY، ومجتمع لطلاب الرياضيات." },
    ],
    links: [{ rel: "canonical", href: "https://mathempire.lovable.app/" }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify({"@context":"https://schema.org","@type":"WebApplication","name":"Math Empire","url":"https://mathempire.lovable.app/","applicationCategory":"EducationalApplication","operatingSystem":"Web","description":"Math Empire منصة لتعلم الرياضيات لطلاب الصف الثالث الإعدادي: اختبارات سهلة ومتوسطة وصعبة، ومساعد ذكي اسمه MODY، ومجتمع لطلاب الرياضيات."}) }],
  }),
  component: HomePage,
});

function HomePage() {
  const { session, loading } = useSession();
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
      <Suspense fallback={<main className="hero-surface min-h-screen" />}>
        <LazyAuthScreen />
      </Suspense>
    );
  }

  return (
    <div className="hero-surface min-h-screen overflow-x-hidden">
      <AppHeader />
      <main className="mx-auto max-w-5xl px-5 py-10">
        <InstallAppButton />
        <Suspense fallback={<section className="panel mt-6 min-h-40 animate-pulse p-6 text-center text-sm text-muted-foreground">جارٍ تحميل الاختبارات…</section>}>
          <HomeTests />
        </Suspense>
      </main>
    </div>
  );
}
