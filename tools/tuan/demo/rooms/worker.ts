// The rooms server's stand-in for the demo videos: who a demo session is (GET /api/me), and a mail
// door that sends nothing. The accounts are made up (example.com), as in tests/rooms/worker.ts.
import { WorkerEntrypoint } from "cloudflare:workers";

export const SESSION = { owner: "demo-session-owner-0000000", amei: "demo-session-amei-00000000", ameiEn: "demo-session-amei-en-00000" } as const;

const ACCOUNTS: Record<string, { id: string; name: string; email: string; master: boolean }> = {
  [SESSION.owner]: { id: "udemoown", name: "Steve", email: "owner@example.com", master: true },
  [SESSION.amei]: { id: "udemoame", name: "阿梅", email: "amei@example.com", master: false },
  // (the same merchant, as the English videos name her)
  [SESSION.ameiEn]: { id: "udemoaen", name: "Amei", email: "amei@example.com", master: false },
};

export class Mail extends WorkerEntrypoint {
  async send(): Promise<{ status: "sent" }> {
    return { status: "sent" };
  }
}

export default {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname !== "/api/me" || req.method !== "GET") return Response.json({ error: "notfound" }, { status: 404 });
    const auth = req.headers.get("authorization") ?? "";
    const account = ACCOUNTS[auth.startsWith("Bearer ") ? auth.slice(7) : ""];
    return account ? Response.json({ user: account }) : Response.json({ error: "signin" }, { status: 401 });
  },
};
