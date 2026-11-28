// The readers' worker (IMP-4, UX-7; the review of the import page, finding 3). Started from the page's own origin
// when a file is first read (src/web/readerload.ts), it reads what the page sends it and answers with what it read.
// It is sent the file and what the readers are told, nothing else; it loads nothing and sends nothing anywhere (its
// script's own answer carries the policy `default-src 'none'`, src/server/worker.ts).
import { answer, type Job } from "../../src/app/readerjob";

const scope = globalThis as unknown as { onmessage: ((event: MessageEvent) => void) | null; postMessage(message: unknown): void };
scope.onmessage = (event: MessageEvent) => {
  const { id, job } = event.data as { id: number; job: Job };
  scope.postMessage({ id, reading: answer(job) });
};
