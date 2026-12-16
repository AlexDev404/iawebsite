import type { APIRoute } from "astro";
import { getPool } from "../../../../utils/db-pool";
import {
	DUMMY_PASSWORD_HASH,
	getPasswordHash,
	verifyPassword,
} from "../../../../utils/password-auth";

export const prerender = false;

// Minimal per-process rate limit: 10 attempts per email+IP per 5 minutes.
// (Single-container deployment; put a real limiter/reverse-proxy limit in
// front if this ever scales out.)
const attempts = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 10;

function rateLimited(key: string): boolean {
	const now = Date.now();
	const entry = attempts.get(key);
	if (!entry || entry.resetAt <= now) {
		attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
		return false;
	}
	entry.count += 1;
	return entry.count > MAX_ATTEMPTS;
}

function json(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json", "cache-control": "no-store" },
	});
}

interface UserRow {
	id: string;
	email: string;
	name: string | null;
	role: number;
	data: string | null;
	disabled: number;
}

export const POST: APIRoute = async ({ request, session }) => {
	if (!session) return json({ error: "Sessions are unavailable" }, 500);

	let email = "";
	let password = "";
	try {
		const body = (await request.json()) as { email?: unknown; password?: unknown };
		email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
		password = typeof body.password === "string" ? body.password : "";
	} catch {
		return json({ error: "Invalid request" }, 400);
	}
	if (!email || !password) return json({ error: "Email and password are required" }, 400);

	const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	if (rateLimited(`${ip}:${email}`)) {
		return json({ error: "Too many attempts. Try again in a few minutes." }, 429);
	}

	const pool = getPool();
	const { rows } = await pool.query<UserRow>(
		"SELECT id, email, name, role, data, disabled FROM users WHERE lower(email) = $1",
		[email],
	);
	const user = rows[0];

	// Always run a verification so unknown accounts take the same time.
	const stored = user ? (getPasswordHash(user.data) ?? DUMMY_PASSWORD_HASH) : DUMMY_PASSWORD_HASH;
	const ok = verifyPassword(password, stored);

	if (!user || user.disabled || !ok) {
		return json({ error: "Invalid email or password" }, 401);
	}

	await pool.query("UPDATE users SET last_login_at = $1 WHERE id = $2", [
		new Date().toISOString(),
		user.id,
	]);
	// Same session shape EmDash's passkey login creates.
	await session.regenerate();
	session.set("user", { id: user.id });

	return json({
		success: true,
		user: { id: user.id, email: user.email, name: user.name, role: user.role },
	});
};
