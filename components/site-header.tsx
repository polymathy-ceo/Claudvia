"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Brand } from "@/components/brand";

const navigation = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/ecosystem", label: "Ecosystem" },
  { href: "/updates", label: "Updates" },
  { href: "/docs", label: "Documentation" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  // Ask the server whether this browser has a session, so the header can show Sign out.
  useEffect(() => {
    let active = true;
    fetch("/api/account/me", { cache: "no-store" })
      .then((response) => response.json())
      .then((result: { authenticated?: boolean }) => active && setSignedIn(Boolean(result.authenticated)))
      .catch(() => active && setSignedIn(false));
    return () => { active = false; };
  }, [pathname]);

  // Close the panel after navigating or on Escape, and keep the page behind it still while it is open.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  async function signOut() {
    setOpen(false);
    try { await fetch("/api/account/logout", { method: "POST" }); } catch { /* the cookie is cleared server-side when reachable */ }
    setSignedIn(false);
    router.push("/account/login");
    router.refresh();
  }

  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  const links = (className: string) =>
    navigation.map((item) => (
      <Link
        className={`${className}${isCurrent(item.href) ? " is-current" : ""}`}
        aria-current={isCurrent(item.href) ? "page" : undefined}
        href={item.href}
        key={item.href}
      >
        {item.label}
      </Link>
    ));

  return (
    <>
    <header className="site-header">
      <div className="container site-header__inner">
        <button
          type="button"
          className="menu-button"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="side-panel"
          onClick={() => setOpen(true)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
        </button>
        <Brand />
        <nav className="navigation" aria-label="Main navigation">{links("navigation__link")}</nav>
        <div className="header-actions">
          {signedIn ? (
            <>
              <Link className="header-actions__link" href="/account">Account</Link>
              <button className="header-actions__button header-actions__button--signout" type="button" onClick={() => void signOut()}>Sign out</button>
            </>
          ) : (
            <>
              <Link className="header-actions__link" href="/account/login">Sign in</Link>
              <Link className="header-actions__button" href="/account/signup">Create account</Link>
            </>
          )}
        </div>
      </div>
    </header>

      <div className={`panel-scrim${open ? " panel-scrim--open" : ""}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside id="side-panel" className={`side-panel${open ? " side-panel--open" : ""}`} aria-label="Menu" aria-hidden={!open}>
        <div className="side-panel__top">
          <Brand />
          <button type="button" className="side-panel__close" aria-label="Close menu" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <nav className="side-panel__nav" aria-label="Menu navigation">
          {navigation.map((item) => (
            <Link
              className={`side-panel__link${isCurrent(item.href) ? " is-current" : ""}`}
              aria-current={isCurrent(item.href) ? "page" : undefined}
              href={item.href}
              key={item.href}
              tabIndex={open ? 0 : -1}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="side-panel__account">
          {signedIn ? (
            <>
              <Link className="button button--quiet" href="/account" tabIndex={open ? 0 : -1}>Your account</Link>
              <button className="button button--light" type="button" onClick={() => void signOut()} tabIndex={open ? 0 : -1}>Sign out</button>
            </>
          ) : (
            <>
              <Link className="button button--light" href="/account/signup" tabIndex={open ? 0 : -1}>Create account</Link>
              <Link className="button button--quiet" href="/account/login" tabIndex={open ? 0 : -1}>Sign in</Link>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
