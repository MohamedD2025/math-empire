import { createFileRoute } from "@tanstack/react-router";
import {
  AlertCircle,
  BookOpenCheck,
  BrainCircuit,
  Database,
  Eye,
  ImageOff,
  LockKeyhole,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import { AppHeader } from "@/components/AppHeader";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "الأمان والخصوصية | Math Empire" },
      {
        name: "description",
        content:
          "تعرف على بيانات التسجيل والخصوصية وما يظهر للآخرين وكيفية حذف حسابك في Math Empire.",
      },
      { property: "og:title", content: "الأمان والخصوصية | Math Empire" },
      {
        property: "og:description",
        content: "شرح واضح لما يطلبه Math Empire من بيانات وكيفية التعامل معها.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: PrivacyPage,
});

const sections = [
  {
    icon: UserRound,
    title: "بيانات التسجيل",
    body: "إنشاء الحساب يحتاج اسم مستخدم وكلمة مرور فقط. لا نطلب رقم هاتف أو بريدًا إلكترونيًا حقيقيًا. يستخدم النظام معرّفًا تقنيًا داخليًا مشتقًا من اسم المستخدم لتشغيل تسجيل الدخول؛ هذا المعرّف ليس صندوق بريد ولا تحتاج إلى الوصول إليه.",
  },
  {
    icon: ImageOff,
    title: "الصورة والبيانات الشخصية",
    body: "لا تحتاج إلى رفع صورة شخصية أو كتابة اسمك الحقيقي. الاسم الظاهر والنبذة والصورة الشخصية اختيارات اختيارية من إعدادات البروفايل، ويمكنك تركها فارغة أو إزالة الصورة لاحقًا.",
  },
  {
    icon: BookOpenCheck,
    title: "بيانات المذاكرة والتقدم",
    body: "يحفظ التطبيق بيانات لازمة لتشغيل خدماته التعليمية، مثل نتائج الاختبارات، الإجابات، النقاط، الشهادات، وسجل التقدم المرتبط بحسابك.",
  },
  {
    icon: BrainCircuit,
    title: "MODY والمحتوى الذي ترسله",
    body: "تُحفظ محادثات MODY ضمن حسابك حتى تتمكن من الرجوع إليها. النصوص والصور التي ترسلها إلى MODY تُرسل إلى خدمة Google Gemini لمعالجة طلبك وإنتاج الإجابة. لا تكتب في المحادثة رقم هاتفك أو عنوانك أو أي معلومات خاصة لا تحتاجها المسألة.",
  },
  {
    icon: Database,
    title: "المشاركات والتفاعل",
    body: "عند استخدام المجتمع أو الدردشة أو إرسال الملاحظات، قد تُحفظ الرسائل والمنشورات والردود والملفات والتصويتات والتفاعلات التي تختار إرسالها.",
  },
];

