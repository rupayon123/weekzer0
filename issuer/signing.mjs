import { Worker } from 'node:worker_threads';

function integerOption(name, fallback, min, max) {
  const value = process.env[name];
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!/^\d+$/.test(value) || !Number.isInteger(number) || number < min || number > max) {
    throw new RangeError(`${name} must be an integer from ${min} to ${max}.`);
  }
  return number;
}

const workerLimit = integerOption('WZ_SIGNING_WORKERS', 1, 1, 8);
const queueLimit = integerOption('WZ_SIGNING_QUEUE', 16, 0, 128);
const timeoutMs = integerOption('WZ_SIGNING_TIMEOUT_MS', 10_000, 1_000, 60_000);
const workers = new Set();
const waiting = [];

function signingError(code, message) {
  return Object.assign(new Error(message), { code });
}

const failed = () => signingError('SIGNING_FAILED', 'Wallet signing could not prepare this pass.');
const timedOut = () => signingError('SIGNING_BUSY', 'Wallet signing timed out. Try again shortly.');

function finish(job, error, value) {
  clearTimeout(job.timer);
  job.slot = undefined;
  if (error) job.reject(error);
  else job.resolve(value);
}

function stop(slot, error) {
  if (slot.stopping) return;
  slot.stopping = true;
  if (slot.job) finish(slot.job, error);
  slot.job = undefined;
  // Keep retiring threads in the worker limit until they actually exit.
  void slot.worker.terminate().catch(() => {});
}

function response(slot, message) {
  const job = slot.job;
  if (!job || slot.stopping) return;
  const value = message?.value;
  if (performance.now() >= job.deadline) finish(job, timedOut());
  else if (!message?.ok) finish(job, failed());
  else if (job.provider === 'apple' && value instanceof Uint8Array) {
    finish(job, null, Buffer.from(value.buffer, value.byteOffset, value.byteLength));
  } else if (job.provider === 'google' && typeof value === 'string') finish(job, null, value);
  else finish(job, failed());
  slot.job = undefined;
  slot.worker.unref();
  drain();
}

function startWorker() {
  const keys = Object.keys(process.env).filter(key => key === 'WZ_ORIGIN' || /^WZ_(APPLE|GOOGLE)_/.test(key));
  const env = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  const worker = new Worker(new URL('./signing-worker.mjs', import.meta.url), { env, execArgv: [] });
  const slot = { worker, job: undefined, stopping: false };
  workers.add(slot);
  worker.on('message', message => response(slot, message));
  worker.on('messageerror', () => stop(slot, failed()));
  worker.on('error', () => stop(slot, failed()));
  worker.on('exit', () => {
    workers.delete(slot);
    if (slot.job) finish(slot.job, failed());
    drain();
  });
  worker.unref();
  return slot;
}

function idleWorker() {
  return [...workers].find(slot => !slot.job && !slot.stopping);
}

function drain() {
  while (waiting.length) {
    const idle = idleWorker();
    if (!idle && workers.size >= workerLimit) return;
    const job = waiting.shift();
    if (performance.now() >= job.deadline) {
      finish(job, timedOut());
      continue;
    }
    let slot = idle;
    try {
      slot ??= startWorker();
      slot.worker.ref();
      slot.worker.postMessage({ provider: job.provider, event: job.event, code: job.code });
      slot.job = job;
      job.slot = slot;
    } catch {
      slot?.worker.unref();
      finish(job, failed());
    }
  }
}

function submit(provider, event, code) {
  if (waiting.length >= queueLimit && workers.size >= workerLimit && !idleWorker()) {
    throw signingError('SIGNING_BUSY', 'Wallet signing is busy. Try again shortly.');
  }
  return new Promise((resolve, reject) => {
    const job = { provider, event, code, resolve, reject, deadline: performance.now() + timeoutMs };
    job.timer = setTimeout(() => {
      if (job.slot) stop(job.slot, timedOut());
      else {
        const index = waiting.indexOf(job);
        if (index >= 0) {
          waiting.splice(index, 1);
          finish(job, timedOut());
        }
      }
    }, timeoutMs);
    waiting.push(job);
    drain();
  });
}

export async function applePass(event, code) {
  return submit('apple', event, code);
}

export async function googlePass(event, code) {
  return submit('google', event, code);
}
