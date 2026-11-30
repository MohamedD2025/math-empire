import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { AuthScreen } from "@/components/AuthScreen";
import { useSession } from "@/hooks/useSession";
// Served from /public so it also works outside Lovable hosting (the /__l5e/ asset path only exists there).
const logo = "/math-empire-site-logo.png";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول | Math Empire للرياضيات" },
      {
        name: "description",
        content:
          "سجّل الدخول أو أنشئ حسابك في Math Empire لتبدأ اختبارات رياضيات الصف الثالث الإعدادي وتتابع مستواك.",
      },
      { property: "og:title", content: "Sign in to Math Empire" },
      {
        property: "og:description",
        content: "أنشئ حسابك وابدأ مذاكرة الرياضيات مع اختبارات ومساعد ذكي.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { session, loading } = useSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && session) navigate({ to: "/", replace: true });
  }, [loading, session, navigate]);

  return <AuthScreen />;
}

