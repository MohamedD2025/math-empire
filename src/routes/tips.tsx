import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Calculator,
  ChartNoAxesCombined,
  ChevronDown,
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
        content:
          "60 تريكًا رياضيًا لطلاب الصف الثالث الإعدادي، منها 30 تحديًا متقدمًا تحت عنوان للـشاطرين فقط.",
      },
      { property: "og:title", content: "تريكات الرياضيات | Math Empire" },
      {
        property: "og:description",
        content:
          "60 فكرة رياضية بين التريكات الأساسية والتحديات المتقدمة في الجبر والهندسة والمثلثات والإحصاء.",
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
  scope: "منهج تالتة إعدادي" | "مراجعة من سنوات فاتت" | "للشاطرين فقط";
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
    explain:
      "لا تجمع الأسس إلا عندما يكون الأساس نفسه. لو الأساسان مختلفان، لا ينفع تطبيق القاعدة مباشرة.",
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
    explain:
      "الدالة التربيعية صورتها العامة فيها حد تربيعي، وحد خطي، وحد ثابت. وجود x^2 وحده لا يكفي لو معامله صفر.",
    formula: "d(x) = ax^2 + bx + c,  a ≠ 0",
    note: "لو أكبر أس هو 1 فهي خطية، ولو مفيش متغير فهي ثابتة.",
  },
  {
    id: 6,
    category: "الجبر",
    scope: "منهج تالتة إعدادي",
    title: "حساب قيمة الدالة: عوّض بالأقواس",
    intro: "بدّل كل x بالقيمة المطلوبة، وحافظ على الأقواس خصوصًا مع العدد السالب.",
    explain:
      "التعويض بالأقواس يمنع أخطاء الإشارات والأسس. احسب القوى أولًا ثم الضرب ثم الجمع والطرح.",
    formula: "d(x) = x^2 + 2  →  d(−3) = (−3)^2 + 2 = 11",
    note: "أشهر غلطة: كتابة −3^2 بدل (−3)^2؛ الأولى تساوي −9 والثانية 9.",
  },
  {
    id: 7,
    category: "الجبر",
    scope: "منهج تالتة إعدادي",
    title: "مجموعة الأصفار تبدأ من الصفر",
    intro: "أصفار الدالة هي قيم x التي تجعل قيمة الدالة تساوي صفرًا.",
    explain:
      "عوّض عن الدالة بصفر، ثم حل المعادلة. لو التعبير حاصل ضرب عاملين، استخدم خاصية حاصل الضرب الصفري.",
    formula: "d(x) = 0  →  (x−2)(x−3)=0  →  x=2 أو x=3",
    note: "الأصفار قيم للمدخل x، وليست قيمة الدالة عند نقطة عشوائية.",
  },
  {
    id: 8,
    category: "الجبر",
    scope: "منهج تالتة إعدادي",
    title: "مجال الكسر الجبري: المقام ممنوع يساوي صفر",
    intro: "استبعد أي قيمة تجعل مقام الكسر صفرًا.",
    explain:
      "حل المعادلة التي تجعل المقام صفرًا، والقيم الناتجة لا تنتمي للمجال حتى لو اختصرت عاملًا مشتركًا بعد ذلك.",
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
    explain:
      "النقطة وصورتها ومركز التمدد يقعوا على استقامة واحدة. لو المعامل أكبر من 1 يكون تكبيرًا، ولو بين صفر و1 يكون تصغيرًا.",
    formula: "O A′ = k × O A",
    note: "ما تقيسش من نقطة عشوائية؛ القياس يبدأ من مركز التمدد O.",
  },
  {
    id: 17,
    category: "أساسيات من سنوات فاتت",
    scope: "مراجعة من سنوات فاتت",
    title: "فيثاغورس: الوتر هو الضلع المقابل للقائمة",
    intro: "القانون ينطبق على المثلث القائم فقط، والوتر هو أطول ضلع.",
    explain:
      "حدّد الوتر أولًا، ثم عوّض بمربعه في طرف، ومجموع مربعي الضلعين الآخرين في الطرف الثاني.",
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
    explain:
      "اختار ترتيبًا ثابتًا: النقطة الثانية ناقص الأولى في البسط والمقام. لو السينان متساويان فالمستقيم رأسي وميله غير معرّف.",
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
    explain:
      "احسب مدى كل مجموعة بنفس الطريقة. المجموعة ذات المدى الأصغر قيمها أقرب لبعض من ناحية الطرفين، لكن المدى وحده لا يصف كل تفاصيل التوزيع.",
    formula: "إذا كان المدى A = 12 والمدى B = 7، فمدى A أكبر.",
    note: "ما تقولش إن كل قيم المجموعة ذات المدى الأصغر متقاربة؛ المدى يقارن الطرفين فقط.",
  },
  {
    id: 27,
    category: "أساسيات من سنوات فاتت",
    scope: "مراجعة من سنوات فاتت",
    title: "أول خطوة في التحليل: دور على العامل المشترك",
    intro: "قبل استخدام طرق تحليل أصعب، اسأل نفسك: هل كل الحدود فيها عامل مشترك؟",
    explain:
      "أخرج العامل المشترك خارج القوس، ثم تأكد أن ضربه في ما داخل القوس يعيد التعبير الأصلي.",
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

const championTips: Tip[] = [
  {
    id: 31,
    category: "الجبر الذكي",
    title: "فرق مربعين متخفي في صورة طويلة",
    intro: "لو شفت مربعين وبينهما طرح، فكّر في التحليل قبل ما تبدأ النشر.",
    explain:
      "استخدم فرق مربعين مباشرة. أحيانًا يكون التعبير مكتوبًا كفرق بين مربع مجموع ومربع فرق، وساعتها تختفي خطوات كثيرة.",
    formula: "(a+b)² − (a−b)² = 4ab",
    note: "جرّبها ذهنيًا: (x+3)² − (x−3)² = 12x.",
    scope: "للشاطرين فقط",
  },
  {
    id: 32,
    category: "الجبر الذكي",
    title: "مجموع مربعين من غير ما تربع كل حد",
    intro: "لو عرفت مجموع عددين وحاصل ضربهما، تقدر تجيب مجموع مربعيهما فورًا.",
    explain:
      "ربّع المجموع؛ الناتج فيه مربعا العددين وضعف حاصل الضرب. اطرح ضعف حاصل الضرب لتحصل على المطلوب.",
    formula: "a²+b² = (a+b)² − 2ab",
    note: "لو a+b=9 وab=14، إذن a²+b²=81−28=53.",
    scope: "للشاطرين فقط",
  },
  {
    id: 33,
    category: "الجبر الذكي",
    title: "مربع الفرق؟ استخرجه من المجموع والضرب",
    intro: "المعطيات نفسها تقدر تطلع منها مربع الفرق بدل مجموع المربعين.",
    explain: "استخدم هوية مربع الفرق: مربع المجموع ناقص أربعة أمثال حاصل الضرب.",
    formula: "(a−b)² = (a+b)² − 4ab",
    note: "لو a+b=11 وab=24، فمربع الفرق = 121−96=25.",
    scope: "للشاطرين فقط",
  },
  {
    id: 34,
    category: "الجبر الذكي",
    title: "حلّل ثلاثي الحدود بالبحث عن عددين",
    intro: "في x²+bx+c ابحث عن عددين حاصل ضربهما c ومجموعهما b.",
    explain:
      "العددين يتحولان إلى الحدين داخل القوسين. حدّد إشاراتهما من المجموع والضرب، وتأكد من الشرطين معًا.",
    formula: "x²+7x+12 = (x+3)(x+4)",
    note: "اختبر العددين بشرطين معًا: المجموع والضرب؛ شرط واحد لا يكفي.",
    scope: "للشاطرين فقط",
  },
  {
    id: 35,
    category: "الجبر الذكي",
    title: "أربع حدود؟ جرّب التحليل بالتجميع",
    intro: "قسّم التعبير إلى مجموعتين، واستخرج عاملًا مشتركًا من كل مجموعة.",
    explain: "الهدف أن يظهر نفس القوس في المجموعتين، ثم تخرجه عاملًا مشتركًا مرة ثانية.",
    formula: "ax+ay+bx+by = (a+b)(x+y)",
    note: "لو القوسان لم يتطابقا، جرّب إعادة ترتيب الحدود قبل الحكم أن الطريقة لا تنفع.",
    scope: "للشاطرين فقط",
  },
  {
    id: 36,
    category: "الجبر الذكي",
    title: "بدّل شكل السؤال بدل ما تعاند فيه",
    intro: "لما تلاقي x²+6x، فكّر في إكمال المربع.",
    explain:
      "أضف مربع نصف معامل x ثم اطرحه؛ كده لم تغيّر القيمة، لكنك صنعت مربعًا كاملًا يسهل التعامل معه.",
    formula: "x²+6x = (x+3)²−9",
    note: "نصف معامل x هو 3، ومربعه 9. لا تنسَ طرح الـ9.",
    scope: "للشاطرين فقط",
  },
  {
    id: 37,
    category: "الجبر الذكي",
    title: "عامل مشترك مخفي في كسر جبري",
    intro: "قبل توحيد المقامات أو الاختصار، حلّل كل بسط ومقام بالكامل.",
    explain:
      "قد يظهر عامل مشترك بعد التحليل لم يكن واضحًا في الصورة الأصلية. اختصر العوامل فقط، مع الاحتفاظ بالقيم الممنوعة من المقام الأصلي.",
    formula: "(x²−4)/(x²+2x) = (x−2)(x+2) / [x(x+2)]",
    note: "الاختصار يعطي (x−2)/x، لكن شروط الأصل تظل x≠0 وx≠−2.",
    scope: "للشاطرين فقط",
  },
  {
    id: 38,
    category: "الجبر الذكي",
    title: "المقام المشترك الأصغر يوفر عليك الحساب",
    intro: "في جمع الكسور، لا تضرب المقامات عشوائيًا إذا كان لها مضاعف مشترك أصغر.",
    explain:
      "حلّل المقامات لعوامل، وخذ كل عامل بأكبر أس ظهر في أي مقام. هذا يعطي مقامًا مشتركًا أصغر ويقلل الأرقام.",
    formula: "1/6 + 1/8 = 4/24 + 3/24 = 7/24",
    note: "المضاعف المشترك الأصغر لـ6 و8 هو 24، وليس 48.",
    scope: "للشاطرين فقط",
  },
  {
    id: 39,
    category: "الجبر الذكي",
    title: "لو كل الحدود فيها x، اقسم على x بحذر",
    intro: "في معادلة مثل x²=5x قد يبدو الحل x=5 مباشرة، لكن فين الحل الآخر؟",
    explain: "انقل الحدود واجعل حاصل الضرب صفرًا: x(x−5)=0. إذن كل عامل يمكن أن يساوي صفرًا.",
    formula: "x(x−5)=0  →  x=0 أو x=5",
    note: "لا تقسم طرفي المعادلة على متغير قد يساوي صفرًا قبل فحص هذه الحالة.",
    scope: "للشاطرين فقط",
  },
  {
    id: 40,
    category: "الجبر الذكي",
    title: "اختبر الحل في المعادلة الأصلية",
    intro: "الحل الذي يظهر أثناء التبسيط ليس مضمونًا قبل مراجعته.",
    explain:
      "التربيع أو الضرب في تعبير يحتوي متغيرًا قد ينتج حلولًا إضافية أو يسبب فقدان حالة. عوّض بكل حل في السؤال الأصلي.",
    formula: "الحل المقبول ⇐ يحقق المعادلة الأصلية وشروط المجال",
    note: "المراجعة بالتعويض خطوة حل أساسية، مش مجرد تضييع وقت.",
    scope: "للشاطرين فقط",
  },
  {
    id: 41,
    category: "هندسة المحترفين",
    title: "ارسم خطًا مساعدًا يخلق مثلثين متشابهين",
    intro: "لو في شكل مزدحم، ابحث عن مستقيم موازٍ لأحد الأضلاع.",
    explain:
      "المستقيم الموازي يصنع زوايا متناظرة أو متبادلة متساوية، وقد يحوّل المسألة إلى تشابه مثلثات ونسب سهلة.",
    formula: "إذا كان DE ∥ BC، فغالبًا △ADE ~ △ABC",
    note: "لا تفترض وجود التوازي من شكل الرسم؛ لازم يكون معطى أو مثبتًا.",
    scope: "للشاطرين فقط",
  },
  {
    id: 42,
    category: "هندسة المحترفين",
    title: "من نسبة المساحات ارجع إلى نسبة الأطوال",
    intro: "لو السؤال أعطاك نسبة مساحتي مثلثين متشابهين، خذ الجذر التربيعي.",
    explain:
      "نسبة المساحات تساوي مربع نسبة الأضلاع المتناظرة؛ لذلك نسبة الأطوال هي الجذر التربيعي لنسبة المساحات.",
    formula: "مساحة₁/مساحة₂ = 25/9  →  طول₁/طول₂ = 5/3",
    note: "تأكد أن الشكلين متشابهان قبل استخدام القاعدة.",
    scope: "للشاطرين فقط",
  },
  {
    id: 43,
    category: "هندسة المحترفين",
    title: "مثلثان على نفس الارتفاع؟ النسبة في القواعد",
    intro: "لو مثلثان لهما نفس الارتفاع، فقارن مساحتيهما من القاعدتين فقط.",
    explain:
      "مساحة المثلث نصف القاعدة في الارتفاع. مع ثبات الارتفاع، النصف والارتفاع يتلاشيان عند تكوين النسبة.",
    formula: "م₁/م₂ = ق₁/ق₂  (عند تساوي الارتفاع)",
    note: "ينفع أيضًا عندما تقع القاعدتان على خط واحد ويكون الرأس المشترك على موازٍ لهما.",
    scope: "للشاطرين فقط",
  },
  {
    id: 44,
    category: "هندسة المحترفين",
    title: "المتوسط يقسم المثلث إلى مساحتين متساويتين",
    intro: "المتوسط يصل رأس المثلث بمنتصف الضلع المقابل.",
    explain: "المثلثان الناتجان لهما ارتفاع واحد وقاعدتان متساويتان؛ لذلك مساحتاهما متساويتان.",
    formula: "إذا كان D منتصف BC، فمساحة △ABD = مساحة △ACD",
    note: "تساوي المساحتين لا يعني أن المثلثين متطابقان.",
    scope: "للشاطرين فقط",
  },
  {
    id: 45,
    category: "هندسة المحترفين",
    title: "قسّم الشكل الكبير إلى أشكال مألوفة",
    intro: "مساحة شكل مركب قد تصبح سهلة برسم قطر أو ارتفاع مناسب.",
    explain:
      "قسّم الشكل إلى مثلثات أو مستطيلات، احسب المساحات الصغيرة، ثم اجمعها أو اطرح الجزء الفارغ.",
    formula: "مساحة الشكل = مجموع مساحات الأجزاء − الأجزاء المفرغة",
    note: "اكتب على الرسم اسم كل جزء حتى لا تحسب مساحة واحدة مرتين.",
    scope: "للشاطرين فقط",
  },
  {
    id: 46,
    category: "هندسة المحترفين",
    title: "اكتشف المثلث القائم من أطواله",
    intro: "أكبر ضلع هو المرشح للوتر؛ اختبر عكس نظرية فيثاغورس.",
    explain: "ربّع أكبر طول، ثم قارنه بمجموع مربعي الطولين الآخرين. التساوي يثبت أن المثلث قائم.",
    formula: "إذا كان c أكبر ضلع وc²=a²+b²، فالمثلث قائم",
    note: "رتّب الأطوال أولًا؛ استخدام ضلع أصغر مكان الوتر يفسد الاختبار.",
    scope: "للشاطرين فقط",
  },
  {
    id: 47,
    category: "هندسة المحترفين",
    title: "في المسألة الهندسية: اكتب السبب بجانب كل خطوة",
    intro: "كل مساواة أو استنتاج لازم يكون له سبب هندسي واضح.",
    explain:
      "اربط كل خطوة بمعطى أو نظرية: توازي، زوايا متبادلة، تشابه، أو فيثاغورس. هذا يكشف القفزات غير المبررة.",
    formula: "معطى → نظرية مناسبة → نتيجة → المطلوب",
    note: "الرسم يساعدك على التخيل، لكنه ليس دليلًا على تساوي طولين.",
    scope: "للشاطرين فقط",
  },
  {
    id: 48,
    category: "هندسة المحترفين",
    title: "معامل التشابه يتغير لو عكست ترتيب الشكلين",
    intro: "النسبة من الصغير إلى الكبير هي مقلوب النسبة من الكبير إلى الصغير.",
    explain:
      "ثبّت ترتيب المثلثين في كل النسب. لو كتبت ضلعًا من الأول على نظيره في الثاني، أكمل بنفس الاتجاه في المحيط والمساحة.",
    formula: "k = 2/5  ⇔  معامل العكس = 5/2",
    note: "لا تخلط نسبة ضلع بنسبة مساحة؛ المساحة تستخدم k².",
    scope: "للشاطرين فقط",
  },
  {
    id: 49,
    category: "هندسة المحترفين",
    title: "الزاوية الخارجية تكشف زاويتين بعيدتين",
    intro: "في المثلث، قياس الزاوية الخارجية يساوي مجموع الزاويتين الداخليتين البعيدتين.",
    explain:
      "بدل ما تبحث عن الزاوية المجاورة أولًا، اجمع الزاويتين البعيدتين مباشرة إذا كانتا معلومتين.",
    formula: "قياس الخارجية = قياس الداخلية البعيدة الأولى + الثانية",
    note: "الزاوية الداخلية المجاورة والخارجية مجموعهما 180°.",
    scope: "للشاطرين فقط",
  },
  {
    id: 50,
    category: "هندسة المحترفين",
    title: "افصل بين قانون المحيط وقانون المساحة",
    intro: "لو السؤال عن دائرة، حدّد هل يريد طول الحد أم المساحة قبل التعويض.",
    explain:
      "المحيط يستخدم القطر مباشرة أو 2πنق، بينما المساحة تحتاج نصف القطر تربيعًا. لا تخلط بين القانونين.",
    formula: "المحيط = π×ق ، والمساحة = π×نق²",
    note: "لو القطر 10، نصف القطر 5؛ المساحة = 25π.",
    scope: "للشاطرين فقط",
  },
  {
    id: 51,
    category: "إحداثيات ومثلثات",
    title: "نقطتان لهما نفس السين؟ المستقيم رأسي",
    intro: "لو الإحداثي السيني للنقطتين متساوٍ، فلن تحتاج قانون الميل.",
    explain:
      "الفرق بين السينين يساوي صفرًا، والقسمة عليه غير ممكنة؛ إذن المستقيم رأسي ومعادلته س = قيمة ثابتة.",
    formula: "A(4,1), B(4,7)  →  س = 4",
    note: "الميل هنا غير معرّف، وليس صفرًا.",
    scope: "للشاطرين فقط",
  },
  {
    id: 52,
    category: "إحداثيات ومثلثات",
    title: "المستقيمان المتوازيان لهما الميل نفسه",
    intro: "قارن الميلين بدل ما تعيد رسم المستقيمين.",
    explain:
      "إذا كان للمستقيمين ميلان معرفان ومتساويان فهما متوازيان أو منطبقان. افحص الحد الثابت للتمييز بينهما.",
    formula: "m₁ = m₂  →  توازي أو انطباق",
    note: "المستقيمان الرأسيان متوازيان أيضًا رغم أن ميلهما غير معرّف.",
    scope: "للشاطرين فقط",
  },
  {
    id: 53,
    category: "إحداثيات ومثلثات",
    title: "تقاطع المستقيم مع المحور في ثانية",
    intro: "مع محور السينات اجعل ص=0، ومع محور الصادات اجعل س=0.",
    explain:
      "نقطة التقاطع مع محور السينات لا يكون لها ارتفاع، ونقطة التقاطع مع محور الصادات لا يكون لها إزاحة أفقية.",
    formula: "ص = 2س−6: مع محور السينات (3,0)، ومع الصادات (0,−6)",
    note: "اكتب الإحداثيين بالترتيب (س، ص)، لا تعكسهما.",
    scope: "للشاطرين فقط",
  },
  {
    id: 54,
    category: "إحداثيات ومثلثات",
    title: "منتصف القطعة يجمع الإحداثيين ثم يقسم",
    intro: "إحداثيا المنتصف هما متوسطا السينين ومتوسطا الصادين.",
    explain: "اجمع إحداثيي السين للنقطتين واقسم على 2، وكرر الأمر مع الصاد.",
    formula: "M = ((x₁+x₂)/2 , (y₁+y₂)/2)",
    note: "منتصف (−2,4) و(6,8) هو (2,6).",
    scope: "للشاطرين فقط",
  },
  {
    id: 55,
    category: "إحداثيات ومثلثات",
    title: "ميل سالب؟ اقرأ اتجاه الخط",
    intro: "الإشارة وحدها تخبرك هل الخط يصعد أم يهبط عند التحرك يمينًا.",
    explain: "ميل موجب يعني أن ص تزيد مع زيادة س، وميل سالب يعني أن ص تقل. الميل صفر خط أفقي.",
    formula: "m>0 صاعد ، m<0 هابط ، m=0 أفقي",
    note: "المستقيم الرأسي حالة مختلفة: ميله غير معرّف.",
    scope: "للشاطرين فقط",
  },
  {
    id: 56,
    category: "إحداثيات ومثلثات",
    title: "جا وجتا يكشفان الضلع الثالث",
    intro: "لو عرفت جا زاوية حادة في مثلث قائم، استخرج جتا باستخدام الهوية الأساسية.",
    explain: "مجموع مربعي الجيب وجيب التمام يساوي واحدًا. ومع الزاوية الحادة تكون جتا موجبة.",
    formula: "جا² θ + جتا² θ = 1",
    note: "لو جا θ=3/5 والزاوية حادة، فجتا θ=4/5.",
    scope: "للشاطرين فقط",
  },
  {
    id: 57,
    category: "إحداثيات ومثلثات",
    title: "حوّل الظا إلى ضلعين ثم استخدم فيثاغورس",
    intro: "لو ظا زاوية = 3/4، تخيّل المقابل 3 والمجاور 4.",
    explain:
      "النسبة لا تحدد الطولين الحقيقيين، لكنها تسمح باختيار أبسط مضاعف مناسب. بعد ذلك استخدم فيثاغورس لإيجاد الوتر.",
    formula: "مقابل : مجاور = 3 : 4  →  الوتر : 5",
    note: "الثلاثية 3،4،5 مثال ذكي؛ ولو النسبة مختلفة استخدم فيثاغورس فعلًا.",
    scope: "للشاطرين فقط",
  },
  {
    id: 58,
    category: "إحصاء بذكاء",
    title: "المتوسط مع التكرارات: اضرب قبل ما تجمع",
    intro: "في جدول تكراري، كل قيمة تمثل نفسها بعدد مرات تكرارها.",
    explain: "اضرب كل قيمة في تكرارها، اجمع النواتج، ثم اقسم على مجموع التكرارات، وليس عدد الصفوف.",
    formula: "المتوسط = Σ(القيمة × التكرار) / Σ التكرارات",
    note: "لو القيم 2 و5 وتكرارهما 3 و1، فالمتوسط=(6+5)/4=2.75.",
    scope: "للشاطرين فقط",
  },
  {
    id: 59,
    category: "إحصاء بذكاء",
    title: "إضافة نفس العدد لكل البيانات تغيّر المتوسط بنفسه",
    intro: "لو زوّدت كل قيمة بمقدار ثابت، المتوسط يزيد بالمقدار نفسه.",
    explain:
      "لأن مجموع البيانات يزيد بمقدار الثابت مضروبًا في عدد القيم، وبعد القسمة على عددها يتبقى الثابت نفسه.",
    formula: "متوسط (x₁+k, …, xₙ+k) = المتوسط الأصلي + k",
    note: "إضافة 4 درجات لكل طالب ترفع المتوسط 4 درجات، ولا تغيّر المدى.",
    scope: "للشاطرين فقط",
  },
  {
    id: 60,
    category: "إحصاء بذكاء",
    title: "رتّب البيانات قبل ما تدور على الوسيط",
    intro: "الوسيط يعتمد على موقع القيم بعد الترتيب، مش على شكل الأرقام.",
    explain: "لو العدد فردي خذ القيمة الوسطى. لو زوجي خذ متوسط القيمتين الموجودتين في المنتصف.",
    formula: "n فردي: الموقع (n+1)/2  |  n زوجي: متوسط القيمتين n/2 و(n/2+1)",
    note: "لا تحسب الوسيط قبل الترتيب؛ ترتيب ظهور البيانات في السؤال لا يهم.",
    scope: "للشاطرين فقط",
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
  const [expandedChallenge, setExpandedChallenge] = useState<number | null>(null);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);

  const normalizedSearch = search.trim().toLocaleLowerCase();
  const filteredTips = tips.filter((tip) => {
    const matchesCategory = activeCategory === "الكل" || tip.category === activeCategory;
    const searchable = [
      tip.title,
      tip.intro,
      tip.explain,
      tip.formula,
      tip.note,
      tip.category,
      tip.scope,
    ]
      .join(" ")
      .toLocaleLowerCase();
    return matchesCategory && (!normalizedSearch || searchable.includes(normalizedSearch));
  });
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
                60 فكرة رياضية: 30 تريك أساسي، و30 تحديًا ذكيًا للّي عايز يفكر أعمق ويصطاد أفكار
                المسائل الصعبة.
              </p>
            </div>
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-primary/30 bg-background/70 text-primary shadow-inner sm:h-24 sm:w-24">
              <Lightbulb className="h-10 w-10 sm:h-12 sm:w-12" />
            </div>
          </div>

          <div className="relative mt-7 grid grid-cols-3 gap-2 sm:max-w-xl sm:gap-3">
            <div className="rounded-xl border border-border/70 bg-background/70 p-3">
              <p className="text-2xl font-bold tabular-nums text-primary">60</p>
              <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">تريك وتحدّي</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-background/70 p-3">
              <p className="text-2xl font-bold tabular-nums">30</p>
              <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">تريكة أساسية</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-background/70 p-3">
              <p className="text-2xl font-bold tabular-nums">30</p>
              <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">للشاطرين فقط</p>
            </div>
          </div>
        </section>

        {featured && (
          <section className="mt-5 overflow-hidden rounded-2xl border border-amber-400/25 bg-amber-400/5 p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Target className="h-4 w-4" />
              تريك مميز
            </div>
            <h2 className="mt-2 text-lg font-bold">{featured.title}</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{featured.intro}</p>
            <div className="mt-3 inline-flex max-w-full rounded-lg border border-amber-300/20 bg-background/70 px-3 py-2">
              <bdi
                dir="ltr"
                className="overflow-x-auto whitespace-pre-line font-mono text-sm text-foreground"
              >
                {featured.formula}
              </bdi>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{featured.note}</p>
          </section>
        )}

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
            في القسم الأساسي: {filteredTips.length} من {tips.length}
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
            <p className="mt-1 text-sm text-muted-foreground">
              جرّب كلمة تانية أو اختار قسم مختلف.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setActiveCategory("الكل");
              }}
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
                    (isOpen
                      ? "border-primary/50 shadow-md"
                      : "border-border hover:border-primary/30")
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
                        {isReview ? (
                          <History className="h-3.5 w-3.5" />
                        ) : (
                          <BookOpen className="h-3.5 w-3.5" />
                        )}
                        {isReview ? "مراجعة سابقة" : "تالتة إعدادي"}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-bold leading-7">{tip.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{tip.intro}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                      {isOpen ? "إخفاء الشرح" : "شوف التريك"}
                      <ChevronDown
                        className={"h-4 w-4 transition-transform " + (isOpen ? "rotate-180" : "")}
                      />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="border-t border-border/70 bg-background/50 p-4 sm:p-5">
                      <p className="text-sm leading-7 text-foreground">{tip.explain}</p>
                      <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3">
                        <p className="mb-2 text-[10px] font-bold text-primary">القاعدة أو المثال</p>
                        <pre
                          dir="ltr"
                          className="overflow-x-auto whitespace-pre-wrap break-words font-mono text-sm leading-7 text-foreground"
                        >
                          {tip.formula}
                        </pre>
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

        <section className="relative mt-9 overflow-hidden rounded-3xl border border-violet-400/30 bg-gradient-to-br from-violet-500/10 via-card to-amber-400/5 p-5 shadow-lg sm:p-7">
          <div className="pointer-events-none absolute -left-10 -top-12 h-48 w-48 rounded-full bg-violet-500/10 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-400/10 px-3 py-1 text-xs font-bold text-violet-300">
                <Sparkles className="h-3.5 w-3.5" /> المستوى المتقدم
              </div>
              <h2 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">للشاطرين فقط</h2>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground">
                هنا مش بنحفظ قانون وخلاص؛ هنا بنتعلم نلاحظ النمط، نختصر خطوات، ونختار الفكرة الصح
                قبل ما نبدأ الحل. 30 تحديًا إضافيًا بأفكار أعمق وأمثلة تكشف لك سر كل تريك.
              </p>
            </div>
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-400/30 bg-background/70 text-violet-300">
              <Target className="h-8 w-8" />
            </div>
          </div>
          <div className="relative mt-5 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-violet-400/25 bg-background/70 px-3 py-1.5 font-semibold">
              30 تحدّي متقدم
            </span>
            <span className="rounded-full border border-border bg-background/70 px-3 py-1.5 text-muted-foreground">
              جبر • هندسة • إحداثيات • مثلثات • إحصاء
            </span>
          </div>
        </section>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {championTips.map((tip) => {
            const isOpen = expandedChallenge === tip.id;
            return (
              <article
                key={tip.id}
                className={
                  "overflow-hidden rounded-2xl border bg-card/85 transition-colors " +
                  (isOpen
                    ? "border-violet-400/50 shadow-md"
                    : "border-violet-400/15 hover:border-violet-400/40")
                }
              >
                <button
                  type="button"
                  onClick={() => setExpandedChallenge(isOpen ? null : tip.id)}
                  aria-expanded={isOpen}
                  className="w-full p-4 text-start sm:p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-[11px] font-bold text-violet-300">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-violet-400/20 bg-violet-400/10 font-mono tabular-nums">
                        {String(tip.id - 30).padStart(2, "0")}
                      </span>
                      {tip.category}
                    </span>
                    <span className="rounded-full border border-amber-400/20 bg-amber-400/5 px-2.5 py-1 text-[10px] font-semibold text-amber-300">
                      تحدّي
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold leading-7">{tip.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{tip.intro}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-violet-300">
                    {isOpen ? "إخفاء الحل والفكرة" : "اكشف الفكرة الذكية"}
                    <ChevronDown
                      className={"h-4 w-4 transition-transform " + (isOpen ? "rotate-180" : "")}
                    />
                  </span>
                </button>
                {isOpen && (
                  <div className="border-t border-violet-400/15 bg-background/50 p-4 sm:p-5">
                    <p className="text-sm leading-7 text-foreground">{tip.explain}</p>
                    <div className="mt-4 rounded-xl border border-violet-400/20 bg-violet-400/5 p-3">
                      <p className="mb-2 text-[10px] font-bold text-violet-300">
                        الفكرة أو العلاقة
                      </p>
                      <pre
                        dir="ltr"
                        className="overflow-x-auto whitespace-pre-wrap break-words font-mono text-sm leading-7 text-foreground"
                      >
                        {tip.formula}
                      </pre>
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

        <section className="mt-8 rounded-2xl border border-border bg-card/70 p-4 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:p-5">
          <div>
            <h2 className="font-bold">طبّق اللي اتعلمته</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              اختبر نفسك أو اسأل MODY عن أي خطوة مش واضحة.
            </p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 sm:mt-0">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:opacity-90"
            >
              ابدأ اختبار <ArrowLeft className="h-4 w-4" />
            </Link>
            <Link
              to="/mody"
              className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-xs font-bold hover:border-primary hover:text-primary"
            >
              اسأل MODY <Activity className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