function PrivacyPage() {
  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-4xl px-5 py-9 text-start sm:py-12">
        <header className="max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-sm text-primary">
            <ShieldCheck className="h-4 w-4" />
            صفحة عامة — لا تحتاج إلى تسجيل دخول
          </div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            الأمان والخصوصية في <bdi dir="ltr">Math Empire</bdi>
          </h1>
          <p className="mt-4 text-base leading-8 text-muted-foreground">
            من حقك تعرف ما الذي يطلبه التطبيق، وما الذي قد يُحفظ عند استخدامه، ومن يمكنه رؤية
            المعلومات. هذه الصفحة تشرح طريقة عمل النسخة الحالية من المنصة بلغة واضحة، ولا تحتاج إلى
            إنشاء حساب لقراءتها.
          </p>
        </header>

        <section className="mt-8 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <LockKeyhole className="mt-1 h-6 w-6 shrink-0 text-emerald-400" />
            <div>
              <h2 className="text-lg font-semibold">ما الذي لا نطلبه عند التسجيل؟</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                لا نطلب رقم هاتف، ولا بريدًا إلكترونيًا حقيقيًا، ولا صورة شخصية. التسجيل يتم باسم
                مستخدم وكلمة مرور. لا تكتب بيانات شخصية في اسم المستخدم أو النبذة أو الرسائل.
              </p>
            </div>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl font-semibold">ما البيانات التي قد تُحفظ؟</h2>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            لا يعني عدم طلب رقم الهاتف أن التطبيق لا يحتفظ بأي بيانات. هذه أمثلة على المعلومات التي
            يستخدمها لتقديم وظائفه:
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {sections.map((section) => {
              const Icon = section.icon;
              return (
                <article key={section.title} className="panel p-5">
                  <div className="flex items-center gap-3">
                    <span className="rounded-lg bg-primary/10 p-2 text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="font-semibold">{section.title}</h3>
                  </div>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">{section.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl font-semibold">من يمكنه رؤية المعلومات؟</h2>
          <div className="mt-4 space-y-3">
            <article className="panel p-5">
              <h3 className="font-semibold">أنت</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                يمكنك الاطلاع على بيانات حسابك ونتائجك ومحادثاتك المحفوظة من خلال الأقسام المخصصة
                لذلك.
              </p>
            </article>
            <article className="panel p-5">
              <h3 className="font-semibold">الأعضاء الآخرون</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                قد يظهر للأعضاء داخل المنصة اسم المستخدم والاسم الظاهر والنبذة والصورة التي اخترت
                رفعها، وكذلك بيانات التقدم التي تعرضها صفحات الملف الشخصي ولوحة المتصدرين. كما أن
                منشورات المجتمع وردودك ورسائلك في الدردشة الجماعية تكون مرئية بحسب طبيعة القسم.
              </p>
            </article>
            <article className="panel p-5">
              <h3 className="font-semibold">المعلم المسؤول</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                تحتوي المنصة على أدوات إشراف ومتابعة تعليمية؛ لذلك يمكن للمعلم المسؤول الاطلاع على
                بيانات التقدم والدرجات والمحاولات والمحتوى الذي يلزم لمتابعة الطلاب وإدارة المنصة.
              </p>
            </article>
            <article className="panel p-5">
              <h3 className="font-semibold">الخدمات التي تشغّل المنصة</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                يستخدم التطبيق Supabase للمصادقة وحفظ بيانات المنصة، ويستخدم Google Gemini لمعالجة
                ما ترسله إلى MODY، وتُستضاف المنصة عبر Vercel. تعالج هذه الخدمات البيانات اللازمة
                لتقديم وظائفها وفق إعداداتها وسياساتها الخاصة.
              </p>
            </article>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl font-semibold">كيف نحمي الحساب؟</h2>
          <div className="panel mt-4 p-5">
            <ul className="list-disc space-y-2 pe-5 text-sm leading-7 text-muted-foreground">
              <li>يُدار تسجيل الدخول من خلال خدمة المصادقة في Supabase.</li>
              <li>توجد وظائف خادمية محمية وسياسات وصول لبيانات المستخدمين داخل قاعدة البيانات.</li>
              <li>لا تشارك كلمة مرورك مع أي شخص، ولا تستخدم كلمة مرور تستعملها في حسابات أخرى.</li>
              <li>لا ترسل أرقام هواتف أو عناوين أو صورًا خاصة في MODY أو المجتمع أو الدردشة.</li>
            </ul>
          </div>
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
            <AlertCircle className="mt-1 h-5 w-5 shrink-0 text-amber-400" />
            <p className="text-sm leading-7 text-muted-foreground">
              الأمان مسؤولية مستمرة، ولا يوجد تطبيق يمكن ضمان أمانه بنسبة 100%. هذه الصفحة ليست
              شهادة اعتماد أو تقرير تدقيق أمني مستقل، ولا تعني أن المنصة خضعت لاختبار اختراق مستقل.
            </p>
          </div>
        </section>

        <section className="mt-10">
          <div className="flex items-center gap-3">
            <Trash2 className="h-6 w-6 text-primary" />
            <h2 className="text-2xl font-semibold">تعديل بياناتك أو حذف حسابك</h2>
          </div>
          <div className="panel mt-4 p-5">
            <p className="text-sm leading-7 text-muted-foreground">
              يمكنك تعديل الاسم الظاهر والنبذة وإزالة صورة البروفايل من صفحة «بروفايلي». وتوجد هناك
              أداة «حذف حسابي»؛ ستعرض عليك خطوات تأكيد الحذف والاختيار المتعلق بالمحتوى الذي شاركته
              في المجتمع والدردشة. اقرأ الاختيارات المعروضة قبل التأكيد، لأن حذف الحساب إجراء لا
              يمكن التراجع عنه.
            </p>
            <a
              href="/auth"
              className="mt-4 inline-flex items-center rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              تسجيل الدخول لإدارة حسابك
            </a>
          </div>
        </section>

        <section className="mt-10 border-t border-border pt-6">
          <div className="flex items-start gap-3">
            <Eye className="mt-1 h-5 w-5 shrink-0 text-primary" />
            <div>
              <h2 className="font-semibold">ملاحظة حول دقة المعلومات</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                توضح هذه الصفحة البيانات والوظائف الظاهرة في كود النسخة الحالية من Math Empire. قد
                تتغير الممارسات مع التحديثات أو إعدادات مزودي الخدمة، وقد تحتفظ خدمات الاستضافة
                بسجلات تشغيل أو نسخ احتياطية وفق مددها؛ لذلك لا نَعِد بحذف فوري من كل نسخة احتياطية
                أو سجل خارجي.
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                آخر مراجعة للمحتوى: 19 ديسمبر 2026.
              </p>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="/about"
              className="rounded-md border border-border px-4 py-2.5 text-sm hover:border-primary hover:text-primary"
            >
              عن المنصة
            </a>
            <a
              href="/auth"
              className="rounded-md border border-border px-4 py-2.5 text-sm hover:border-primary hover:text-primary"
            >
              إنشاء حساب
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
