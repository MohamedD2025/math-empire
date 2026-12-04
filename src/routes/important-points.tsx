import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AppHeader } from "@/components/AppHeader";
import {
  type LucideIcon,
  BookOpen,
  Calculator,
  CircleDot,
  Shapes,
  Sigma,
  ShieldCheck,
  Pencil,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { TeacherLogin } from "@/components/TeacherCodeForm";
import {
  getImportantPointsContent,
  teacherSaveImportantPoints,
} from "@/lib/important-points.functions";

export const Route = createFileRoute("/important-points")({
  head: () => ({
    meta: [
      { title: "أهم 50 نقطة في المنهج | Math Empire" },
      {
        name: "description",
        content: "مراجعة منظمة لأهم 50 معلومة وقاعدة في رياضيات الصف الثالث الإعدادي.",
      },
    ],
  }),
  component: ImportantPointsPage,
});

type ImportantPointGroup = { title: string; points: string[] };
type ImportantPointSection = {
  title: string;
  unit?: string | undefined;
  intro?: string | undefined;
  icon?: LucideIcon | undefined;
  points?: string[] | undefined;
  groups?: ImportantPointGroup[] | undefined;
};

const sections: ImportantPointSection[] = [
  {
    title: "القوى والمعادلات الأسية",
    unit: "الوحدة الأولى",
    icon: Calculator,
    intro: "قواعد الأسس وخطوات التعامل مع المعادلات الأسية.",
    points: [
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
      "حل المعادلة الأسية: وحّد الأساسات أولًا ثم ساوِ الأسس. مثال: 2²ˣ⁺¹ = 2⁹ ⟵ 2x + 1 = 9 ⟵ x = 4. أساسات شائعة: 4 = 2²، 8 = 2³، 9 = 3²، 27 = 3³، 25 = 5².",
    ],
  },
  {
    title: "الجبر",
    unit: "الوحدة الثانية",
    icon: Sigma,
    intro: "الدالة التربيعية، أصفار كثيرات الحدود، ودوال الكسور الجبرية والتحليل.",
    groups: [
      {
        title: "الدالة التربيعية",
        points: [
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
          "المميز Δ = b² − 4ac: إذا كان Δ > 0 فللدالة صفران حقيقيان مختلفان؛ وإذا كان Δ = 0 فلها صفر حقيقي واحد ويمس المنحنى محور x؛ وإذا كان Δ < 0 فلا توجد أصفار حقيقية ولا يقطع المنحنى محور x.",
        ],
      },
      {
        title: "كثيرات الحدود والكسور الجبرية",
        points: [
          "دالة كثيرة الحدود أسس المتغير فيها أعداد صحيحة غير سالبة، ودرجتها أكبر أس للمتغير x.",
          "مجموعة أصفار الدالة f(x) هي مجموعة حل المعادلة f(x) = 0 في ℝ. مثال: f(x) = x − 4 ⟵ مجموعة الأصفار = {4}.",
          "الدالة النسبية (دالة الكسر الجبري): f(x) = n(x) ÷ d(x)، بشرط d(x) ≠ 0.",
          "مجال الدالة النسبية = ℝ − مجموعة أصفار المقام.",
          "المجال المشترك لدالتين نسبيتين = ℝ − أصفار المقامين معًا.",
          "تتساوى دالتان نسبيتان إذا تساوى مجالاهما وتساوت قاعدتاهما بعد التبسيط لكل قيمة في المجال.",
          "تبسيط الكسر الجبري: حلّل البسط والمقام ثم اختصر العوامل المشتركة، مع الاحتفاظ بشروط المجال الأصلية قبل الاختصار.",
          "جمع وطرح الكسور الجبرية: وحّد المقامات باستخدام المضاعف المشترك الأصغر (LCM)، ثم اجمع أو اطرح البسطين.",
          "ضرب الكسور الجبرية: (n₁/d₁) × (n₂/d₂) = (n₁ × n₂) ÷ (d₁ × d₂)، بعد التحليل والاختصار.",
          "قسمة كسر جبري على آخر: اضرب الكسر الأول في مقلوب الثاني، بشرط ألا يساوي الكسر الثاني صفرًا.",
        ],
      },
      {
        title: "قواعد التحليل",
        points: [
          "الفرق بين مربعين: a² − b² = (a − b)(a + b)",
          "مجموع مكعبين: a³ + b³ = (a + b)(a² − ab + b²)، والفرق بين مكعبين: a³ − b³ = (a − b)(a² + ab + b²).",
          "المربع الكامل: a² ± 2ab + b² = (a ± b)²",
        ],
      },
    ],
  },
  {
    title: "الهندسة: التشابه والتمدد",
    unit: "الوحدة الثالثة",
    icon: Shapes,
    intro: "العلاقات بين الأضلاع والزوايا والمحيطات والمساحات في الأشكال المتشابهة.",
    points: [
      "المضلعان المتشابهان: زواياهما المتناظرة متساوية في القياس، وأطوال أضلاعهما المتناظرة متناسبة.",
      "نسبة التشابه = طول ضلع في المضلع الأول ÷ طول الضلع المناظر له في المضلع الثاني.",
      "التطابق حالة خاصة من التشابه، ونسبة التشابه فيها = 1.",
      "حالات تشابه مثلثين: (AA) تساوي زاويتين متناظرتين، (SSS) تناسب الأضلاع الثلاثة، (SAS) تناسب ضلعين مع تساوي الزاوية المحصورة بينهما.",
      "نسبة محيطي مضلعين متشابهين = نسبة التشابه.",
      "نسبة مساحتي شكلين متشابهين = مربع نسبة التشابه.",
      "التمدد تحويل هندسي له مركز ومعامل k؛ الصورة تشبه الأصل، وتتضاعف الأطوال في |k| وتبقى قياسات الزوايا كما هي. إذا كان |k| > 1 فهو تكبير، وإذا كان 0 < |k| < 1 فهو تصغير.",
    ],
  },
  {
    title: "حساب المثلثات والإحصاء",
    unit: "الوحدة الثالثة والرابعة",
    icon: CircleDot,
    intro: "أهم قواعد النسب المثلثية للزاوية الحادة والزوايا الخاصة، ومقاييس التشتت في الإحصاء.",
    points: [
      "في المثلث القائم ولزاوية حادة θ: جا θ = الضلع المقابل ÷ الوتر، وجتا θ = الضلع المجاور ÷ الوتر، وظا θ = الضلع المقابل ÷ الضلع المجاور.",
      "العلاقة بين النسب المثلثية: ظا θ = جا θ ÷ جتا θ، مع جتا θ ≠ 0.",
      "استخدم sin وcos وtan في الآلة الحاسبة لإيجاد النسبة لزاوية معلومة، واستخدم الدوال العكسية لإيجاد قياس الزاوية من نسبة معلومة، مع ضبط الآلة على DEG.",
      "قيم الزوايا الخاصة: 30°: جا = 1/2، جتا = √3/2، ظا = √3/3؛ 45°: جا = جتا = √2/2، ظا = 1؛ 60°: جا = √3/2، جتا = 1/2، ظا = √3.",
      "مقاييس التشتت بتوضح مدى تقارب أو تباعد البيانات، وتكمل مقاييس النزعة المركزية: الوسط الحسابي والوسيط والمنوال.",
      "المدى (R) = أكبر قيمة − أصغر قيمة. وهو أبسط مقاييس التشتت، لكنه يعتمد على القيمتين الطرفيتين ويتأثر بالقيم المتطرفة.",
      "المدى الربيعي (IQR) = الربيع الأعلى Q₃ − الربيع الأدنى Q₁؛ وهو يقيس انتشار النصف الأوسط من البيانات، ويقل تأثره بالقيم المتطرفة مقارنة بالمدى.",
      "الانحراف المعياري للقيم المفردة: σ = √[Σ(x − x̄)² ÷ n]، وللتوزيع التكراري: σ = √[Σf(x − x̄)² ÷ Σf]. وفي الفئات نستخدم مركز الفئة xₘ = (الحد الأدنى + الحد الأعلى) ÷ 2.",
    ],
  },
];

function ImportantPointsPage() {
  const [content, setContent] = useState<ImportantPointSection[]>(sections);
  const [token, setToken] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const getContent = useServerFn(getImportantPointsContent);
  const saveContent = useServerFn(teacherSaveImportantPoints);
  const { data: savedContent } = useQuery({
    queryKey: ["important-points-content"],
    queryFn: () => getContent(),
    staleTime: 30_000,
  });

  useEffect(() => {
    if (savedContent?.length) {
      setContent(
        savedContent.map((section, index) => {
          if (index === savedContent.length - 1 && sections.length === savedContent.length) {
            return { ...sections[sections.length - 1]! };
          }
          return {
            ...section,
            icon:
              sections.find((item) => item.title === section.title)?.icon ??
              sections[index]?.icon ??
              BookOpen,
          };
        }),
      );
    }
  }, [savedContent]);

  async function persist(next: ImportantPointSection[]): Promise<boolean> {
    if (!token) return false;
    setBusy(true);
    try {
      const clean = next.map(({ icon, ...section }) => section);
      await saveContent({ data: { token, content: clean } });
      setContent(next);
      toast.success("تم حفظ التعديل ونشره لكل الطلاب");
      return true;
    } catch (error) {
      console.error("[ImportantPoints] Save failed:", error);
      const message = error instanceof Error ? error.message : "";
      if (/unauthorized|forbidden|401|403/i.test(message)) {
        setToken(null);
        toast.error("انتهت صلاحية إشراف المدرس. سجّل الدخول مرة أخرى.");
      } else {
        toast.error(message ? `تعذّر الحفظ: ${message}` : "تعذّر حفظ التعديل. حاول مرة أخرى.");
      }
      return false;
    } finally {
      setBusy(false);
    }
  }

  function changePoint(
    sectionIndex: number,
    groupIndex: number,
    pointIndex: number,
    value: string,
    remove = false,
  ) {
    const next = content.map((section, index) => {
      if (index !== sectionIndex) return section;
      if (section.groups) {
        const groups = section.groups.map((group, gi) =>
          gi !== groupIndex
            ? group
            : {
                ...group,
                points: remove
                  ? group.points.filter((_, pi) => pi !== pointIndex)
                  : group.points.map((point, pi) => (pi === pointIndex ? value : point)),
              },
        );
        return { ...section, groups };
      }
      const points = section.points ?? [];
      return {
        ...section,
        points: remove
          ? points.filter((_, pi) => pi !== pointIndex)
          : points.map((point, pi) => (pi === pointIndex ? value : point)),
      };
    });
    return next;
  }

  let number = 0;
  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-5xl px-4 py-8 text-start sm:px-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wide text-primary">
              MATH EMPIRE · QUICK REVISION
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
              أهم 50 نقطة في المنهج
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              مراجعة منظمة لأهم القواعد والمعلومات في رياضيات الصف الثالث الإعدادي.
            </p>
          </div>
          {token ? (
            <button
              onClick={() => {
                setToken(null);
                setEditing(null);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-primary/40 px-3 py-2 text-xs font-semibold text-primary"
            >
              <ShieldCheck className="h-4 w-4" /> خروج من وضع المدرس
            </button>
          ) : (
            <button
              onClick={() => setLoginOpen((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <ShieldCheck className="h-4 w-4" /> إشراف المدرس
            </button>
          )}
        </div>
        {!token && loginOpen && (
          <div className="mb-5">
            <TeacherLogin
              onOk={(value) => {
                setToken(value);
                setLoginOpen(false);
                toast.success("تم تفعيل وضع إشراف المدرس");
              }}
            />
          </div>
        )}
        {token && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-primary">
            <ShieldCheck className="h-4 w-4 shrink-0" /> وضع إشراف المدرس مفعّل. يمكنك تعديل أي نقطة
            أو حذفها، وسيتم نشر التغييرات للجميع بعد الحفظ.
          </div>
        )}
        <section className="rounded-2xl border border-border bg-card/70 p-4 text-sm leading-7 text-muted-foreground">
          <p className="font-semibold text-foreground">ملاحظة عن المصدر والمنهج</p>
          <p className="mt-1">
            المراجعة مبنية على كتاب الطالب للترم الأول 2026/2027: الوحدة الأولى (الأعداد والعمليات
            عليها)، الوحدة الثانية (الجبر)، الوحدة الثالثة (الهندسة وتشمل النسب المثلثية)، والوحدة
            الرابعة (الإحصاء ومقاييس التشتت).
          </p>
          <p className="mt-1">
            قسم حساب المثلثات يراجع النسب المثلثية للزاوية الحادة والزوايا الخاصة، وقسم الإحصاء
            يراجع المدى والمدى الربيعي والانحراف المعياري.
          </p>
          <p className="mt-1">
            الرموز: ℝ = مجموعة الأعداد الحقيقية (ح)، f(x) = الدالة، Δ = المميز.
          </p>
        </section>
        <div className="mt-7 space-y-6">
          {content.map((section, sectionIndex) => {
            const Icon = section.icon ?? BookOpen;
            const groups = section.groups ?? [{ title: "", points: section.points ?? [] }];
            return (
              <section
                key={section.title}
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
              >
                <div className="flex items-center gap-3 border-b border-border bg-secondary/35 px-4 py-4 sm:px-5">
                  <div className="rounded-xl bg-primary/12 p-2.5 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-primary">{section.unit}</p>
                    <h2 className="font-display text-lg font-bold sm:text-xl">{section.title}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">{section.intro}</p>
                  </div>
                </div>
                <div className="space-y-5 p-3 sm:p-5">
                  {groups.map((group, groupIndex) => (
                    <div key={group.title || section.title}>
                      {group.title && (
                        <h3 className="mb-3 border-r-2 border-primary pr-3 text-sm font-bold text-foreground">
                          {group.title}
                        </h3>
                      )}
                      <div className="grid gap-2 sm:grid-cols-2">
                        {group.points.map((point: string, pointIndex: number) => {
                          number += 1;
                          const key = sectionIndex + ":" + groupIndex + ":" + pointIndex;
                          const isEditing = editing === key;
                          return (
                            <article
                              key={key}
                              className="flex items-start gap-3 rounded-xl border border-border/80 bg-background/65 p-3"
                            >
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold tabular-nums text-primary">
                                {number}
                              </span>
                              <div className="min-w-0 flex-1">
                                {isEditing ? (
                                  <textarea
                                    value={draft}
                                    onChange={(e) => setDraft(e.target.value)}
                                    rows={3}
                                    className="w-full resize-y rounded-lg border border-primary/40 bg-background p-2 text-sm leading-7 outline-none focus:border-primary"
                                  />
                                ) : (
                                  <p className="text-sm leading-7 text-foreground">{point}</p>
                                )}
                                {token && (
                                  <div className="mt-2 flex flex-wrap gap-2">
                                    {isEditing ? (
                                      <>
                                        <button
                                          disabled={busy || !draft.trim()}
                                          onClick={() => {
                                            const next = changePoint(
                                              sectionIndex,
                                              groupIndex,
                                              pointIndex,
                                              draft.trim(),
                                            );
                                            void persist(next).then((saved) => {
                                              if (saved) setEditing(null);
                                            });
                                          }}
                                          className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                                        >
                                          <Save className="h-3.5 w-3.5" /> حفظ
                                        </button>
                                        <button
                                          onClick={() => setEditing(null)}
                                          className="rounded-md border border-border px-3 py-1.5 text-xs"
                                        >
                                          إلغاء
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <button
                                          onClick={() => {
                                            setEditing(key);
                                            setDraft(point);
                                          }}
                                          className="inline-flex items-center gap-1 rounded-md border border-primary/30 px-2.5 py-1.5 text-xs text-primary"
                                        >
                                          <Pencil className="h-3.5 w-3.5" /> تعديل
                                        </button>
                                        <button
                                          disabled={busy}
                                          onClick={() => {
                                            if (
                                              window.confirm(
                                                "هل تريد حذف هذه النقطة نهائيًا من الصفحة عند جميع الطلاب؟",
                                              )
                                            )
                                              void persist(
                                                changePoint(
                                                  sectionIndex,
                                                  groupIndex,
                                                  pointIndex,
                                                  "",
                                                  true,
                                                ),
                                              );
                                          }}
                                          className="inline-flex items-center gap-1 rounded-md border border-destructive/30 px-2.5 py-1.5 text-xs text-destructive disabled:opacity-50"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" /> حذف
                                        </button>
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
        <p className="mt-6 text-center text-xs leading-6 text-muted-foreground">
          استخدم النقاط دي للمراجعة السريعة، وارجع لشرح الدرس وكتاب المدرسة عند الحاجة.
        </p>
      </main>
    </div>
  );
}
