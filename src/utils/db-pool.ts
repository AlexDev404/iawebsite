import { Pool } from "pg";

// Direct Postgres pool for the password-auth routes. EmDash only exposes
// its DB handle to internal routes, so these host routes connect with the
// same runtime env the app container already receives: DATABASE_URL when
// set, otherwise the PG* variables (PGHOST/PGPORT/PGUSER/PGPASSWORD/
// PGDATABASE) that the pg driver would fall back to.

let pool: Pool | undefined;

export function getPool(): Pool {
	if (pool) return pool;
	const connectionString = process.env.DATABASE_URL;
	pool = connectionString
		? new Pool({ connectionString })
		: new Pool({
				host: process.env.PGHOST,
				port: process.env.PGPORT ? Number(process.env.PGPORT) : undefined,
				user: process.env.PGUSER,
				password: process.env.PGPASSWORD,
				database: process.env.PGDATABASE,
			});
	return pool;
}
