import type { APIRoute } from "astro";
import { getPool } from "../../../../utils/db-pool";
import {
	getPasswordHash,
	hashPassword,
	verifyPassword,
	withPasswordHash,
} from "../../../../utils/password-auth";

export const prerender = false;

const MIN_PASSWORD_LENGTH = 12;

function json(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json", "cache-control": "no-store" },
	});
}

// Set or change the signed-in user's password. Requires an existing
// session (passkey or password). If a password is already set, the
// current one must be provided.
export const POST: APIRoute = async ({ request, locals }) => {
	const userId = (locals as { user?: { id?: string } }).user?.id;
	if (!userId) return json({ error: "You must be signed in" }, 401);

	let currentPassword = "";
	let newPassword = "";
	try {
		const body = (await request.json()) as {
			currentPassword?: unknown;
			newPassword?: unknown;
		};
		currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
		newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
	} catch {
		return json({ error: "Invalid request" }, 400);
	}
	if (newPassword.length < MIN_PASSWORD_LENGTH) {
		return json(
			{ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` },
			400,
		);
	}

	const pool = getPool();
	const { rows } = await pool.query<{ data: string | null }>(
		"SELECT data FROM users WHERE id = $1",
		[userId],
	);
	const user = rows[0];
	if (!user) return json({ error: "User not found" }, 404);

	const existing = getPasswordHash(user.data);
	if (existing && !verifyPassword(currentPassword, existing)) {
		return json({ error: "Current password is incorrect" }, 401);
	}

	await pool.query("UPDATE users SET data = $1, updated_at = $2 WHERE id = $3", [
		withPasswordHash(user.data, hashPassword(newPassword)),
		new Date().toISOString(),
		userId,
	]);

	return json({ success: true });
};
