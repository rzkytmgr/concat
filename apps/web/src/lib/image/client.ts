import type { Pixels } from '@concat/core';
import type { Decoded, EncodeOptions, Encoded } from './types';

let worker: Worker | undefined;
let next = 1;
const pending = new Map<number, { resolve: (v: never) => void; reject: (e: Error) => void }>();

function call<T>(msg: Record<string, unknown>, transfer: Transferable[] = []): Promise<T> {
	if (!worker) {
		worker = new Worker(new URL('./codec.worker.ts', import.meta.url), { type: 'module' });
		worker.onmessage = (e) => {
			const p = pending.get(e.data.id);
			pending.delete(e.data.id);
			if (e.data.ok) p?.resolve(e.data.result as never);
			else p?.reject(new Error(e.data.error));
		};
		worker.onerror = (e) => {
			for (const p of pending.values()) p.reject(new Error(e.message || 'The image worker stopped.'));
			pending.clear();
			worker = undefined;
		};
	}
	const id = next++;
	return new Promise<T>((resolve, reject) => {
		pending.set(id, { resolve: resolve as (v: never) => void, reject });
		worker!.postMessage({ ...msg, id }, transfer);
	});
}

export const decodeImage = (bytes: Uint8Array, icoIndex?: number) => call<Decoded>({ op: 'decode', bytes: bytes.slice(), icoIndex });
export const encodeImage = (pixels: Pixels, options: EncodeOptions, icc: Uint8Array | null = null) =>
	call<Encoded>({ op: 'encode', pixels: { width: pixels.width, height: pixels.height, data: pixels.data.slice() }, options, icc });
export const resizeImage = (pixels: Pixels, width: number, height: number) =>
	call<Pixels>({ op: 'resize', pixels: { width: pixels.width, height: pixels.height, data: pixels.data.slice() }, width, height });

export async function readFile(file: File): Promise<Uint8Array<ArrayBuffer>> {
	return new Uint8Array(await file.arrayBuffer());
}

export function formatBytes(n: number): string {
	if (n < 1024) return `${n} B`;
	if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
	return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export const baseName = (name: string) => name.replace(/\.[^.]+$/, '') || 'image';
