"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const KEY = "cv-visited";
const MIN_MS = 650;
const MAX_MS = 8000;


function visitedSet(): Set<string> {
  try { return new Set<string>(JSON.parse(sessionStorage.getItem(KEY) || "[]")); } catch { return new Set<string>(); }
}
function markVisited(path: string) {
  try { const s = visitedSet(); s.add(path); sessionStorage.setItem(KEY, JSON.stringify([...s].slice(-80))); } catch { /* storage blocked: the loader just shows each time */ }
}
const calm = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

type Phase = "initial" | "nav" | "idle";

/**
 * A full-screen loader that shows once per page: the first time a page is opened in this tab, and again after a reload.
 * Going back to a page you already opened does not show it again. Closing the tab starts fresh.
 */
export function PageLoader() {
  const pathname = usePathname();
  const [phase, setPhaseState] = useState<Phase>("initial");
  const [leaving, setLeaving] = useState(false);
  const phaseRef = useRef<Phase>("initial");
  const startedAt = useRef(0);
  const timers = useRef<number[]>([]);

  const setPhase = (next: Phase) => { phaseRef.current = next; setPhaseState(next); };
  const clearTimers = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  const hide = () => {
    clearTimers();
    setLeaving(true);
    later(() => { setPhase("idle"); setLeaving(false); }, 320);
  };
  const hideSoon = () => {
    const wait = Math.max(0, MIN_MS - (Date.now() - startedAt.current));
    later(hide, wait);
  };
  const begin = (path: string) => {
    if (calm() || visitedSet().has(path)) return;
    clearTimers();
    startedAt.current = Date.now();
    setLeaving(false);
    setPhase("nav");
    later(hide, MAX_MS);
  };

  // First load of this page.
  useEffect(() => {
    const root = document.documentElement;
    const skip = root.getAttribute("data-pl") === "skip";
    markVisited(location.pathname);
    startedAt.current = Date.now();
    if (skip) {
      setPhase("idle");
      root.removeAttribute("data-pl");
      return;
    }
    root.removeAttribute("data-pl");
    later(hide, MAX_MS);
    if (document.readyState === "complete") hideSoon();
    else window.addEventListener("load", hideSoon, { once: true });
    return () => { window.removeEventListener("load", hideSoon); clearTimers(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Moving to another page: start on a tap or a programmatic navigation, finish when the new page is in place.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest("a");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      begin(url.pathname);
    };
    const onPush = (event: Event) => begin(String((event as CustomEvent).detail || ""));
    const original = history.pushState;
    history.pushState = function (...args: Parameters<History["pushState"]>) {
      try {
        const url = new URL(String(args[2] ?? ""), location.href);
        if (url.origin === location.origin && url.pathname !== location.pathname) window.dispatchEvent(new CustomEvent("pl:start", { detail: url.pathname }));
      } catch { /* ignore */ }
      return original.apply(this, args);
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("pl:start", onPush);
    return () => { document.removeEventListener("click", onClick, true); window.removeEventListener("pl:start", onPush); history.pushState = original; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    markVisited(pathname);
    if (phaseRef.current === "nav") hideSoon();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <div className={`pl${phase === "idle" ? " pl--off" : ""}${leaving ? " pl--leave" : ""}`} role="status" aria-live="polite" aria-label="Loading page">
      <div className="pl__stage" aria-hidden="true">
        <svg className="pl__ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" /></svg>
        <svg className="pl__mark" viewBox="0 0 48 48"><path d="M31.5 8.5H18L8.5 18v12L18 39.5h13.5" /><path d="M18.5 14.5 29 34l10.5-20" /></svg>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
