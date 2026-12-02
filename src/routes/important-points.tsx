import { createFileRoute } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";
import { BookOpen, Calculator, CircleDot, Shapes, Sigma } from "lucide-react";

export const Route = createFileRoute("/important-points")({
  head: () => ({ meta: [
    { title: "أهم 50 نقطة في المنهج | Math Empire" },
    { name: "description", content: "مراجعة منظمة لأهم 50 معلومة وقاعدة في رياضيات الصف الثالث الإعدادي." },
  ] }),
  component: ImportantPointsPage,
});

const sections = [
  { title: "القوى والمعادلات الأسية", unit: "الوحدة الأولى", icon: Calculator, intro: "قواعد الأسس وخطوات التعامل مع المعادلات الأسية.", points: [
    "ضرب قوتين لهما نفس الأساس: aᵐ × aⁿ = aᵐ⁺ⁿ",
    "قسمة قوتين لهما نفس الأساس: aᵐ ÷ aⁿ = aᵐ⁻ⁿ، حيث a ≠ 0",
    "قوة القوة: (aᵐ)ⁿ = aᵐⁿ؛ نضرب الأسين m × n.",
    "قوة حاصل الضرب: (a × b)ⁿ = aⁿ × bⁿ",
    "قوة حاصل القسمة: (a ÷ b)ⁿ = aⁿ ÷ bⁿ، حيث b ≠ 0",
    "أي عدد غير الصفر مرفوعًا للأس صفر يساوي 1: a⁰ = 1",
    "الأس السالب: a⁻ⁿ = 1 ÷ aⁿ، حيث a ≠ 0",
    "الأس الكسري: a¹⁄ⁿ هو الجذر النوني للعدد a، وaᵐ⁄ⁿ هو الجذر النوني لـ aᵐ.",
    "المعادلة الأسية هي معادلة يكون المجهول فيها في الأس، مثل: aˣ = b",
    "إذا كان aˣ = aʸ، حيث a > 0 وa ≠ 1، فإن x = y.",
    "حل المعادلة الأسية: وحّد الأساسات أولًا ثم ساوِ الأسس. مثال: 2²ˣ⁺¹ = 2⁹ ⟵ 2x + 1 = 9 ⟵ x = 4. أساسات شائعة: 4 = 2²، 8 = 2³، 9 = 3²، 27 = 3³، 25 = 5²."
  ]},
  { title: "الجبر", unit: "الوحدة الثانية", icon: Sigma, intro: "الدالة التربيعية، أصفار كثيرات الحدود، ودوال الكسور الجبرية والتحليل.", groups: [
    { title: "الدالة التربيعية", points: [
      "الصورة العامة للدالة التربيعية: f(x) = ax² + bx + c، حيث a ≠ 0.",
      "المنحنى البياني للدالة التربيعية يُسمّى القطع المكافئ.",
      "إذا كان a > 0 يفتح المنحنى لأعلى وله قيمة صغرى، وإذا كان a < 0 يفتح لأسفل وله قيمة عظمى.",
      "معادلة محور التماثل: x = −b ÷ (2a)",
      "رأس المنحنى هو النقطة (−b ÷ 2a ، f(−b ÷ 2a)).",
      "القيمة العظمى أو الصغرى للدالة هي الإحداثي y للرأس: f(−b ÷ 2a).",
      "يقطع المنحنى محور y عند النقطة (0, c).",
      "أصفار الدالة هي قيم x التي تجعل f(x) = 0، وهي إحداثيات تقاطعه مع محور x.",
      "طرق إيجاد أصفار الدالة التربيعية: التحليل، أو القانون العام، أو التمثيل البياني.",
      "القانون العام: x = (−b ± √(b² − 4ac)) ÷ (2a).",
      "المميز Δ = b² − 4ac: إذا كان Δ > 0 فللدالة صفران حقيقيان مختلفان؛ وإذا كان Δ = 0 فلها صفر حقيقي واحد ويمس المنحنى محور x؛ وإذا كان Δ < 0 فلا توجد أصفار حقيقية ولا يقطع المنحنى محور x."
    ]},
    { title: "كثيرات الحدود والكسور الجبرية", points: [
      "دالة كثيرة الحدود أسس المتغير فيها أعداد صحيحة غير سالبة، ودرجتها أكبر أس للمتغير x.",
      "مجموعة أصفار الدالة f(x) هي مجموعة حل المعادلة f(x) = 0 في ℝ. مثال: f(x) = x − 4 ⟵ مجموعة الأصفار = {4}.",
      "الدالة النسبية (دالة الكسر الجبري): f(x) = n(x) ÷ d(x)، بشرط d(x) ≠ 0.",
      "مجال الدالة النسبية = ℝ − مجموعة أصفار المقام.",
      "المجال المشترك لدالتين نسبيتين = ℝ − أصفار المقامين معًا.",
      "تتساوى دالتان نسبيتان إذا تساوى مجالاهما وتساوت قاعدتاهما بعد التبسيط لكل قيمة في المجال.",
      "تبسيط الكسر الجبري: حلّل البسط والمقام ثم اختصر العوامل المشتركة، مع الاحتفاظ بشروط المجال الأصلية قبل الاختصار.",
      "جمع وطرح الكسور الجبرية: وحّد المقامات باستخدام المضاعف المشترك الأصغر (LCM)، ثم اجمع أو اطرح البسطين.",
      "ضرب الكسور الجبرية: (n₁/d₁) × (n₂/d₂) = (n₁ × n₂) ÷ (d₁ × d₂)، بعد التحليل والاختصار.",
      "قسمة كسر جبري على آخر: اضرب الكسر الأول في مقلوب الثاني، بشرط ألا يساوي الكسر الثاني صفرًا."
    ]},
    { title: "قواعد التحليل", points: [
      "الفرق بين مربعين: a² − b² = (a − b)(a + b)",
      "مجموع مكعبين: a³ + b³ = (a + b)(a² − ab + b²)، والفرق بين مكعبين: a³ − b³ = (a − b)(a² + ab + b²).",
      "المربع الكامل: a² ± 2ab + b² = (a ± b)²"
    ]}
  ]},
  { title: "الهندسة: التشابه والتمدد", unit: "الوحدة الثالثة", icon: Shapes, intro: "العلاقات بين الأضلاع والزوايا والمحيطات والمساحات في الأشكال المتشابهة.", points: [
    "المضلعان المتشابهان: زواياهما المتناظرة متساوية في القياس، وأطوال أضلاعهما المتناظرة متناسبة.",
    "نسبة التشابه = طول ضلع في المضلع الأول ÷ طول الضلع المناظر له في المضلع الثاني.",
    "التطابق حالة خاصة من التشابه، ونسبة التشابه فيها = 1.",
    "حالات تشابه مثلثين: (AA) تساوي زاويتين متناظرتين، (SSS) تناسب الأضلاع الثلاثة، (SAS) تناسب ضلعين مع تساوي الزاوية المحصورة بينهما.",
    "نسبة محيطي مضلعين متشابهين = نسبة التشابه.",
    "نسبة مساحتي شكلين متشابهين = مربع نسبة التشابه.",
    "التمدد تحويل هندسي له مركز ومعامل k؛ الصورة تشبه الأصل، وتتضاعف الأطوال في |k| وتبقى قياسات الزوايا كما هي. إذا كان |k| > 1 فهو تكبير، وإذا كان 0 < |k| < 1 فهو تصغير."
  ]},
  { title: "الدائرة وحساب المثلثات", unit: "الجزء الرابع", icon: CircleDot, intro: "مراجعة من المنهج التقليدي للترم الثاني؛ راجع كتاب المدرسة للتأكد من وجود هذا الجزء في مقررك.", points: [
    "قياس الزاوية المركزية = قياس القوس المقابل لها.",
    "قياس الزاوية المحيطية = نصف قياس القوس المقابل لها، والزوايا المحيطية المرسومة على القوس نفسه متساوية.",
    "الزاوية المحيطية المرسومة على قطر الدائرة (نصف دائرة) قائمة، وقياسها 90°.",
    "في الشكل الرباعي الدائري، كل زاويتين متقابلتين متكاملتان؛ مجموعهما 180°.",
    "المماس للدائرة عمودي على نصف القطر المار بنقطة التماس.",
    "المماسان المرسومان لدائرة من نقطة خارجها متساويان في الطول.",
    "النسب المثلثية في المثلث القائم: sin θ = المقابل ÷ الوتر، cos θ = المجاور ÷ الوتر، tan θ = المقابل ÷ المجاور.",
    "قيم 30°: sin = 1/2، cos = √3/2، tan = 1/√3.",
    "قيم 45°: sin = cos = √2/2، tan = 1.",
    "قيم 60°: sin = √3/2، cos = 1/2، tan = √3."
  ]}
];

