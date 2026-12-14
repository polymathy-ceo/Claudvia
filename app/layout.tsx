import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ScrollReveal } from "@/components/scroll-reveal";
import { PageLoader } from "@/components/page-loader";
import { PAGE_LOADER_SCRIPT } from "@/lib/page-loader-script";
import { Inter_Tight, Hanken_Grotesk } from "next/font/google";
import "./globals.css";

const bricolage = Inter_Tight({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken", display: "swap" });

const siteUrl = "https://claudvia.vercel.app";

const ogImage = "/og-image.jpg?v=2";

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Claudvia",
  url: siteUrl,
  slogan: "Built Beyond Limits.",
  description:
    "Claudvia is a technology venture focused on useful software, digital products, developer tools, and technology infrastructure over time.",
  sameAs: [
    "https://www.instagram.com/claudvia.digital/",
    "https://www.facebook.com/profile.php?id=61596124453558"
  ]
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),

  title: {
    default: "Claudvia — Built Beyond Limits.",
    template: "%s | Claudvia"
  },

  description:
    "Claudvia is a technology venture focused on useful software, digital products, developer tools, and technology infrastructure over time.",

  applicationName: "Claudvia",

  keywords: ["Claudvia", "technology venture", "software", "developer tools", "digital products"],

  verification: {
    google: "9aiwWr6tCKm6_F2ccTjWxjPldItJLDQn49wO7aOXKQA"
  },

  openGraph: {
    type: "website",
    siteName: "Claudvia",
    url: siteUrl,
    title: "Claudvia — Built Beyond Limits.",
    description:
      "Claudvia is a technology venture building useful software, digital products, developer tools, and technology solutions designed to help people and businesses build beyond limits.",
    images: [
      {
        url: ogImage,
        width: 1200,
        height: 630,
        alt: "Claudvia — Built Beyond Limits."
      }
    ]
  },

  twitter: {
    card: "summary_large_image",
    title: "Claudvia — Built Beyond Limits.",
    description:
      "Claudvia is a technology venture building useful software, digital products, developer tools, and technology solutions designed to help people and businesses build beyond limits.",
    images: [ogImage]
  },

  robots: {
    index: true,
    follow: true
  }
};

export const viewport: Viewport = {
  themeColor: "#f3f5f8",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({
  children
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${hanken.variable}`} suppressHydrationWarning>
      <body>
        <script
          id="claudvia-organization-schema"
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationSchema)
          }}
        />

        <script
          id="claudvia-intro-gate"
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var d=document.documentElement;try{var r=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(r||sessionStorage.getItem('cv-intro')){d.setAttribute('data-intro','skip')}else{sessionStorage.setItem('cv-intro','1')}}catch(e){d.setAttribute('data-intro','skip')}})();"
          }}
        />

        <script id="claudvia-page-loader-gate" dangerouslySetInnerHTML={{ __html: PAGE_LOADER_SCRIPT }} />
        <PageLoader />
        <noscript><style>{".pl{display:none}"}</style></noscript>

        <div className="cv-intro" aria-hidden="true">
          <div className="cv-intro__inner">
            <p className="cv-intro__word">CLAUDVIA</p>
            <p className="cv-intro__tag"><span>Built Beyond Limits.</span></p>
          </div>
        </div>

        <a className="skip-link" href="#main-content">
          Skip to content
        </a>

        <SiteHeader />
        <ScrollReveal />

        <main id="main-content">{children}</main>

        <SiteFooter />
      </body>
    </html>
  );
}
