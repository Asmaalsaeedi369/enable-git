"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Lang = "en" | "ar";

const STORAGE_KEY = "budget-tracker:lang";

const en = {
  appEyebrow: "Personal finance",
  appTitle: "Budget Tracker",
  appTagline: "Track every dollar · saved to your account",
  navBudget: "Budget",
  navInvesting: "Investing",
  signOut: "Sign out",
  language: "Language",
  loading: "Loading your budget…",
  loadingData: "Loading your data…",
  connectTitle: "Connect Supabase",
  connectBody: "Copy .env.example to .env.local and add your project URL and anon key, then restart the dev server.",
  // Auth
  signIn: "Sign in",
  createAccount: "Create account",
  continueGoogle: "Continue with Google",
  continueApple: "Continue with Apple",
  orEmail: "or with email",
  email: "Email",
  password: "Password",
  passwordRules: "Password requirements",
  pleaseWait: "Please wait…",
  confirmEmail: "Check your email to confirm your account, then sign in.",
  passwordNotMet: "Your password does not meet all the requirements yet.",
  rule_length: "At least 8 characters",
  rule_upper: "One uppercase letter (A–Z)",
  rule_lower: "One lowercase letter (a–z)",
  rule_digit: "One number (0–9)",
  rule_symbol: "One symbol (e.g. ! @ # $ %)",
  // Quote
  newQuote: "Another quote",
  quoteLabel: "Money wisdom",
  // Budget
  currency: "Currency",
  month: "Month",
  today: "Today",
  prevMonth: "Previous month",
  nextMonth: "Next month",
  income: "Income",
  expenses: "Expenses",
  balance: "Balance",
  savedPct: "saved",
  spendingByCategory: "Spending by category",
  spent: "Spent",
  addSpendingHint: "Add an expense to see your spending breakdown.",
  addTransaction: "Add transaction",
  saving: "Saving…",
  amount: "Amount",
  date: "Date",
  category: "Category",
  note: "Note (optional)",
  expense: "Expense",
  incomeType: "Income",
  addOwnCategory: "Add your own category",
  newCategoryPlaceholder: "e.g. Pets, Charity, Side project",
  newCategoryName: "New category name",
  add: "Add",
  typeCategoryName: "Type a name for the new category.",
  clickAddFirst: "Click Add next to the new category name first.",
  enterAmount: "Enter an amount greater than 0.",
  pickDate: "Pick a date.",
  monthlyBudgets: "Monthly budgets",
  budgetHint: "Set a limit per expense category. Leave blank to remove.",
  colCategory: "Category",
  colBudget: "Budget",
  colSpent: "Spent",
  colProgress: "Progress",
  noLimit: "No limit set",
  noLimitPlaceholder: "No limit",
  budgetLimitAria: "Monthly budget limit",
  transactionsTitle: "Transactions",
  showingDay: "Showing {day} only",
  showWholeMonth: "Show whole month",
  noTxDay: "No {currency} transactions on this day yet.",
  noTxMonth: "No {currency} transactions this month yet.",
  colDate: "Date",
  colNote: "Note",
  colAmount: "Amount",
  delete: "Delete",
  deleteAria: "Delete transaction",
  resetAll: "Reset all data",
  confirmResetAll: "Delete all transactions, budgets and custom categories? This cannot be undone.",
  // Calendar
  calHint: "Tap a day to see it",
  calIn: "In",
  calOut: "Out",
  calNoTx: "No transactions",
  calMonthIn: "In this month",
  calMonthOut: "Out this month",
  calDayClear: "Clear",
  weekdays: "Sun,Mon,Tue,Wed,Thu,Fri,Sat",
  // Investing
  invTitle: "Investing",
  invTagline: "Ideas, your holdings, and where to learn more",
  invIdeasTitle: "Investing ideas",
  invRisk: "Risk",
  risk_low: "Low",
  risk_medium: "Medium",
  risk_high: "High",
  learnMore: "Learn more",
  invHoldingsTitle: "My investments",
  invEmpty: "No investments yet. Add one below to track its progress.",
  invInvested: "Invested",
  invValue: "Current value",
  invGain: "Gain / loss",
  invTarget: "Goal",
  invProgress: "Progress to goal",
  invOpen: "Open asset",
  invUpdate: "Update value",
  invDelete: "Remove",
  invAddTitle: "Add an investment",
  invName: "Name",
  invKind: "Type",
  invInvestedAmt: "Amount invested",
  invCurrentAmt: "Current value",
  invTargetAmt: "Goal (optional)",
  invLink: "Link to the asset (optional)",
  invLinkHint: "Paste a full link, e.g. https://…",
  invStarted: "Start date",
  invSave: "Save investment",
  invNeedName: "Enter a name for the investment.",
  invBadLink: "The link must start with https:// or http://",
  invTotals: "Portfolio",
  invTotalInvested: "Total invested",
  invTotalValue: "Total value",
  invTotalGain: "Total gain",
  videosTitle: "Learn with videos & courses",
  videosHint: "Search links and course pages — browse them to find the videos you like best.",
  videosEn: "English",
  videosAr: "Arabic (العربية)",
  kind_stock: "Stock",
  kind_etf: "ETF / index fund",
  kind_fund: "Mutual fund",
  kind_bond: "Bond / sukuk",
  kind_gold: "Gold",
  kind_realestate: "Real estate",
  kind_crypto: "Crypto",
  kind_savings: "Savings account",
  kind_business: "Business",
  kind_other: "Other",
  // Errors
  errGeneric: "Something went wrong.",
  username: "Username",
  usernameHint: "3–20 letters, numbers or underscores. Shown in the app.",
  usernameInvalid: "Username must be 3–20 letters, numbers or underscores.",
  greeting: "Hello, {name}",
  welcomeSmart: "Welcome to your smart tracker",
  booksTitle: "Recommended books",
  booksHint: "A curated shortlist of widely read finance books. Each link opens the book on Open Library.",
  bookBy: "by",
  readOnline: "Find this book",
  navLearn: "Learn & Grow",
  prevQuote: "Previous quote",
  nextQuote: "Next quote",
  comingSoon: "Coming soon",
  navMedia: "Photos & videos",
  forgotPassword: "Forgot password?",
  forgotIntro: "Enter your email and we'll send you a link to choose a new password.",
  sendReset: "Send reset link",
  resetSent: "If an account exists for this email, a reset link is on its way. Check your inbox.",
  backToSignIn: "Back to sign in",
  setNewPassword: "Choose a new password",
  saveNewPassword: "Save new password",
  receiptAttach: "Attach receipt photo (optional)",
  receiptView: "View receipt",
  receiptOnlyImages: "Only image files can be uploaded.",
  receiptTooLarge: "The image must be 5 MB or smaller.",
};

