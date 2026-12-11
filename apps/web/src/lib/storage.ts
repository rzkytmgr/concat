
const PREFIX = 'concat:';

export function loadJson<T>(key: string, fallback: T, valid: (v: unknown) => v is T = (v): v is T => v !== null): T {
	try {
		const raw = localStorage.getItem(PREFIX + key);
		if (raw === null) return fallback;
		const v: unknown = JSON.parse(raw);
		return valid(v) ? v : fallback;
	} catch {
		return fallback;
	}
}

export function saveJson(key: string, value: unknown): boolean {
	try {
		localStorage.setItem(PREFIX + key, JSON.stringify(value));
		return true;
	} catch {
		return false;
	}
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
