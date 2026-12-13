import type { Lang } from "@/lib/i18n";

/* ---------- Money quotes ---------- */

export type Quote = { text: Record<Lang, string>; by: Record<Lang, string> };

// Attributions are the commonly cited sources; some sayings are widely attributed rather than verified.
export const QUOTES: Quote[] = [
  {
    text: { en: "Price is what you pay. Value is what you get.", ar: "السعر ما تدفعه، والقيمة ما تحصل عليه." },
    by: { en: "Warren Buffett", ar: "وارن بافيت" },
  },
  {
    text: {
      en: "The stock market is a device for transferring money from the impatient to the patient.",
      ar: "سوق الأسهم وسيلة لنقل المال من العجولين إلى الصبورين.",
    },
    by: { en: "Warren Buffett", ar: "وارن بافيت" },
  },
  {
    text: {
      en: "It's not how much money you make, but how much money you keep.",
      ar: "ليس المهم كم تكسب، بل كم تحتفظ به.",
    },
    by: { en: "Robert Kiyosaki (widely attributed)", ar: "روبرت كيوساكي (منسوب إليه)" },
  },
  {
    text: {
      en: "Compound interest is the eighth wonder of the world.",
      ar: "الفائدة المركّبة هي عجيبة العالم الثامنة.",
    },
    by: { en: "Often attributed to Albert Einstein (unverified)", ar: "منسوبة غالبًا لألبرت أينشتاين (غير موثّق)" },
  },
  {
    text: { en: "Do not save what is left after spending; spend what is left after saving.", ar: "لا تدّخر ما يبقى بعد الإنفاق، بل أنفق ما يبقى بعد الادخار." },
    by: { en: "Widely attributed to Warren Buffett", ar: "منسوب على نطاق واسع إلى وارن بافيت" },
  },
  {
    text: { en: "A penny saved is a penny earned.", ar: "الدرهم المدّخر هو درهم مكسوب." },
    by: { en: "Benjamin Franklin (attributed)", ar: "بنجامين فرانكلين (منسوب)" },
  },
  {
    text: { en: "The best time to plant a tree was 20 years ago. The second best time is now.", ar: "أفضل وقت لزراعة شجرة كان قبل عشرين سنة، وثاني أفضل وقت هو الآن." },
    by: { en: "Chinese proverb", ar: "مثل صيني" },
  },
  {
    text: { en: "Savings is the first step to financial freedom.", ar: "الادخار هو الخطوة الأولى نحو الحرية المالية." },
    by: { en: "Common saying", ar: "قول شائع" },
  },
  {
    text: { en: "Economy is half of livelihood.", ar: "الاقتصاد نصف المعيشة." },
    by: { en: "Arabic proverb", ar: "مثل عربي" },
  },
  {
    text: { en: "Prevention is better than cure: a dirham saved today spares a hundred tomorrow.", ar: "درهم وقاية خير من قنطار علاج." },
    by: { en: "Arabic proverb (adapted)", ar: "مثل عربي" },
  },
  {
    text: { en: "Do not put all your eggs in one basket.", ar: "لا تضع كل بيضك في سلة واحدة." },
    by: { en: "Common proverb", ar: "مثل شائع" },
  },
  {
    text: { en: "Know what you own, and know why you own it.", ar: "اعرف ما تملكه، واعرف لماذا تملكه." },
    by: { en: "Peter Lynch (paraphrased)", ar: "بيتر لينش (بتصرف)" },
  },
];

/* ---------- Investing ideas ---------- */

export type Idea = {
  id: string;
  title: Record<Lang, string>;
  summary: Record<Lang, string>;
  risk: "low" | "medium" | "high";
  learn: string; // reference page to learn more
};

