import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Founder",
  description: "Success Achuenu is the founder of Claudvia, a technology venture building useful software and developer tools.",
  alternates: { canonical: "/founder" }
};

const personSchema = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Success Achuenu",
  jobTitle: "Founder",
  url: "https://claudvia.vercel.app/founder",
  worksFor: { "@type": "Organization", name: "Claudvia", url: "https://claudvia.vercel.app" }
};

const projects = [
  { title: "Claudvia website", status: "Live", text: "The company home: updates, documentation, accounts and email subscriptions, all described honestly as they are released.", href: "/ecosystem", label: "See the ecosystem" },
  { title: "Inkwell", status: "Live", text: "A free reading library for the stories, novels, poems and scripts of Joy Clara Achuenu, with accounts, a writer's studio and email updates.", href: "https://inkwell-by-joy.netlify.app", label: "Visit Inkwell", external: true }
];

const principles = [
  { title: "Say what is true", text: "Describe what exists today, including its limits, before describing what comes next." },
  { title: "Build in stages", text: "Ship a solid foundation first. Add the next layer once the last one is dependable." },
  { title: "Protect trust", text: "Handle people's details with care, and make every choice to opt in or out clear." }
];

export default function FounderPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personSchema).replace(/</g, "\\u003c") }} />
      <section className="page-hero founder-hero">
        <div className="container founder-hero__grid">
          <div className="page-hero__inner">
            <p className="eyebrow">Founder</p>
            <h1>Success Achuenu</h1>
            <p className="founder-hero__role">Founder of Claudvia</p>
            <p>Building useful software and developer tools, one honest release at a time, with the longer-term aim of owning more of the technology behind them.</p>
            <div className="button-row">
              <Link className="button button--light" href="/contact">Get in touch</Link>
              <Link className="button button--quiet" href="/about">About Claudvia</Link>
            </div>
          </div>
          <div className="founder-hero__art">
            <img src="/founder-art.webp" width={1000} height={1200} alt="Abstract artwork in Claudvia's blue glass style with the initials SA" />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container content-grid">
          <div><p className="eyebrow">About</p><h2>Technology that<br /><span>earns trust.</span></h2></div>
          <div className="prose">
            <p>Success Achuenu founded Claudvia to build useful software and, over time, more of the tools and infrastructure behind it.</p>
            <p>He works across product design, web development and email delivery, and builds products from the first sketch to a live, working site. Claudvia is where that work is gathered and explained in plain language.</p>
            <p>The company is at an early stage, and he prefers to say so. What is live is described as live, and what is still an idea is described as an idea.</p>
          </div>
        </div>
      </section>

      <section className="section section--bordered">
        <div className="container">
          <div className="section-heading"><div><p className="eyebrow">Current work</p><h2>What is being built.</h2></div></div>
          <article className="founder-feature">
            <div className="founder-feature__copy">
              <div className="founder-project__head"><h3>TournaFlip</h3><span className="status-label status-label--current">Live</span></div>
              <p className="founder-feature__line">Find a tournament. Or run your own.</p>
              <p>A platform for mobile game tournaments. Players create an account, add their game IDs and enter tournaments. People who want to run their own can apply to become a host.</p>
              <a className="button button--light" href="https://tournaflip.vercel.app" rel="noopener">Visit TournaFlip</a>
            </div>
            <div className="founder-feature__art"><img src="/tournaflip-art.webp" width={1200} height={800} loading="lazy" alt="Illustration of a tournament bracket with player cards connected by lines" /></div>
          </article>
          <div className="founder-projects">
            {projects.map((project) => (
              <article className="founder-project" key={project.title}>
                <div className="founder-project__head"><h3>{project.title}</h3><span className="status-label status-label--current">{project.status}</span></div>
                <p>{project.text}</p>
                {project.external ? <a className="text-link" href={project.href} rel="noopener">{project.label}</a> : <Link className="text-link" href={project.href}>{project.label}</Link>}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--bordered">
        <div className="container">
          <div className="section-heading"><div><p className="eyebrow">How he works</p><h2>Three habits.</h2></div></div>
          <div className="value-grid founder-values">
            {principles.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{item.text}</p></article>)}
          </div>
        </div>
      </section>

      <section className="section section--bordered">
        <div className="container callout-line">
          <div><p className="eyebrow">Work with Claudvia</p><h2>Have a project or a proposal?</h2><p>Business inquiries, partnership proposals and feedback all go through the contact page. We reply by email.</p></div>
          <Link className="button button--light" href="/contact">Contact Claudvia</Link>
        </div>
      </section>
    </>
  );
}
