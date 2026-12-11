import { cryptoRng, int, pick, type Rng } from './random';

export interface CardBrand {
	id: string;
	name: string;
	prefixes: [string, string][];
	length: number;
	cvcLength: number;
}

export const cardBrands: CardBrand[] = [
	{ id: 'visa', name: 'Visa', prefixes: [['4', '4']], length: 16, cvcLength: 3 },
	{ id: 'mastercard', name: 'Mastercard', prefixes: [['51', '55'], ['2221', '2720']], length: 16, cvcLength: 3 },
	{ id: 'amex', name: 'American Express', prefixes: [['34', '34'], ['37', '37']], length: 15, cvcLength: 4 },
	{ id: 'discover', name: 'Discover', prefixes: [['6011', '6011'], ['644', '649'], ['65', '65']], length: 16, cvcLength: 3 },
	{ id: 'jcb', name: 'JCB', prefixes: [['3528', '3589']], length: 16, cvcLength: 3 },
	{ id: 'diners', name: 'Diners Club', prefixes: [['36', '36'], ['300', '305']], length: 14, cvcLength: 3 },
	{ id: 'unionpay', name: 'UnionPay', prefixes: [['62', '62']], length: 16, cvcLength: 3 }
];

export function luhnCheckDigit(partial: string): number {
	let sum = 0;
	for (let i = 0; i < partial.length; i++) {
		let d = partial.charCodeAt(partial.length - 1 - i) - 48;
		if (i % 2 === 0) {
			d *= 2;
			if (d > 9) d -= 9;
		}
		sum += d;
	}
	return (10 - (sum % 10)) % 10;
}

export function luhnValid(number: string): boolean {
	const digits = number.replace(/[\s-]/g, '');
	if (!/^\d{2,}$/.test(digits)) return false;
	return luhnCheckDigit(digits.slice(0, -1)) === Number(digits.at(-1));
}

export function detectBrand(number: string): CardBrand | undefined {
	const digits = number.replace(/[\s-]/g, '');
	return cardBrands.find((b) =>
		b.prefixes.some(([lo, hi]) => {
			const p = digits.slice(0, lo.length);
			return p.length === lo.length && p >= lo && p <= hi;
		})
	);
}

export function formatCardNumber(number: string): string {
	const d = number.replace(/\D/g, '');
	const groups = d.length === 15 ? [4, 6, 5] : d.length === 14 ? [4, 6, 4] : [4, 4, 4, 4];
	const out: string[] = [];
	let i = 0;
	for (const g of groups) {
		if (i >= d.length) break;
		out.push(d.slice(i, i + g));
		i += g;
	}
	if (i < d.length) out.push(d.slice(i));
	return out.join(' ');
}

export interface TestCard {
	brand: string;
	number: string;
	expiry: string;
	cvc: string;
}

export function generateCard(brandId: string, rng: Rng = cryptoRng, now = new Date()): TestCard {
	const brand = cardBrands.find((b) => b.id === brandId);
	if (!brand) throw new Error(`Unknown card brand “${brandId}”.`);
	const [lo, hi] = pick(rng, brand.prefixes);
	const prefix = String(int(rng, Number(lo), Number(hi))).padStart(lo.length, '0');
	let body = prefix;
	while (body.length < brand.length - 1) body += String(int(rng, 0, 9));
	const number = body + luhnCheckDigit(body);

	const month = int(rng, 1, 12);
	const year = now.getFullYear() + int(rng, 1, 5);
	const cvc = Array.from({ length: brand.cvcLength }, () => int(rng, 0, 9)).join('');
	return { brand: brand.name, number, expiry: `${String(month).padStart(2, '0')}/${String(year).slice(2)}`, cvc };
}
