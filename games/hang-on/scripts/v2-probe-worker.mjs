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
  const work = [];
  // One seed per item gives exact serial stopping statistics without replaying
  // a boundary chunk. Interleave level/type jobs to keep every CPU slot busy.
  const maxTries = Math.max(0, ...jobs.map(({ task }) => task.tries));
  for (const job of jobs) job.parts = [];
  for (let index = 0; index < maxTries; index++) {
    jobs.forEach(({ task }, jobIndex) => {
      if (index < task.tries) work.push({ jobIndex, index });
    });
  }
  let next = 0;
  let poolFailure;
  const runners = Array.from({ length: Math.min(threads, work.length) }, () => {
    const worker = new Worker(new URL('./probe.mjs', import.meta.url), { workerData: { bundle } });
    workers.push(worker);
    let failure;
    let rejectJob;
    const broke = (error) => {
      failure = error;
      poolFailure ??= error;
      releasePool();
      rejectJob?.(error);
    };
    worker.on('error', broke);
    worker.on('exit', (code) => broke(new Error(`worker exited before completing its probes (code ${code})`)));
    return async (item) => {
      const job = jobs[item.jobIndex];
      try {
        return await new Promise((resolve, reject) => {
          rejectJob = reject;
          if (failure) return reject(failure);
          if (aborted) return reject(new Error('aborted'));
          worker.once('message', resolve);
          worker.postMessage({ ...job.task, from: item.index, to: item.index + 1 });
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
    while (next < work.length && !poolFailure) {
      const item = work[next++];
      const job = jobs[item.jobIndex];
      if (job.cutoff !== undefined && item.index > job.cutoff) continue;
      job.parts[item.index] = await run(item);
      // Stop scheduling beyond the serial winning prefix once that prefix is known.
      let wins = 0;
      for (let i = 0; i < job.parts.length && job.parts[i]; i++) {
        wins += job.parts[i].wins;
        if (wins >= job.task.stopWins) { job.cutoff = i; break; }
      }
    }
  }));
  // A reserved worker can fail before receiving a probe; never ignore that error.
  if (poolFailure) throw new Error(`v2 probe worker failed while idle: ${poolFailure.message}`);

  const results = jobs.map((job) => {
    const total = { first: -1, wins: 0, far: -Infinity };
    // Reduce by seed, never completion order. Later speculative attempts do
    // not contribute to counts or far after the serial stopping point.
    for (const part of job.parts) {
      if (total.first < 0 && part.first >= 0) total.first = part.first;
      total.wins += part.wins;
      total.far = Math.max(total.far, part.far);
      if (total.wins >= job.task.stopWins) break;
    }
    return total;
  });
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
