export const TICKERS = [
  { pair: "EUR/USD", price: "1.08432", change: "+0.12%", up: true },
  { pair: "BTC/USD", price: "67,841", change: "+2.34%", up: true },
  { pair: "GBP/USD", price: "1.27651", change: "-0.08%", up: false },
  { pair: "GOLD", price: "2,341.50", change: "+0.55%", up: true },
  { pair: "USD/JPY", price: "154.320", change: "-0.21%", up: false },
  { pair: "OIL/WTI", price: "78.94", change: "+1.10%", up: true },
  { pair: "ETH/USD", price: "3,421.00", change: "+3.12%", up: true },
  { pair: "S&P 500", price: "5,234.18", change: "+0.44%", up: true },
];

export const TESTIMONIALS = [
  {
    name: "Marcus E.",
    role: "Full-time Trader",
    avatar: "ME",
    text: "ApexBinary gave me the edge I needed. The real-time signals and clean interface helped me grow my portfolio by 340% in six months.",
    stars: 5,
    profit: "+$24,800",
  },
  {
    name: "Sophia R.",
    role: "Forex Analyst",
    avatar: "SR",
    text: "The platform's precision is unmatched. Instant execution, live charts, and 95% payout on winning trades. I haven't looked back.",
    stars: 5,
    profit: "+$18,200",
  },
  {
    name: "James K.",
    role: "Algorithmic Trader",
    avatar: "JK",
    text: "From beginner to pro in 3 months. The education hub and demo account were game-changers. Now I trade live with full confidence.",
    stars: 5,
    profit: "+$31,500",
  },
  {
    name: "Aisha M.",
    role: "Part-time Investor",
    avatar: "AM",
    text: "I love how simple yet powerful this platform is. $100 minimum deposit, massive asset selection, and withdrawals within 24 hours.",
    stars: 5,
    profit: "+$9,600",
  },
];

export const ASSETS = [
  { icon: "💱", label: "Forex Pairs", count: "60+" },
  { icon: "₿", label: "Cryptocurrencies", count: "40+" },
  { icon: "📈", label: "Stocks & Indices", count: "120+" },
  { icon: "🪙", label: "Commodities", count: "30+" },
];

export const STEPS = [
  {
    num: "01",
    title: "Create Account",
    desc: "Sign up in under 2 minutes. No paperwork, instant verification.",
  },
  {
    num: "02",
    title: "Deposit Funds",
    desc: "Fund your account from $100 via card, crypto, or bank transfer.",
  },
  {
    num: "03",
    title: "Choose Asset",
    desc: "Pick from 250+ assets across forex, crypto, stocks & commodities.",
  },
  {
    num: "04",
    title: "Predict & Profit",
    desc: "Call UP or DOWN. Earn up to 95% return in as fast as 60 seconds.",
  },
];

export const FAQS = [
  {
    q: "What is binary options trading?",
    a: "Binary options are a simple financial instrument where you predict whether an asset's price will be higher or lower at a set expiry time. If correct, you earn a fixed payout of up to 95%.",
  },
  {
    q: "What is the minimum deposit?",
    a: "You can start trading with as little as $100. We accept Visa, MasterCard, Bitcoin, USDT, and wire transfers.",
  },
  {
    q: "How fast are withdrawals processed?",
    a: "Withdrawals are processed within 24 hours on business days. Crypto withdrawals are typically instant after approval.",
  },
  {
    q: "Is my money safe?",
    a: "Client funds are held in segregated accounts with tier-1 banking partners. We are fully regulated and use 256-bit SSL encryption.",
  },
  {
    q: "Can I practice before trading real money?",
    a: "Yes! We offer a free $10,000 demo account with full platform access so you can master your strategy risk-free.",
  },
];

export type NavItem = { label: string; href: string };

export const NAV_LINKS: NavItem[] = [
  { label: "Markets", href: "#markets" },
  { label: "Platform", href: "#platform" },
  { label: "Education", href: "#education" },
  { label: "Signals", href: "#signals" },
  { label: "About", href: "#about" },
];

export const FOOTER_LEGAL_LINKS: NavItem[] = [
  { label: "Privacy Policy", href: "#legal" },
  { label: "Terms of Service", href: "#legal" },
  { label: "Cookie Policy", href: "#legal" },
];

export const HERO_STATS = [
  { val: 2400000, suf: "+", label: "Active Traders", compact: true },
  { val: 95, suf: "%", label: "Max Payout", compact: false },
  { val: 250, suf: "+", label: "Assets", compact: false },
] as const;

export const BAND_STATS = [
  { n: 2400000, s: "+", d: "Active Traders Worldwide", compact: true, dur: 2800, prefix: "" },
  { n: 98, s: "%", d: "Platform Uptime SLA", compact: false, dur: 2000, prefix: "" },
  { n: 250, s: "+", d: "Tradeable Assets", compact: false, dur: 2200, prefix: "" },
  { n: 1000000000, s: "+", d: "USD Paid in Profits", compact: true, dur: 3000, prefix: "$" },
] as const;

export const FEATURES = [
  { icon: "⚡", t: "Instant Execution", d: "Trades placed in under 50ms. No slippage, no re-quotes. Every millisecond counts in binary trading." },
  { icon: "🔒", t: "Bank-Grade Security", d: "256-bit SSL, 2FA, segregated client accounts, and regular third-party audits keep your funds protected." },
  { icon: "📊", t: "Live Signals", d: "AI-powered trading signals with 80%+ historical accuracy, delivered to your dashboard in real-time." },
  { icon: "🎓", t: "Education Hub", d: "From beginner guides to advanced strategy masterclasses — learn everything you need to trade profitably." },
  { icon: "💸", t: "95% Payouts", d: "Industry-leading returns on successful trades. The highest payout rates available anywhere, guaranteed." },
  { icon: "📱", t: "Trade Anywhere", d: "Full-featured mobile app for iOS & Android. Your entire trading suite in the palm of your hand." },
];

export const CONTACT_METHODS = [
  { icon: "✉️", label: "Email Support", val: "support@apexbinary.com" },
  { icon: "💬", label: "Live Chat", val: "Available 24/7 on platform" },
  { icon: "📞", label: "Phone", val: "+1 (800) 555-APEX" },
  { icon: "📍", label: "Headquarters", val: "123 Finance St, Limassol, Cyprus" },
];

export const FOOTER_COLUMNS: { title: string; links: NavItem[] }[] = [
  {
    title: "Platform",
    links: [
      { label: "Trading Dashboard", href: "#platform" },
      { label: "Demo Account", href: "#cta" },
      { label: "Mobile App", href: "#education" },
      { label: "Pricing & Payouts", href: "#stats" },
    ],
  },
  {
    title: "Markets",
    links: [
      { label: "Forex", href: "#markets" },
      { label: "Crypto", href: "#markets" },
      { label: "Stocks", href: "#markets" },
      { label: "Commodities", href: "#markets" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About Us", href: "#about" },
      { label: "Careers", href: "#contact" },
      { label: "Press", href: "#contact" },
      { label: "Legal & Compliance", href: "#legal" },
    ],
  },
];
