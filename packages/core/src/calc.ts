
export type AngleMode = 'deg' | 'rad';

export interface CalcOptions {
	angle?: AngleMode;
	ans?: number;
}

type Token =
	| { t: 'num'; v: number; at: number }
	| { t: 'id'; v: string; at: number }
	| { t: 'op'; v: string; at: number };

function tokenize(src: string): Token[] {
	const out: Token[] = [];
	let i = 0;
	while (i < src.length) {
		const c = src[i];
		if (/\s/.test(c)) {
			i++;
			continue;
		}
		const num = /^(\d[\d_]*(\.\d*)?|\.\d+)(e[+-]?\d+)?/i.exec(src.slice(i));
		if (num) {
			out.push({ t: 'num', v: parseFloat(num[0].replace(/_/g, '')), at: i });
			i += num[0].length;
			continue;
		}
		const id = /^[a-zπ][a-z0-9]*/i.exec(src.slice(i));
		if (id) {
			out.push({ t: 'id', v: id[0].toLowerCase(), at: i });
			i += id[0].length;
			continue;
		}
		const op = { '×': '*', '÷': '/', '−': '-', '·': '*', '**': '^', '√': 'sqrt' }[src.slice(i, i + 2)] ??
			{ '×': '*', '÷': '/', '−': '-', '·': '*', '√': 'sqrt' }[c];
		if (op === 'sqrt') {
			out.push({ t: 'id', v: 'sqrt', at: i });
			i++;
			continue;
		}
		if (src.slice(i, i + 2) === '**') {
			out.push({ t: 'op', v: '^', at: i });
			i += 2;
			continue;
		}
		const sym = op ?? c;
		if ('+-*/^()!%,'.includes(sym)) {
			out.push({ t: 'op', v: sym, at: i });
			i++;
			continue;
		}
		throw new Error(`“${c}” at position ${i + 1} isn't something the calculator understands.`);
	}
	return out;
}

const constants: Record<string, number> = { pi: Math.PI, π: Math.PI, e: Math.E, tau: 2 * Math.PI, phi: (1 + Math.sqrt(5)) / 2 };

function factorial(n: number): number {
	if (!Number.isInteger(n) || n < 0) throw new Error('Factorial needs a whole number 0 or above.');
	if (n > 170) return Infinity;
	let r = 1;
	for (let i = 2; i <= n; i++) r *= i;
	return r;
}

export const calcFunctions = [
	'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh',
	'sqrt', 'cbrt', 'abs', 'ln', 'log', 'log2', 'exp', 'floor', 'ceil', 'round', 'sign', 'min', 'max', 'nroot'
] as const;

