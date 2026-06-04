"use client";

import { useCallback, useEffect, useState } from "react";

import {
  readThemeFromStorage,
  setThemeCookie,
  STORAGE_THEME,
  type DashTheme,
} from "@/lib/dashboard/theme-preference";

export type DashNotification = {
  id: string;
  title: string;
  message: string;
  createdAt: number;
};

export type DashModal = "deposit" | "withdraw" | null;

const STORAGE_SOUND = "passtrades-dash-sound";

export function useDashboardUi(initialTheme: DashTheme = "dark") {
  const [theme, setThemeState] = useState<DashTheme>(initialTheme);
  const [soundOn, setSoundOnState] = useState(true);
  const [notifications, setNotifications] = useState<DashNotification[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [modal, setModal] = useState<DashModal>(null);
  const [activeNav, setActiveNav] = useState<"hub" | "deposit" | "withdraw" | "history" | "chat">(
    "hub",
  );

  useEffect(() => {
    const storedTheme = readThemeFromStorage();
    if (storedTheme) {
      setThemeState(storedTheme);
      setThemeCookie(storedTheme);
    } else {
      localStorage.setItem(STORAGE_THEME, initialTheme);
      setThemeCookie(initialTheme);
    }
    setSoundOnState(localStorage.getItem(STORAGE_SOUND) !== "off");
  }, [initialTheme]);

  const setTheme = useCallback((next: DashTheme) => {
    setThemeState(next);
    localStorage.setItem(STORAGE_THEME, next);
    setThemeCookie(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((current) => {
      const next = current === "dark" ? "light" : "dark";
      localStorage.setItem(STORAGE_THEME, next);
      setThemeCookie(next);
      return next;
    });
  }, []);

  const toggleSound = useCallback(() => {
    setSoundOnState((prev) => {
      const next = !prev;
      localStorage.setItem(STORAGE_SOUND, next ? "on" : "off");
      return next;
    });
  }, []);

  const pushNotification = useCallback((title: string, message: string) => {
    setNotifications((prev) => [
      { id: crypto.randomUUID(), title, message, createdAt: Date.now() },
      ...prev.slice(0, 19),
    ]);
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    setNotifOpen(false);
  }, []);

  return {
    theme,
    soundOn,
    notifications,
    notifOpen,
    accountOpen,
    profileOpen,
    aiOpen,
    chatOpen,
    modal,
    activeNav,
    setTheme,
    toggleTheme,
    toggleSound,
    pushNotification,
    clearNotifications,
    setNotifOpen,
    setAccountOpen,
    setProfileOpen,
    setAiOpen,
    setChatOpen,
    setModal,
    setActiveNav,
  };
}
