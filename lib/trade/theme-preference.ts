export const THEME_COOKIE = "passtrades-dash-theme";
export const STORAGE_THEME = "passtrades-dash-theme";

export type DashTheme = "dark" | "light";

export function parseDashTheme(value: string | undefined | null): DashTheme {
  return value === "light" ? "light" : "dark";
}

export function setThemeCookie(theme: DashTheme) {
  document.cookie = `${THEME_COOKIE}=${theme};path=/;max-age=31536000;SameSite=Lax`;
}

export function readThemeFromStorage(): DashTheme | null {
  if (typeof window === "undefined") return null;
  const stored = localStorage.getItem(STORAGE_THEME);
  return stored === "light" || stored === "dark" ? stored : null;
}
