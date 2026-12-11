import { generateCard } from './cards';
import { lorem } from './lorem';
import { int, pick, type Rng } from './random';

const FIRST = [
	'Ada', 'Amara', 'Arjun', 'Beatriz', 'Chen', 'Dalia', 'Diego', 'Elif', 'Emeka', 'Farah', 'Hana', 'Ibrahim', 'Ines',
	'Jonas', 'Kaito', 'Leila', 'Lucas', 'Maya', 'Mateo', 'Mei', 'Nadia', 'Nikolai', 'Noah', 'Olu', 'Priya', 'Rafael',
	'Rina', 'Sami', 'Sofia', 'Tariq', 'Thandi', 'Tomasz', 'Valentina', 'Wei', 'Yara', 'Yusuf', 'Zainab', 'Elena', 'Kofi',
	'Ayu', 'Budi', 'Siti', 'Omar', 'Freya', 'Liam', 'Ingrid', 'Mohammed', 'Ana'
];
const LAST = [
	'Abara', 'Andersen', 'Bianchi', 'Costa', 'Dubois', 'Eriksson', 'Fernandes', 'García', 'Haddad', 'Ivanova', 'Jansen',
	'Kowalski', 'Kumar', 'Larsen', 'Lim', 'Mensah', 'Moreau', 'Nakamura', 'Novak', 'Okafor', 'Park', 'Petrov', 'Quinn',
	'Rossi', 'Santos', 'Schmidt', 'Silva', 'Suzuki', 'Tanaka', 'Wijaya', 'Nguyen', 'Yilmaz', 'Zhang', 'Hakimi', 'Murphy',
	'Ochieng', 'Pratama', 'Reyes', 'Sato', 'Varga'
];
const COMPANY_A = ['Northwind', 'Bluefin', 'Copper', 'Lumen', 'Granite', 'Harbor', 'Juniper', 'Kestrel', 'Meridian', 'Orbit', 'Pinecone', 'Quarry', 'Saffron', 'Tidal', 'Vector', 'Willow'];
const COMPANY_B = ['Labs', 'Systems', 'Works', 'Collective', 'Analytics', 'Studio', 'Logistics', 'Health', 'Foods', 'Robotics', 'Media', 'Partners'];
const JOBS = [
	'Software Engineer', 'Product Manager', 'Data Analyst', 'UX Designer', 'Support Specialist', 'Sales Lead', 'Accountant',
	'Site Reliability Engineer', 'Marketing Manager', 'QA Engineer', 'Operations Coordinator', 'Technical Writer',
	'HR Generalist', 'Security Analyst', 'Engineering Manager'
];
const STREETS = ['Maple', 'Oak', 'Cedar', 'Harbor', 'Mill', 'Station', 'Church', 'Park', 'River', 'Hill', 'Garden', 'Market', 'Bridge', 'Orchard'];
const STREET_TYPES = ['Street', 'Avenue', 'Road', 'Lane', 'Way', 'Drive'];
const PLACES: [city: string, country: string, code: string][] = [
	['Lisbon', 'Portugal', 'PT'], ['Nairobi', 'Kenya', 'KE'], ['Osaka', 'Japan', 'JP'], ['Bandung', 'Indonesia', 'ID'],
	['Toronto', 'Canada', 'CA'], ['Lyon', 'France', 'FR'], ['Austin', 'United States', 'US'], ['Leipzig', 'Germany', 'DE'],
	['Melbourne', 'Australia', 'AU'], ['Bogotá', 'Colombia', 'CO'], ['Kraków', 'Poland', 'PL'], ['Seoul', 'South Korea', 'KR'],
	['Accra', 'Ghana', 'GH'], ['Porto Alegre', 'Brazil', 'BR'], ['Gothenburg', 'Sweden', 'SE'], ['Pune', 'India', 'IN'],
	['Izmir', 'Turkey', 'TR'], ['Cork', 'Ireland', 'IE'], ['Surabaya', 'Indonesia', 'ID'], ['Valencia', 'Spain', 'ES']
];
const DOMAINS = ['example.com', 'example.net', 'example.org'];

const ascii = (s: string) =>
	s
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]/g, '');

const hex = (rng: Rng, n: number) => Array.from({ length: n }, () => int(rng, 0, 15).toString(16)).join('');

interface Person {
	first: string;
	last: string;
	place: (typeof PLACES)[number];
}

