import { regexReplace, runRegex } from '@concat/core';

type Job = { id: number; pattern: string; flags: string; text: string; replacement: string | null };

self.onmessage = (e: MessageEvent<Job>) => {
	const { id, pattern, flags, text, replacement } = e.data;
	try {
		const result = runRegex(pattern, flags, text);
		const replaced = replacement === null ? null : regexReplace(pattern, flags, text, replacement);
		self.postMessage({ id, result, replaced, error: '' });
	} catch (err) {
		self.postMessage({ id, result: null, replaced: null, error: (err as Error).message });
	}
};
