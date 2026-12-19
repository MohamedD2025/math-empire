import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { EmailAuthForm } from "@/components/EmailAuthForm";
import { useSession } from "@/hooks/useSession";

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

export function AuthScreen() {
  return (
    <main className="hero-surface flex min-h-screen items-center justify-center px-5 py-14">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <img
            src="/icon-192-82.webp"
            alt="Math Empire logo"
            width={192}
            height={192}
            fetchPriority="high"
            decoding="async"
            className="mx-auto mb-4 h-20 w-auto"
          />
          <h1 className="text-3xl font-semibold">Math Empire</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            منصة رياضيات للصف الثالث الإعدادي خاصة بالمعلم القدير:{" "}
            <span className="gold-credit" style={{ fontSize: "1.45rem" }}>
              محمد سامي برسيم
            </span>
            . تحتوي المنصة على اختبارات ومساعد ذكي مدعوم بالذكاء الاصطناعي ومجتمع للطلاب وسجل
            لدرجاتهم ولائحة للمتصدرين من الطلاب.
            <br />
            يا جماعة والله مش محتاجين رقم موبايل ولا إيميل؛ كل الموضوع إنكم تكتبوا اسم مستخدم
            بالإنجليزي من 3 إلى 20 حرفًا أو رقمًا أو (_) فقط، وتختاروا كلمة مرور من 8 أحرف على
            الأقل وتأكدوا كلمة المرور، وبعدها تدخلوا وتستمتعوا. الغرض كله تعليمي، والموضوع أبسط
            مما تتخيلوا.
            <br />
            <span className="mt-2 inline-flex flex-wrap justify-center gap-x-3 gap-y-1">
              <Link to="/about" className="font-semibold text-primary underline underline-offset-4">
                عن المنصة
              </Link>
              <Link to="/privacy" className="font-semibold text-primary underline underline-offset-4">
                الخصوصية والأمان
              </Link>
            </span>
          </p>
        </div>

        <div className="panel p-6">
          <EmailAuthForm />
        </div>
      </div>
    </main>
  );
}