function ImportantPointsPage() {
  let number = 0;
  return <div className="hero-surface min-h-screen">
    <AppHeader />
    <main dir="rtl" className="mx-auto max-w-5xl px-4 py-8 text-start sm:px-5">
      <section className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/15 via-card to-card p-6 shadow-sm sm:p-8">
        <div className="absolute -left-10 -top-12 h-44 w-44 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex items-start gap-4">
          <div className="rounded-2xl bg-primary/15 p-3 text-primary"><BookOpen className="h-7 w-7" /></div>
          <div>
            <p className="text-xs font-semibold tracking-wide text-primary">MATH EMPIRE · QUICK REVISION</p>
            <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">أهم 50 نقطة في المنهج</h1>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground">خلاصة أهم القواعد والمعلومات في رياضيات الصف الثالث الإعدادي، مرتبة حسب الوحدات لتسهيل المراجعة.</p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-background/70 px-3 py-1.5 text-xs font-semibold text-primary"><Sigma className="h-4 w-4" /> 50 معلومة للمراجعة</div>
          </div>
        </div>
      </section>
      <section className="mt-5 rounded-2xl border border-border bg-card/70 p-4 text-sm leading-7 text-muted-foreground">
        <p className="font-semibold text-foreground">ملاحظة عن المصدر والمنهج</p>
        <p className="mt-1">وحدات الترم الأول (2026/2027) المعروضة هنا: الوحدة الأولى (الأعداد والعمليات عليها: قوى القوى والمعادلات الأسية)، الوحدة الثانية (الجبر: الدالة التربيعية، أصفار كثيرات الحدود، دوال الكسور الجبرية)، والوحدة الثالثة (الهندسة: تشابه المضلعات، تشابه المثلثات، التمدد).</p>
        <p className="mt-1">الجزء الرابع (الدائرة وحساب المثلثات) من المنهج التقليدي لتالتة إعدادي، ولم يتأكد هنا توزيع الترم الثاني 2027؛ راجع كتاب المدرسة للتأكد من وجوده في مقررك.</p>
        <p className="mt-1">الرموز: ℝ = مجموعة الأعداد الحقيقية (ح)، f(x) = الدالة، Δ = المميز.</p>
      </section>
      <div className="mt-7 space-y-6">
        {sections.map((section) => {
          const Icon = section.icon;
          const groups = section.groups ?? [{ title: "", points: section.points ?? [] }];
          return <section key={section.title} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex items-center gap-3 border-b border-border bg-secondary/35 px-4 py-4 sm:px-5">
              <div className="rounded-xl bg-primary/12 p-2.5 text-primary"><Icon className="h-5 w-5" /></div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-primary">{section.unit}</p>
                <h2 className="font-display text-lg font-bold sm:text-xl">{section.title}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{section.intro}</p>
              </div>
            </div>
            <div className="space-y-5 p-3 sm:p-5">
              {groups.map((group) => <div key={group.title || section.title}>
                {group.title && <h3 className="mb-3 border-r-2 border-primary pr-3 text-sm font-bold text-foreground">{group.title}</h3>}
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.points.map((point) => {
                    number += 1;
                    return <article key={number} className="flex items-start gap-3 rounded-xl border border-border/80 bg-background/65 p-3 transition-colors hover:border-primary/35 hover:bg-primary/[0.03]">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold tabular-nums text-primary">{number}</span>
                      <p className="min-w-0 pt-0.5 text-sm leading-7 text-foreground">{point}</p>
                    </article>;
                  })}
                </div>
              </div>)}
            </div>
          </section>;
        })}
      </div>
      <p className="mt-6 text-center text-xs leading-6 text-muted-foreground">استخدم النقاط دي للمراجعة السريعة، وارجع لشرح الدرس وكتاب المدرسة عند الحاجة.</p>
    </main>
  </div>;
}
