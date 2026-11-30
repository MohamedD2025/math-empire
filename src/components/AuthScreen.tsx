import { EmailAuthForm } from "@/components/EmailAuthForm";

// Shared sign-in UI. Keeping it separate lets the home route load it only
// for signed-out visitors instead of bundling the complete auth form up front.
const logo = "/math-empire-site-logo.png";

export function AuthScreen() {
  return (
    <main className="hero-surface flex min-h-screen items-center justify-center px-5 py-14">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <img
            src={logo}
            alt="Math Empire logo"
            width={72}
            height={72}
            decoding="async"
            fetchPriority="high"
            className="mx-auto mb-4 h-20 w-auto"
          />
          <h1 className="text-3xl font-semibold">Math Empire</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            منصة رياضيات للصف الثالث الإعدادي خاصة بالمعلم القدير:{" "}
            <span className="gold-credit" style={{ fontSize: "1.45rem" }}>
              محمد سامي برسيم
            </span>
            . تحتوي المنصة على اختبارات ومساعد ذكي مدعوم بالذكاء الاصطناعي ومجتمع للطلاب وسجل لدرجاتهم ولائحة للمتصدرين من الطلاب.
            <br />
            للمزيد من المعلومات حول المنصة انتقل إلي صفحة{" "}
            <a href="/about" className="font-medium text-primary hover:underline">
              "عن المنصة"
            </a>{" "}
            لمعرفة كافة التفاصيل.
          </p>
        </div>

        <div className="panel p-6">
          <EmailAuthForm />
        </div>
      </div>
    </main>
  );
}
