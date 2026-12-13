// Learn & Grow content. Summarised in our own words from the course PDF
// "Building an investment portfolio" (course 201) and the "Richest Man in Babylon" idea of paying yourself first.
// Educational only. Not financial or Shariah advice.

export type Bi = { en: string; ar: string };

export const UI = {
  title: { en: "Learn & Grow", ar: "تعلّم وانمُ" },
  subtitle: {
    en: "A step-by-step path from your first saving to your first investment. Pay yourself first, build a safety net, then invest every month.",
    ar: "مسار خطوة بخطوة من أول ادخار إلى أول استثمار. ادفع لنفسك أولًا، ثم ابنِ شبكة أمان، ثم استثمر كل شهر.",
  },
  inputsTitle: { en: "Your numbers", ar: "أرقامك" },
  income: { en: "Monthly income", ar: "دخلك الشهري" },
  expenses: { en: "Monthly expenses", ar: "مصاريفك الشهرية" },
  loan: { en: "Monthly loan payment (optional)", ar: "قسط القرض الشهري (اختياري)" },
  saved: { en: "Emergency fund saved so far", ar: "ما ادخرته لصندوق الطوارئ حتى الآن" },
  enterIncome: { en: "Enter your monthly income to see your plan.", ar: "أدخل دخلك الشهري لتظهر خطتك." },
  enterExpenses: { en: "Enter your monthly expenses to set your 3-month target.", ar: "أدخل مصاريفك الشهرية لنحدد هدف الـ3 أشهر." },
  splitExpenses: { en: "Expenses · 70%", ar: "المصاريف · 70%" },
  splitLoan: { en: "Loan repayment · 20%", ar: "سداد القرض · 20%" },
  splitSave: { en: "Saving & investing · 10%", ar: "الادخار والاستثمار · 10%" },
  fundTitle: { en: "Emergency fund: 3 months of expenses", ar: "صندوق الطوارئ: مصاريف 3 أشهر" },
  fundTarget: { en: "Target", ar: "الهدف" },
  fundLeft: { en: "Still to save", ar: "المتبقي للادخار" },
  fundDoneMsg: { en: "Fund complete. Your 10% now goes to investing.", ar: "اكتمل الصندوق. صارت ال10% تذهب للاستثمار." },
  fundMonths: { en: "At your 10%, you reach the target in about {n} months.", ar: "بنسبة 10% ستصل للهدف خلال حوالي {n} شهرًا." },
  fundNoSave: { en: "Your 10% is zero. Check your income figure.", ar: "نسبة ال10% صفر. راجع رقم دخلك." },
  expenseWarn: {
    en: "Your expenses are above 70% of income. Trim them before you invest more.",
    ar: "مصاريفك تتجاوز 70% من دخلك. قلّلها قبل زيادة الاستثمار.",
  },
  stepsTitle: { en: "The steps", ar: "الخطوات" },
  teamTitle: { en: "Invest like a football team", ar: "استثمر كفريق كرة قدم" },
  teamHint: {
    en: "A winning team has a role for every line. Your monthly investment, split by role.",
    ar: "الفريق الناجح لكل خط دور فيه. استثمارك الشهري موزّع حسب الدور.",
  },
  afterFund: { en: "Starts after the emergency fund is complete", ar: "يبدأ بعد اكتمال صندوق الطوارئ" },
  perMonth: { en: "/ month", ar: "/ شهريًا" },
  portfolioTitle: { en: "Choose your portfolio type", ar: "اختر نوع محفظتك" },
  recommended: { en: "Recommended for most people", ar: "موصى بها لأغلب الناس" },
  fundsTitle: { en: "Shariah-screened index funds (examples)", ar: "صناديق مؤشرات متوافقة مع الشريعة (أمثلة)" },
  fundsHint: {
    en: "Fees are from the course's sources (November 2026). They change, so check the fund's own page before buying. Do not buy SPUS, HLAL and ISUS together: they hold mostly the same companies.",
    ar: "الرسوم من مصادر الدورة (نوفمبر 2026). تتغير، فتحقق من صفحة الصندوق قبل الشراء. لا تشترِ SPUS وHLAL وISUS معًا، لأنها تحتوي غالبًا على نفس الشركات.",
  },
  colCode: { en: "Code", ar: "الرمز" },
  colTracks: { en: "Tracks", ar: "يتبع" },
  colFee: { en: "Annual fee", ar: "الرسوم السنوية" },
  colListed: { en: "Listed", ar: "مدرج في" },
  mistakesTitle: { en: "Common mistakes", ar: "أخطاء شائعة" },
  compoundTitle: { en: "Why starting early matters", ar: "لماذا البداية المبكرة مهمة" },
  compoundBody: {
    en: "Investing a fixed amount every month for 25 years, at an illustrative 8% a year with profits reinvested, turns about 30,000 paid in into about 90,900. Most of the result is growth on growth. This is an illustration, not a forecast.",
    ar: "استثمار مبلغ ثابت كل شهر لمدة 25 سنة، بعائد توضيحي 8% سنويًا مع إعادة استثمار الأرباح، يحوّل حوالي 30,000 دفعتها إلى حوالي 90,900. أغلب النتيجة نمو على النمو. هذا مثال توضيحي وليس توقعًا.",
  },
  rulesTitle: { en: "Two rules to remember", ar: "قاعدتان لا تنسَهما" },
  rule1: {
    en: "Don't lose money: don't invest in what you don't understand, or money you may need soon.",
    ar: "لا تخسر المال: لا تستثمر في ما لا تفهمه، ولا في مال قد تحتاجه قريبًا.",
  },
  rule2: {
    en: "Protect first: a 50% loss needs a 100% gain just to get back to zero.",
    ar: "الحماية قبل الربح: خسارة 50% تحتاج ربحًا 100% فقط لتعود إلى الصفر.",
  },
  disclaimer: {
    en: "Educational only. This is not financial or Shariah advice, and not a recommendation to buy or sell any security. Figures are approximate, and past performance does not guarantee future results. Check official sources and consult a licensed advisor before deciding.",
    ar: "مادة تعليمية فقط. ليست استشارة مالية أو شرعية، ولا توصية بشراء أو بيع أي ورقة مالية. الأرقام تقريبية، والأداء السابق لا يضمن المستقبل. راجع المصادر الرسمية واستشر مختصًا مرخّصًا قبل القرار.",
  },
  source: {
    en: "Based on your PDF “Building an investment portfolio” (course 201).",
    ar: "مبنية على ملزمتك «بناء المحفظة الاستثمارية» (دورة 201).",
  },
};