export const IDEAS: Idea[] = [
  {
    id: "index",
    title: { en: "Index funds & ETFs", ar: "صناديق المؤشرات والـ ETF" },
    summary: {
      en: "Own a small piece of hundreds of companies at once, with low fees. A common starting point for long-term investors.",
      ar: "تمتلك جزءًا صغيرًا من مئات الشركات دفعة واحدة برسوم منخفضة. نقطة بداية شائعة للمستثمرين على المدى الطويل.",
    },
    risk: "medium",
    learn: "https://www.investopedia.com/search?q=index+fund",
  },
  {
    id: "savings",
    title: { en: "Emergency savings account", ar: "حساب توفير للطوارئ" },
    summary: {
      en: "Keep 3–6 months of expenses somewhere safe and easy to reach before investing in riskier assets.",
      ar: "احتفظ بمصروفات 3 إلى 6 أشهر في مكان آمن وسهل الوصول قبل الاستثمار في أصول أكثر مخاطرة.",
    },
    risk: "low",
    learn: "https://www.investor.gov/introduction-investing",
  },
  {
    id: "bonds",
    title: { en: "Government bonds & sukuk", ar: "السندات الحكومية والصكوك" },
    summary: {
      en: "Lend money to a government or company in return for regular interest. Usually steadier than stocks.",
      ar: "أقرض المال لحكومة أو شركة مقابل فائدة منتظمة. عادةً أكثر استقرارًا من الأسهم.",
    },
    risk: "low",
    learn: "https://www.investopedia.com/search?q=sukuk",
  },
  {
    id: "dividends",
    title: { en: "Dividend stocks", ar: "أسهم توزيعات الأرباح" },
    summary: {
      en: "Shares in established companies that pay part of their profits to shareholders regularly.",
      ar: "أسهم في شركات راسخة توزع جزءًا من أرباحها على المساهمين بانتظام.",
    },
    risk: "medium",
    learn: "https://www.investopedia.com/search?q=dividend+stocks",
  },
  {
    id: "gold",
    title: { en: "Gold", ar: "الذهب" },
    summary: {
      en: "A traditional store of value that often moves differently from stocks. Price can still swing a lot.",
      ar: "مخزن تقليدي للقيمة يتحرك غالبًا بشكل مختلف عن الأسهم. لكن سعره قد يتقلب كثيرًا.",
    },
    risk: "medium",
    learn: "https://www.investopedia.com/search?q=gold+investing",
  },
  {
    id: "reits",
    title: { en: "Real estate (REITs)", ar: "العقارات (REITs)" },
    summary: {
      en: "Invest in property without buying a building. REITs pay out most of their rental income to investors.",
      ar: "استثمر في العقارات دون شراء مبنى. تدفع صناديق الـ REITs معظم دخل الإيجار للمستثمرين.",
    },
    risk: "medium",
    learn: "https://www.investopedia.com/search?q=reit",
  },
  {
    id: "retirement",
    title: { en: "Retirement accounts", ar: "حسابات التقاعد" },
    summary: {
      en: "Long-term accounts that often offer tax advantages. Check the rules in your country before choosing.",
      ar: "حسابات طويلة الأجل غالبًا ما تقدم مزايا ضريبية. تحقق من القواعد في بلدك قبل الاختيار.",
    },
    risk: "low",
    learn: "https://www.investor.gov/financial-tools-calculators",
  },
  {
    id: "business",
    title: { en: "Your own small business", ar: "مشروعك الصغير الخاص" },
    summary: {
      en: "Invest time and money into a venture you control. Potentially high reward, but most small businesses need careful planning.",
      ar: "استثمر وقتك ومالك في مشروع تديره بنفسك. عائده قد يكون مرتفعًا، لكن معظم المشروعات الصغيرة تحتاج تخطيطًا دقيقًا.",
    },
    risk: "high",
    learn: "https://www.sba.gov/business-guide",
  },
  {
    id: "crypto",
    title: { en: "Cryptocurrency", ar: "العملات المشفرة" },
    summary: {
      en: "Very volatile and speculative. Only invest what you can afford to lose completely.",
      ar: "شديدة التقلب والمضاربة. استثمر فقط ما يمكنك خسارته بالكامل.",
    },
    risk: "high",
    learn: "https://www.investor.gov/introduction-investing/investing-basics/investment-products/digital-assets",
  },
];

/* ---------- Videos & courses ---------- */

export type VideoLink = { title: string; url: string; note: Record<Lang, string> };

