"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

const MOBILE_MQ = "(max-width: 900px)";

type MobileDashLayoutCallbacks = {
  onMobile?: () => void;
  onDesktop?: () => void;
};

function syncDashViewportHeight() {
  document.documentElement.style.setProperty("--dash-vh", `${window.innerHeight}px`);
}

function clearDocumentLocks() {
  document.body.style.overflow = "";
  document.body.style.height = "";
  document.body.style.position = "";
  document.documentElement.style.height = "";
  document.documentElement.style.overflow = "";
}

export function useMobileDashLayout(
  rootRef: RefObject<HTMLElement | null>,
  callbacks?: MobileDashLayoutCallbacks,
) {
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  useLayoutEffect(() => {
    const root = rootRef.current;
    const mq = window.matchMedia(MOBILE_MQ);

    const apply = () => {
      syncDashViewportHeight();
      clearDocumentLocks();
      document.body.classList.add("dash-page");

      if (mq.matches) {
        root?.classList.add("dash--mobile");
        callbacksRef.current?.onMobile?.();
      } else {
        root?.classList.remove("dash--mobile");
        callbacksRef.current?.onDesktop?.();
      }
    };

    apply();

    mq.addEventListener("change", apply);
    window.addEventListener("resize", syncDashViewportHeight);
    window.visualViewport?.addEventListener("resize", syncDashViewportHeight);
    window.visualViewport?.addEventListener("scroll", syncDashViewportHeight);

    return () => {
      mq.removeEventListener("change", apply);
      window.removeEventListener("resize", syncDashViewportHeight);
      window.visualViewport?.removeEventListener("resize", syncDashViewportHeight);
      window.visualViewport?.removeEventListener("scroll", syncDashViewportHeight);
      root?.classList.remove("dash--mobile");
      document.body.classList.remove("dash-page");
    };
  }, [rootRef]);
}
