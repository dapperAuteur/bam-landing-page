import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * "Send to client" on /admin/galleries emailed nothing: the site sent through SMTP, and no SMTP
 * variable was ever set on Vercel. A failed send still logged "gallery-shared" to the Inbox and
 * counted a share. Email now goes through Mailgun's HTTP API (the ecosystem's mailer), and a send
 * that delivers nothing says why, returns the link for BAM to send by hand, and records nothing.
 *
 * Fake admin session, fake database, fake Inbox and a stubbed fetch only. The key, domain and
 * addresses below are made-up test values.
 */

interface Doc {
  [key: string]: unknown;
}

const { state, updates, inbox } = vi.hoisted(() => ({
  state: { gallery: null as Doc | null },
  updates: [] as { filter: Doc; update: Doc }[],
  inbox: { submitToInbox: vi.fn(async () => ({ ok: true })) },
}));

vi.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
vi.mock("next-auth/next", () => ({ getServerSession: async () => ({ user: { id: "admin-1", role: "admin" } }) }));
vi.mock("@/lib/inbox/signedFetch", () => inbox);
vi.mock("@/lib/db/mongodb", () => ({
  default: Promise.resolve({
    db: () => ({
      collection: () => ({
        findOne: async (query: Doc) =>
          state.gallery && query.galleryId === state.gallery.galleryId ? structuredClone(state.gallery) : null,
        updateOne: async (filter: Doc, update: Doc) => {
          updates.push({ filter, update });
          return { matchedCount: 1 };
        },
      }),
    }),
  }),
}));

import { POST as sendGallery } from "@/app/api/admin/galleries/[galleryId]/send/route";
import { galleryShareFailureMessage, mailgunConfig } from "@/lib/email/email-service";

const KEY = "test-sending-key-not-real";
const DOMAIN = "mg.example.test";

function send(galleryId: string) {
  return sendGallery(
    new NextRequest(`http://localhost/api/admin/galleries/${galleryId}/send`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "Here are your photos." }),
    }),
    { params: Promise.resolve({ galleryId }) },
  );
}

beforeEach(() => {
  state.gallery = {
    galleryId: "g-1",
    clientName: "Sam Client",
    clientEmail: "sam@example.test",
    eventName: "Spring Shoot",
    photos: [],
    accessCode: "eight888",
    settings: { requirePassword: true, allowDownloads: true, allowFullSize: false },
  };
  updates.length = 0;
  inbox.submitToInbox.mockClear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("mailgunConfig", () => {
  it("is null unless both the key and the domain are set", () => {
    expect(mailgunConfig({})).toBeNull();
    expect(mailgunConfig({ MAILGUN_API_KEY: KEY })).toBeNull();
    expect(mailgunConfig({ MAILGUN_DOMAIN: DOMAIN })).toBeNull();
    expect(mailgunConfig({ MAILGUN_API_KEY: "  ", MAILGUN_DOMAIN: DOMAIN })).toBeNull();
  });

  it("uses the US API by default, the EU API for region eu, and a no-reply sender on the domain", () => {
    const us = mailgunConfig({ MAILGUN_API_KEY: KEY, MAILGUN_DOMAIN: DOMAIN });
    expect(us?.url).toBe(`https://api.mailgun.net/v3/${DOMAIN}/messages`);
    expect(us?.from).toBe(`BAM Consulting <noreply@${DOMAIN}>`);
    const eu = mailgunConfig({ MAILGUN_API_KEY: KEY, MAILGUN_DOMAIN: DOMAIN, MAILGUN_REGION: "EU" });
    expect(eu?.url).toBe(`https://api.eu.mailgun.net/v3/${DOMAIN}/messages`);
    const from = mailgunConfig({ MAILGUN_API_KEY: KEY, MAILGUN_DOMAIN: DOMAIN, EMAIL_FROM: "Photos <photos@mg.example.test>" });
    expect(from?.from).toBe("Photos <photos@mg.example.test>");
  });
});

describe("galleryShareFailureMessage", () => {
  it("names the missing variables and the task when email is not set up", () => {
    const msg = galleryShareFailureMessage({ ok: false, reason: "not-configured" });
    expect(msg).toContain("MAILGUN_API_KEY");
    expect(msg).toContain("task 27");
    expect(msg).toContain("Nothing was sent");
  });

  it("gives Mailgun's status when it refused the message", () => {
    expect(galleryShareFailureMessage({ ok: false, reason: "rejected", status: 401 })).toContain("HTTP 401");
  });
});

describe("POST /api/admin/galleries/[galleryId]/send", () => {
  it("with Mailgun not set up: 503, the link back, no Inbox entry, no share counted, no fetch", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const res = await send("g-1");
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body).toMatchObject({ success: false, emailSent: false, code: "email_not_configured" });
    expect(body.galleryUrl).toMatch(/\/client-gallery\/g-1$/);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(inbox.submitToInbox).not.toHaveBeenCalled();
    expect(updates).toHaveLength(0);
  });

  it("when Mailgun refuses: 502 with its status, and nothing recorded", async () => {
    vi.stubEnv("MAILGUN_API_KEY", KEY);
    vi.stubEnv("MAILGUN_DOMAIN", DOMAIN);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Forbidden: sam@example.test", { status: 401 })));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await send("g-1");
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.code).toBe("email_failed");
    expect(body.error).toContain("HTTP 401");
    expect(inbox.submitToInbox).not.toHaveBeenCalled();
    expect(updates).toHaveLength(0);
    // The log line masks the address Mailgun quoted back.
    expect(JSON.stringify(errors.mock.calls)).not.toContain("sam@example.test");
    errors.mockRestore();
  });

  it("delivers through Mailgun with the client's address, the code, and a Reply-To, then logs and counts the share", async () => {
    vi.stubEnv("MAILGUN_API_KEY", KEY);
    vi.stubEnv("MAILGUN_DOMAIN", DOMAIN);
    const fetchSpy = vi.fn(async () => Response.json({ id: "<msg@mg>", message: "Queued" }));
    vi.stubGlobal("fetch", fetchSpy);
    const res = await send("g-1");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, emailSent: true, inboxLogged: true });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://api.mailgun.net/v3/${DOMAIN}/messages`);
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Basic ${Buffer.from(`api:${KEY}`).toString("base64")}`,
    );
    const form = new URLSearchParams(String(init.body));
    expect(form.get("to")).toBe("sam@example.test");
    expect(form.get("from")).toBe(`BAM Consulting <noreply@${DOMAIN}>`);
    expect(form.get("subject")).toBe("Your photo gallery: Spring Shoot");
    expect(form.get("h:Reply-To")).toBeTruthy();
    expect(form.get("html")).toContain("eight888");

    expect(inbox.submitToInbox).toHaveBeenCalledTimes(1);
    expect(updates).toHaveLength(1);
    expect(updates[0].update).toMatchObject({ $inc: { shareCount: 1 } });
  });
});