export const STEPS: { title: Bi; body: Bi }[] = [
  {
    title: { en: "Build your emergency fund first", ar: "ابنِ صندوق الطوارئ أولًا" },
    body: {
      en: "Keep 3 months of expenses in cash before you invest. It stops you from selling investments in a crisis.",
      ar: "احتفظ بمصاريف 3 أشهر نقدًا قبل أي استثمار. يمنعك من بيع استثماراتك وقت الأزمات.",
    },
  },
  {
    title: { en: "Split your monthly income 70 / 20 / 10", ar: "قسّم دخلك الشهري 70 / 20 / 10" },
    body: {
      en: "70% for expenses, 20% for loan repayment, 10% for saving and investing. Pay yourself first.",
      ar: "70% للمصاريف، و20% لسداد القرض، و10% للادخار والاستثمار. ادفع لنفسك أولًا.",
    },
  },
  {
    title: { en: "Send the 10% to the emergency fund", ar: "وجّه ال10% إلى صندوق الطوارئ" },
    body: {
      en: "Until you reach the 3-month target, the 10% goes to the fund, not the market.",
      ar: "حتى تصل إلى هدف 3 أشهر، تذهب ال10% إلى الصندوق لا إلى السوق.",
    },
  },
  {
    title: { en: "Invest the 10% once the fund is full", ar: "استثمر ال10% بعد اكتمال الصندوق" },
    body: {
      en: "When the fund is complete, the same 10% becomes your monthly investment.",
      ar: "عند اكتمال الصندوق، تصبح نفس ال10% استثمارك الشهري.",
    },
  },
  {
    title: { en: "Choose your portfolio type", ar: "اختر نوع المحفظة" },
    body: {
      en: "Income, preservation, growth or balanced. Most people start with balanced.",
      ar: "دخل، أو حفظ مال، أو نمو، أو متوازنة. أغلب الناس يبدؤون بالمتوازنة.",
    },
  },
  {
    title: { en: "Allocate like a team", ar: "وزّع المحفظة كفريق" },
    body: {
      en: "Goalkeeper 10%, defence 40%, midfield 30%, attack 20%. Each line has a job.",
      ar: "الحارس 10%، والدفاع 40%، والوسط 30%، والهجوم 20%. لكل خط دور.",
    },
  },
  {
    title: { en: "Buy a fixed amount every month (DCA)", ar: "اشترِ مبلغًا ثابتًا كل شهر (DCA)" },
    body: {
      en: "Invest the same amount every month, whatever the price. Drops become buying chances.",
      ar: "استثمر المبلغ نفسه كل شهر مهما كان السعر. النزول يصير فرصة شراء.",
    },
  },
  {
    title: { en: "Track everything and review yearly", ar: "سجّل كل شيء وراجع سنويًا" },
    body: {
      en: "Record every purchase in one place. Once a year, bring your percentages back to the plan.",
      ar: "سجّل كل عملية في مكان واحد. مرة في السنة أعد نسبك إلى الخطة الأصلية.",
    },
  },
];

