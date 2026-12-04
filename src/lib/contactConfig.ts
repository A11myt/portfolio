import type { ContactConfig } from "@/src/components/Home/Contact";
import { isMailConfigured } from "@/src/lib/contact";

/**
 * Server-side only (called from getStaticProps): tells the homepage whether
 * the contact form works and which address, if any, to show as mailto.
 */
export function getContactConfig(): ContactConfig {
  const email = process.env.CONTACT_PUBLIC_EMAIL?.trim();
  return { formEnabled: isMailConfigured(), email: email || null };
}
