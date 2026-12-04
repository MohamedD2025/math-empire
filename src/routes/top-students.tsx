import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  type LucideIcon,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  HeartPulse,
  School,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  Trophy,
  Pencil,
  Save,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
import { TeacherLogin } from "@/components/TeacherCodeForm";
import { getTopStudentsContent, teacherSaveTopStudentsContent } from "@/lib/top-students.functions";

export const Route = createFileRoute("/top-students")({
  head: () => ({
    meta: [
      { title: "ازاي تبقى من الأوائل | Math Empire" },
      {
        name: "description",
        content: "100 نصيحة عملية تساعدك تنظم وقتك وتذاكر بذكاء وتستعد للامتحانات.",
      },
    ],
  }),
  component: TopStudentsPage,
});

type StudentTipSection = {
  title: string;
  range: string;
  intro: string;
  icon: LucideIcon;
  tips: string[];
};

const defaultSections: StudentTipSection[] = [
  {
    title: "العقلية والأهداف",
    range: "1–10",
    intro: "ابدأ بعقلية سليمة وهدف واضح؛ التفوق بيتبني خطوة بخطوة.",
    icon: Target,
    tips: [
      "حدد هدفك بوضوح: «عايز أجيب مجموع كذا» أحسن من «عايز أتفوق».",
      "اكتب هدفك وعلقه قدام مكان مذاكرتك.",
      "قسّم الهدف الكبير لأهداف صغيرة: أسبوعية وشهرية.",
      "صدّق إن الذكاء بيتبني بالتدريب، مش موهبة بتتولد معاك.",
      "قارن نفسك بنفسك إمبارح، مش بزميلك.",
      "اعتبر الغلط فرصة تتعلم منها، مش فشل.",
      "اعرف «ليه» عايز تتفوق، لأن السبب القوي بيشيلك وقت التعب.",
      "ابعد عن جملة «مش هعرف أفهم المادة دي»، وبدلها بـ «لسه ماعرفتش أفهمها».",
      "افتكر إن الاستمرارية أهم من الحماس المؤقت.",
      "احتفل بالإنجازات الصغيرة عشان تفضل متحمس.",
    ],
  },
  {
    title: "تنظيم الوقت",
    range: "11–25",
    intro: "نظّم يومك بمرونة ووازن بين المذاكرة والراحة.",
    icon: CalendarDays,
    tips: [
      "اعمل جدول يومي ثابت للمذاكرة.",
      "ذاكر في نفس الوقت كل يوم عشان مخك يتعود.",
      "استخدم أسلوب بومودورو: 25 دقيقة تركيز و5 راحة.",
      "ابدأ بالمادة الأصعب وإنت لسه نشيط.",
      "اكتب قائمة مهام كل يوم قبل ما تنام.",
      "حدد أهم 3 حاجات لازم تخلصها النهارده.",
      "ماتأجلش شغل النهارده لبكرة.",
      "استغل الوقت الضايع زي المواصلات في مراجعة سريعة.",
      "خصص وقت للترفيه عشان ماتحسش بالزهق.",
      "استخدم تقويم أو تطبيق تنظيم لمواعيد الامتحانات والتسليمات.",
      "ماتذاكرش ساعات طويلة من غير راحة.",
      "اعمل جدول أسبوعي بيغطي كل المواد.",
      "وزّع وقتك حسب صعوبة المادة، مش بالتساوي.",
      "سيب وقت للطوارئ في جدولك.",
      "راجع جدولك آخر كل أسبوع وعدّل اللي مش ماشي.",
    ],
  },
  {
    title: "جوه الفصل",
    range: "26–40",
    intro: "الحصة نفسها فرصة كبيرة للفهم وتوفير وقت المذاكرة في البيت.",
    icon: School,
    tips: [
      "روح المدرسة كل يوم، الغياب بيضيع حاجات كتير.",
      "اوصل بدري عشان تبدأ يومك هادي.",
      "اقعد في الصفوف الأمامية عشان تقلل التشتت.",
      "ركز مع المدرس من أول دقيقة.",
      "اكتب ملاحظات بأسلوبك، مش نسخ حرفي.",
      "اسأل لما ماتفهمش، السؤال مش عيب.",
      "شارك في النقاش والإجابات.",
      "سجل الكلمات اللي المدرس بيشدد عليها، غالبًا هتيجي في الامتحان.",
      "ماتتكلمش مع زمايلك وقت الشرح.",
      "اقفل الموبايل أو سيبه في الشنطة طول الحصة.",
      "لخص الدرس في سطرين آخر الحصة.",
      "خد بالك من تلميحات المدرس عن الامتحان.",
      "احترم مدرسينك، العلاقة الكويسة بتخليهم يهتموا بيك أكتر.",
      "لو فاتتك حصة، خد الملاحظات من زميل مجتهد في نفس اليوم.",
      "اسأل المدرس بعد الحصة لو لسه في حاجة مش واضحة.",
    ],
  },
  {
    title: "أساليب المذاكرة",
    range: "41–60",
    intro: "اختار طرق مذاكرة تخليك تسترجع المعلومة وتستخدمها، مش تقراها وبس.",
    icon: BookOpen,
    tips: [
      "افهم الأول وبعدين احفظ، الفهم بيخلي الحفظ أسهل.",
      "اشرح الدرس لنفسك بصوت عالي كأنك مدرس.",
      "استخدم الاسترجاع النشط: اقفل الكتاب وحاول تفتكر اللي ذاكرته.",
      "اعمل فلاش كاردز للمصطلحات والقوانين.",
      "استخدم التكرار المتباعد: راجع بعد يوم، وبعد 3 أيام، وبعد أسبوع.",
      "اعمل خرائط ذهنية للمواد اللي فيها معلومات كتير.",
      "لخص كل فصل في صفحة واحدة.",
      "اربط المعلومة الجديدة بحاجة تعرفها بالفعل.",
      "استخدم الأمثلة والقصص عشان تفتكر.",
      "حل مسائل كتير في الرياضيات والعلوم، الفهم بييجي بالتمرين.",
      "حاول تحل المسألة بنفسك قبل ما تبص على الحل.",
      "لو غلطت في مسألة، افهم ليه غلطت.",
      "اكتب القوانين في ورقة وراجعها كل يوم.",
      "استخدم ألوان مختلفة للعناوين والتعريفات.",
      "ذاكر بصوت عالي لو بتتعلم بالسمع.",
      "اعمل رسومات وخرائط لو بتتعلم بالنظر.",
      "علّم صاحبك، التعليم أحسن طريقة للفهم.",
      "حل أسئلة سنين سابقة بانتظام.",
      "اربط المواد ببعضها لما تلاقي علاقة بينها.",
      "ماتحفظش من غير فهم، هتنساه بسرعة.",
    ],
  },
  {
    title: "الواجبات والمراجعة",
    range: "61–70",
    intro: "المراجعة المنتظمة وتصحيح الأخطاء بيمنعوا تراكم الدروس.",
    icon: ClipboardCheck,
    tips: [
      "اعمل واجبك كل يوم بنفسك، حتى لو بسيط.",
      "ماتنسخش من حد، إنت اللي بتخسر.",
      "ابدأ الواجب بدري ماتستناش آخر لحظة.",
      "راجع الواجب بعد ما تخلصه قبل ما تسلمه.",
      "اطلب تصحيح من مدرسك على اللي غلطت فيه.",
      "راجع كل درس في نفس اليوم، حتى 10 دقايق بتفرق.",
      "اعمل مراجعة أسبوعية شاملة.",
      "احتفظ بكراسة للأخطاء المتكررة وراجعها.",
      "ابدأ المراجعة النهائية قبل الامتحان بوقت كافي، مش قبلها بليلة.",
      "رتب كراساتك وكتبك عشان ماتضيعش وقت في البحث.",
    ],
  },
  {
    title: "الامتحانات",
    range: "71–85",
    intro: "التدريب المسبق وإدارة الوقت بيساعدوك تظهر مستواك الحقيقي في الامتحان.",
    icon: GraduationCap,
    tips: [
      "اعرف جدول الامتحانات من بدري ووزع المراجعة عليه.",
      "حل نماذج امتحانات بنفس وقت الامتحان الحقيقي.",
      "نام كويس ليلة الامتحان، السهر بيضيع التركيز.",
      "افطر قبل الامتحان.",
      "جهز أدواتك من الليلة اللي قبلها.",
      "اوصل بدري عشان تهدى.",
      "اقرا ورقة الأسئلة كلها قبل ما تبدأ.",
      "ابدأ بالأسئلة اللي إنت متأكد منها عشان تاخد ثقة.",
      "قسّم وقتك على الأسئلة حسب درجاتها.",
      "ماتتوقفش كتير عند سؤال واحد، عدي وارجعله بعدين.",
      "اكتب الخطوات في المسائل، حتى لو الناتج غلط ممكن تاخد درجات.",
      "نظّم خطك وإجابتك، الحاجة المرتبة بتاخد انطباع أحسن.",
      "سيب 5-10 دقايق في الآخر للمراجعة.",
      "ماتسلمش الورقة بدري، استغل الوقت كله.",
      "بعد الامتحان ماتفضلش تقارن إجاباتك بزمايلك، ركز في الامتحان الجاي.",
    ],
  },
  {
    title: "الصحة والطاقة",
    range: "86–93",
    intro: "اهتم بنومك وراحتك وصحتك؛ دول جزء من خطة المذاكرة.",
    icon: HeartPulse,
    tips: [
      "نام 7-9 ساعات كل ليلة، النوم بيثبت المعلومات في المخ.",
      "كل أكل صحي وماتتجاهلش الفطار.",
      "اشرب مياه كفاية طول اليوم.",
      "اتحرك ومارس رياضة ولو مشي 20 دقيقة.",
      "قلل الشاي والقهوة والمشروبات الغازية وقت المذاكرة.",
      "خد فترات راحة حقيقية، مش على السوشيال ميديا.",
      "لو حسيت بضغط أو قلق، اتكلم مع حد قريب منك أو مدرس تثق فيه.",
      "استخدم التنفس العميق قبل الامتحانات عشان تهدى.",
    ],
  },
  {
    title: "البيئة والعلاقات والتطوير",
    range: "94–100",
    intro: "بيئة مناسبة وعلاقات مشجعة ومصادر مفيدة بتدعم رحلتك.",
    icon: Users,
    tips: [
      "اختار مكان مذاكرة هادي ومضاء كويس ومرتب.",
      "ابعد الموبايل أثناء المذاكرة أو استخدم وضع التركيز.",
      "صاحب زمايل مجتهدين، البيئة بتأثر فيك أكتر ما تتخيل.",
      "اعمل مجموعة مذاكرة صغيرة (2-4 أشخاص) تتناقشوا فيها بجدية.",
      "اقرا كتب وقصص وأي حاجة خارج المنهج، القراءة بتقوي لغتك وفهمك.",
      "استفد من المصادر الإضافية زي الفيديوهات الشرح ومواقع التمارين، بس ماتسيبش كتاب المدرسة.",
      "افتكر إن التفوق رحلة طويلة، الالتزام اليومي البسيط بيغلب الحماس الكبير اللي بيخلص بسرعة.",
    ],
  },
];

