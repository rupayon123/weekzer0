import { parentPort } from 'node:worker_threads';
import { applePass, googlePass } from './wallets.mjs';

parentPort.on('message', async ({ provider, event, code }) => {
  try {
    if (provider === 'apple') {
      const value = new Uint8Array(await applePass(event, code));
      parentPort.postMessage({ ok: true, value }, [value.buffer]);
    } else if (provider === 'google') {
      const value = await googlePass(event, code);
      parentPort.postMessage({ ok: true, value });
    } else {
      parentPort.postMessage({ ok: false });
    }
  } catch {
    parentPort.postMessage({ ok: false });
  }
});
