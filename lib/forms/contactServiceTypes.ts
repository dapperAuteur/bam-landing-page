/**
 * The contact form's service types, in the order the form lists them. One list for the form
 * (components/ui/Contact.tsx) and the server's check (app/api/contact/route.ts): until
 * 2026-12-09 they were two lists, and the form's default, "Developer Relations", was missing
 * from the server's, so a visitor who kept the default got "Please select a valid service
 * type" back.
 *
 * Client-safe: no server-only imports.
 */
export const CONTACT_SERVICE_TYPES = [
  "Developer Relations",
  "Voiceover Services",
  "AI Consulting",
  "Business Consulting",
  "Sports Photography",
  "Photography",
  "Content Creation",
  "Combination Project",
] as const;

export type ContactServiceType = (typeof CONTACT_SERVICE_TYPES)[number];

export function isContactServiceType(value: string): value is ContactServiceType {
  return (CONTACT_SERVICE_TYPES as readonly string[]).includes(value);
}
