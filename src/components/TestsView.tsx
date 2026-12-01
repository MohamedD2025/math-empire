import { lazy, Suspense, useRef, useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { startAttempt, submitAnswer } from "@/lib/points.functions";
import { EASY_BANK, MEDIUM_BANK, HARD_BANK, type BankQuestion } from "@/lib/test-bank";
import { maxStreak } from "@/lib/achievements";
import { fmt, QuestionText, type TestQuestion } from "@/components/QuestionText";

const QuestionDiagrams = lazy(() =>
  import("@/components/QuestionDiagrams").then((module) => ({ default: module.QuestionDiagrams })),
);
const CertificateButton = lazy(() =>
  import("@/components/CertificateButton").then((module) => ({
    default: module.CertificateButton,
  })),
);
const JustEarned = lazy(() =>
  import("@/components/MyCertificates").then((module) => ({ default: module.JustEarned })),
);

export const UNIT_LABEL = "الوحدة الأولى";
const UNITS = [
  { id: 1, label: "الوحدة الأولى: الأعداد والعمليات عليها" },
  { id: 2, label: "الوحدة الثانية: الجبر" },
  { id: 3, label: "الوحدة الثالثة: الهندسة" },
  { id: 4, label: "الوحدة الرابعة: الإحصاء" },
];
const BANK_BY_LEVEL: Record<"easy" | "medium" | "hard", BankQuestion[]> = {
  easy: EASY_BANK,
  medium: MEDIUM_BANK,
  hard: HARD_BANK,
};
/** Questions belong to a unit by their lesson number prefix (e.g. "2-3 ..." → unit 2). */
let EXTRA: (BankQuestion & { unit: number; level: string })[] = [];
const unitBank = (unit: number, l: "easy" | "medium" | "hard") => [
  ...BANK_BY_LEVEL[l].filter((q) => q.lesson.startsWith(`${unit}-`)),
  ...EXTRA.filter((q) => q.unit === unit && q.level === l),
];
const TEST_SIZE = 10;

type Level = "easy" | "medium" | "hard";
type QuizQuestion = TestQuestion & { modyUsed?: boolean };
const LEVELS: { id: Level; label: string; title: string }[] = [
  { id: "easy", label: "سهل", title: "المستوى السهل" },
  { id: "medium", label: "متوسط", title: "المستوى المتوسط" },
  { id: "hard", label: "صعب", title: "المستوى الصعب" },
];
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function buildTest(bank: BankQuestion[]): TestQuestion[] {
  return shuffle(bank)
    .slice(0, TEST_SIZE)
    .map((q) => {
      const order = shuffle([0, 1, 2, 3]);
      return {
        id: q.id,
        text: q.text,
        diagrams: q.diagrams ?? [],
        options: order.map((o) => q.options[o] ?? ""),
        answer: order.indexOf(q.answer),
      };
    });
}

const LETTERS = ["أ", "ب", "ج", "د"];
const BAD_JOKES = [
  "مرة قلم رصاص دخل امتحان، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة قلم رصاص دخل امتحان، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة قلم رصاص دخل امتحان، بص للورقة وقال: إنتِ بدأتي.",
  "مرة قلم رصاص دخل امتحان، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة قلم رصاص دخل امتحان، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة قلم رصاص دخل امتحان، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة قلم رصاص دخل امتحان، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة قلم رصاص دخل امتحان، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة قلم رصاص دخل امتحان، طلب من السؤال يشرح نفسه الأول.",
  "مرة قلم رصاص دخل امتحان، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة ساعة راحت مقابلة، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة ساعة راحت مقابلة، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة ساعة راحت مقابلة، بص للورقة وقال: إنتِ بدأتي.",
  "مرة ساعة راحت مقابلة، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة ساعة راحت مقابلة، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة ساعة راحت مقابلة، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة ساعة راحت مقابلة، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة ساعة راحت مقابلة، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة ساعة راحت مقابلة، طلب من السؤال يشرح نفسه الأول.",
  "مرة ساعة راحت مقابلة، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة مروحة راحت المدرسة، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة مروحة راحت المدرسة، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة مروحة راحت المدرسة، بص للورقة وقال: إنتِ بدأتي.",
  "مرة مروحة راحت المدرسة، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة مروحة راحت المدرسة، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة مروحة راحت المدرسة، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة مروحة راحت المدرسة، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة مروحة راحت المدرسة، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة مروحة راحت المدرسة، طلب من السؤال يشرح نفسه الأول.",
  "مرة مروحة راحت المدرسة، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة كتاب دخل مسابقة، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة كتاب دخل مسابقة، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة كتاب دخل مسابقة، بص للورقة وقال: إنتِ بدأتي.",
  "مرة كتاب دخل مسابقة، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة كتاب دخل مسابقة، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة كتاب دخل مسابقة، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة كتاب دخل مسابقة، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة كتاب دخل مسابقة، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة كتاب دخل مسابقة، طلب من السؤال يشرح نفسه الأول.",
  "مرة كتاب دخل مسابقة، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة كراسة راحت للدكتور، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة كراسة راحت للدكتور، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة كراسة راحت للدكتور، بص للورقة وقال: إنتِ بدأتي.",
  "مرة كراسة راحت للدكتور، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة كراسة راحت للدكتور، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة كراسة راحت للدكتور، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة كراسة راحت للدكتور، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة كراسة راحت للدكتور، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة كراسة راحت للدكتور، طلب من السؤال يشرح نفسه الأول.",
  "مرة كراسة راحت للدكتور، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة كمبيوتر راح الجيم، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة كمبيوتر راح الجيم، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة كمبيوتر راح الجيم، بص للورقة وقال: إنتِ بدأتي.",
  "مرة كمبيوتر راح الجيم، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة كمبيوتر راح الجيم، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة كمبيوتر راح الجيم، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة كمبيوتر راح الجيم، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة كمبيوتر راح الجيم، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة كمبيوتر راح الجيم، طلب من السؤال يشرح نفسه الأول.",
  "مرة كمبيوتر راح الجيم، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة لمبة دخلت اجتماع، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة لمبة دخلت اجتماع، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة لمبة دخلت اجتماع، بص للورقة وقال: إنتِ بدأتي.",
  "مرة لمبة دخلت اجتماع، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة لمبة دخلت اجتماع، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة لمبة دخلت اجتماع، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة لمبة دخلت اجتماع، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة لمبة دخلت اجتماع، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة لمبة دخلت اجتماع، طلب من السؤال يشرح نفسه الأول.",
  "مرة لمبة دخلت اجتماع، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة جزمة راحت رحلة، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة جزمة راحت رحلة، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة جزمة راحت رحلة، بص للورقة وقال: إنتِ بدأتي.",
  "مرة جزمة راحت رحلة، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة جزمة راحت رحلة، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة جزمة راحت رحلة، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة جزمة راحت رحلة، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة جزمة راحت رحلة، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة جزمة راحت رحلة، طلب من السؤال يشرح نفسه الأول.",
  "مرة جزمة راحت رحلة، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة مخدة راحت مكتبة، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة مخدة راحت مكتبة، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة مخدة راحت مكتبة، بص للورقة وقال: إنتِ بدأتي.",
  "مرة مخدة راحت مكتبة، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة مخدة راحت مكتبة، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة مخدة راحت مكتبة، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة مخدة راحت مكتبة، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة مخدة راحت مكتبة، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة مخدة راحت مكتبة، طلب من السؤال يشرح نفسه الأول.",
  "مرة مخدة راحت مكتبة، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة بطارية راحت حفلة، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة بطارية راحت حفلة، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة بطارية راحت حفلة، بص للورقة وقال: إنتِ بدأتي.",
  "مرة بطارية راحت حفلة، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة بطارية راحت حفلة، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة بطارية راحت حفلة، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة بطارية راحت حفلة، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة بطارية راحت حفلة، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة بطارية راحت حفلة، طلب من السؤال يشرح نفسه الأول.",
  "مرة بطارية راحت حفلة، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة مسطرة ركبت تاكسي، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة مسطرة ركبت تاكسي، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة مسطرة ركبت تاكسي، بص للورقة وقال: إنتِ بدأتي.",
  "مرة مسطرة ركبت تاكسي، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة مسطرة ركبت تاكسي، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة مسطرة ركبت تاكسي، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة مسطرة ركبت تاكسي، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة مسطرة ركبت تاكسي، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة مسطرة ركبت تاكسي، طلب من السؤال يشرح نفسه الأول.",
  "مرة مسطرة ركبت تاكسي، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة كوباية شاي راحت السينما، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة كوباية شاي راحت السينما، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة كوباية شاي راحت السينما، بص للورقة وقال: إنتِ بدأتي.",
  "مرة كوباية شاي راحت السينما، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة كوباية شاي راحت السينما، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة كوباية شاي راحت السينما، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة كوباية شاي راحت السينما، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة كوباية شاي راحت السينما، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة كوباية شاي راحت السينما، طلب من السؤال يشرح نفسه الأول.",
  "مرة كوباية شاي راحت السينما، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة نملة راحت النادي، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة نملة راحت النادي، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة نملة راحت النادي، بص للورقة وقال: إنتِ بدأتي.",
  "مرة نملة راحت النادي، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة نملة راحت النادي، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة نملة راحت النادي، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة نملة راحت النادي، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة نملة راحت النادي، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة نملة راحت النادي، طلب من السؤال يشرح نفسه الأول.",
  "مرة نملة راحت النادي، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة سمكة راحت السوق، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة سمكة راحت السوق، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة سمكة راحت السوق، بص للورقة وقال: إنتِ بدأتي.",
  "مرة سمكة راحت السوق، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة سمكة راحت السوق، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة سمكة راحت السوق، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة سمكة راحت السوق، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة سمكة راحت السوق، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة سمكة راحت السوق، طلب من السؤال يشرح نفسه الأول.",
  "مرة سمكة راحت السوق، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة باب راح الشغل، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة باب راح الشغل، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة باب راح الشغل، بص للورقة وقال: إنتِ بدأتي.",
  "مرة باب راح الشغل، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة باب راح الشغل، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة باب راح الشغل، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة باب راح الشغل، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة باب راح الشغل، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة باب راح الشغل، طلب من السؤال يشرح نفسه الأول.",
  "مرة باب راح الشغل، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة كرسي دخل سباق، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة كرسي دخل سباق، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة كرسي دخل سباق، بص للورقة وقال: إنتِ بدأتي.",
  "مرة كرسي دخل سباق، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة كرسي دخل سباق، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة كرسي دخل سباق، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة كرسي دخل سباق، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة كرسي دخل سباق، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة كرسي دخل سباق، طلب من السؤال يشرح نفسه الأول.",
  "مرة كرسي دخل سباق، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة شاحن راح المستشفى، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة شاحن راح المستشفى، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة شاحن راح المستشفى، بص للورقة وقال: إنتِ بدأتي.",
  "مرة شاحن راح المستشفى، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة شاحن راح المستشفى، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة شاحن راح المستشفى، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة شاحن راح المستشفى، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة شاحن راح المستشفى، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة شاحن راح المستشفى، طلب من السؤال يشرح نفسه الأول.",
  "مرة شاحن راح المستشفى، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة شجرة راحت الامتحان، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة شجرة راحت الامتحان، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة شجرة راحت الامتحان، بص للورقة وقال: إنتِ بدأتي.",
  "مرة شجرة راحت الامتحان، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة شجرة راحت الامتحان، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة شجرة راحت الامتحان، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة شجرة راحت الامتحان، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة شجرة راحت الامتحان، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة شجرة راحت الامتحان، طلب من السؤال يشرح نفسه الأول.",
  "مرة شجرة راحت الامتحان، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة كرة قدم راحت البنك، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة كرة قدم راحت البنك، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة كرة قدم راحت البنك، بص للورقة وقال: إنتِ بدأتي.",
  "مرة كرة قدم راحت البنك، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة كرة قدم راحت البنك، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة كرة قدم راحت البنك، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة كرة قدم راحت البنك، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة كرة قدم راحت البنك، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة كرة قدم راحت البنك، طلب من السؤال يشرح نفسه الأول.",
  "مرة كرة قدم راحت البنك، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب.",
  "مرة آلة حاسبة راحت مطعم، قالوا له: اكتب اسمك، فكتب: جاري التحميل.",
  "مرة آلة حاسبة راحت مطعم، طلب من المراقب وقتًا إضافيًا عشان يفكر في اسمه.",
  "مرة آلة حاسبة راحت مطعم، بص للورقة وقال: إنتِ بدأتي.",
  "مرة آلة حاسبة راحت مطعم، كتب الإجابة في الهامش عشان يسيب مساحة للسؤال.",
  "مرة آلة حاسبة راحت مطعم، سأل الاختيارات: مين فيكم متأكد من نفسه؟",
  "مرة آلة حاسبة راحت مطعم، سلّم الورقة وقال: الإجابات في قلبي.",
  "مرة آلة حاسبة راحت مطعم، لما شاف آخر سؤال قال: إحنا لسه في بداية العلاقة.",
  "مرة آلة حاسبة راحت مطعم، كتب: لا تعليق، واعتبرها مشاركة.",
  "مرة آلة حاسبة راحت مطعم، طلب من السؤال يشرح نفسه الأول.",
  "مرة آلة حاسبة راحت مطعم، خرج مبسوط لأنه افتكر إن الامتحان كان تدريب."
] as const;

export function TestsView() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [unit, setUnit] = useState<number | null>(null);
  const [level, setLevel] = useState<Level | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [badJoke, setBadJoke] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const pendingAwardsRef = useRef<Promise<void>[]>([]);
  const startAttemptFn = useServerFn(startAttempt);
  const submitAnswerFn = useServerFn(submitAnswer);
  const [userId, setUserId] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [, setExtraTick] = useState(0);

  useEffect(() => {
    // Let the first screen paint before loading additional teacher-created questions.
    const timer = window.setTimeout(() => {
      void supabase
        .from("teacher_questions")
        .select("id, unit, level, lesson, text, options, answer, diagrams")
        .then(({ data }) => {
          EXTRA = (data ?? []) as typeof EXTRA;
          setExtraTick((t) => t + 1);
        });
    }, 180);
    return () => window.clearTimeout(timer);
  }, []);
  const storeKey = userId ? `df_active_test_${userId}` : null;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const uid = data.session?.user.id ?? null;
      setUserId(uid);
      if (uid) {
        try {
          const raw = localStorage.getItem(`df_active_test_${uid}`);
          if (raw) {
            const s = JSON.parse(raw);
            if (
              s &&
              s.level &&
              Array.isArray(s.questions) &&
              s.questions.length &&
              typeof s.attemptId === "string"
            ) {
              setUnit(s.unit ?? 1);
              setLevel(s.level);
              setQuestions(s.questions);
              setIndex(s.index ?? 0);
              setChoice(s.choice ?? null);
              setSubmitted(!!s.submitted);
              setAttemptId(s.attemptId ?? null);
              setDone(false);
            } else {
              localStorage.removeItem("df_active_test_" + uid);
            }
          }
        } catch {
          /* Ignore invalid saved progress and start fresh. */
        }
      }
      setRestored(true);
    });
  }, []);

  useEffect(() => {
    if (!restored || !storeKey) return;
    if (level && !done && questions.length) {
      localStorage.setItem(
        storeKey,
        JSON.stringify({ unit, level, questions, index, choice, submitted, attemptId }),
      );
    } else {
      localStorage.removeItem(storeKey);
    }
  }, [restored, storeKey, unit, level, done, questions, index, choice, submitted, attemptId]);

  function exitTest() {
    if (storeKey) localStorage.removeItem(storeKey);
    setLevel(null);
    setQuestions([]);
    setIndex(0);
    setChoice(null);
    setSubmitted(false);
    setBadJoke(null);
    setAttemptId(null);
    setDone(false);
  }

  async function start(l: Level) {
    if (starting) return;
    setStarting(true);
    const qs = buildTest(unitBank(unit ?? 1, l));
    try {
      // Do not show the first question until the server has created the attempt.
      // Otherwise a fast answer can be submitted before attemptId exists and earn no points.
      const r = await startAttemptFn({ data: { level: l, questionIds: qs.map((q) => q.id) } });
      pendingAwardsRef.current = [];
      setBadJoke(null);
      setAttemptId(r.attemptId);
      setLevel(l);
      setDone(false);
      setIndex(0);
      setChoice(null);
      setSubmitted(false);
      setQuestions(qs);
    } catch {
      toast.error("تعذّر بدء الاختبار. حاول مرة أخرى.");
    } finally {
      setStarting(false);
    }
  }

  function submit(picked: number | null = choice) {
    if (picked === null || submitted) return;
    const choice = picked;
    setChoice(choice);
    setQuestions((qs) => qs.map((q, i) => (i === index ? { ...q, selected: choice } : q)));
    setSubmitted(true);
    const cq = questions[index];
    if (!cq || !attemptId) {
      toast.error("تعذّر تسجيل الإجابة. أعد بدء الاختبار.");
      return;
    }
    if (choice !== cq.answer) {
      const wrongCount =
        questions.filter((question) => question.selected !== undefined && question.selected !== question.answer).length + 1;
      setBadJoke(
        wrongCount % 2 === 0
          ? BAD_JOKES[Math.floor(Math.random() * BAD_JOKES.length)]!
          : null,
      );
    } else {
      setBadJoke(null);
    }
    // A question sent to MODY is still answerable, but never earns points.
    if (cq.modyUsed) return;

    const awardTask: Promise<void> = submitAnswerFn({
      data: { attemptId, questionId: cq.id, selected: cq.options[choice]! },
    })
      .then((r) => {
        if (r.correct && r.total !== null) queryClient.setQueryData(["my_points"], r.total);
        void queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      })
      .catch(() => {
        toast.error("تعذّر حفظ النقاط");
      });
    pendingAwardsRef.current.push(awardTask);
  }

  async function next() {
    if (index < questions.length - 1) {
      setBadJoke(null);
      setIndex(index + 1);
      setChoice(null);
      setSubmitted(false);
      return;
    }
    // Wait for every answer request so the final score and points are not left racing in the background.
    await Promise.all(pendingAwardsRef.current);
    pendingAwardsRef.current = [];
    setDone(true);
    const correct = questions.filter((q) => q.selected === q.answer).length;
    const row = {
      difficulty:
        level === "medium"
          ? "المستوى المتوسط"
          : level === "hard"
            ? "المستوى الصعب"
            : "المستوى السهل",
      unit: unitLabel,
      score: correct,
      correct_count: correct,
      incorrect_count: questions.length - correct,
    };
    let { error } = await supabase.from("test_results").insert({ ...row, questions });
    if (error) {
      // Snapshot with diagram images can be too large; retry without the images so the result is never lost.
      const lite = questions.map(({ diagrams, ...q }) => q);
      ({ error } = await supabase.from("test_results").insert({ ...row, questions: lite }));
    }
    if (error) toast.error("تعذّر حفظ النتيجة في السجل");
    else queryClient.invalidateQueries({ queryKey: ["test_results"] });
  }

  const unitLabel = UNITS.find((u) => u.id === unit)?.label ?? UNIT_LABEL;
  const header = (
    <div className="mb-8">
      <h1 className="font-display text-3xl font-semibold">الاختبارات</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        رياضيات الصف الثالث الإعدادي{unit ? ` — ${unitLabel}` : ""}
      </p>
    </div>
  );

  // Unit picker
  if (!unit) {
    return (
      <div dir="rtl" className="text-start">
        {header}
        <p className="mb-4 text-sm text-muted-foreground">اختر الوحدة</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {UNITS.map((u) => (
            <button
              key={u.id}
              onClick={() => setUnit(u.id)}
              className="panel p-6 text-start transition-colors hover:border-primary"
            >
              <p className="text-lg font-semibold text-primary">{u.label}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Level picker
  if (!level) {
    return (
      <div dir="rtl" className="text-start">
        {header}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">اختر المستوى</p>
          <button
            onClick={() => setUnit(null)}
            className="rounded-md border border-primary bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20"
          >
            تغيير الوحدة
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {LEVELS.map((l) =>
            unitBank(unit, l.id).length === 0 ? (
              <div key={l.id} className="panel p-6 text-start opacity-50">
                <p className="text-xl font-semibold text-primary">{l.label}</p>
                <p className="mt-1 text-sm text-muted-foreground">{l.title}</p>
                <p className="mt-3 text-xs text-muted-foreground">لا توجد أسئلة متاحة بعد</p>
              </div>
            ) : (
              <button
                key={l.id}
                disabled={starting}
                onClick={() => void start(l.id)}
                className="panel p-6 text-start transition-colors hover:border-primary disabled:opacity-50"
              >
                <p className="text-xl font-semibold text-primary">{l.label}</p>
                <p className="mt-1 text-sm text-muted-foreground">{l.title}</p>
                <p className="mt-3 text-xs text-muted-foreground">
                  {`${TEST_SIZE} أسئلة اختيار من متعدد`}
                </p>
              </button>
            ),
          )}
        </div>
      </div>
    );
  }

  const back = (
    <button
      onClick={() => setLevel(null)}
      className="rounded-md border border-border px-4 py-2 text-sm hover:border-primary hover:text-primary"
    >
      العودة إلى المستويات
    </button>
  );

  if (done) {
    const correct = questions.filter((q) => q.selected === q.answer).length;
    return (
      <div dir="rtl" className="text-start">
        {header}
        <div className="panel p-6 sm:p-8">
          <p className="text-sm text-muted-foreground">الدرجة</p>
          <p className="mt-1 text-5xl font-semibold text-primary">
            <bdi dir="ltr">
              {correct} / {TEST_SIZE}
            </bdi>
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">الإجابات الصحيحة</dt>
              <dd className="mt-1 font-semibold">
                {correct} من {TEST_SIZE}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">الإجابات الخاطئة</dt>
              <dd className="mt-1 font-semibold">{questions.length - correct}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">مستوى الاختبار</dt>
              <dd className="mt-1 font-semibold">{LEVELS.find((l) => l.id === level)?.label}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">الوحدة</dt>
              <dd className="mt-1 font-semibold">{unitLabel}</dd>
            </div>
          </dl>
          <div className="mt-8 flex flex-wrap gap-2">
            <button
              disabled={starting}
              onClick={() => void start(level)}
              className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              إعادة الاختبار
            </button>
            {correct >= 9 && (
              <Suspense fallback={null}>
                <CertificateButton
                  title={"اختبار " + unitLabel}
                  score={Math.round((correct / TEST_SIZE) * 100)}
                />
              </Suspense>
            )}
            {back}
          </div>
          <Suspense fallback={null}>
            <JustEarned level={level} correct={correct} streak={maxStreak(questions)} />
          </Suspense>
        </div>
      </div>
    );
  }

  const q = questions[index]!;
  const last = index === questions.length - 1;

  function askMody() {
    const assistedQuestions = questions.map((question, i) =>
      i === index ? { ...question, modyUsed: true } : question,
    );
    const prompt = [
      "حل السؤال وحدد الإجابة الصحيحة من الاختيارات. ابدأ بوضوح بكتابة: الإجابة الصحيحة هي (حرف الاختيار) ثم نص الإجابة. بعد ذلك اشرح طريقة الحل خطوة بخطوة وبأسلوب بسيط. لا تكتفِ بتلميح ولا تخفِ الإجابة.",
      `السؤال: ${q.text}`,
      `الاختيارات:\n${q.options.map((option, i) => `${LETTERS[i]}) ${option}`).join("\n")}`,
      q.diagrams?.map((diagram, i) => `الرسم التوضيحي ${i + 1}: ${diagram.alt}`).join("\n") ?? "",
      "اعرض الإجابة النهائية بوضوح، واشرح لماذا هي صحيحة.",
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      if (!storeKey) throw new Error("Active test is not ready to save.");
      // Save the anti-cheat flag before leaving this page so it survives navigation.
      localStorage.setItem(
        storeKey,
        JSON.stringify({ unit, level, questions: assistedQuestions, index, choice, submitted, attemptId }),
      );
      setQuestions(assistedQuestions);
      const firstDiagram = q.diagrams?.[0]?.image;
      if (firstDiagram) sessionStorage.setItem("mody-pending-image", firstDiagram);
      else sessionStorage.removeItem("mody-pending-image");
      sessionStorage.setItem("mody-pending-question", prompt);
      sessionStorage.setItem("mody-return-to-test", "1");
      void navigate({ to: "/mody" });
    } catch {
      toast.error("تعذّر حفظ حالة الاختبار أو تجهيز السؤال. حاول مرة أخرى.");
    }
  }

  return (
    <div dir="rtl" className="text-start">
      {header}
      <div className="panel p-5 sm:p-8">
        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
            السؤال {index + 1} من {questions.length}
          </span>
          <span>{LEVELS.find((l) => l.id === level)?.title}</span>
        </div>
        <div className="mt-3 flex justify-end">
          <button
            onClick={exitTest}
            className="rounded-md bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground hover:opacity-90"
          >
            خروج من الاختبار
          </button>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${((index + (submitted ? 1 : 0)) / questions.length) * 100}%` }}
          />
        </div>
        <p className="mt-6 break-words text-lg leading-loose sm:text-xl">
          <QuestionText text={q.text} />
        </p>
        {q.diagrams?.length ? (
          <Suspense fallback={null}>
            <QuestionDiagrams diagrams={q.diagrams} />
          </Suspense>
        ) : null}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {q.options.map((opt, i) => {
            let cls = "border-border hover:border-primary";
            if (submitted && i === q.answer) cls = "border-green-600 bg-green-600/15";
            else if (submitted && i === choice) cls = "border-destructive bg-destructive/15";
            return (
              <button
                key={i}
                disabled={submitted}
                onClick={() => submit(i)}
                className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-start transition-colors ${cls}`}
              >
                <span className="text-sm text-muted-foreground">{LETTERS[i]})</span>
                <span className="min-w-0 break-words">
                  <QuestionText text={fmt(opt)} />
                </span>
              </button>
            );
          })}
        </div>

        {submitted && badJoke && (
          <p role="status" className="mt-4 rounded-md border border-border bg-muted/40 px-4 py-3 text-sm">
            نكتة بايخة: {badJoke}
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          {!submitted && !q.modyUsed && (
            <button
              type="button"
              onClick={askMody}
              className="inline-flex items-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/15"
            >
              <MessageCircle className="h-4 w-4" />
              Ask MODY
            </button>
          )}
          {!submitted ? (
            <button
              type="button"
              onClick={() => void next()}
              className="rounded-md border border-border px-5 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              تخطي السؤال
            </button>
          ) : (
            <button
              onClick={next}
              className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              {last ? "إنهاء الاختبار" : "التالي"}
            </button>
          )}
        </div>
        {q.modyUsed && (
          <p className="mt-3 text-xs font-medium text-amber-600">
            استخدمت MODY في هذا السؤال؛ يمكنك حله، لكن لن تحصل على نقاطه.
          </p>
        )}
      </div>
    </div>
  );
}
