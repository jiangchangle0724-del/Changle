// Keep dispatch off the replay thread: a long synchronous replay must not starve
// the probe pool. Reuse probe.mjs's seed/attempt implementation and worker protocol.
import { Worker, parentPort, workerData } from 'node:worker_threads';

const { jobs, bundle, threads } = workerData;
const workers = [];
let aborted = false;
let releasePool;
const foreground = new Promise((resolve) => { releasePool = resolve; });
if (!workerData.background) releasePool();
parentPort.on('message', (message) => {
  if (message.foreground) releasePool();
  if (message.abort) {
    aborted = true;
    releasePool();
    for (const worker of workers) void worker.terminate();
  }
});

function label({ kind, task }) {
  return `${task.level.id}: ${kind}${task.section === undefined ? '' : ` S${task.section + 1}`} probe failed`;
}

async function probeAll() {
  const chunks = [];
  // Interleave level/type jobs, so an expensive pair probe starts early and its
  // final chunks can use every idle core instead of becoming a single-worker tail.
  const maxTries = Math.max(0, ...jobs.map(({ task }) => task.tries));
  for (const job of jobs) job.parts = [];
  for (let from = 0; from < maxTries; from += 10) {
    jobs.forEach(({ task }, jobIndex) => {
      if (from < task.tries) chunks.push({ jobIndex, index: from / 10, from, to: Math.min(from + 10, task.tries) });
    });
  }
  let next = 0;
  const runners = Array.from({ length: Math.min(threads, chunks.length) }, () => {
    const worker = new Worker(new URL('./probe.mjs', import.meta.url), { workerData: { bundle } });
    workers.push(worker);
    let failure;
    let rejectJob;
    const broke = (error) => { failure = error; rejectJob?.(error); };
    worker.on('error', broke);
    worker.on('exit', (code) => broke(new Error(`worker exited before completing its probes (code ${code})`)));
    return async (chunk, stopWins) => {
      const job = jobs[chunk.jobIndex];
      try {
        return await new Promise((resolve, reject) => {
          rejectJob = reject;
          if (failure) return reject(failure);
          if (aborted) return reject(new Error('aborted'));
          worker.once('message', resolve);
          worker.postMessage({ ...job.task, from: chunk.from, to: chunk.to, stopWins });
        });
      } catch (error) {
        throw new Error(`${label(job)}: ${error.message}`, { cause: error });
      } finally {
        rejectJob = undefined;
        worker.removeAllListeners('message');
      }
    };
  });
  await Promise.all(runners.map(async (run, index) => {
    // The replay thread uses one CPU slot. Once it joins the probes, release
    // that slot too; with a one-thread budget probes start after the replays.
    if (workerData.background && index >= threads - 1) await foreground;
    while (next < chunks.length) {
      const chunk = chunks[next++];
      const job = jobs[chunk.jobIndex];
      if (job.cutoff !== undefined && chunk.index > job.cutoff) continue;
      job.parts[chunk.index] = { ...chunk, ...await run(chunk, Infinity) };
      // Stop scheduling beyond the serial winning prefix once that prefix is known.
      let wins = 0;
      for (let i = 0; i < job.parts.length && job.parts[i]; i++) {
        wins += job.parts[i].wins;
        if (wins >= job.task.stopWins) { job.cutoff = i; break; }
      }
    }
  }));

  const refinements = [];
  const results = jobs.map((job, jobIndex) => {
    const total = { first: -1, wins: 0, far: -Infinity };
    const merge = (part) => {
      if (total.first < 0 && part.first >= 0) total.first = part.first;
      total.wins += part.wins;
      total.far = Math.max(total.far, part.far);
    };
    // Reduce by seed range, never completion order. Later speculative chunks do
    // not contribute to counts or far after the serial stopping point.
    for (const part of job.parts) {
      if (total.wins + part.wins >= job.task.stopWins) {
        refinements.push({ ...part, jobIndex, stopWins: job.task.stopWins - total.wins, merge });
        break;
      }
      merge(part);
    }
    return total;
  });
  let refineNext = 0;
  await Promise.all(runners.map(async (run) => {
    while (refineNext < refinements.length) {
      const part = refinements[refineNext++];
      // Only a threshold-crossing chunk needs a serial prefix replay. Probes
      // below their stopping threshold run every seed exactly once.
      part.merge(await run(part, part.stopWins));
    }
  }));
  return results;
}

let response;
try {
  response = { results: await probeAll() };
} catch (error) {
  response = { error: error.message };
} finally {
  await Promise.all(workers.map((worker) => worker.terminate()));
}
parentPort.postMessage(response);
parentPort.close();
