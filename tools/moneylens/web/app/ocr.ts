// The worker that reads what is written on a picture (src/ocr/reader.ts), started from the page's own origin when a
// picture is first chosen (src/web/ocrload.ts). It fetches the two networks and what runs them (ONNX Runtime, on one
// thread) from this origin, and nothing else from anywhere: its script's own answer carries the policy for that
// (src/server/worker.ts, OCR_POLICY). A picture's dots come in, pieces of text go back to the page.
import * as ort from "onnxruntime-web/wasm";
import characters from "../../models/characters.txt";
import { readPicture, type Run } from "../../src/ocr/reader";
import type { FromOcr, OcrFiles, ToOcr } from "../../src/web/ocrload";

const scope = globalThis as unknown as { onmessage: ((event: MessageEvent) => void) | null; postMessage(message: FromOcr): void; fetch: typeof fetch };
const known = ["", ...characters.trimEnd().split("\n"), " "];

/** A file fetched, with what of it has come so far. */
async function fetched(url: string, came: (bytes: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const answer = await fetch(url);
  if (!answer.ok || !answer.body) throw new Error("not there");
  const parts: Uint8Array[] = [], from = answer.body.getReader();
  let size = 0;
  for (let next = await from.read(); !next.done; next = await from.read()) {
    parts.push(next.value);
    came((size += next.value.length));
  }
  const whole = new Uint8Array(size);
  for (let i = 0, at = 0; i < parts.length; at += parts[i++]!.length) whole.set(parts[i]!, at);
  return whole;
}

let ready: Promise<Run> | null = null;
async function start({ files, sizes }: OcrFiles): Promise<Run> {
  const came = [0, 0, 0], all = sizes.reduce((a, b) => a + b, 0);
  const [runtime, find, read] = await Promise.all([files.wasm, files.find, files.read].map((url, i) => fetched(url, (bytes) => {
    came[i] = Math.min(bytes, sizes[i]!);
    scope.postMessage({ is: "fetching", part: came.reduce((a, b) => a + b, 0) / all });
  })));
  // (the runtime asks for its own file by its address: it is given what has come, not sent for it again)
  const send = scope.fetch.bind(scope);
  scope.fetch = (asked, how) => (asked === files.wasm ? Promise.resolve(new Response(runtime!, { headers: { "Content-Type": "application/wasm" } })) : send(asked, how));
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { "ort-wasm-simd.wasm": files.wasm };
  const start = (network: Uint8Array) => ort.InferenceSession.create(network, { executionProviders: ["wasm"] });
  const networks = { find: await start(find!), read: await start(read!) };
  return async (which, input, dims) => {
    const network = networks[which], given = new ort.Tensor("float32", input, dims);
    const { [network.outputNames[0]!]: out } = await network.run({ [network.inputNames[0]!]: given });
    return { data: out!.data as Float32Array, dims: out!.dims };
  };
}

scope.onmessage = async (event: MessageEvent) => {
  const job = event.data as ToOcr;
  try {
    if ("files" in job) {
      await (ready ??= start(job));
      return scope.postMessage({ is: "up" });
    }
    const pieces = await readPicture(job.picture, await ready!, known, {
      keep: job.keep, leans: (fall) => scope.postMessage({ is: "leans", id: job.id, fall }), went: (part, piece) => scope.postMessage({ is: "reading", id: job.id, part, ...(piece ? { piece } : {}) }),
    });
    scope.postMessage({ is: "read", id: job.id, pieces });
  } catch {
    // (no such runtime on this device, a file that did not come, no room: said, never what of the picture was in hand)
    scope.postMessage({ is: "failed" });
  }
};
