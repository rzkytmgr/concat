
export const DEFAULT_PBKDF2_ITERATIONS = 600_000;

const VERSION = 1;
const SALT_LEN = 16;
const IV_LEN = 12;
const TAG_LEN = 16;
const HEADER_LEN = 1 + 4 + SALT_LEN + IV_LEN;

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
	const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
	return crypto.subtle.deriveKey(
		{ name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
		base,
		{ name: 'AES-GCM', length: 256 },
		false,
		['encrypt', 'decrypt']
	);
}

export async function aesGcmEncrypt(
	plaintext: Uint8Array<ArrayBuffer>,
	password: string,
	{ iterations = DEFAULT_PBKDF2_ITERATIONS } = {}
): Promise<Uint8Array<ArrayBuffer>> {
	if (!password) throw new Error('Enter a password first.');
	if (!Number.isInteger(iterations) || iterations < 1 || iterations > 0xffffffff) {
		throw new Error('Iteration count must be a positive whole number.');
	}
	const salt = crypto.getRandomValues(new Uint8Array(SALT_LEN));
	const iv = crypto.getRandomValues(new Uint8Array(IV_LEN));
	const key = await deriveKey(password, salt, iterations);
	const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext));

	const out = new Uint8Array(HEADER_LEN + ct.length);
	const view = new DataView(out.buffer);
	out[0] = VERSION;
	view.setUint32(1, iterations);
	out.set(salt, 5);
	out.set(iv, 5 + SALT_LEN);
	out.set(ct, HEADER_LEN);
	return out;
}

export async function aesGcmDecrypt(data: Uint8Array<ArrayBuffer>, password: string): Promise<Uint8Array<ArrayBuffer>> {
	if (!password) throw new Error('Enter a password first.');
	if (data.length < HEADER_LEN + TAG_LEN) {
		throw new Error('Too short to be something this tool encrypted.');
	}
	if (data[0] !== VERSION) {
		throw new Error(`Unknown format version ${data[0]}. This doesn't look like output from this tool.`);
	}
	const iterations = new DataView(data.buffer, data.byteOffset).getUint32(1);
	const salt = data.slice(5, 5 + SALT_LEN);
	const iv = data.slice(5 + SALT_LEN, HEADER_LEN);
	const key = await deriveKey(password, salt, iterations);
	try {
		return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data.slice(HEADER_LEN)));
	} catch {
		throw new Error('Wrong password, or the data was changed or cut short.');
	}
}

export function aesGcmIterations(data: Uint8Array): number | undefined {
	if (data.length < 5 || data[0] !== VERSION) return undefined;
	return new DataView(data.buffer, data.byteOffset).getUint32(1);
}
