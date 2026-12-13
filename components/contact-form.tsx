"use client";

import { FormEvent, useEffect, useState } from "react";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("General inquiry");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [feedback, setFeedback] = useState("");
  const [sent, setSent] = useState<{ name: string; email: string; subject: string; message: string; time: string } | null>(null);
  const [replied, setReplied] = useState(false);

  useEffect(() => {
    if (!sent) { setReplied(false); return; }
    const calm = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setReplied(true), calm ? 0 : 1400);
    return () => window.clearTimeout(timer);
  }, [sent]);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject, message, website })
      });
      const data = (await response.json()) as { ok?: boolean; message?: string };
      if (response.ok) {
        setSent({ name: name.trim().split(" ")[0] || "there", email: email.trim(), subject, message: message.trim(), time: new Date().toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" }) });
        setName(""); setEmail(""); setSubject("General inquiry"); setMessage(""); setWebsite("");
      } else {
        setFeedback(data.message || "We couldn't send your message. Please try again.");
      }
    } catch {
      setFeedback("The request could not reach the server. Please try again later.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="chat" role="log" aria-live="polite" aria-label="Your conversation with Claudvia">
        <div className="chat__head"><span className="chat__avatar" aria-hidden="true">C</span><div><strong>Claudvia</strong><span>Contact</span></div></div>
        <div className="chat__body">
          <div className="bubble bubble--me">
            <span className="bubble__meta">{sent.subject}</span>
            <p>{sent.message}</p>
            <time>{sent.time}</time>
          </div>
          {replied ? (
            <div className="bubble bubble--them">
              <p>Hi {sent.name}, thank you for contacting Claudvia.</p>
              <p>We have received your message and will reply to <strong>{sent.email}</strong>. If you do not see our reply, please check your spam folder.</p>
              <p>We appreciate your interest in what we are building.</p>
              <time>Claudvia team</time>
            </div>
          ) : (
            <div className="bubble bubble--them bubble--typing" aria-label="Claudvia is typing"><span /><span /><span /></div>
          )}
        </div>
        <button className="button button--quiet" type="button" onClick={() => setSent(null)}>Send another message</button>
      </div>
    );
  }

  return (
    <form className="contact-form" onSubmit={handleSubmit}>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="contact-name">Your name</label>
          <input id="contact-name" maxLength={120} onChange={(event) => setName(event.target.value)} required value={name} />
        </div>
        <div className="field">
          <label htmlFor="contact-email">Email address</label>
          <input autoComplete="email" id="contact-email" inputMode="email" maxLength={254} onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="contact-subject">What is this about?</label>
        <select id="contact-subject" onChange={(event) => setSubject(event.target.value)} value={subject}>
          <option>General inquiry</option>
          <option>Partnership proposal</option>
          <option>Business inquiry</option>
          <option>Website feedback</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="contact-message">Message</label>
        <textarea id="contact-message" maxLength={5000} onChange={(event) => setMessage(event.target.value)} required rows={6} value={message} />
        <span className="field-hint">{message.length} / 5000 characters</span>
      </div>
      <div className="honeypot" aria-hidden="true">
        <label htmlFor="contact-website">Leave this field empty</label>
        <input autoComplete="off" id="contact-website" onChange={(event) => setWebsite(event.target.value)} tabIndex={-1} value={website} />
      </div>
      <button className="button button--light" disabled={busy} aria-busy={busy} type="submit">{busy ? "Sending…" : "Send message"}</button>
      {feedback ? <p className="form-message form-message--error" role="alert">{feedback}</p> : null}
      <p className="fine-print">We use your details only to reply to you. Read our <a href="/privacy">Privacy Policy</a>.</p>
    </form>
  );
}