export const VIDEOS: Record<Lang, VideoLink[]> = {
  en: [
    {
      title: "Investing for beginners (YouTube course list)",
      url: "https://classcentral.com/course/youtube-investing-for-beginners-80142",
      note: {
        en: "A free YouTube series covering index funds, ETFs, bonds and how to start.",
        ar: "سلسلة مجانية على يوتيوب تغطي صناديق المؤشرات والـ ETF والسندات وكيفية البدء.",
      },
    },
    {
      title: "Search YouTube: investing for beginners",
      url: "https://www.youtube.com/results?search_query=investing+for+beginners",
      note: {
        en: "Browse the latest beginner videos and pick the ones that explain things clearly to you.",
        ar: "تصفح أحدث فيديوهات المبتدئين واختر ما يشرح الأمور بوضوح بالنسبة لك.",
      },
    },
    {
      title: "Search YouTube: index funds explained",
      url: "https://www.youtube.com/results?search_query=index+funds+explained",
      note: {
        en: "Short explainers on how index funds and ETFs work.",
        ar: "شروحات قصيرة عن طريقة عمل صناديق المؤشرات والـ ETF.",
      },
    },
    {
      title: "Investing 101 (free course)",
      url: "https://www.etoro.com/investing/investing-101",
      note: {
        en: "Written course on how markets work and how to build and manage a portfolio.",
        ar: "دورة مكتوبة عن كيفية عمل الأسواق وبناء المحفظة وإدارتها.",
      },
    },
  ],
  ar: [
    {
      title: "مبادئ الاستثمار من الصفر (m3aarf)",
      url: "https://www.m3aarf.com/lesson/317248-video",
      note: {
        en: "A 29-lesson Arabic course introducing stocks, bonds, funds and real estate.",
        ar: "دورة عربية من 29 درسًا تعرّف بالأسهم والسندات والصناديق والعقارات.",
      },
    },
    {
      title: "الاستثمار 101 (أكاديمية eToro بالعربية)",
      url: "https://www.etoro.com/ar/academy/courses/investing-101/",
      note: {
        en: "An Arabic beginner course of about an hour, in 10 lessons.",
        ar: "دورة عربية للمبتدئين مدتها ساعة تقريبًا، في 10 دروس.",
      },
    },
    {
      title: "ابحث في يوتيوب: الاستثمار للمبتدئين",
      url: "https://www.youtube.com/results?search_query=%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D8%AB%D9%85%D8%A7%D8%B1+%D9%84%D9%84%D9%85%D8%A8%D8%AA%D8%AF%D8%A6%D9%8A%D9%86",
      note: {
        en: "Search results in Arabic. Look for recent videos from channels you trust.",
        ar: "نتائج بحث بالعربية. ابحث عن فيديوهات حديثة من قنوات تثق بها.",
      },
    },
  ],
};

/* ---------- Built-in category names in Arabic ---------- */

export const CATEGORY_AR: Record<string, string> = {
  Groceries: "بقالة",
  "Dining out": "مطاعم",
  Rent: "إيجار",
  Utilities: "خدمات (كهرباء/ماء)",
  "Phone & internet": "هاتف وإنترنت",
  Transport: "مواصلات",
  Fuel: "وقود",
  Shopping: "تسوق",
  Clothing: "ملابس",
  Entertainment: "ترفيه",
  Subscriptions: "اشتراكات",
  Health: "صحة",
  Education: "تعليم",
  Travel: "سفر",
  Gifts: "هدايا",
  Insurance: "تأمين",
  Savings: "ادخار",
  Other: "أخرى",
  Salary: "راتب",
  Freelance: "عمل حر",
  Bonus: "مكافأة",
  Investments: "استثمارات",
  Business: "تجارة",
  Gift: "هدية",
  Refund: "استرداد",
};

/* ---------- Recommended finance books ---------- */

export type Book = {
  title: string;
  author: string;
  year: number;
  summary: Record<Lang, string>;
};

