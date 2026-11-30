import { createFileRoute, Link } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";
import {
  BookOpen,
  Bot,
  CalendarClock,
  ChartNoAxesCombined,
  ClipboardList,
  FileText,
  GraduationCap,
  MessageCircle,
  MessagesSquare,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "عن المنصة | Math Empire" },
      {
        name: "description",
        content:
          "اكتشف Math Empire: منصة مذاكرة رياضيات الصف الثالث الإعدادي، والاختبارات، وMODY، والدردشة، والمجتمع، وأدوات المدرس.",
      },
      { property: "og:title", content: "عن المنصة | Math Empire" },
      {
        property: "og:description",
        content: "كل ما تحتاج معرفته عن أقسام Math Empire وطرق استخدامها.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://math-empire-two.vercel.app/about" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://math-empire-two.vercel.app/about" }],
  }),
  component: AboutPage,
});

function En({ children }: { children: React.ReactNode }) {
  return <bdi dir="ltr">{children}</bdi>;
}

const features = [
  {
    icon: ClipboardList,
    title: "الاختبارات",
    body: "اختار واحدة من الوحدات الأربع في المنهج، وبعدها اختار المستوى السهل أو المتوسط أو الصعب حسب الأسئلة المتاحة. الاختبار يتكوّن من أسئلة اختيار من متعدد، والاختيارات بترتيب متغيّر. بعد ما تختار إجابتك، هتعرف الإجابة الصحيحة فورًا وتقدر تكمل للسؤال اللي بعده.",
    href: "/",
    link: "ابدأ اختبار",
  },
  {
    icon: Sparkles,
    title: "بنك الأسئلة والنقاط",
    body: "الأسئلة موزعة على دروس المنهج، والمدرس يقدر يضيف أسئلة جديدة للبنك. كل إجابة صحيحة في اختبار عادي تضيف 3 نقاط في السهل، و4 في المتوسط، و6 في الصعب. النقاط بتتحسب من إجابات الاختبار الفعلية، ومش مجرد ضغط على زر.",
    href: "/leaderboard",
    link: "شاهد لوحة المتصدرين",
  },
  {
    icon: Bot,
    title: "MODY — مساعد الرياضيات الذكي",
    body: "اسأل MODY عن مسائل رياضيات الصف الثالث الإعدادي، أو ابعت صورة للمسألة، واكتب سؤالك أو استخدم الإدخال الصوتي. هدفه يشرح الفكرة بمثال عملي من الحياة الأول، وبعدها يوضّح القاعدة والحل خطوة بخطوة، ويساعدك تراجع محاولتك وتفهم الغلط. تقدر تبدأ محادثة جديدة وترجع لمحادثتك المحفوظة.",
    href: "/mody",
    link: "افتح MODY",
  },
  {
    icon: CalendarClock,
    title: "الامتحانات المجدولة",
    body: "المدرس يقدر يحدد امتحان بعنوان ووحدة ومستوى وعدد أسئلة ومدة، وكمان يحدد وقت بداية ونهاية. الطالب يقدر يبدأ الامتحان خلال الفترة المحددة، يتابع الوقت والأسئلة، ويحفظ اختياراته أثناء المحاولة، وبعد التسليم يشوف نتيجته.",
    href: "/",
    link: "اذهب إلى الاختبارات",
  },
  {
    icon: BookOpen,
    title: "الدرس في نقط",
    body: "هنا بتلاقي محتوى الدروس اللي المدرس نشره: شرح أو ملخص مكتوب، ومعاه ملفات مساعدة عند إضافتها. تقدر تفتح صور الدرس وتشوف الملفات أو تنزّلها للمراجعة.",
    href: "/lessons",
    link: "استعرض الدروس",
  },
  {
    icon: PlayCircle,
    title: "الفيديوهات",
    body: "قسم لمشاهدة فيديوهات المذاكرة ورفع فيديو جديد بعنوان واضح. تقدر تتابع الفيديو من داخل الصفحة، وصاحب الفيديو يقدر يحذفه، والمدرس عنده صلاحية الإشراف على المحتوى.",
    href: "/videos",
    link: "شاهد الفيديوهات",
  },
  {
    icon: MessagesSquare,
    title: "الدردشة الجماعية",
    body: "اتكلم مع زملائك في دردشة واحدة بتتحدّث تلقائيًا. تقدر تبعت رسالة نصية، أو ملف وصورة، أو تسجّل رسالة صوتية، وترد على رسالة معينة، وتضيف تفاعلًا على الرسائل. الملفات المرفوعة بتظهر كرابط أو معاينة حسب نوعها.",
    href: "/group-chat",
    link: "افتح الدردشة",
  },
  {
    icon: Users,
    title: "مجتمع طلاب الرياضيات",
    body: "انشر سؤالًا أو شرحًا أو حلًا أو نصيحة مذاكرة أو مراجعة، واكتب عنوانًا وتفاصيل وأضف وسومًا وملفات. زملاؤك يقدروا يردوا، ويصوّتوا للمنشورات، ويحددوا الردود المفيدة. وتقدر تتابع استطلاعات الرأي وتشارك فيها، وتبلّغ عن محتوى يحتاج مراجعة.",
    href: "/community",
    link: "ادخل المجتمع",
  },
  {
    icon: UserRound,
    title: "الملف الشخصي",
    body: "خصص حسابك باسم ظاهر ونبذة قصيرة وصورة شخصية. ومن بروفايلك تتابع إجمالي النقاط والترتيب وإحصائيات إجاباتك في المستويات، وتشوف الشهادات اللي حصلت عليها.",
    href: "/profile",
    link: "افتح بروفايلك",
  },
  {
    icon: ChartNoAxesCombined,
    title: "السجل ولوحة المتصدرين",
    body: "السجل بيجمع نتائج اختباراتك السابقة مع الدرجة وعدد الإجابات الصحيحة والخاطئة وتفاصيل الأسئلة. ولوحة المتصدرين بتعرض ترتيب الطلاب حسب النقاط، مع إحصائيات إضافية وسلسلة النشاط عند توفرها.",
    href: "/history",
    link: "راجع سجل الاختبارات",
  },
  {
    icon: Trophy,
    title: "الشهادات والإنجازات",
    body: "تقدر تحصل على شهادات عند تحقيق شروط محددة: 3 اختبارات سهلة بالدرجة النهائية، أو اختبارين متوسطين بالدرجة النهائية، أو الإجابة عن 5 أسئلة صعبة متتالية بشكل صحيح. الشهادات المتاحة بتظهر في ملفك الشخصي، وقد تظهر شهادة بعد الاختبار عند تحقيق شرطها.",
    href: "/profile",
    link: "شاهد شهاداتك",
  },
  {
    icon: FileText,
    title: "إرسال الملاحظات",
    body: "لو قابلتك مشكلة أو عندك اقتراح، ابعت تقييمك واختار تصنيف للملاحظة واكتب التفاصيل. ملاحظاتك بتساعد في معرفة الأجزاء اللي محتاجة تحسين.",
    href: "/feedback",
    link: "أرسل ملاحظات",
  },
];

