"use client";

import { useEffect, useRef } from "react";

type Candle = { o: number; h: number; l: number; c: number };

const CANDLE_COUNT = 80;
const CANDLE_WIDTH = 10;
const CANDLE_GAP = 4;
const SCROLL_SPEED = 0.22;

const COLORS = {
  up: "rgba(0, 229, 160, 0.85)",
  down: "rgba(255, 77, 109, 0.85)",
  wick: "rgba(232, 237, 248, 0.35)",
  grid: "rgba(245, 197, 66, 0.06)",
  gridAccent: "rgba(245, 197, 66, 0.1)",
};

function generateCandles(count: number, seed: number): Candle[] {
  const candles: Candle[] = [];
  let price = 100 + (seed % 7);

  for (let i = 0; i < count; i++) {
    const drift = Math.sin(i * 0.18 + seed) * 0.4;
    const noise = (Math.random() - 0.47) * 2.2;
    const o = price;
    const c = price + noise + drift;
    const h = Math.max(o, c) + Math.random() * 1.4;
    const l = Math.min(o, c) - Math.random() * 1.4;
    candles.push({ o, h, l, c });
    price = c;
  }

  return candles;
}

function buildCandleSeries(): Candle[] {
  const base = generateCandles(CANDLE_COUNT, 42);
  const tail = generateCandles(CANDLE_COUNT, 17);
  return [...base, ...tail];
}

export function HeroChartBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef(0);
  const candlesRef = useRef<Candle[]>(buildCandleSeries());
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (w <= 0 || h <= 0) return;

      ctx.clearRect(0, 0, w, h);

      const padX = 12;
      const padY = 20;
      const chartW = w - padX * 2;
      const chartH = h - padY * 2;

      const gridLines = 5;
      for (let i = 0; i <= gridLines; i++) {
        const y = padY + (chartH / gridLines) * i;
        ctx.strokeStyle = i % 2 === 0 ? COLORS.gridAccent : COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padX, y);
        ctx.lineTo(padX + chartW, y);
        ctx.stroke();
      }

      const vertLines = 8;
      const step = chartW / vertLines;
      const offsetX = scrollRef.current % step;
      for (let i = 0; i <= vertLines + 1; i++) {
        const x = padX + step * i - offsetX;
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath();
        ctx.moveTo(x, padY);
        ctx.lineTo(x, padY + chartH);
        ctx.stroke();
      }

      const candles = candlesRef.current;
      const stepW = CANDLE_WIDTH + CANDLE_GAP;
      const visible = Math.ceil(chartW / stepW) + 4;
      const startIdx =
        Math.floor(scrollRef.current / stepW) % candles.length;

      let min = Infinity;
      let max = -Infinity;
      for (let i = 0; i < visible; i++) {
        const c = candles[(startIdx + i) % candles.length];
        min = Math.min(min, c.l);
        max = Math.max(max, c.h);
      }
      const range = max - min || 1;
      const scale = chartH / range;

      const priceToY = (p: number) => padY + chartH - (p - min) * scale;

      for (let i = 0; i < visible; i++) {
        const candle = candles[(startIdx + i) % candles.length];
        const x =
          padX + i * stepW - (scrollRef.current % stepW) + stepW * 0.35;
        const up = candle.c >= candle.o;
        const bodyTop = priceToY(Math.max(candle.o, candle.c));
        const bodyBottom = priceToY(Math.min(candle.o, candle.c));
        const wickTop = priceToY(candle.h);
        const wickBottom = priceToY(candle.l);
        const bodyH = Math.max(bodyBottom - bodyTop, 2);

        ctx.strokeStyle = COLORS.wick;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + CANDLE_WIDTH / 2, wickTop);
        ctx.lineTo(x + CANDLE_WIDTH / 2, wickBottom);
        ctx.stroke();

        ctx.fillStyle = up ? COLORS.up : COLORS.down;
        ctx.fillRect(x, bodyTop, CANDLE_WIDTH, bodyH);
      }

      ctx.beginPath();
      ctx.strokeStyle = "rgba(245, 197, 66, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.lineJoin = "round";
      for (let i = 0; i < visible; i++) {
        const candle = candles[(startIdx + i) % candles.length];
        const x =
          padX + i * stepW - (scrollRef.current % stepW) + CANDLE_WIDTH / 2;
        const y = priceToY((candle.o + candle.c) / 2);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const gradient = ctx.createLinearGradient(0, 0, w, 0);
      gradient.addColorStop(0, "rgba(4, 8, 16, 0.85)");
      gradient.addColorStop(0.12, "rgba(4, 8, 16, 0)");
      gradient.addColorStop(0.88, "rgba(4, 8, 16, 0)");
      gradient.addColorStop(1, "rgba(4, 8, 16, 0.85)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);

      const vGradient = ctx.createLinearGradient(0, 0, 0, h);
      vGradient.addColorStop(0, "rgba(4, 8, 16, 0.5)");
      vGradient.addColorStop(0.2, "rgba(4, 8, 16, 0)");
      vGradient.addColorStop(0.8, "rgba(4, 8, 16, 0)");
      vGradient.addColorStop(1, "rgba(4, 8, 16, 0.55)");
      ctx.fillStyle = vGradient;
      ctx.fillRect(0, 0, w, h);
    };

    const tick = () => {
      if (!reducedMotion) {
        scrollRef.current += SCROLL_SPEED;
        const maxScroll = (CANDLE_WIDTH + CANDLE_GAP) * candlesRef.current.length;
        if (scrollRef.current >= maxScroll) scrollRef.current = 0;
      }
      draw();
      rafRef.current = requestAnimationFrame(tick);
    };

    resize();
    tick();

    const observer = new ResizeObserver(resize);
    observer.observe(wrap);

    return () => {
      cancelAnimationFrame(rafRef.current);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={wrapRef} className="hero-chart-bg" aria-hidden>
      <canvas ref={canvasRef} />
    </div>
  );
}
