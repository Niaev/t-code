const worker = new Worker(new URL('./python-worker.mjs', import.meta.url), { type: 'module' });
const requests = new Map();
let requestId = 0;
let workerError;

worker.addEventListener('message', ({ data: { id, result, error } }) => {
  const request = requests.get(id);
  if (!request) return;
  requests.delete(id);
  if (error) request.reject(new Error(error));
  else request.resolve(result);
});

worker.addEventListener('error', () => {
  workerError = new Error('Python could not start. Reload the page to try again.');
  for (const { reject } of requests.values()) reject(workerError);
  requests.clear();
});

export function runPython(action, value) {
  if (workerError) return Promise.reject(workerError);
  const id = ++requestId;
  return new Promise((resolve, reject) => {
    requests.set(id, { resolve, reject });
    worker.postMessage({ id, action, value }, value instanceof ArrayBuffer ? [value] : []);
  });
}
