"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Brand } from "@/components/brand";

const navigation = [
  { href: "/about", label: "About" },
  { href: "/ecosystem", label: "Ecosystem" },
  { href: "/updates", label: "Updates" },
  { href: "/docs", label: "Documentation" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  // Ask the server whether this browser has a session, so the menu can show Sign out.
  useEffect(() => {
    let active = true;
    fetch("/api/account/me", { cache: "no-store" })
      .then((response) => response.json())
      .then((result: { authenticated?: boolean }) => active && setSignedIn(Boolean(result.authenticated)))
      .catch(() => active && setSignedIn(false));
    return () => { active = false; };
  }, [pathname]);

  async function signOut() {
    setMenuOpen(false);
    try { await fetch("/api/account/logout", { method: "POST" }); } catch { /* the cookie is cleared server-side when reachable */ }
    setSignedIn(false);
    router.push("/account/login");
    router.refresh();
  }

  // Close the menu when the page changes or Escape is pressed, and stop the page behind it from scrolling.
  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Brand />
        <button
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          className={`menu-toggle${menuOpen ? " menu-toggle--open" : ""}`}
          onClick={() => setMenuOpen((open) => !open)}
          type="button"
        >
          <span />
          <span />
        </button>
        <div className={`nav-scrim${menuOpen ? " nav-scrim--open" : ""}`} onClick={() => setMenuOpen(false)} aria-hidden="true" />
        <nav id="primary-navigation" className={`navigation${menuOpen ? " navigation--open" : ""}`} aria-label="Main navigation">
          <Link className={`navigation__link${pathname === "/" ? " is-current" : ""}`} href="/" onClick={() => setMenuOpen(false)}>
            Home
          </Link>
          {navigation.map((item) => {
            const current = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                className={`navigation__link${current ? " is-current" : ""}${item.href === "/account/signup" ? " navigation__link--action" : ""}${item.href === "/account" ? " navigation__link--divider" : ""}`}
                href={item.href}
                key={item.href}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </Link>
            );
          })}
          {signedIn ? (
            <>
              <Link className={`navigation__link navigation__link--divider${pathname === "/account" ? " is-current" : ""}`} href="/account" onClick={() => setMenuOpen(false)}>Account</Link>
              <button className="navigation__link navigation__link--button" type="button" onClick={() => void signOut()}>Sign out</button>
            </>
          ) : (
            <>
              <Link className={`navigation__link navigation__link--divider${pathname.startsWith("/account/login") ? " is-current" : ""}`} href="/account/login" onClick={() => setMenuOpen(false)}>Sign in</Link>
              <Link className="navigation__link navigation__link--action" href="/account/signup" onClick={() => setMenuOpen(false)}>Create account</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