const units = [
  "الوحدة الأولى: الأعداد والعمليات عليها",
  "الوحدة الثانية: الجبر",
  "الوحدة الثالثة: الهندسة",
  "الوحدة الرابعة: الإحصاء",
];

const testSteps = [
  {
    title: "1. اختار الوحدة",
    body: "ابدأ بالوحدة اللي بتذاكرها أو عايز تراجعها.",
  },
  {
    title: "2. اختار المستوى",
    body: "حدد سهل أو متوسط أو صعب، حسب الاختبارات والأسئلة المنشورة.",
  },
  {
    title: "3. حل وراجع",
    body: "جاوب عن الأسئلة واحدة واحدة، وشوف الإجابة الصحيحة بعد كل اختيار.",
  },
  {
    title: "4. تابع تقدمك",
    body: "راجع نتيجتك، والنقاط اللي جمعتها، وسجل محاولاتك وشهاداتك.",
  },
];
function AboutPage() {
  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-5xl px-5 py-10 text-start sm:py-14">
        <header className="max-w-3xl">
          <p className="text-sm font-semibold text-primary">منصة تعليمية ومجتمع للمذاكرة</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            عن <En>Math Empire</En>
          </h1>
          <p className="mt-5 text-base leading-8 text-muted-foreground">
            <En>Math Empire</En> منصة لمساعدة طلاب الصف الثالث الإعدادي في مصر على مذاكرة الرياضيات
            بطريقة منظمة وتفاعلية. هتلاقي فيها اختبارات على المنهج، ومساعد رياضيات ذكي اسمه{" "}
            <En>MODY</En>، ومحتوى دراسي وفيديوهات، ومجتمع ودردشة مع زملائك، وأدوات للمدرس لمتابعة
            الطلاب وإضافة الأسئلة والامتحانات.
          </p>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            المنصة مرتبطة بمنهج الصف الثالث الإعدادي، وبتغطي الوحدات التالية:
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {units.map((unit) => (
              <li
                key={unit}
                className="rounded-lg border border-border bg-card/50 px-4 py-3 text-sm"
              >
                {unit}
              </li>
            ))}
          </ul>
        </header>

        <section className="mt-12">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold">أقسام المنصة بالتفصيل</h2>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              كل قسم له دور مختلف في المذاكرة والتواصل ومتابعة التقدم. اضغط على رابط القسم للانتقال
              إليه.
            </p>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <article key={feature.title} className="panel flex h-full flex-col p-5">
                  <div className="flex items-center gap-3">
                    <span className="rounded-lg bg-primary/10 p-2 text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="font-semibold">{feature.title}</h3>
                  </div>
                  <p className="mt-3 flex-1 text-sm leading-7 text-muted-foreground">
                    {feature.body}
                  </p>
                  <Link
                    to={feature.href}
                    className="mt-4 inline-flex w-fit items-center rounded-md border border-border px-3 py-2 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-primary/5"
                  >
                    {feature.link}
                  </Link>
                </article>
              );
            })}
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-semibold">تبدأ إزاي في الاختبارات؟</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {testSteps.map((step) => (
              <div key={step.title} className="panel p-4">
                <h3 className="text-sm font-semibold text-primary">{step.title}</h3>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12 grid gap-5 lg:grid-cols-2">
          <article className="panel p-5 sm:p-6">
            <h2 className="text-xl font-semibold">إزاي النقاط بتتحسب؟</h2>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              النقاط بتُضاف عند الإجابة الصحيحة في الاختبارات العادية، وقيمة السؤال بتختلف حسب
              المستوى:
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[
                ["سهل", "3"],
                ["متوسط", "4"],
                ["صعب", "6"],
              ].map(([label, points]) => (
                <div key={label} className="rounded-lg border border-border bg-background/50 p-3">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="mt-1 text-2xl font-semibold text-primary">
                    <En>{points}</En>
                  </p>
                  <p className="text-[11px] text-muted-foreground">نقاط لكل إجابة صحيحة</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs leading-6 text-muted-foreground">
              كل سؤال بيُحتسب مرة واحدة فقط في المحاولة الواحدة. نقاطك بتظهر في شريط الموقع والملف
              الشخصي ولوحة المتصدرين.
            </p>
          </article>

          <article className="panel p-5 sm:p-6">
            <h2 className="text-xl font-semibold">الشهادات</h2>
            <ul className="mt-3 space-y-3 text-sm leading-7 text-muted-foreground">
              <li>
                <b className="text-foreground">المستوى السهل:</b> 3 اختبارات كاملة بدرجة 10 من 10.
              </li>
              <li>
                <b className="text-foreground">المستوى المتوسط:</b> اختباران كاملان بدرجة 10 من 10.
              </li>
              <li>
                <b className="text-foreground">المستوى الصعب:</b> 5 إجابات صحيحة متتالية في اختبار
                صعب.
              </li>
            </ul>
          </article>
        </section>

        <section className="mt-12 panel p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <GraduationCap className="h-6 w-6 text-primary" />
            <h2 className="text-xl font-semibold">مساحة خاصة بالمدرس</h2>
          </div>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            صفحة المدرس محمية بكود إشراف منفصل عن حسابات الطلاب. من خلالها يقدر المدرس يتابع الطلاب
            ونقاطهم ومحاولاتهم ونشاط المجتمع، ويضيف أسئلة يدويًا أو يستخرجها من صور وملفات PDF،
            ويراجع الأسئلة والاختيارات والرسومات قبل الحفظ. كمان يقدر ينشر ملخصات الدروس والملفات،
            وينشئ امتحانات مجدولة ويشرف على محتوى المجتمع والدردشة والفيديوهات.
          </p>
          <p className="mt-3 text-xs leading-6 text-muted-foreground">
            استخراج الأسئلة من الصور وملفات PDF يعتمد على خدمة Gemini؛ توافره مرتبط بحصة الخدمة
            وحدودها.
          </p>
          <Link
            to="/teacher"
            className="mt-4 inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm text-primary hover:border-primary"
          >
            <ShieldCheck className="h-4 w-4" /> صفحة المدرس
          </Link>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-semibold">الحساب والاستخدام</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <article className="panel p-5">
              <h3 className="font-semibold">إنشاء حساب طالب</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                أنشئ حسابًا باسم مستخدم من 3 إلى 20 حرفًا أو رقمًا أو علامة سفلية، مع كلمة مرور لا تقل
                عن 8 أحرف. بعد تسجيل الدخول تقدر تستخدم الأقسام الخاصة بالطلاب وتحتفظ بنتائجك
                ونقاطك.
              </p>
            </article>
            <article className="panel p-5">
              <h3 className="font-semibold">التثبيت على الجهاز</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                لو المتصفح والجهاز بيدعموا تثبيت تطبيقات الويب، استخدم خيار تثبيت Math Empire للوصول
                إليه بسهولة من الشاشة الرئيسية.
              </p>
            </article>
            <article className="panel p-5">
              <h3 className="font-semibold">الإشراف والإبلاغ</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                في المجتمع تقدر تبلغ عن منشور أو رد يحتاج مراجعة، والمدرس عنده أدوات إشراف لإدارة
                المحتوى.
              </p>
            </article>
            <article className="panel p-5">
              <h3 className="font-semibold">إدارة حسابك</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                تقدر تعدّل بيانات بروفايلك، ومنه تبدأ طلب حذف الحساب نهائيًا. أثناء الحذف تختار
                الاحتفاظ بمنشوراتك وردودك باسم «حساب محذوف» أو حذف المحتوى الذي نشرته في المجتمع
                والدردشة أيضًا.
              </p>
            </article>
          </div>
        </section>

        <section className="mt-12 rounded-xl border border-primary/30 bg-primary/5 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">مهم تعرف</h2>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            Math Empire أداة مساعدة للمذاكرة والتدريب، وليست بديلًا عن الكتاب المدرسي أو شرح المدرس.
            استخدم MODY للمساعدة على الفهم، وراجع خطوات الحل بنفسك. وبعض الأقسام بتحتاج تسجيل
            الدخول، وبعض الخدمات الخارجية — مثل المساعد الذكي واستخراج الأسئلة — ممكن تتأثر بتوافر
            الخدمة وحدود الاستخدام.
          </p>
        </section>

        <section className="mt-12 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold">ابدأ رحلتك مع Math Empire</h2>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            اختار درس تراجعه، حل اختبارًا، اسأل MODY عن نقطة مش واضحة، وشارك زملاءك في المجتمع.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/"
              className="rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              ابدأ الاختبارات
            </Link>
            <Link
              to="/mody"
              className="rounded-md border border-border px-5 py-3 text-sm font-semibold hover:border-primary hover:text-primary"
            >
              اسأل MODY
            </Link>
            <Link
              to="/community"
              className="rounded-md border border-border px-5 py-3 text-sm font-semibold hover:border-primary hover:text-primary"
            >
              ادخل المجتمع
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
