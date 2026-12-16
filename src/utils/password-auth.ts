import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// EmDash's built-in auth is passkey-only (users have no password column),
// so password hashes live in the user's `data` JSON under `password_hash`.
// Password login is an additional front door: it verifies the hash and
// then starts the same Astro session a passkey login creates.

const KEYLEN = 64;
const PARAMS = { N: 16384, r: 8, p: 1 } as const;

export function hashPassword(password: string): string {
	const salt = randomBytes(16);
	const hash = scryptSync(password, salt, KEYLEN, PARAMS);
	return [
		"scrypt",
		String(PARAMS.N),
		String(PARAMS.r),
		String(PARAMS.p),
		salt.toString("base64url"),
		hash.toString("base64url"),
	].join("$");
}

export function verifyPassword(password: string, stored: string): boolean {
	try {
		const parts = stored.split("$");
		if (parts.length !== 6 || parts[0] !== "scrypt") return false;
		const [, n, r, p, saltB64, hashB64] = parts;
		const expected = Buffer.from(hashB64, "base64url");
		const actual = scryptSync(password, Buffer.from(saltB64, "base64url"), expected.length, {
			N: Number(n),
			r: Number(r),
			p: Number(p),
		});
		return actual.length === expected.length && timingSafeEqual(actual, expected);
	} catch {
		return false;
	}
}

// Valid-format hash verified against when the account does not exist (or
// has no password), so response timing does not reveal which emails exist.
export const DUMMY_PASSWORD_HASH = [
	"scrypt",
	String(PARAMS.N),
	String(PARAMS.r),
	String(PARAMS.p),
	Buffer.alloc(16).toString("base64url"),
	Buffer.alloc(KEYLEN).toString("base64url"),
].join("$");

export function getPasswordHash(data: string | null): string | null {
	if (!data) return null;
	try {
		const parsed = JSON.parse(data) as { password_hash?: unknown };
		return typeof parsed.password_hash === "string" ? parsed.password_hash : null;
	} catch {
		return null;
	}
}

export function withPasswordHash(data: string | null, hash: string): string {
	let obj: Record<string, unknown> = {};
	try {
		obj = data ? (JSON.parse(data) as Record<string, unknown>) : {};
	} catch {
		obj = {};
	}
	obj.password_hash = hash;
	return JSON.stringify(obj);
}
