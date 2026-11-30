import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://claudvia.vercel.app";
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/account"] },
    sitemap: `${baseUrl.replace(/\/+$/, "")}/sitemap.xml`
  };
}