export const ALLOCATION: { key: string; pct: number; name: Bi; role: Bi; examples: Bi }[] = [
  {
    key: "goal",
    pct: 10,
    name: { en: "Goalkeeper", ar: "الحارس" },
    role: { en: "Stability against crises", ar: "استقرار ضد الأزمات" },
    examples: { en: "Gold, silver, REIT, deposit", ar: "ذهب، فضة، ريت، وديعة" },
  },
  {
    key: "defence",
    pct: 40,
    name: { en: "Defence", ar: "الدفاع" },
    role: { en: "Safety and steady income", ar: "أمان وأرباح مستقرة" },
    examples: { en: "Islamic index funds, stable companies", ar: "صناديق مؤشرات إسلامية، شركات مستقرة" },
  },
  {
    key: "midfield",
    pct: 30,
    name: { en: "Midfield", ar: "الوسط" },
    role: { en: "Balanced growth", ar: "نمو متوازن" },
    examples: { en: "Established tech companies, broad equity funds", ar: "شركات تقنية راسخة، صناديق أسهم عامة" },
  },
  {
    key: "attack",
    pct: 20,
    name: { en: "Attack", ar: "الهجوم" },
    role: { en: "Higher risk, higher reward. The loss is capped at its share.", ar: "مخاطرة أعلى وربح أعلى. الخسارة محصورة بنسبته." },
    examples: { en: "Emerging markets, growth companies", ar: "أسواق ناشئة، شركات نامية" },
  },
];

export const PORTFOLIOS: { name: Bi; desc: Bi; recommended?: boolean }[] = [
  {
    name: { en: "Income", ar: "محفظة الدخل" },
    desc: {
      en: "Regular income from dividends and rent (REITs, sukuk). Slow growth.",
      ar: "دخل منتظم من الأرباح والإيجارات (ريت وصكوك). نمو بطيء.",
    },
  },
  {
    name: { en: "Preservation", ar: "محفظة الحفظ" },
    desc: {
      en: "Protect existing wealth first. Lower risk, lower growth.",
      ar: "حماية الثروة الموجودة أولًا. مخاطرة أقل ونمو أقل.",
    },
  },
  {
    name: { en: "Growth", ar: "محفظة النمو" },
    desc: {
      en: "For a long horizon and a tolerance for big swings. Can fall 30–50% in a bad year.",
      ar: "لأفق زمني طويل وتحمّل للتقلبات. قد تنخفض 30–50% في سنة سيئة.",
    },
  },
  {
    name: { en: "Balanced", ar: "المحفظة المتوازنة" },
    desc: {
      en: "A mix of stability, income and growth. Suits most people.",
      ar: "مزيج من الاستقرار والدخل والنمو. تناسب أغلب الناس.",
    },
    recommended: true,
  },
];

export const FUNDS: { code: string; tracks: Bi; fee: string; listed: Bi }[] = [
  {
    code: "SPUS",
    tracks: { en: "Largest US companies, Shariah-screened (~200)", ar: "أكبر الشركات الأمريكية، مفحوصة شرعيًا (~200 شركة)" },
    fee: "0.45%",
    listed: { en: "US", ar: "أمريكا" },
  },
  {
    code: "HLAL",
    tracks: { en: "US stocks, FTSE USA Shariah index", ar: "الأسهم الأمريكية حسب مؤشر FTSE USA الشرعي" },
    fee: "0.50%",
    listed: { en: "US", ar: "أمريكا" },
  },
  {
    code: "ISWD",
    tracks: { en: "Developed-market stocks worldwide (~390)", ar: "أسهم الدول المتقدمة حول العالم (~390 شركة)" },
    fee: "0.30%",
    listed: { en: "London", ar: "لندن" },
  },
  {
    code: "ISDE",
    tracks: { en: "Emerging-market Islamic stocks", ar: "أسهم الأسواق الناشئة الإسلامية" },
    fee: "—",
    listed: { en: "London", ar: "لندن" },
  },
  {
    code: "SPTE",
    tracks: { en: "Global Shariah technology companies", ar: "شركات التكنولوجيا العالمية الشرعية" },
    fee: "0.55%",
    listed: { en: "US", ar: "أمريكا" },
  },
  {
    code: "SPRE",
    tracks: { en: "Global Shariah REITs", ar: "صناديق الريت العالمية الشرعية" },
    fee: "0.55%",
    listed: { en: "US", ar: "أمريكا" },
  },
  {
    code: "SPSK",
    tracks: { en: "Global sukuk", ar: "الصكوك العالمية" },
    fee: "0.55%",
    listed: { en: "US", ar: "أمريكا" },
  },
];

export const MISTAKES: Bi[] = [
  {
    en: "Selling in a panic. A fall is normal; selling turns a paper loss into a real one.",
    ar: "البيع وقت الذعر. النزول طبيعي، والبيع يحوّل الخسارة المؤقتة إلى خسارة حقيقية.",
  },
  {
    en: "CFDs instead of real shares. You don't own the asset, and most retail accounts lose money.",
    ar: "عقود الفروقات (CFD) بدل الأسهم. لا تملك الأصل، وأغلب الحسابات الفردية تخسر.",
  },
  {
    en: "Chasing the trend. A stock everyone is talking about has often already risen.",
    ar: "مطاردة الترند. السهم الذي يتحدث عنه الجميع غالبًا ارتفع قبلها.",
  },
  {
    en: "Checking prices daily. Once a month, on your buying day, is enough.",
    ar: "متابعة الأسعار يوميًا. مرة في الشهر، يوم الشراء، تكفي.",
  },
];
