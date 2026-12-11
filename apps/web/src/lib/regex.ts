import type { RegexResult } from '@concat/core';

export type RegexOutcome = { result: RegexResult | null; replaced: string | null; error: string; timedOut?: boolean };

let worker: Worker | null = null;
let seq = 0;
let pending: { id: number; resolve: (o: RegexOutcome) => void; timer: ReturnType<typeof setTimeout> } | null = null;

async function getWorker(): Promise<Worker> {
	if (worker) return worker;
	const { default: RegexWorker } = await import('./workers/regex.worker.ts?worker');
	worker = new RegexWorker();
	worker.onmessage = (e: MessageEvent<RegexOutcome & { id: number }>) => {
		if (!pending || e.data.id !== pending.id) return;
		clearTimeout(pending.timer);
		const p = pending;
		pending = null;
		p.resolve(e.data);
	};
	return worker;
}

export async function runInWorker(pattern: string, flags: string, text: string, replacement: string | null, timeout = 1500): Promise<RegexOutcome> {
	const w = await getWorker();
	if (pending) {
		clearTimeout(pending.timer);
		pending.resolve({ result: null, replaced: null, error: '', timedOut: false });
		pending = null;
	}
	const id = ++seq;
	return new Promise((resolve) => {
		const timer = setTimeout(() => {
			w.terminate();
			worker = null;
			pending = null;
			resolve({ result: null, replaced: null, error: '', timedOut: true });
		}, timeout);
		pending = { id, resolve, timer };
		w.postMessage({ id, pattern, flags, text, replacement });
	});
}
