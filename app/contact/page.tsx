import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";

export const metadata: Metadata = { title: "Contact", description: "Send a business inquiry, partnership proposal or website feedback to Claudvia." };

const topics = [
  { title: "Business inquiries", text: "Questions about working with Claudvia or about what we are building." },
  { title: "Partnership proposals", text: "Tell us who you are, what you do and what you have in mind." },
  { title: "Website feedback", text: "Something unclear, broken or missing on this site." }
];

export default function ContactPage() {
  const publicContactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return (
    <>
      <section className="page-hero page-hero--short"><div className="container page-hero__inner"><p className="eyebrow">Contact</p><h1>Get in touch<br /><span>with Claudvia.</span></h1><p>Business inquiries, partnership proposals and website feedback all start here. We reply by email.</p></div></section>
      <section className="section">
        <div className="container contact-layout">
          <div className="contact-sidebar">
            <h2>How we can help</h2>
            <ul className="contact-topics">{topics.map((topic) => <li key={topic.title}><h3>{topic.title}</h3><p>{topic.text}</p></li>)}</ul>
            <div className="contact-sidebar__note"><span className="status-dot" /><span>Include enough context for us to understand your request. Please do not send passwords, payment details or confidential files through this form.</span></div>
            {publicContactEmail ? <div className="contact-email"><span>Prefer email?</span><a href={`mailto:${publicContactEmail}`}>{publicContactEmail}</a></div> : null}
          </div>
          <div className="contact-card"><h2>Send a message</h2><ContactForm /></div>
        </div>
      </section>
    </>
  );
}
