"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";

export type RevealVariant = "up" | "down" | "left" | "right" | "scale" | "fade" | "zoom";

type ScrollRevealProps = {
  children: ReactNode;
  variant?: RevealVariant;
  delay?: number;
  duration?: number;
  className?: string;
  as?: ElementType;
  style?: CSSProperties;
  threshold?: number;
};

export function ScrollReveal({
  children,
  variant = "up",
  delay = 0,
  duration = 0.85,
  className = "",
  as: Tag = "div",
  style,
  threshold = 0.12,
}: ScrollRevealProps) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -5% 0px" }
    );

    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);

  const classes = ["reveal", `reveal-${variant}`, visible && "is-visible", className]
    .filter(Boolean)
    .join(" ");

  return (
    <Tag
      ref={ref}
      className={classes}
      style={{
        ...style,
        ["--reveal-delay" as string]: `${delay}ms`,
        ["--reveal-duration" as string]: `${duration}s`,
      }}
    >
      {children}
    </Tag>
  );
}

type StaggerRevealProps = {
  children: ReactNode;
  className?: string;
  stagger?: number;
  variant?: RevealVariant;
  as?: ElementType;
  id?: string;
};

export function StaggerReveal({
  children,
  className = "",
  stagger = 90,
  variant = "up",
  as: Tag = "div",
  id,
}: StaggerRevealProps) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -4% 0px" }
    );

    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      id={id}
      className={["reveal-stagger", `reveal-stagger-${variant}`, visible && "is-visible", className]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </Tag>
  );
}

export function StaggerItem({
  children,
  index = 0,
  stagger = 90,
  className = "",
}: {
  children: ReactNode;
  index?: number;
  stagger?: number;
  className?: string;
}) {
  return (
    <div
      className={["reveal-stagger-item", className].filter(Boolean).join(" ")}
      style={{ ["--stagger-delay" as string]: `${index * stagger}ms` }}
    >
      {children}
    </div>
  );
}
