export const DEMO_ACCOUNTS = [
  {
    id: "demo-trader",
    label: "Demo Trader",
    email: "demo@passtrades.com",
    password: "demo1234",
    description: "Practice on demo balance with live volatility markets",
    badge: "Recommended",
  },
  {
    id: "admin",
    label: "Admin",
    email: "admin@passtrades.com",
    password: "admin1234",
    description: "Full dashboard access for testing and review",
    badge: "Admin",
  },
] as const;
