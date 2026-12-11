import { md5 as nobleMd5 } from '@noble/hashes/legacy.js';
import { keccak_256, sha3_224, sha3_256, sha3_384, sha3_512 } from '@noble/hashes/sha3.js';

export const shaAlgorithms = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const;
export type ShaAlgorithm = (typeof shaAlgorithms)[number];

export async function sha(algorithm: ShaAlgorithm, data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
	return new Uint8Array(await crypto.subtle.digest(algorithm, data));
}

export function md5(data: Uint8Array): Uint8Array {
	return nobleMd5(data);
}

export const sha3Algorithms = ['SHA3-224', 'SHA3-256', 'SHA3-384', 'SHA3-512', 'Keccak-256'] as const;
export type Sha3Algorithm = (typeof sha3Algorithms)[number];

const sha3Fns: Record<Sha3Algorithm, (d: Uint8Array) => Uint8Array> = {
	'SHA3-224': sha3_224,
	'SHA3-256': sha3_256,
	'SHA3-384': sha3_384,
	'SHA3-512': sha3_512,
	'Keccak-256': keccak_256
};

export function sha3(algorithm: Sha3Algorithm, data: Uint8Array): Uint8Array {
	return sha3Fns[algorithm](data);
}

export async function hmac(
	algorithm: ShaAlgorithm,
	key: Uint8Array<ArrayBuffer>,
	message: Uint8Array<ArrayBuffer>
): Promise<Uint8Array> {
	if (key.length === 0) throw new Error('HMAC needs a key of at least one byte.');
	const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: algorithm }, false, ['sign']);
	return new Uint8Array(await crypto.subtle.sign('HMAC', k, message));
}