// A curated shortlist of widely read finance books. Not an official ranking.
export const BOOKS: Book[] = [
  {
    title: "The Intelligent Investor",
    author: "Benjamin Graham",
    year: 1949,
    summary: {
      en: "The classic on value investing and staying disciplined. Warren Buffett has called it the best book on investing.",
      ar: "الكتاب الكلاسيكي في الاستثمار بالقيمة والالتزام بالانضباط. وصفه وارن بافيت بأنه أفضل كتاب عن الاستثمار.",
    },
  },
  {
    title: "The Psychology of Money",
    author: "Morgan Housel",
    year: 2020,
    summary: {
      en: "Short stories on how behaviour, luck and patience shape wealth more than knowledge alone.",
      ar: "قصص قصيرة عن كيف يشكّل السلوك والحظ والصبر الثروة أكثر من المعرفة وحدها.",
    },
  },
  {
    title: "A Random Walk Down Wall Street",
    author: "Burton Malkiel",
    year: 1973,
    summary: {
      en: "Explains why most professional stock pickers struggle to beat the market, and makes the case for index investing.",
      ar: "يشرح لماذا يواجه معظم محترفي اختيار الأسهم صعوبة في هزيمة السوق، ويدافع عن الاستثمار في المؤشرات.",
    },
  },
  {
    title: "The Little Book of Common Sense Investing",
    author: "John C. Bogle",
    year: 2007,
    summary: {
      en: "The founder of Vanguard's case for low-cost index funds held for the long term.",
      ar: "حجة مؤسس فانغارد لصالح صناديق المؤشرات منخفضة التكلفة والاحتفاظ بها لفترة طويلة.",
    },
  },
  {
    title: "One Up On Wall Street",
    author: "Peter Lynch",
    year: 1989,
    summary: {
      en: "Shows how everyday observation can give an investor an edge when researching companies.",
      ar: "يوضح كيف يمكن للملاحظة اليومية أن تمنح المستثمر ميزة عند دراسة الشركات.",
    },
  },
  {
    title: "Common Stocks and Uncommon Profits",
    author: "Philip Fisher",
    year: 1958,
    summary: {
      en: "A foundational guide to spotting high-quality growth companies and holding them for a long time.",
      ar: "دليل أساسي لاكتشاف الشركات النامية عالية الجودة والاحتفاظ بأسهمها لفترة طويلة.",
    },
  },
  {
    title: "The Simple Path to Wealth",
    author: "JL Collins",
    year: 2016,
    summary: {
      en: "A plain-language plan: spend less than you earn, invest in low-cost index funds, and stay the course.",
      ar: "خطة بلغة بسيطة: أنفق أقل مما تكسب، واستثمر في صناديق المؤشرات منخفضة التكلفة، واستمر على النهج.",
    },
  },
  {
    title: "The Millionaire Next Door",
    author: "Thomas J. Stanley & William D. Danko",
    year: 1996,
    summary: {
      en: "Research on the habits of wealthy households: modest lifestyles, steady saving and living below their means.",
      ar: "أبحاث عن عادات الأسر الثرية: نمط حياة متواضع، وادخار ثابت، والعيش أقل من الدخل.",
    },
  },
  {
    title: "The Richest Man in Babylon",
    author: "George S. Clason",
    year: 1926,
    summary: {
      en: "Parables that teach the basics of saving, paying yourself first and making money work for you.",
      ar: "حكايات تعلّم أساسيات الادخار، والبدء بالادخار لنفسك أولًا، وجعل المال يعمل لصالحك.",
    },
  },
  {
    title: "Rich Dad Poor Dad",
    author: "Robert T. Kiyosaki",
    year: 1997,
    summary: {
      en: "Popular introduction to assets versus liabilities and financial mindset. Some of its advice is debated, so read it critically.",
      ar: "مقدمة شعبية للفرق بين الأصول والخصوم وللعقلية المالية. بعض نصائحه محل جدل، فاقرأه بعين ناقدة.",
    },
  },
  {
    title: "I Will Teach You to Be Rich",
    author: "Ramit Sethi",
    year: 2009,
    summary: {
      en: "A practical six-week plan that automates saving, investing and spending on what you value.",
      ar: "خطة عملية من ستة أسابيع تؤتمت الادخار والاستثمار والإنفاق على ما تقدّره.",
    },
  },
  {
    title: "The Little Book That Still Beats the Market",
    author: "Joel Greenblatt",
    year: 2005,
    summary: {
      en: "A simple formula that ranks companies by earnings yield and return on capital, explained for beginners.",
      ar: "معادلة بسيطة تصنّف الشركات حسب عائد الأرباح والعائد على رأس المال، مشروحة للمبتدئين.",
    },
  },
  {
    title: "Security Analysis",
    author: "Benjamin Graham & David Dodd",
    year: 1934,
    summary: {
      en: "The original, more technical text on analysing securities. Heavier reading, best after the basics.",
      ar: "النص الأصلي الأكثر تقنية في تحليل الأوراق المالية. قراءة أثقل، ومناسبة بعد إتقان الأساسيات.",
    },
  },
];
