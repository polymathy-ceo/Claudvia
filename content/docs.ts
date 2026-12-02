export type DocumentationPage = {
  slug: string;
  title: string;
  summary: string;
  updated: string;
  sections: { heading: string; paragraphs: string[] }[];
};

export const documentation: DocumentationPage[] = [
  {
    slug: "company-overview",
    title: "Company overview",
    summary: "What Claudvia is, what this website represents, and how company information is maintained.",
    updated: "2 December 2026",
    sections: [
      {
        heading: "About Claudvia",
        paragraphs: [
          "Claudvia is a technology venture being developed around useful software, digital products, developer tools, and—over time—technology infrastructure.",
          "The company is at an early stage. This website shares our current direction and published information, and does not imply that every idea on the roadmap is already available."
        ]
      },
      {
        heading: "How to read product information",
        paragraphs: [
          "Each ecosystem item should be described as available, in development, under evaluation, or planned. A roadmap item is not a public service, and no launch date should be assumed unless a dated announcement explicitly states one."
        ]
      },
      {
        heading: "Company updates",
        paragraphs: [
          "Announcements are published in the Updates section when there is a meaningful change, release, decision, or milestone to communicate. Subscribers who confirmed their email also receive updates by email."
        ]
      }
    ]
  },
  {
    slug: "ecosystem-status",
    title: "Ecosystem and availability status",
    summary: "How Claudvia distinguishes current work from future ideas.",
    updated: "2 December 2026",
    sections: [
      {
        heading: "Current focus",
        paragraphs: [
          "The immediate project is this company website: updates, documentation, contact, accounts and email subscriptions. It is live, and each item below says plainly whether it is available or still an area of exploration."
        ]
      },
      {
        heading: "Future areas of exploration",
        paragraphs: [
          "A code-hosting and collaboration platform, application hosting, developer APIs, messaging services, and supporting infrastructure are longer-term areas of interest. They are not represented as available products here.",
          "Any future service description should include its real availability, supported capabilities, operational requirements, and material limitations."
        ]
      }
    ]
  },
  {
    slug: "updates-subscriptions",
    title: "Email updates and subscriptions",
    summary: "How email subscriptions work: consent, confirmation, unsubscribing and the data we keep.",
    updated: "2 December 2026",
    sections: [
      {
        heading: "Consent and confirmation",
        paragraphs: [
          "Subscriptions are for people who enter their email address and agree to receive Claudvia company updates. We send a confirmation message first, and an address becomes an active subscriber only after it is confirmed.",
          "Confirmation links expire after 24 hours and are stored as hashes in the application database. Opening a link displays a confirmation page; a separate action is required to complete confirmation."
        ]
      },
      {
        heading: "Unsubscribing",
        paragraphs: [
          "Every update email contains an unsubscribe link that works without signing in. Unsubscribing changes the address status, so it is excluded from future emails. Subscribers and account holders are separate lists: creating an account does not subscribe you to updates, and subscribing does not create an account."
        ]
      },
      {
        heading: "Data and retention",
        paragraphs: [
          "The system stores the email address, subscription status, consent timestamp, consent-text version, and the timestamps needed to administer confirmation and unsubscribe requests. It hashes IP addresses for rate limiting rather than storing raw IP addresses in the rate-limit table.",
          "For the full details of what we collect, who handles it and your choices, read the Privacy Policy. Using the site and creating an account are covered by the Terms of Service."
        ]
      }
    ]
  },
  {
    slug: "technical-direction",
    title: "Technical direction",
    summary: "Principles for keeping the website lightweight, portable, and maintainable.",
    updated: "2 December 2026",
    sections: [
      {
        heading: "Architecture",
        paragraphs: [
          "The website uses Next.js App Router and TypeScript with plain CSS to avoid unnecessary client-side dependencies. Company updates and documentation live in structured content files.",
          "Accounts and subscriptions are stored in a PostgreSQL database, and email is delivered through a transactional email provider. Secrets stay on the server and are never exposed to the browser."
        ]
      },
      {
        heading: "Portability and ownership",
        paragraphs: [
          "The project keeps application logic separate from its persistence adapter and email transport. That makes it easier to move providers or later operate services on infrastructure Claudvia controls, while recognizing that reliable hosting still requires computing resources, networking, security, backups, and maintenance."
        ]
      }
    ]
  }
];
