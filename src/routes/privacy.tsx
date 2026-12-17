import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "سياسة الخصوصية | Math Empire" },
      {
        name: "description",
        content: "معلومات واضحة عن قياس الاستخدام وحماية الخصوصية في Math Empire.",
      },
      { name: "robots", content: "index, follow" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <main dir="rtl" className="hero-surface min-h-screen px-5 py-10">
      <article className="panel mx-auto max-w-3xl p-6 sm:p-9">
        <p className="text-sm font-semibold text-primary">Math Empire</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">سياسة الخصوصية وقياس الاستخدام</h1>
        <p className="mt-4 text-sm leading-8 text-muted-foreground">
          نوضح هنا طريقة استخدام التحليلات الإحصائية لفهم أداء المنصة وتحسينها، مع تقليل البيانات
          التي تُرسل لأغراض القياس. هذه الصفحة مخصصة لشرح التحليلات، ولا تحل محل مراجعة شاملة لكل
          الخدمات والبيانات التي تحتاجها وظائف الحساب والدردشة والتقدم الدراسي.
        </p>

        <section className="mt-7">
          <h2 className="text-lg font-semibold">التحليلات الإحصائية</h2>
          <p className="mt-2 text-sm leading-8 text-muted-foreground">
            تستخدم المنصة Vercel Web Analytics لقياس الزيارات والصفحات الأكثر استخدامًا بصورة
            إحصائية. وفقًا لوثائق Vercel، لا تستخدم هذه الخدمة ملفات تعريف ارتباط للتحليلات، ولا
            تنشئ تتبعًا دائمًا بين المواقع؛ ويُستخدم مُعرّف مُجزّأ مؤقت للزيارة يُعاد ضبطه بعد 24
            ساعة.
          </p>
        </section>

        <section className="mt-6">
          <h2 className="text-lg font-semibold">ما الذي قد يُستخدم في الإحصاءات؟</h2>
          <ul className="mt-2 list-disc space-y-2 pe-6 text-sm leading-8 text-muted-foreground">
            <li>الصفحة التي تمت زيارتها ووقت الزيارة.</li>
            <li>نوع الجهاز والمتصفح ونظام التشغيل.</li>
            <li>الموقع الجغرافي التقريبي على مستوى المنطقة أو البلد.</li>
            <li>مصدر الإحالة على مستوى النطاق، عند توفره.</li>
          </ul>
        </section>

        <section className="mt-6">
          <h2 className="text-lg font-semibold">تقليل البيانات وحمايتها</h2>
          <ul className="mt-2 list-disc space-y-2 pe-6 text-sm leading-8 text-muted-foreground">
            <li>لا نرسل بيانات مخصصة للأحداث مثل الاسم أو البريد الإلكتروني أو الدرجات.</li>
            <li>تُحذف معلمات الاستعلام من روابط التحليلات قبل إرسالها.</li>
            <li>
              لا تُرسل زيارات صفحات الملفات الشخصية إلى خدمة التحليلات لتجنب إرسال معرّفات
              المستخدمين.
            </li>
            <li>لا نستخدم التحليلات لبناء ملف دائم عن الطالب أو لتتبعه عبر مواقع مختلفة.</li>
          </ul>
        </section>

        <section className="mt-6">
          <h2 className="text-lg font-semibold">بيانات الحساب ووظائف المنصة</h2>
          <p className="mt-2 text-sm leading-8 text-muted-foreground">
            تحتاج وظائف مثل تسجيل الدخول وحفظ نتائج الاختبارات والنقاط والدردشة إلى معالجة البيانات
            اللازمة لتقديم هذه الخدمات. هذه المعالجة منفصلة عن إحصاءات الزيارات، وتخضع لإعدادات
            الحساب وقواعد الوصول الخاصة بكل خدمة. لا تُرسل محتويات المحادثات أو إجابات الاختبارات
            إلى Vercel Web Analytics.
          </p>
        </section>

        <section className="mt-6">
          <h2 className="text-lg font-semibold">الأسئلة والتواصل</h2>
          <p className="mt-2 text-sm leading-8 text-muted-foreground">
            لو عندك سؤال عن الخصوصية أو لاحظت أن بيانات حساسة تظهر في رابط، تواصل مع إدارة المنصة من
            خلال قسم الملاحظات.
          </p>
          <Link
            to="/feedback"
            className="mt-3 inline-flex rounded-md border border-border px-4 py-2 text-sm text-primary hover:border-primary"
          >
            صفحة الملاحظات
          </Link>
        </section>

        <p className="mt-8 border-t border-border pt-5 text-xs leading-7 text-muted-foreground">
          آخر تحديث: 17 ديسمبر 2026. قد تُحدّث هذه الصفحة إذا تغيّرت أدوات القياس أو طريقة معالجة
          البيانات.
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex text-sm font-semibold text-primary hover:underline"
        >
          العودة إلى الصفحة الرئيسية
        </Link>
      </article>
    </main>
  );
}
