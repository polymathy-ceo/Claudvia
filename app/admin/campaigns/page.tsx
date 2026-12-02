import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import CampaignStudio from "./studio";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Email campaigns", robots: { index: false, follow: false } };

export default async function CampaignsPage() {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");
  return <CampaignStudio />;
}