const iconByTitle: Record<string, LucideIcon> = {
  "العقلية والأهداف": Target,
  "تنظيم الوقت": CalendarDays,
  "جوه الفصل": School,
  "أساليب المذاكرة": BookOpen,
  "الواجبات والمراجعة": ClipboardCheck,
  الامتحانات: GraduationCap,
  "الصحة والطاقة": HeartPulse,
  "البيئة والعلاقات والتطوير": Users,
};

function TopStudentsPage() {
  const [content, setContent] = useState<StudentTipSection[]>(defaultSections);
  const [token, setToken] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const getContent = useServerFn(getTopStudentsContent);
  const saveContent = useServerFn(teacherSaveTopStudentsContent);
  const { data: savedContent } = useQuery({
    queryKey: ["top-students-content"],
    queryFn: () => getContent(),
    staleTime: 30_000,
  });

  useEffect(() => {
    if (savedContent?.length) {
      setContent(
        savedContent.map((section) => ({
          ...section,
          intro: section.intro ?? "",
          icon: iconByTitle[section.title] ?? Sparkles,
        })),
      );
    }
  }, [savedContent]);

  async function persist(next: StudentTipSection[]) {
    if (!token) return false;
    setBusy(true);
    try {
      const clean = next.map(({ icon, ...section }) => section);
      await saveContent({ data: { token, content: clean } });
      setContent(next);
      toast.success("تم حفظ التعديل ونشره لكل الطلاب");
      return true;
    } catch (error) {
      console.error("[TopStudents] Save failed:", error);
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

  function changeTip(sectionIndex: number, tipIndex: number, value: string, remove = false) {
    return content.map((section, index) =>
      index !== sectionIndex
        ? section
        : {
            ...section,
            tips: remove
              ? section.tips.filter((_, i) => i !== tipIndex)
              : section.tips.map((tip, i) => (i === tipIndex ? value : tip)),
          },
    );
  }

  let number = 0;
  const totalTips = content.reduce((sum, section) => sum + section.tips.length, 0);

  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-5xl px-4 py-8 text-start sm:px-5">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wide text-primary">
              MATH EMPIRE · STUDY SMART
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
              ازاي تبقى من الأوائل
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground">
              دليل عملي يجمع نصائح تساعدك تبني عادات مذاكرة قوية، وتنظم وقتك، وتدخل امتحاناتك بثقة.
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
            <ShieldCheck className="h-4 w-4 shrink-0" /> وضع إشراف المدرس مفعّل. يمكنك تعديل أي
            نصيحة أو حذفها، وسيتم نشر التغييرات للجميع بعد الحفظ.
          </div>
        )}

        <div className="mb-7 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-primary">
              <Sparkles className="h-4 w-4" />
              <span className="text-xs font-semibold">دليل شامل</span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums">100</p>
            <p className="text-xs text-muted-foreground">نصيحة للتفوق</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-primary">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-xs font-semibold">محاور منظمة</span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums">8</p>
            <p className="text-xs text-muted-foreground">جوانب من حياتك الدراسية</p>
          </div>
          <div className="col-span-2 rounded-2xl border border-border bg-card p-4 sm:col-span-1">
            <div className="flex items-center gap-2 text-primary">
              <Trophy className="h-4 w-4" />
              <span className="text-xs font-semibold">المحتوى الحالي</span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums">{totalTips}</p>
            <p className="text-xs text-muted-foreground">نصيحة معروضة حاليًا</p>
          </div>
        </div>

        <div className="space-y-5">
          {content.map((section, sectionIndex) => {
            const Icon = section.icon ?? Sparkles;
            return (
              <section
                key={section.title}
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
              >
                <div className="flex items-center gap-3 border-b border-border bg-secondary/35 px-4 py-4 sm:px-5">
                  <div className="rounded-xl bg-primary/12 p-2.5 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-primary">
                      النصائح {section.range}
                    </p>
                    <h2 className="font-display text-lg font-bold sm:text-xl">{section.title}</h2>
                    <p className="mt-1 text-xs leading-6 text-muted-foreground">{section.intro}</p>
                  </div>
                </div>
                <div className="grid gap-2 p-3 sm:grid-cols-2 sm:p-5">
                  {section.tips.map((tip: string, tipIndex: number) => {
                    number += 1;
                    const key = sectionIndex + ":" + tipIndex;
                    const isEditing = editing === key;
                    return (
                      <article
                        key={key}
                        className="flex items-start gap-3 rounded-xl border border-border/80 bg-background/65 p-3"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold tabular-nums text-primary">
                          {String(number).padStart(2, "0")}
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
                            <p className="text-sm leading-7 text-foreground">{tip}</p>
                          )}
                          {token && (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {isEditing ? (
                                <>
                                  <button
                                    disabled={busy || !draft.trim()}
                                    onClick={async () => {
                                      const ok = await persist(
                                        changeTip(sectionIndex, tipIndex, draft.trim()),
                                      );
                                      if (ok) setEditing(null);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                                  >
                                    <Save className="h-3.5 w-3.5" /> حفظ
                                  </button>
                                  <button
                                    disabled={busy}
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
                                      setDraft(tip);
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
                                          "هل تريد حذف هذه النصيحة من الصفحة عند جميع الطلاب؟",
                                        )
                                      )
                                        void persist(changeTip(sectionIndex, tipIndex, "", true));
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
              </section>
            );
          })}
        </div>

        <div className="mt-6 rounded-2xl border border-primary/15 bg-primary/5 p-4 text-center">
          <p className="text-sm font-semibold text-foreground">افتكر: التفوق مش سباق يوم واحد.</p>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            اختار نصيحة أو اتنين وابدأ تطبقهم، ومع الاستمرار هتلاحظ الفرق.
          </p>
        </div>
      </main>
    </div>
  );
}
