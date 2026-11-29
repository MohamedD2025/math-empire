import { createFileRoute, Link } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "عن Math Empire | منصة رياضيات الصف الثالث الإعدادي" },
      {
        name: "description",
        content:
          "Math Empire منصة لمذاكرة رياضيات الصف الثالث الإعدادي: اختبارات بثلاث مستويات، ومساعد ذكي يشرح الحل خطوة بخطوة، ومجتمع للطلاب.",
      },
      { property: "og:title", content: "عن Math Empire | منصة رياضيات الصف الثالث الإعدادي" },
      {
        property: "og:description",
        content: "اختبارات، ومساعد رياضيات ذكي، ومجتمع لطلاب الصف الثالث الإعدادي.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: "https://mathempire.lovable.app/about" },
    ],
    links: [{ rel: "canonical", href: "https://mathempire.lovable.app/about" }],
  }),
  component: AboutPage,
});

/** كلمة أو رقم إنجليزي جوه نص عربي — بيتعزول عشان المحاذاة والاتجاه ميتلخبطوش. */
function En({ children }: { children: React.ReactNode }) {
  return <bdi dir="ltr">{children}</bdi>;
}

const steps = [
  {
    title: "1. اختار مستوى الاختبار",
    body: "اختار اختبار سهل أو متوسط أو صعب، وحدد الوحدة اللي عايز تراجعها.",
  },
  {
    title: "2. جاوب على الأسئلة",
    body: (
      <>
        كل اختبار فيه <En>10</En> أسئلة من منهج الصف الثالث الإعدادي. اختار إجابتك واضغط التالي.
      </>
    ),
  },
  {
    title: "3. راجع نتيجتك",
    body: "هتشوف درجتك، وعدد الإجابات الصحيحة والخاطئة، والإجابة الصحيحة لكل سؤال، وتقدر تعيد الاختبار أو ترجعله في السجل.",
  },
];

const helps = [
  {
    title: "اختبارات بثلاث مستويات",
    body: "اختبارات سهلة ومتوسطة وصعبة تغطي الأعداد والعمليات عليها، والجبر، والهندسة، والإحصاء — عشان تتدرج في مستواك.",
  },
  {
    title: (
      <>
        <En>MODY</En> مساعدك الذكي
      </>
    ),
    body: (
      <>
        اسأل <En>MODY</En> عن أي مسألة في المنهج، وهيشرحلك طريقة الحل خطوة بخطوة، ويراجع محاولتك، وينبهك للأخطاء الشائعة.
      </>
    ),
  },
  {
    title: "مجتمع طلاب الرياضيات",
    body: "اطرح أسئلتك، وشارك حلولك وشرحك، وتبادل نصائح المذاكرة، وشارك في استطلاعات الرأي مع زمايلك.",
  },
  {
    title: "سجل الاختبارات",
    body: "كل اختبار بتحله بيتحفظ في السجل، عشان تتابع تقدمك وتعرف الدروس اللي محتاجة مراجعة.",
  },
];

const summaryLines = [
  "المنصة دي لطلاب الصف الثالث الإعدادي اللي عايزين يذاكروا الرياضيات بطريقة منظمة.",
  "حل اختبارات على كل دروس المنهج بثلاث مستويات: سهل ومتوسط وصعب، وشوف الإجابات الصحيحة والشرح بعد كل اختبار.",
  "لو وقفت قدام مسألة، اسأل MODY المساعد الذكي وهيشرحلك الحل خطوة بخطوة ويراجع محاولتك.",
  "كل إجابة صحيحة بتكسبك نقاط تظهر في شريط الموقع وفي لوحة المتصدرين، وسجل الاختبارات بيوثّق تقدمك.",
  "وفي المجتمع تتناقش مع زمايلك وتشارك حلولك واستطلاعات الرأي، والمدرس بتابع مستوى الجميع من صفحته الخاصة.",
];

function AboutPage() {
  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-3xl px-5 py-12 text-start">
        <h1 className="text-3xl font-semibold">
          عن <En>Math Empire</En>
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          <En>Math Empire</En> منصة لمذاكرة رياضيات الصف الثالث الإعدادي. بتلاقي فيها اختبارات على كل
          دروس المنهج، ومساعد ذكي يشرحلك الحل خطوة بخطوة، ومجتمع تتناقش فيه مع زمايلك.
        </p>

        <section className="mt-10">
          <h2 className="text-xl font-semibold">لمين المنصة؟</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            لطلاب الصف الثالث الإعدادي في مصر اللي عايزين يذاكروا الرياضيات بطريقة منظمة،
            ويقيسوا مستواهم قبل الامتحانات، ويفهموا أخطاءهم بدل ما يكرروها.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold">هتلاقي إيه؟</h2>
          <div className="mt-4 grid gap-4">
            {helps.map((item) => (
              <div key={String(item.title)} className="panel p-5">
                <h3 className="text-sm font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold">إزاي تستخدمها؟</h2>
          <div className="mt-4 grid gap-4">
            {steps.map((step) => (
              <div key={step.title} className="panel p-5">
                <h3 className="text-sm font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold">لوحة المتصدرين</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            صفحة لوحة المتصدرين بتعرض ترتيب كل الطلاب حسب مجموع النقاط. اسمك وترتيبك بيظهروا
            مظللين عشان تعرف مكانك في أي لحظة، ومع كل اسم معلومات إضافية عن عدد الأسئلة اللي
            حلّها الطالب في كل مستوى. الترتيب بيتحدث فورًا مع كل إجابة صحيحة، فكل اختبار بتحله
            ممكن يطلعك مركز أعلى.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold">حساب النقاط</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            النقاط بتتحسب من الإجابات الصحيحة في الاختبارات بس: كل إجابة صحيحة في الاختبار
            السهل بتساوي <En>3</En> نقاط، وفي المتوسط <En>4</En> نقاط، وفي الصعب <En>6</En> نقاط.
            كل سؤال بيتحسب مرة واحدة بس في المحاولة الواحدة، والنقاط بتتجمع في رصيدك وبتظهر في
            شريط الموقع العلوي. كده نقاطك بتعكس مستواك الحقيقي، ومفيش طريقة تكسب بيها نقاط من
            غير ما تحل صح.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold">صفحة المدرس</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            في صفحة المدرس، المدرس بيدخل بكود خاص بيه وبيشوف لوحة متابعة كاملة: قائمة الطلاب
            المسجلين، وترتيبهم بالنقاط، وإجمالي المحاولات والإجابات الصحيحة، ونشاط المجتمع.
            دي أداة المدرس لمتابعة تقدم كل طالب ومعرفة اللي محتاج مساعدة أكتر، وهي منفصلة
            تمامًا عن حساب الطالب — محدش يدخلها غير المدرس بالكود.
          </p>
        </section>

        <section className="mt-10 panel border-primary/40 p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider">ملحوظة</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            المنصة بتساعدك تذاكر، لكن مش بديل عن الكتاب المدرسي ومدرسك. حاول تحل المسألة بنفسك
            الأول، وبعدين راجع الحل.
          </p>
        </section>

        <section className="mt-10 panel p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider">
            المنصة في 5 سطور
          </h2>
          <ol className="mt-3 list-decimal space-y-2 ps-5 text-sm leading-relaxed text-muted-foreground">
            {summaryLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </section>

        <Link
          to="/"
          className="mt-10 inline-block rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          ابدأ اختبار
        </Link>
      </main>
    </div>
  );
}