export const fakeFields = {
	id: { label: 'ID (row number)', make: (_r: Rng, _p: Person, i: number) => i + 1 },
	uuid: {
		label: 'UUID v4',
		make: (r: Rng) => {
			const h = hex(r, 32).split('');
			h[12] = '4';
			h[16] = '89ab'[int(r, 0, 3)];
			const s = h.join('');
			return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
		}
	},
	fullName: { label: 'Full name', make: (_r: Rng, p: Person) => `${p.first} ${p.last}` },
	firstName: { label: 'First name', make: (_r: Rng, p: Person) => p.first },
	lastName: { label: 'Last name', make: (_r: Rng, p: Person) => p.last },
	email: {
		label: 'Email',
		make: (r: Rng, p: Person) => `${ascii(p.first)}.${ascii(p.last)}${r() < 0.4 ? int(r, 1, 99) : ''}@${pick(r, DOMAINS)}`
	},
	username: {
		label: 'Username',
		make: (r: Rng, p: Person) => `${ascii(p.first)}${pick(r, ['_', '.', ''])}${ascii(p.last).slice(0, int(r, 1, 4))}${int(r, 1, 999)}`
	},
	phone: {
		label: 'Phone (fictional 555)',
		make: (r: Rng) => `+1 ${int(r, 201, 989)}-555-01${String(int(r, 0, 99)).padStart(2, '0')}`
	},
	company: { label: 'Company', make: (r: Rng) => `${pick(r, COMPANY_A)} ${pick(r, COMPANY_B)}` },
	jobTitle: { label: 'Job title', make: (r: Rng) => pick(r, JOBS) },
	street: {
		label: 'Street address',
		make: (r: Rng) => `${int(r, 1, 999)} ${pick(r, STREETS)} ${pick(r, STREET_TYPES)}`
	},
	city: { label: 'City', make: (_r: Rng, p: Person) => p.place[0] },
	country: { label: 'Country', make: (_r: Rng, p: Person) => p.place[1] },
	countryCode: { label: 'Country code', make: (_r: Rng, p: Person) => p.place[2] },
	postcode: { label: 'Postcode', make: (r: Rng) => String(int(r, 10000, 99999)) },
	birthdate: {
		label: 'Birth date',
		make: (r: Rng) => {
			const d = new Date(Date.UTC(int(r, 1955, 2006), int(r, 0, 11), int(r, 1, 28)));
			return d.toISOString().slice(0, 10);
		}
	},
	createdAt: {
		label: 'Timestamp (last year)',
		make: (r: Rng) => new Date(Date.UTC(2025, 0, 1) + Math.floor(r() * 365 * 864e5)).toISOString().replace(/\.\d+Z$/, 'Z')
	},
	age: { label: 'Age', make: (r: Rng) => int(r, 18, 80) },
	ipv4: {
		label: 'IPv4 (documentation range)',
		make: (r: Rng) => `${pick(r, ['192.0.2', '198.51.100', '203.0.113'])}.${int(r, 1, 254)}`
	},
	ipv6: { label: 'IPv6 (documentation range)', make: (r: Rng) => `2001:db8:${hex(r, 4)}:${hex(r, 4)}::${hex(r, 4)}` },
	url: { label: 'URL', make: (r: Rng, p: Person) => `https://${pick(r, DOMAINS)}/${ascii(p.last)}` },
	color: { label: 'Color (hex)', make: (r: Rng) => '#' + hex(r, 6) },
	price: { label: 'Price', make: (r: Rng) => Math.round(int(r, 100, 99_999)) / 100 },
	boolean: { label: 'Boolean', make: (r: Rng) => r() < 0.5 },
	sentence: { label: 'Sentence (lorem)', make: (r: Rng) => lorem({ unit: 'sentences', count: 1, classicStart: false, rng: r }) },
	card: { label: 'Card number (test)', make: (r: Rng) => generateCard(pick(r, ['visa', 'mastercard', 'amex']), r).number }
} satisfies Record<string, { label: string; make: (rng: Rng, person: Person, index: number) => string | number | boolean }>;

export type FakeField = keyof typeof fakeFields;
export type FakeValue = string | number | boolean;
export type FakeRow = Record<string, FakeValue>;

export function fakeRows(fields: FakeField[], count: number, rng: Rng): FakeRow[] {
	return Array.from({ length: count }, (_, i) => {
		const person: Person = { first: pick(rng, FIRST), last: pick(rng, LAST), place: pick(rng, PLACES) };
		return Object.fromEntries(fields.map((f) => [f, fakeFields[f].make(rng, person, i)]));
	});
}

const csvCell = (v: FakeValue) => {
	const s = String(v);
	return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function rowsToCsv(rows: FakeRow[], fields: string[], sep = ','): string {
	const cell = sep === ',' ? csvCell : (v: FakeValue) => String(v).replace(/[\t\n\r]/g, ' ');
	return [fields.join(sep), ...rows.map((r) => fields.map((f) => cell(r[f])).join(sep))].join('\n');
}

const sqlIdent = (s: string) => (/^[a-z_][a-z0-9_]*$/i.test(s) ? s : `"${s.replace(/"/g, '""')}"`);
const snake = (s: string) => s.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());

export function rowsToSql(rows: FakeRow[], fields: string[], table: string): string {
	if (rows.length === 0) return '';
	const cols = fields.map((f) => sqlIdent(snake(f))).join(', ');
	const val = (v: FakeValue) =>
		typeof v === 'number' ? String(v) : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : `'${v.replace(/'/g, "''")}'`;
	const lines = rows.map((r) => `  (${fields.map((f) => val(r[f])).join(', ')})`);
	return `INSERT INTO ${sqlIdent(table || 'people')} (${cols}) VALUES\n${lines.join(',\n')};`;
}