type Dict = typeof en;
type Key = keyof Dict;

const ar: Dict = {
  appEyebrow: "إدارة مالية شخصية",
  appTitle: "متتبع الميزانية",
  appTagline: "تتبّع كل دينار ودرهم · محفوظ في حسابك",
  navBudget: "الميزانية",
  navInvesting: "الاستثمار",
  signOut: "تسجيل الخروج",
  language: "اللغة",
  loading: "جارٍ تحميل ميزانيتك…",
  loadingData: "جارٍ تحميل بياناتك…",
  connectTitle: "اربط Supabase",
  connectBody: "انسخ ملف .env.example إلى .env.local وأضف رابط المشروع والمفتاح العام ثم أعد تشغيل الخادم.",
  signIn: "تسجيل الدخول",
  createAccount: "إنشاء حساب",
  continueGoogle: "المتابعة باستخدام Google",
  continueApple: "المتابعة باستخدام Apple",
  orEmail: "أو بالبريد الإلكتروني",
  email: "البريد الإلكتروني",
  password: "كلمة المرور",
  passwordRules: "شروط كلمة المرور",
  pleaseWait: "يرجى الانتظار…",
  confirmEmail: "تحقق من بريدك الإلكتروني لتأكيد الحساب، ثم سجّل الدخول.",
  passwordNotMet: "كلمة المرور لا تستوفي جميع الشروط بعد.",
  rule_length: "8 أحرف على الأقل",
  rule_upper: "حرف كبير واحد (A–Z)",
  rule_lower: "حرف صغير واحد (a–z)",
  rule_digit: "رقم واحد (0–9)",
  rule_symbol: "رمز واحد (مثل ! @ # $ %)",
  newQuote: "اقتباس آخر",
  quoteLabel: "حكمة مالية",
  currency: "العملة",
  month: "الشهر",
  today: "اليوم",
  prevMonth: "الشهر السابق",
  nextMonth: "الشهر التالي",
  income: "الدخل",
  expenses: "المصروفات",
  balance: "الرصيد",
  savedPct: "مُدّخَر",
  spendingByCategory: "الإنفاق حسب الفئة",
  spent: "المصروف",
  addSpendingHint: "أضف مصروفًا لترى تفصيل إنفاقك.",
  addTransaction: "إضافة عملية",
  saving: "جارٍ الحفظ…",
  amount: "المبلغ",
  date: "التاريخ",
  category: "الفئة",
  note: "ملاحظة (اختياري)",
  expense: "مصروف",
  incomeType: "دخل",
  addOwnCategory: "أضف فئتك الخاصة",
  newCategoryPlaceholder: "مثل: حيوانات أليفة، تبرعات، مشروع جانبي",
  newCategoryName: "اسم الفئة الجديدة",
  add: "إضافة",
  typeCategoryName: "اكتب اسمًا للفئة الجديدة.",
  clickAddFirst: "اضغط إضافة بجانب اسم الفئة الجديدة أولًا.",
  enterAmount: "أدخل مبلغًا أكبر من 0.",
  pickDate: "اختر تاريخًا.",
  monthlyBudgets: "الميزانيات الشهرية",
  budgetHint: "حدد حدًا لكل فئة مصروفات. اتركه فارغًا للإزالة.",
  colCategory: "الفئة",
  colBudget: "الميزانية",
  colSpent: "المصروف",
  colProgress: "التقدم",
  noLimit: "لا يوجد حد",
  noLimitPlaceholder: "بلا حد",
  budgetLimitAria: "حد الميزانية الشهري",
  transactionsTitle: "العمليات",
  showingDay: "عرض {day} فقط",
  showWholeMonth: "عرض الشهر كاملًا",
  noTxDay: "لا توجد عمليات {currency} في هذا اليوم بعد.",
  noTxMonth: "لا توجد عمليات {currency} هذا الشهر بعد.",
  colDate: "التاريخ",
  colNote: "ملاحظة",
  colAmount: "المبلغ",
  delete: "حذف",
  deleteAria: "حذف العملية",
  resetAll: "إعادة ضبط كل البيانات",
  confirmResetAll: "هل تريد حذف كل العمليات والميزانيات والفئات المخصصة؟ لا يمكن التراجع.",
  calHint: "اضغط على يوم لعرضه",
  calIn: "دخل",
  calOut: "خرج",
  calNoTx: "لا توجد عمليات",
  calMonthIn: "دخل هذا الشهر",
  calMonthOut: "خرج هذا الشهر",
  calDayClear: "إلغاء التحديد",
  weekdays: "أحد,اثنين,ثلاثاء,أربعاء,خميس,جمعة,سبت",
  invTitle: "الاستثمار",
  invTagline: "أفكار استثمارية، واستثماراتك، ومكان التعلم أكثر",
  invIdeasTitle: "أفكار استثمارية",
  invRisk: "المخاطرة",
  risk_low: "منخفضة",
  risk_medium: "متوسطة",
  risk_high: "مرتفعة",
  learnMore: "اعرف المزيد",
  invHoldingsTitle: "استثماراتي",
  invEmpty: "لا توجد استثمارات بعد. أضف واحدًا بالأسفل لتتبع تقدمه.",
  invInvested: "المبلغ المستثمر",
  invValue: "القيمة الحالية",
  invGain: "الربح / الخسارة",
  invTarget: "الهدف",
  invProgress: "التقدم نحو الهدف",
  invOpen: "فتح الأصل",
  invUpdate: "تحديث القيمة",
  invDelete: "إزالة",
  invAddTitle: "إضافة استثمار",
  invName: "الاسم",
  invKind: "النوع",
  invInvestedAmt: "المبلغ المستثمر",
  invCurrentAmt: "القيمة الحالية",
  invTargetAmt: "الهدف (اختياري)",
  invLink: "رابط الأصل (اختياري)",
  invLinkHint: "الصق الرابط الكامل، مثل https://…",
  invStarted: "تاريخ البداية",
  invSave: "حفظ الاستثمار",
  invNeedName: "أدخل اسمًا للاستثمار.",
  invBadLink: "يجب أن يبدأ الرابط بـ https:// أو http://",
  invTotals: "المحفظة",
  invTotalInvested: "إجمالي المستثمر",
  invTotalValue: "إجمالي القيمة",
  invTotalGain: "إجمالي الربح",
  videosTitle: "تعلّم بالفيديو والدورات",
  videosHint: "روابط بحث ودورات — تصفحها لتجد الفيديوهات الأنسب لك.",
  videosEn: "الإنجليزية",
  videosAr: "العربية",
  kind_stock: "أسهم",
  kind_etf: "صندوق مؤشر (ETF)",
  kind_fund: "صندوق استثماري",
  kind_bond: "سندات / صكوك",
  kind_gold: "ذهب",
  kind_realestate: "عقارات",
  kind_crypto: "عملات مشفرة",
  kind_savings: "حساب توفير",
  kind_business: "مشروع تجاري",
  kind_other: "أخرى",
  errGeneric: "حدث خطأ ما.",
  username: "اسم المستخدم",
  usernameHint: "من 3 إلى 20 حرفًا أو رقمًا أو شرطة سفلية. يظهر داخل التطبيق.",
  usernameInvalid: "يجب أن يتكون اسم المستخدم من 3 إلى 20 حرفًا أو رقمًا أو شرطة سفلية.",
  greeting: "مرحبًا، {name}",
  welcomeSmart: "مرحبًا بك في متتبعك الذكي",
  booksTitle: "كتب موصى بها",
  booksHint: "قائمة مختارة من كتب مالية واسعة الانتشار. كل رابط يفتح الكتاب على Open Library.",
  bookBy: "تأليف",
  readOnline: "ابحث عن الكتاب",
  navLearn: "تعلّم وانمُ",
  prevQuote: "الاقتباس السابق",
  nextQuote: "الاقتباس التالي",
  comingSoon: "قريبًا",
  navMedia: "الصور والفيديو",
  forgotPassword: "نسيت كلمة المرور؟",
  forgotIntro: "أدخل بريدك الإلكتروني وسنرسل لك رابطًا لاختيار كلمة مرور جديدة.",
  sendReset: "أرسل رابط الاستعادة",
  resetSent: "إذا كان هناك حساب بهذا البريد، فالرابط في طريقه إليك. تحقق من صندوق الوارد.",
  backToSignIn: "العودة لتسجيل الدخول",
  setNewPassword: "اختر كلمة مرور جديدة",
  saveNewPassword: "احفظ كلمة المرور الجديدة",
  receiptAttach: "أرفق صورة الإيصال (اختياري)",
  receiptView: "عرض الإيصال",
  receiptOnlyImages: "يمكن رفع ملفات الصور فقط.",
  receiptTooLarge: "يجب أن تكون الصورة 5 ميجابايت أو أقل.",
};