export function evaluate(src: string, { angle = 'rad', ans = 0 }: CalcOptions = {}): number {
	const tokens = tokenize(src);
	if (tokens.length === 0) throw new Error('Type an expression.');
	let pos = 0;
	const peek = () => tokens[pos];
	const isOp = (v: string) => peek()?.t === 'op' && peek()!.v === v;
	const expect = (v: string) => {
		if (!isOp(v)) throw new Error(peek() ? `Expected “${v}” at position ${peek()!.at + 1}.` : `Missing “${v}” at the end.`);
		pos++;
	};

	const toRad = (x: number) => (angle === 'deg' ? (x * Math.PI) / 180 : x);
	const fromRad = (x: number) => (angle === 'deg' ? (x * 180) / Math.PI : x);
	const clean = (x: number) => (Math.abs(x) < 1e-12 ? 0 : x);

	function call(name: string, args: number[]): number {
		const one = () => {
			if (args.length !== 1) throw new Error(`${name}() takes one value.`);
			return args[0];
		};
		switch (name) {
			case 'sin': return clean(Math.sin(toRad(one())));
			case 'cos': return clean(Math.cos(toRad(one())));
			case 'tan': {
				const x = one();
				if (angle === 'deg' && ((x % 180) + 180) % 180 === 90) throw new Error(`tan(${x}°) is undefined.`);
				return clean(Math.tan(toRad(x)));
			}
			case 'asin': return fromRad(Math.asin(one()));
			case 'acos': return fromRad(Math.acos(one()));
			case 'atan': return fromRad(Math.atan(one()));
			case 'sinh': return Math.sinh(one());
			case 'cosh': return Math.cosh(one());
			case 'tanh': return Math.tanh(one());
			case 'sqrt': return Math.sqrt(one());
			case 'cbrt': return Math.cbrt(one());
			case 'abs': return Math.abs(one());
			case 'ln': return Math.log(one());
			case 'log': return Math.log10(one());
			case 'log2': return Math.log2(one());
			case 'exp': return Math.exp(one());
			case 'floor': return Math.floor(one());
			case 'ceil': return Math.ceil(one());
			case 'round': return Math.round(one());
			case 'sign': return Math.sign(one());
			case 'min': return Math.min(...args);
			case 'max': return Math.max(...args);
			case 'nroot': {
				if (args.length !== 2) throw new Error('nroot(x, n) takes two values.');
				const [x, n] = args;
				return x < 0 && n % 2 === 1 ? -Math.pow(-x, 1 / n) : Math.pow(x, 1 / n);
			}
		}
		throw new Error(`Unknown function “${name}”.`);
	}

	function primary(): number {
		const tok = peek();
		if (!tok) throw new Error('The expression ends too early.');
		if (tok.t === 'num') {
			pos++;
			return tok.v;
		}
		if (tok.t === 'op' && tok.v === '(') {
			pos++;
			const v = expr();
			expect(')');
			return v;
		}
		if (tok.t === 'id') {
			pos++;
			if (tok.v === 'ans') return ans;
			if (tok.v in constants) return constants[tok.v];
			if ((calcFunctions as readonly string[]).includes(tok.v)) {
				if (!isOp('(')) return call(tok.v, [power()]);
				pos++;
				const args = [expr()];
				while (isOp(',')) {
					pos++;
					args.push(expr());
				}
				expect(')');
				return call(tok.v, args);
			}
			throw new Error(`Unknown name “${tok.v}” at position ${tok.at + 1}.`);
		}
		throw new Error(`Unexpected “${tok.v}” at position ${tok.at + 1}.`);
	}

	function postfix(): number {
		let v = primary();
		for (;;) {
			if (isOp('!')) {
				pos++;
				v = factorial(v);
			} else if (isOp('%')) {
				pos++;
				v = v / 100;
			} else return v;
		}
	}

	function power(): number {
		const base = postfix();
		if (isOp('^')) {
			pos++;
			return Math.pow(base, unary());
		}
		return base;
	}

	function unary(): number {
		if (isOp('-')) {
			pos++;
			return -unary();
		}
		if (isOp('+')) {
			pos++;
			return unary();
		}
		return power();
	}

	const startsValue = () => {
		const t = peek();
		return !!t && (t.t === 'num' || (t.t === 'id' && t.v !== 'mod') || (t.t === 'op' && t.v === '('));
	};

	function term(): number {
		let v = unary();
		for (;;) {
			if (isOp('*')) {
				pos++;
				v *= unary();
			} else if (isOp('/')) {
				pos++;
				const d = unary();
				if (d === 0) throw new Error('Division by zero.');
				v /= d;
			} else if (peek()?.t === 'id' && peek()!.v === 'mod') {
				pos++;
				const d = unary();
				v = ((v % d) + d) % d;
			} else if (startsValue()) {
				v *= unary();
			} else return v;
		}
	}

	function expr(): number {
		let v = term();
		for (;;) {
			if (isOp('+')) {
				pos++;
				v += term();
			} else if (isOp('-')) {
				pos++;
				v -= term();
			} else return v;
		}
	}

	const result = expr();
	if (pos < tokens.length) throw new Error(`Unexpected “${tokens[pos].v}” at position ${tokens[pos].at + 1}.`);
	if (Number.isNaN(result)) throw new Error('The result is not a number (for example, the square root of a negative).');
	return result;
}

export function formatResult(n: number): string {
	if (!Number.isFinite(n)) return n > 0 ? '∞' : n < 0 ? '−∞' : 'NaN';
	if (n === 0) return '0';
	const abs = Math.abs(n);
	if (abs >= 1e15 || abs < 1e-9) {
		return n.toExponential(11).replace(/\.?0+e/, 'e').replace('e+', 'e');
	}
	return String(Number(n.toPrecision(12)));
}
