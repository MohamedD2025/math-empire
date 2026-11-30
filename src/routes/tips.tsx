import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Calculator,
  ChartNoAxesCombined,
  ChevronDown,
  Clock3,
  History,
  Lightbulb,
  Search,
  Shapes,
  Sigma,
  Sparkles,
  Target,
} from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { useSession } from "@/hooks/useSession";

export const Route = createFileRoute("/tips")({
  head: () => ({
    meta: [
      { title: "تريكات الرياضيات | Math Empire" },
      {
        name: "description",
        content: "30 تريك وملاحظة رياضية لطلاب الصف الثالث الإعدادي، مع مراجعة ذكية لأساسيات السنوات السابقة.",
      },
      { property: "og:title", content: "تريكات الرياضيات | Math Empire" },
      {
        property: "og:description",
        content: "قواعد مختصرة وأفكار امتحانات وأمثلة سريعة في الجبر والهندسة والمثلثات والإحصاء.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TipsPage,
});

type Tip = {
  id: number;
  category: string;
  scope: "منهج تالتة إعدادي" | "مراجعة من سنوات فاتت";
  title: string;
  intro: string;
  explain: string;
  formula: string;
  note: string;
};

const tips: Tip[] = [
  {
    id: 1,
    category: "الجبر",
    scope: "منهج تالتة إعدادي",
    title: "قوة مرفوعة لقوة؟ اضرب الأسس",
    intro: "لما تلاقي قوسًا مرفوعًا لأس، اضرب الأسين في بعض.",
    explain: "الأس الخارجي يضرب الأس الداخلي، وليس العكس. القاعدة دي من أهم مفاتيح درس قوى القوى.",
    formula: "(a^m)^n = a^(m×n)",
    note: "مثال سريع: (x^3)^2 = x^6، وليس x^5.",
  },
  {
    id: 2,
    category: "الجبر",
    scope: "منهج تالتة إعدادي",
    title: "نفس الأساس في الضرب؟ اجمع الأسس",
    intro: "لو الأساس متكرر وعملية الضرب بين القوى، اجمع الأسس.",
    explain: "لا تجمع الأسس إلا عندما يكون الأساس نفسه. لو الأساسان مختلفان، لا ينفع تطبيق القاعدة مباشرة.",
    formula: "a^m × a^n = a^(m+n)",
    note: "مثال: 2^3 × 2^4 = 2^7.",
  },
  {
    id: 3,
    category: "الجبر",
    scope: "منهج تالتة إعدادي",
    title: "نفس الأساس في القسمة؟ اطرح الأسس",
    intro: "في قسمة قوتين لهما نفس الأساس، اطرح الأس السفلي من العلوي.",
    explain: "خلي بالك من ترتيب الطرح: أس البسط ناقص أس المقام، مع شرط أن الأساس لا يساوي صفرًا.",
    formula: "a^m ÷ a^n = a^(m−n),  a ≠ 0",
    note: "مثال: x^7 ÷ x^2 = x^5.",
  },
  {
    id: 4,
    category: "الجبر",
    scope: "منهج تالتة إعدادي",
    title: "المعادلة الأسية: وحّد الأساس أولًا",
    intro: "حوّل الطرفين لقوتين لهما نفس الأساس، وبعدها قارن الأسس.",
    explain: "لو الأساس واحد، وكان موجبًا ولا يساوي 1، فمساواة القوتين تعني مساواة الأسين.",
    formula: "2^x = 8  →  2^x = 2^3  →  x = 3",
    note: "متقارنش الأسس قبل ما تتأكد إن الأساسات متساوية.",
  },
  {
    id: 5,
    category: "الجبر",
    scope: "منهج تالتة إعدادي",
    title: "إزاي تعرف الدالة التربيعية؟",
    intro: "بص على أكبر أس للمتغير: لازم يكون 2 ومعامله لا يساوي صفرًا.",
    explain: "الدالة التربيعية صورتها العامة فيها حد تربيعي، وحد خطي، وحد ثابت. وجود x^2 وحده لا يكفي لو معامله صفر.",
    formula: "d(x) = ax^2 + bx + c,  a ≠ 0",
    note: "لو أكبر أس هو 1 فهي خطية، ولو مفيش متغير فهي ثابتة.",
  },
  {
    id: 6,
    category: "الجبر",
    scope: "منهج تالتة إعدادي",
    title: "حساب قيمة الدالة: عوّض بالأقواس",
    intro: "بدّل كل x بالقيمة المطلوبة، وحافظ على الأقواس خصوصًا مع العدد السالب.",
    explain: "التعويض بالأقواس يمنع أخطاء الإشارات والأسس. احسب القوى أولًا ثم الضرب ثم الجمع والطرح.",
    formula: "d(x) = x^2 + 2  →  d(−3) = (−3)^2 + 2 = 11",
    note: "أشهر غلطة: كتابة −3^2 بدل (−3)^2؛ الأولى تساوي −9 والثانية 9.",
  },
  {
    id: 7,
    category: "الجبر",
    scope: "منهج تالتة إعدادي",
    title: "مجموعة الأصفار تبدأ من الصفر",
    intro: "أصفار الدالة هي قيم x التي تجعل قيمة الدالة تساوي صفرًا.",
    explain: "عوّض عن الدالة بصفر، ثم حل المعادلة. لو التعبير حاصل ضرب عاملين، استخدم خاصية حاصل الضرب الصفري.",
    formula: "d(x) = 0  →  (x−2)(x−3)=0  →  x=2 أو x=3",
    note: "الأصفار قيم للمدخل x، وليست قيمة الدالة عند نقطة عشوائية.",
  },
  {
    id: 8,
    category: "الجبر",
    scope: "منهج تالتة إعدادي",
    title: "مجال الكسر الجبري: المقام ممنوع يساوي صفر",
    intro: "استبعد أي قيمة تجعل مقام الكسر صفرًا.",
    explain: "حل المعادلة التي تجعل المقام صفرًا، والقيم الناتجة لا تنتمي للمجال حتى لو اختصرت عاملًا مشتركًا بعد ذلك.",
    formula: "f(x) = 1/(x−4)  →  المجال: x ≠ 4",
    note: "اختصار العامل لا يعيد القيمة المستبعدة إلى مجال التعبير الأصلي.",
  },
  {
    id: 9,
    category: "الجبر",
    scope: "منهج تالتة إعدادي",
    title: "تبسيط الكسر الجبري يبدأ بالتحليل",
    intro: "حلّل البسط والمقام إلى عوامل، ثم اختصر العامل المشترك.",
    explain: "الاختصار يكون بين عوامل مضروبة، وليس بين حدود مفصولة بعلامة جمع أو طرح.",
    formula: "(x^2−9)/(x−3) = ((x−3)(x+3))/(x−3) = x+3",
    note: "مع ذلك يظل x=3 مستبعدًا من مجال الكسر الأصلي.",
  },
  {
    id: 10,
    category: "الجبر",
    scope: "منهج تالتة إعدادي",
    title: "جمع الكسور الجبرية: المقام المشترك أولًا",
    intro: "وحّد المقامات قبل جمع أو طرح البسوط.",
    explain: "ما تجمعش المقامات مع بعضها. اكتب كل كسر على المقام المشترك، ثم اجمع البسوط فقط.",
    formula: "1/x + 1/y = (x+y)/(xy)",
    note: "راجع شروط المجال: x لا يساوي صفرًا وy لا يساوي صفرًا.",
  },
  {
    id: 11,
    category: "الهندسة والتشابه",
    scope: "منهج تالتة إعدادي",
    title: "المضلعات المتشابهة: الزوايا تتساوى",
    intro: "في التشابه، الزوايا المتناظرة متساوية والأضلاع المتناظرة متناسبة.",
    explain: "التشابه لا يعني تساوي الأطوال؛ ممكن الشكل يكبر أو يصغر مع احتفاظه بنفس الشكل.",
    formula: "الزاوية الأولى = الزاوية المناظرة لها",
    note: "رتّب الرؤوس المتناظرة بنفس الترتيب قبل كتابة النسب.",
  },
  {
    id: 12,
    category: "الهندسة والتشابه",
    scope: "منهج تالتة إعدادي",
    title: "تشابه المثلثات: زاويتان كفاية",
    intro: "إذا تساوت زاويتان في مثلث مع زاويتين في مثلث آخر، فالمثلثان متشابهان.",
    explain: "الزاوية الثالثة ستكون متساوية تلقائيًا لأن مجموع زوايا كل مثلث 180 درجة.",
    formula: "∠A = ∠D و ∠B = ∠E  →  △ABC ~ △DEF",
    note: "اكتب ترتيب الحروف بحيث كل حرف يقابل نظيره الصحيح.",
  },
  {
    id: 13,
    category: "الهندسة والتشابه",
    scope: "منهج تالتة إعدادي",
    title: "النسبة في التشابه: ضلع يقابل ضلعًا",
    intro: "لا تقارن أي ضلع بأي ضلع؛ قارن الأضلاع المتناظرة فقط.",
    explain: "لو عرفت ضلعين متناظرين، استخرج معامل التشابه، ثم استخدمه لإيجاد أي طول آخر.",
    formula: "AB/DE = BC/EF = AC/DF",
    note: "رسم سهم صغير بين كل ضلعين متناظرين يقلل أخطاء النسب.",
  },
  {
    id: 14,
    category: "الهندسة والتشابه",
    scope: "منهج تالتة إعدادي",
    title: "محيط الأشكال المتشابهة يتبع معامل التشابه",
    intro: "نسبة المحيطين تساوي نسبة أي ضلعين متناظرين.",
    explain: "المحيط طول، لذلك يتغير بنفس معامل التكبير أو التصغير، وليس بمربعه.",
    formula: "نسبة المحيطين = k",
    note: "لو معامل التشابه 3، فالمحيط يتضاعف 3 مرات.",
  },
  {
    id: 15,
    category: "الهندسة والتشابه",
    scope: "منهج تالتة إعدادي",
    title: "المساحة في التشابه: مربع معامل التشابه",
    intro: "المساحات لا تتغير بنفس نسبة الأطوال؛ استخدم مربع معامل التشابه.",
    explain: "لو كل طول اتضرب في k، فالمساحة تتضرب في k^2 لأن المساحة ناتج ضرب طولين.",
    formula: "نسبة المساحتين = k^2",
    note: "معامل التشابه 2 يعني نسبة المساحتين 4، مش 2.",
  },
  {
    id: 16,
    category: "الهندسة والتشابه",
    scope: "منهج تالتة إعدادي",
    title: "التمدد: قِس من مركز التمدد",
    intro: "في التمدد، المسافة من المركز إلى الصورة تساوي المسافة الأصلية مضروبة في معامل التمدد.",
    explain: "النقطة وصورتها ومركز التمدد يقعوا على استقامة واحدة. لو المعامل أكبر من 1 يكون تكبيرًا، ولو بين صفر و1 يكون تصغيرًا.",
    formula: "O A′ = k × O A",
    note: "ما تقيسش من نقطة عشوائية؛ القياس يبدأ من مركز التمدد O.",
  },
  {
    id: 17,
    category: "أساسيات من سنوات فاتت",
    scope: "مراجعة من سنوات فاتت",
    title: "فيثاغورس: الوتر هو الضلع المقابل للقائمة",
    intro: "القانون ينطبق على المثلث القائم فقط، والوتر هو أطول ضلع.",
    explain: "حدّد الوتر أولًا، ثم عوّض بمربعه في طرف، ومجموع مربعي الضلعين الآخرين في الطرف الثاني.",
    formula: "c^2 = a^2 + b^2",
    note: "لو الوتر 13 وأحد الضلعين 5، فالضلع الآخر = √(169−25) = 12.",
  },
  {
    id: 18,
    category: "المثلثات والخط المستقيم",
    scope: "منهج تالتة إعدادي",
    title: "احفظ معنى جا وجتا وظا",
    intro: "كل نسبة مثلثية تربط ضلعين في مثلث قائم بالنسبة للزاوية.",
    explain: "حدّد الزاوية أولًا، ثم سمِّ الضلع المقابل والمجاور والوتر بالنسبة لها.",
    formula: "sin θ = المقابل/الوتر\ncos θ = المجاور/الوتر\ntan θ = المقابل/المجاور",
    note: "الوتر دائمًا مقابل الزاوية القائمة، وليس مقابل الزاوية التي تحسب النسبة لها.",
  },
  {
    id: 19,
    category: "المثلثات والخط المستقيم",
    scope: "منهج تالتة إعدادي",
    title: "الزوايا الخاصة: جدول صغير ينقذك",
    intro: "قيم 30° و45° و60° تتكرر في مسائل النسب المثلثية.",
    explain: "احفظ القيم الأساسية لجا وجتا وظا، ولا تبدّل بين جا وجتا عند 30 و60 درجة.",
    formula: "sin 30° = 1/2   |   cos 30° = √3/2\ntan 45° = 1   |   sin 60° = √3/2",
    note: "جا 30° = جتا 60°، وجتا 30° = جا 60°.",
  },
  {
    id: 20,
    category: "المثلثات والخط المستقيم",
    scope: "منهج تالتة إعدادي",
    title: "الزاويتان المتتامتان: جا تتحول لجتا",
    intro: "لو مجموع زاويتين 90 درجة، جا واحدة تساوي جتا الأخرى.",
    explain: "العلاقة دي تختصر مسائل كثيرة عندما يظهر في السؤال زاويتان متتامتان.",
    formula: "sin θ = cos(90°−θ)",
    note: "مثال: جا 25° = جتا 65°.",
  },
  {
    id: 21,
    category: "المثلثات والخط المستقيم",
    scope: "منهج تالتة إعدادي",
    title: "العلاقة بين ظا وجا وجتا",
    intro: "تقدر تستخرج ظا من قسمة جا على جتا.",
    explain: "استخدم العلاقة عندما تكون قيمتا جا وجتا معلومتين، بشرط ألا تكون جتا تساوي صفرًا.",
    formula: "tan θ = sin θ / cos θ",
    note: "لو جا = 3/5 وجتا = 4/5، إذن ظا = 3/4.",
  },
  {
    id: 22,
    category: "المثلثات والخط المستقيم",
    scope: "منهج تالتة إعدادي",
    title: "ميل المستقيم من نقطتين",
    intro: "اطرح الإحداثيين الصاديين، واقسم على فرق الإحداثيين السينيين بنفس الترتيب.",
    explain: "اختار ترتيبًا ثابتًا: النقطة الثانية ناقص الأولى في البسط والمقام. لو السينان متساويان فالمستقيم رأسي وميله غير معرّف.",
    formula: "m = (y2−y1)/(x2−x1)",
    note: "تغيير ترتيب الطرح في البسط فقط يقلب إشارة الميل.",
  },
  {
    id: 23,
    category: "المثلثات والخط المستقيم",
    scope: "منهج تالتة إعدادي",
    title: "معادلة المستقيم: نقطة وميل",
    intro: "لو معاك نقطة على المستقيم وميله، تقدر تكتب معادلته مباشرة.",
    explain: "عوّض بإحداثيات النقطة ومقدار الميل، ثم بسّط المعادلة لو مطلوب الصورة العامة.",
    formula: "y − y1 = m(x − x1)",
    note: "راجع في الآخر: إحداثيات النقطة الأصلية لازم تحقق المعادلة.",
  },
  {
    id: 24,
    category: "الإحصاء",
    scope: "منهج تالتة إعدادي",
    title: "المتوسط الحسابي: مجموع على عدد",
    intro: "اجمع القيم كلها، ثم اقسم الناتج على عدد القيم.",
    explain: "لو عدد البيانات 5، اقسم مجموعها على 5، حتى لو بعض القيم متكررة.",
    formula: "المتوسط الحسابي = مجموع القيم / عددها",
    note: "ما تقسمش على أكبر قيمة؛ اقسم على عدد القيم فقط.",
  },
  {
    id: 25,
    category: "الإحصاء",
    scope: "منهج تالتة إعدادي",
    title: "المدى: أكبر قيمة ناقص أصغر قيمة",
    intro: "المدى مقياس سريع لمعرفة انتشار البيانات.",
    explain: "رتّب البيانات أو ابحث مباشرة عن أكبر وأصغر قيمة، ثم اطرح الأصغر من الأكبر.",
    formula: "المدى = أكبر قيمة − أصغر قيمة",
    note: "المدى لا يساوي عدد القيم، ولا يحتاج جمع كل البيانات.",
  },
  {
    id: 26,
    category: "الإحصاء",
    scope: "منهج تالتة إعدادي",
    title: "قارن التشتت قبل ما تحكم",
    intro: "عند مقارنة مجموعتين، المدى الأكبر يعني انتشارًا أكبر بين أصغر وأكبر قيمة.",
    explain: "احسب مدى كل مجموعة بنفس الطريقة. المجموعة ذات المدى الأصغر قيمها أقرب لبعض من ناحية الطرفين، لكن المدى وحده لا يصف كل تفاصيل التوزيع.",
    formula: "إذا كان المدى A = 12 والمدى B = 7، فمدى A أكبر.",
    note: "ما تقولش إن كل قيم المجموعة ذات المدى الأصغر متقاربة؛ المدى يقارن الطرفين فقط.",
  },
  {
    id: 27,
    category: "أساسيات من سنوات فاتت",
    scope: "مراجعة من سنوات فاتت",
    title: "أول خطوة في التحليل: دور على العامل المشترك",
    intro: "قبل استخدام طرق تحليل أصعب، اسأل نفسك: هل كل الحدود فيها عامل مشترك؟",
    explain: "أخرج العامل المشترك خارج القوس، ثم تأكد أن ضربه في ما داخل القوس يعيد التعبير الأصلي.",
    formula: "6x^2 + 9x = 3x(2x + 3)",
    note: "نسيان العامل المشترك من أكثر أسباب تعطل التحليل.",
  },
  {
    id: 28,
    category: "أساسيات من سنوات فاتت",
    scope: "مراجعة من سنوات فاتت",
    title: "مربع مجموع حدين له شكل ثابت",
    intro: "مربع القوس لا يعني تربيع كل حد فقط؛ يوجد حد أوسط مهم.",
    explain: "ربّع الأول، ثم أضف ضعف حاصل ضرب الأول في الثاني، ثم ربّع الثاني.",
    formula: "(a+b)^2 = a^2 + 2ab + b^2",
    note: "الحد الأوسط هو 2ab، وليس ab.",
  },
  {
    id: 29,
    category: "أساسيات من سنوات فاتت",
    scope: "مراجعة من سنوات فاتت",
    title: "فرق بين مربعين؟ حلّله لقوسين",
    intro: "لو عندك مربع ناقص مربع، استخدم مجموع الجذرين في قوس والفرق بينهما في قوس.",
    explain: "تأكد أن الحدين مربعان كاملان، ثم اكتب الجذرين دون تربيع.",
    formula: "a^2 − b^2 = (a−b)(a+b)",
    note: "القاعدة هنا للطرح بين مربعين؛ لا تطبقها على مجموع مربعين.",
  },
  {
    id: 30,
    category: "أساسيات من سنوات فاتت",
    scope: "مراجعة من سنوات فاتت",
    title: "التناسب: حاصل ضرب الطرفين يساوي حاصل ضرب الوسطين",
    intro: "في التناسب الصحيح، تقدر تستخدم الضرب التبادلي لإيجاد المجهول.",
    explain: "اكتب النسبة بترتيب واضح، ثم اضرب قطري التناسب، وبعدها حل المعادلة الناتجة.",
    formula: "a/b = c/d  →  a×d = b×c",
    note: "لا تستخدم الضرب التبادلي لو المعادلة ليست تناسبًا بين كسرين.",
  },
];

const categories = [
  { name: "الكل", icon: Sparkles },
  { name: "الجبر", icon: Calculator },
  { name: "الهندسة والتشابه", icon: Shapes },
  { name: "المثلثات والخط المستقيم", icon: Sigma },
  { name: "الإحصاء", icon: ChartNoAxesCombined },
  { name: "أساسيات من سنوات فاتت", icon: History },
];

function TipsPage() {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState("الكل");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<number | null>(null);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);

  const normalizedSearch = search.trim().toLocaleLowerCase();
  const filteredTips = tips.filter((tip) => {
    const matchesCategory = activeCategory === "الكل" || tip.category === activeCategory;
    const searchable = [tip.title, tip.intro, tip.explain, tip.formula, tip.note, tip.category, tip.scope]
      .join(" ")
      .toLocaleLowerCase();
    return matchesCategory && (!normalizedSearch || searchable.includes(normalizedSearch));
  });
  const currentCount = tips.filter((tip) => tip.scope === "منهج تالتة إعدادي").length;
  const reviewCount = tips.length - currentCount;
  const featured = tips[18];

  if (loading || !session) {
    return (
      <div className="hero-surface flex min-h-screen items-center justify-center">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    );
  }

  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-5xl px-4 py-7 text-start sm:px-5 sm:py-10">
        <section className="relative overflow-hidden rounded-3xl border border-primary/25 bg-gradient-to-br from-primary/15 via-card to-card p-5 shadow-lg sm:p-8">
          <div className="pointer-events-none absolute -left-12 -top-16 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                مكتبة التريكات
              </div>
              <h1 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                تريكات تخلّي الحل أذكى
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
                30 فكرة وملاحظة رياضية: من دروس تالتة إعدادي، ومعاها أساسيات من سنين فاتت لازم تكون ثابتة عندك.
              </p>
            </div>
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-primary/30 bg-background/70 text-primary shadow-inner sm:h-24 sm:w-24">
              <Lightbulb className="h-10 w-10 sm:h-12 sm:w-12" />
            </div>
          </div>

          <div className="relative mt-7 grid grid-cols-3 gap-2 sm:max-w-xl sm:gap-3">
            <div className="rounded-xl border border-border/70 bg-background/70 p-3">
              <p className="text-2xl font-bold tabular-nums text-primary">30</p>
              <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">تريك وملاحظة</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-background/70 p-3">
              <p className="text-2xl font-bold tabular-nums">{currentCount}</p>
              <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">من منهج تالتة</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-background/70 p-3">
              <p className="text-2xl font-bold tabular-nums">{reviewCount}</p>
              <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">مراجعة سابقة</p>
            </div>
          </div>
        </section>

        <section className="mt-5 overflow-hidden rounded-2xl border border-amber-400/25 bg-amber-400/5 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <Target className="h-4 w-4" />
            تريك مميز
          </div>
          <h2 className="mt-2 text-lg font-bold">{featured.title}</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{featured.intro}</p>
          <div className="mt-3 inline-flex max-w-full rounded-lg border border-amber-300/20 bg-background/70 px-3 py-2">
            <bdi dir="ltr" className="overflow-x-auto whitespace-pre-line font-mono text-sm text-foreground">{featured.formula}</bdi>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{featured.note}</p>
        </section>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="دوّر على تريك أو قاعدة أو كلمة…"
              aria-label="البحث في التريكات"
              className="w-full rounded-xl border border-border bg-card py-3 pe-10 ps-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            ظاهر {filteredTips.length} من {tips.length} تريك
          </p>
        </div>

        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {categories.map(({ name, icon: Icon }) => (
            <button
              key={name}
              type="button"
              onClick={() => setActiveCategory(name)}
              aria-pressed={activeCategory === name}
              className={
                "inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors " +
                (activeCategory === name
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground")
              }
            >
              <Icon className="h-3.5 w-3.5" />
              {name}
            </button>
          ))}
        </div>

        {filteredTips.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-border p-10 text-center">
            <Search className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-semibold">ملقيناش تريك بالكلمات دي</p>
            <p className="mt-1 text-sm text-muted-foreground">جرّب كلمة تانية أو اختار قسم مختلف.</p>
            <button
              type="button"
              onClick={() => { setSearch(""); setActiveCategory("الكل"); }}
              className="mt-4 rounded-lg border border-border px-4 py-2 text-xs font-semibold hover:border-primary"
            >
              عرض كل التريكات
            </button>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {filteredTips.map((tip) => {
              const isOpen = expanded === tip.id;
              const isReview = tip.scope === "مراجعة من سنوات فاتت";
              return (
                <article
                  key={tip.id}
                  className={
                    "overflow-hidden rounded-2xl border bg-card/80 transition-colors " +
                    (isOpen ? "border-primary/50 shadow-md" : "border-border hover:border-primary/30")
                  }
                >
                  <button
                    type="button"
                    onClick={() => setExpanded(isOpen ? null : tip.id)}
                    aria-expanded={isOpen}
                    className="w-full p-4 text-start sm:p-5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-[11px] font-semibold text-primary">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 font-mono tabular-nums">
                          {String(tip.id).padStart(2, "0")}
                        </span>
                        {tip.category}
                      </span>
                      <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                        {isReview ? <History className="h-3.5 w-3.5" /> : <BookOpen className="h-3.5 w-3.5" />}
                        {isReview ? "مراجعة سابقة" : "تالتة إعدادي"}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-bold leading-7">{tip.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{tip.intro}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                      {isOpen ? "إخفاء الشرح" : "شوف التريك"}
                      <ChevronDown className={"h-4 w-4 transition-transform " + (isOpen ? "rotate-180" : "")} />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="border-t border-border/70 bg-background/50 p-4 sm:p-5">
                      <p className="text-sm leading-7 text-foreground">{tip.explain}</p>
                      <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3">
                        <p className="mb-2 text-[10px] font-bold text-primary">القاعدة أو المثال</p>
                        <pre dir="ltr" className="overflow-x-auto whitespace-pre-wrap break-words font-mono text-sm leading-7 text-foreground">{tip.formula}</pre>
                      </div>
                      <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/5 p-3">
                        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                        <p className="text-xs leading-6 text-muted-foreground">{tip.note}</p>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <section className="mt-8 rounded-2xl border border-border bg-card/70 p-4 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:p-5">
          <div>
            <h2 className="font-bold">طبّق اللي اتعلمته</h2>
            <p className="mt-1 text-sm text-muted-foreground">اختبر نفسك أو اسأل MODY عن أي خطوة مش واضحة.</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 sm:mt-0">
            <Link to="/" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:opacity-90">
              ابدأ اختبار <ArrowLeft className="h-4 w-4" />
            </Link>
            <Link to="/mody" className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-xs font-bold hover:border-primary hover:text-primary">
              اسأل MODY <Activity className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