const DICTS: Record<Lang, Dict> = { en, ar };

type I18n = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: Key, vars?: Record<string, string>) => string;
  /** Category or kind label: translated for built-ins, the user's own text otherwise. */
  dir: "ltr" | "rtl";
};

const Ctx = createContext<I18n | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  // Provider only renders in the browser, so localStorage is available here.
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === "ar" || saved === "en" ? saved : "en";
  });

  // Reflect the language on the page: direction and lang attribute.
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    window.localStorage.setItem(STORAGE_KEY, l);
    setLangState(l);
  }, []);

  const value = useMemo<I18n>(() => {
    const dict = DICTS[lang];
    return {
      lang,
      setLang,
      dir: lang === "ar" ? "rtl" : "ltr",
      t: (key, vars) => {
        let s: string = dict[key];
        if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
        return s;
      },
    };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n must be used inside LangProvider");
  return v;
}

export function LangSwitch() {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t("language")} className="inline-flex rounded-full border border-[#ebcfc8] bg-white/70 p-0.5 text-xs">
      {(["en", "ar"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`rounded-full px-3 py-1 transition ${lang === l ? "bg-[#2e3150] text-white" : "text-[#6f5f5c]"}`}
        >
          {l === "en" ? "English" : "العربية"}
        </button>
      ))}
    </div>
  );
}
