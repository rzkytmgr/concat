declare module 'libheif-js/libheif-wasm/libheif.js' {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const factory: (opts?: Record<string, unknown>) => any;
	export default factory;
}
declare module 'libheif-js/libheif-wasm/libheif.wasm?url' {
	const url: string;
	export default url;
}
declare module 'piexifjs' {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	type Ifd = Record<number, any>;
	export interface ExifObj {
		'0th'?: Ifd;
		Exif?: Ifd;
		GPS?: Ifd;
		Interop?: Ifd;
		'1st'?: Ifd;
		thumbnail?: string | null;
	}
	export function load(data: string): ExifObj;
	export function dump(obj: ExifObj): string;
	export const ImageIFD: Record<string, number>;
	export const ExifIFD: Record<string, number>;
	const piexif: { load: typeof load; dump: typeof dump; ImageIFD: typeof ImageIFD; ExifIFD: typeof ExifIFD };
	export default piexif;
}
