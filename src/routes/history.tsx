import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { AppHeader } from "@/components/AppHeader";
import { useSession } from "@/hooks/useSession";
import { TestHistory } from "@/components/TestHistory";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "Test history | Math Empire" },
      {
        name: "description",
        content: "Review your Math Empire test results across Easy, Medium and Hard levels.",
      },
      { property: "og:title", content: "Test history | Math Empire" },
      {
        property: "og:description",
        content: "Every Math Empire test you've taken and your scores, in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const { session, loading } = useSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);

  if (loading || !session) {
    return <main className="hero-surface min-h-screen" />;
  }

  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-5xl px-5 py-10">
        <h1 className="text-3xl font-semibold">السجل</h1>
        <p className="mt-2 text-sm text-muted-foreground">نتائج اختباراتك السابقة.</p>
        <TestHistory />
      </main>
    </div>
  );
}
