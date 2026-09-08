export const ASSET_TICKER = [
  { symbol: "V10", name: "Volatility 10", price: "$9,457.28", change: "-0.45%", up: false, color: "#10b981" },
  { symbol: "V25", name: "Volatility 25", price: "$1,284.50", change: "+0.82%", up: true, color: "#34d399" },
  { symbol: "V50", name: "Volatility 50", price: "$654.21", change: "-1.12%", up: false, color: "#059669" },
  { symbol: "V75", name: "Volatility 75", price: "$3,812.04", change: "+1.87%", up: true, color: "#22c55e" },
  { symbol: "V100", name: "Volatility 100", price: "$12,054.70", change: "+0.34%", up: true, color: "#14b8a6" },
  { symbol: "B1000", name: "Boom 1000", price: "$8,421.60", change: "+2.41%", up: true, color: "#2dd4bf" },
  { symbol: "C500", name: "Crash 500", price: "$4,502.18", change: "-0.98%", up: false, color: "#ef4444" },
];

export const LIVE_TRADES = [
  { name: "Sarah", amount: 10, direction: "Higher" as const, ago: "just now" },
  { name: "Peter", amount: 25, direction: "Higher" as const, ago: "just now" },
  { name: "Maria", amount: 10, direction: "Lower" as const, ago: "just now" },
  { name: "Nina", amount: 5, direction: "Higher" as const, ago: "1m ago" },
  { name: "David", amount: 50, direction: "Lower" as const, ago: "1m ago" },
];

export const PLATFORM_FEATURES = [
  {
    icon: "⚡",
    iconBg: "rgba(251, 146, 60, 0.15)",
    title: "Blazing Fast",
    desc: "Trades execute in under 1 second. Zero lag, zero requotes.",
  },
  {
    icon: "🛡️",
    iconBg: "rgba(34, 197, 94, 0.15)",
    title: "Fully Secured",
    desc: "256-bit SSL encryption and segregated client accounts.",
  },
  {
    icon: "🌐",
    iconBg: "rgba(59, 130, 246, 0.15)",
    title: "100+ Markets",
    desc: "Forex, crypto, stocks, indices, commodities — all in one place.",
  },
  {
    icon: "💰",
    iconBg: "rgba(239, 68, 68, 0.12)",
    title: "No Hidden Fees",
    desc: "Zero fees on deposits and withdrawals. What you see is what you get.",
  },
  {
    icon: "📱",
    iconBg: "rgba(34, 211, 238, 0.12)",
    title: "Trade Anywhere",
    desc: "Responsive web app works perfectly on any device, any screen.",
  },
  {
    icon: "💬",
    iconBg: "rgba(139, 92, 246, 0.15)",
    title: "24/7 Support",
    desc: "Real human support around the clock via live chat and email.",
  },
];

export const STEPS = [
  {
    num: 1,
    icon: "👆",
    title: "Sign Up",
    desc: "Create your free account in 30 seconds. No documents needed to start.",
  },
  {
    num: 2,
    icon: "👛",
    title: "Deposit",
    desc: "Fund with M-Pesa. Start from just $5.",
  },
  {
    num: 3,
    icon: "🏆",
    title: "Trade & Earn",
    desc: "Choose an asset, predict the direction, and earn up to 95% profit.",
  },
];

export const STATS_GRID = [
  { icon: "👥", value: "1M+", label: "Active traders" },
  { icon: "📊", value: "$2B+", label: "Total traded" },
  { icon: "🌍", value: "150+", label: "Countries" },
  { icon: "⭐", value: "4.9/5", label: "User rating" },
];

export const TESTIMONIALS = [
  {
    name: "Alex M.",
    location: "USA",
    avatar: "AM",
    text: "Switched from three other platforms. Cryptonic HUBS is the fastest and most reliable by far.",
    stars: 5,
  },
  {
    name: "Sofia K.",
    location: "UK",
    avatar: "SK",
    text: "Started with demo and now trade real money. Withdrawals are super fast!",
    stars: 5,
  },
  {
    name: "Maria G.",
    location: "Brazil",
    avatar: "MG",
    text: "Sub-second execution. Perfect for my scalping strategy. Highly recommended.",
    stars: 5,
  },
  {
    name: "David H.",
    location: "Japan",
    avatar: "DH",
    text: "I trade part-time and the mobile experience is flawless. Love the simplicity.",
    stars: 5,
  },
  {
    name: "Lisa T.",
    location: "France",
    avatar: "LT",
    text: "Clean interface, great payouts, and the demo account helped me learn risk-free.",
    stars: 5,
  },
];

export const HERO_PILLS = [
  { icon: "⏱", label: "<1s execution" },
  { icon: "💵", label: "Up to 95% payout" },
  { icon: "🛡", label: "Bank-level security" },
  { icon: "✓", label: "Zero fees" },
];

export type NavItem = { label: string; href: string };

export const FOOTER_LINKS: NavItem[] = [
  { label: "Privacy", href: "#" },
  { label: "Terms", href: "#" },
  { label: "Support", href: "#contact" },
];
