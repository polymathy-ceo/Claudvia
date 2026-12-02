import { createHash, createHmac, randomBytes, randomInt, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { neon } from "@neondatabase/serverless";

type Row = Record<string, unknown>;
type SqlClient = { query: (query: string, params?: unknown[]) => Promise<Row[]> };

export type Account = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  emailVerifiedAt: number | null;
  securityEmailOptIn: boolean;
  securityEmailOptInAt: number | null;
  /** Null for accounts created before acceptance was recorded. They are never back-filled. */
  termsVersion: string | null;
  termsAcceptedAt: number | null;
  privacyVersion: string | null;
  privacyAcknowledgedAt: number | null;
  createdAt: number;
  updatedAt: number;
};

export type PublicAccount = Omit<Account, "passwordHash">;

const SESSION_SECONDS = 60 * 60 * 24 * 30;
const VERIFICATION_SECONDS = 30 * 60;
const RESET_SECONDS = 30 * 60;
const MAX_CODE_ATTEMPTS = 8;
const scrypt = (password: string, salt: string) => new Promise<Buffer>((resolve, reject) => {
  scryptCallback(password, salt, 64, (error, derivedKey) => {
    if (error) reject(error);
    else resolve(derivedKey);
  });
});

let databasePromise: Promise<SqlClient> | null = null;

async function database(): Promise<SqlClient> {
  const connectionString = process.env.CLAUDVIA_DATABASE_URL;
  if (!connectionString) throw new Error("CLAUDVIA_DATABASE_URL is not configured.");

  if (!databasePromise) {
    databasePromise = (async () => {
      const sql = neon(connectionString) as unknown as SqlClient;
      await sql.query(`
        CREATE TABLE IF NOT EXISTS claudvia_accounts (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          email_verified_at BIGINT,
          security_email_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
          security_email_opt_in_at BIGINT,
          created_at BIGINT NOT NULL,
          updated_at BIGINT NOT NULL,
          last_login_at BIGINT
        )
      `);
      await sql.query(`
        CREATE TABLE IF NOT EXISTS claudvia_account_verifications (
          account_id TEXT PRIMARY KEY REFERENCES claudvia_accounts(id) ON DELETE CASCADE,
          link_token_hash TEXT NOT NULL UNIQUE,
          code_hash TEXT NOT NULL,
          expires_at BIGINT NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          created_at BIGINT NOT NULL
        )
      `);
      await sql.query(`
        CREATE TABLE IF NOT EXISTS claudvia_account_password_resets (
          account_id TEXT PRIMARY KEY REFERENCES claudvia_accounts(id) ON DELETE CASCADE,
          link_token_hash TEXT NOT NULL UNIQUE,
          code_hash TEXT NOT NULL,
          expires_at BIGINT NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          created_at BIGINT NOT NULL
        )
      `);
      await sql.query(`
        CREATE TABLE IF NOT EXISTS claudvia_account_sessions (
          id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL REFERENCES claudvia_accounts(id) ON DELETE CASCADE,
          token_hash TEXT NOT NULL UNIQUE,
          created_at BIGINT NOT NULL,
          expires_at BIGINT NOT NULL,
          last_used_at BIGINT NOT NULL,
          revoked_at BIGINT
        )
      `);
      await sql.query("ALTER TABLE claudvia_accounts ADD COLUMN IF NOT EXISTS security_email_opt_in_at BIGINT");
      await sql.query("ALTER TABLE claudvia_accounts ADD COLUMN IF NOT EXISTS last_login_at BIGINT");
      await sql.query("ALTER TABLE claudvia_accounts ADD COLUMN IF NOT EXISTS terms_version TEXT");
      await sql.query("ALTER TABLE claudvia_accounts ADD COLUMN IF NOT EXISTS terms_accepted_at BIGINT");
      await sql.query("ALTER TABLE claudvia_accounts ADD COLUMN IF NOT EXISTS privacy_version TEXT");
      await sql.query("ALTER TABLE claudvia_accounts ADD COLUMN IF NOT EXISTS privacy_acknowledged_at BIGINT");
      await sql.query("CREATE INDEX IF NOT EXISTS claudvia_account_sessions_account_idx ON claudvia_account_sessions(account_id)");
      await sql.query("CREATE INDEX IF NOT EXISTS claudvia_accounts_verified_idx ON claudvia_accounts(email_verified_at)");
      return sql;
    })().catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

function mapAccount(row: Row): Account {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    emailVerifiedAt: row.email_verified_at == null ? null : Number(row.email_verified_at),
    securityEmailOptIn: row.security_email_opt_in === true,
    securityEmailOptInAt: row.security_email_opt_in_at == null ? null : Number(row.security_email_opt_in_at),
    termsVersion: row.terms_version == null ? null : String(row.terms_version),
    termsAcceptedAt: row.terms_accepted_at == null ? null : Number(row.terms_accepted_at),
    privacyVersion: row.privacy_version == null ? null : String(row.privacy_version),
    privacyAcknowledgedAt: row.privacy_acknowledged_at == null ? null : Number(row.privacy_acknowledged_at),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export function publicAccount(account: Account): PublicAccount {
  const { passwordHash: _passwordHash, ...safe } = account;
  return safe;
}

function tokenSecret(): string {
  const value = process.env.CLAUDVIA_TOKEN_SECRET;
  if (process.env.NODE_ENV === "production" && (!value || value.length < 32)) {
    throw new Error("CLAUDVIA_TOKEN_SECRET must contain at least 32 characters.");
  }
  return value || "local-development-secret-not-for-production";
}

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function createAccountLinkToken(): string {
  return randomBytes(32).toString("base64url");
}

export function createAccountCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashAccountCode(kind: "verify" | "reset", accountId: string, code: string): string {
  return createHmac("sha256", tokenSecret())
    .update(`claudvia:account:${kind}:${accountId}:${code}`)
    .digest("hex");
}

function constantTimeHexEqual(left: string, right: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(left) || !/^[a-f0-9]{64}$/i.test(right)) return false;
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function hashAccountPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = await scrypt(password, salt);
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verifyAccountPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, salt, expectedHex] = encoded.split("$");
  if (algorithm !== "scrypt" || !salt || !/^[a-f0-9]{128}$/i.test(expectedHex || "")) return false;
  const actual = await scrypt(password, salt);
  const expected = Buffer.from(expectedHex, "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function getAccountByEmail(email: string): Promise<Account | null> {
  const sql = await database();
  const rows = await sql.query("SELECT * FROM claudvia_accounts WHERE email = $1 LIMIT 1", [email]);
  return rows[0] ? mapAccount(rows[0]) : null;
}

export async function createOrRefreshPendingAccount(input: {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  securityEmailOptIn: boolean;
  termsVersion: string;
  privacyVersion: string;
  now: number;
}): Promise<Account | null> {
  const sql = await database();
  const rows = await sql.query(
    `INSERT INTO claudvia_accounts
      (id, name, email, password_hash, security_email_opt_in, security_email_opt_in_at, created_at, updated_at,
       terms_version, terms_accepted_at, privacy_version, privacy_acknowledged_at)
     VALUES ($1,$2,$3,$4,$5::boolean,CASE WHEN $5::boolean THEN $6::bigint ELSE NULL END,$6::bigint,$6::bigint,
       $7::text,$6::bigint,$8::text,$6::bigint)
     ON CONFLICT (email) DO UPDATE SET
       name = EXCLUDED.name,
       password_hash = EXCLUDED.password_hash,
       security_email_opt_in = EXCLUDED.security_email_opt_in,
       security_email_opt_in_at = CASE WHEN EXCLUDED.security_email_opt_in THEN EXCLUDED.updated_at ELSE claudvia_accounts.security_email_opt_in_at END,
       terms_version = EXCLUDED.terms_version,
       terms_accepted_at = EXCLUDED.terms_accepted_at,
       privacy_version = EXCLUDED.privacy_version,
       privacy_acknowledged_at = EXCLUDED.privacy_acknowledged_at,
       updated_at = EXCLUDED.updated_at
     WHERE claudvia_accounts.email_verified_at IS NULL
     RETURNING *`,
    [input.id, input.name, input.email, input.passwordHash, input.securityEmailOptIn, input.now, input.termsVersion, input.privacyVersion]
  );
  return rows[0] ? mapAccount(rows[0]) : null;
}

export async function saveVerificationChallenge(input: {
  accountId: string;
  linkTokenHash: string;
  codeHash: string;
  expiresAt: number;
  createdAt: number;
}): Promise<void> {
  const sql = await database();
  await sql.query(
    `INSERT INTO claudvia_account_verifications
      (account_id, link_token_hash, code_hash, expires_at, attempts, created_at)
     VALUES ($1,$2,$3,$4,0,$5)
     ON CONFLICT (account_id) DO UPDATE SET
       link_token_hash=EXCLUDED.link_token_hash,
       code_hash=EXCLUDED.code_hash,
       expires_at=EXCLUDED.expires_at,
       attempts=0,
       created_at=EXCLUDED.created_at`,
    [input.accountId, input.linkTokenHash, input.codeHash, input.expiresAt, input.createdAt]
  );
}

export async function verifyAccountByLink(linkTokenHash: string, now: number): Promise<Account | null> {
  const sql = await database();
  const rows = await sql.query(
    `WITH consumed AS (
       DELETE FROM claudvia_account_verifications
       WHERE link_token_hash=$1 AND expires_at>$2
       RETURNING account_id
     )
     UPDATE claudvia_accounts
     SET email_verified_at=$2, updated_at=$2
     WHERE id=(SELECT account_id FROM consumed) AND email_verified_at IS NULL
     RETURNING *`,
    [linkTokenHash, now]
  );
  return rows[0] ? mapAccount(rows[0]) : null;
}

export async function verifyAccountByCode(email: string, code: string, now: number): Promise<Account | null> {
  const sql = await database();
  const candidates = await sql.query(
    `UPDATE claudvia_account_verifications v
     SET attempts=v.attempts+1
     FROM claudvia_accounts a
     WHERE a.email=$1 AND v.account_id=a.id AND v.expires_at>$2 AND v.attempts<$3
     RETURNING v.account_id, v.code_hash`,
    [email, now, MAX_CODE_ATTEMPTS]
  );
  if (!candidates[0]) return null;
  const accountId = String(candidates[0].account_id);
  const expected = String(candidates[0].code_hash);
  const actual = hashAccountCode("verify", accountId, code);
  if (!constantTimeHexEqual(actual, expected)) return null;

  const rows = await sql.query(
    `WITH consumed AS (
       DELETE FROM claudvia_account_verifications
       WHERE account_id=$1 AND code_hash=$2 AND expires_at>$3
       RETURNING account_id
     )
     UPDATE claudvia_accounts
     SET email_verified_at=$3, updated_at=$3
     WHERE id=(SELECT account_id FROM consumed) AND email_verified_at IS NULL
     RETURNING *`,
    [accountId, expected, now]
  );
  return rows[0] ? mapAccount(rows[0]) : null;
}

export async function savePasswordResetChallenge(input: {
  accountId: string;
  linkTokenHash: string;
  codeHash: string;
  expiresAt: number;
  createdAt: number;
}): Promise<void> {
  const sql = await database();
  await sql.query(
    `INSERT INTO claudvia_account_password_resets
      (account_id, link_token_hash, code_hash, expires_at, attempts, created_at)
     VALUES ($1,$2,$3,$4,0,$5)
     ON CONFLICT (account_id) DO UPDATE SET
       link_token_hash=EXCLUDED.link_token_hash,
       code_hash=EXCLUDED.code_hash,
       expires_at=EXCLUDED.expires_at,
       attempts=0,
       created_at=EXCLUDED.created_at`,
    [input.accountId, input.linkTokenHash, input.codeHash, input.expiresAt, input.createdAt]
  );
}

async function completePasswordReset(
  whereClause: string,
  parameters: unknown[],
  newPasswordHash: string,
  now: number
): Promise<{ id: string; name: string; email: string } | null> {
  const sql = await database();
  const rows = await sql.query(
    `WITH consumed AS (
       DELETE FROM claudvia_account_password_resets
       WHERE ${whereClause} AND expires_at>$${parameters.length + 1}
       RETURNING account_id
     ), updated AS (
       UPDATE claudvia_accounts
       SET password_hash=$${parameters.length + 2}, updated_at=$${parameters.length + 1}
       WHERE id=(SELECT account_id FROM consumed) AND email_verified_at IS NOT NULL
       RETURNING id, name, email
     ), revoked AS (
       DELETE FROM claudvia_account_sessions
       WHERE account_id IN (SELECT id FROM updated)
       RETURNING id
     )
     SELECT id, name, email FROM updated`,
    [...parameters, now, newPasswordHash]
  );
  return rows[0] ? { id: String(rows[0].id), name: String(rows[0].name), email: String(rows[0].email) } : null;
}

export async function resetPasswordByLink(
  linkTokenHash: string,
  newPasswordHash: string,
  now: number
): Promise<{ id: string; name: string; email: string } | null> {
  return completePasswordReset("link_token_hash=$1", [linkTokenHash], newPasswordHash, now);
}

export async function resetPasswordByCode(
  email: string,
  code: string,
  newPasswordHash: string,
  now: number
): Promise<{ id: string; name: string; email: string } | null> {
  const sql = await database();
  const candidates = await sql.query(
    `UPDATE claudvia_account_password_resets r
     SET attempts=r.attempts+1
     FROM claudvia_accounts a
     WHERE a.email=$1 AND a.email_verified_at IS NOT NULL
       AND r.account_id=a.id AND r.expires_at>$2 AND r.attempts<$3
     RETURNING r.account_id, r.code_hash`,
    [email, now, MAX_CODE_ATTEMPTS]
  );
  if (!candidates[0]) return null;
  const accountId = String(candidates[0].account_id);
  const expected = String(candidates[0].code_hash);
  const actual = hashAccountCode("reset", accountId, code);
  if (!constantTimeHexEqual(actual, expected)) return null;
  return completePasswordReset(
    "account_id=$1 AND code_hash=$2",
    [accountId, expected],
    newPasswordHash,
    now
  );
}

export async function createAccountSession(accountId: string): Promise<{ value: string; maxAge: number }> {
  const sql = await database();
  const value = randomBytes(32).toString("base64url");
  const now = Date.now();
  const maxAge = SESSION_SECONDS;
  await sql.query(
    `INSERT INTO claudvia_account_sessions
      (id, account_id, token_hash, created_at, expires_at, last_used_at, revoked_at)
     VALUES ($1,$2,$3,$4,$5,$4,NULL)`,
    [randomBytes(16).toString("hex"), accountId, sha256(value), now, now + maxAge * 1000]
  );
  await sql.query("UPDATE claudvia_accounts SET last_login_at=$2 WHERE id=$1", [accountId, now]);
  return { value, maxAge };
}

export async function getAccountBySessionToken(value: string): Promise<PublicAccount | null> {
  const sql = await database();
  const rows = await sql.query(
    `SELECT a.*
     FROM claudvia_account_sessions s
     JOIN claudvia_accounts a ON a.id=s.account_id
     WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>$2
       AND a.email_verified_at IS NOT NULL
     LIMIT 1`,
    [sha256(value), Date.now()]
  );
  return rows[0] ? publicAccount(mapAccount(rows[0])) : null;
}

export async function revokeAccountSession(value: string, now = Date.now()): Promise<void> {
  const sql = await database();
  await sql.query(
    "UPDATE claudvia_account_sessions SET revoked_at=$2 WHERE token_hash=$1 AND revoked_at IS NULL",
    [sha256(value), now]
  );
}

export async function getCurrentAccount(): Promise<PublicAccount | null> {
  const jar = await cookies();
  const value = jar.get(accountCookie.name)?.value;
  return value ? getAccountBySessionToken(value) : null;
}

export async function setSecurityEmailPreference(accountId: string, enabled: boolean): Promise<void> {
  const sql = await database();
  await sql.query(
    "UPDATE claudvia_accounts SET security_email_opt_in=$2::boolean, security_email_opt_in_at=CASE WHEN $2::boolean THEN $3::bigint ELSE security_email_opt_in_at END, updated_at=$3::bigint WHERE id=$1 AND email_verified_at IS NOT NULL",
    [accountId, enabled, Date.now()]
  );
}

export async function listSecurityEmailRecipients(): Promise<Array<{ name: string; email: string }>> {
  const sql = await database();
  const rows = await sql.query(
    "SELECT name, email FROM claudvia_accounts WHERE email_verified_at IS NOT NULL AND security_email_opt_in=TRUE ORDER BY created_at ASC"
  );
  return rows.map((row) => ({ name: String(row.name), email: String(row.email) }));
}

export const accountCookie = {
  name: "claudvia_user_session",
  options: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_SECONDS,
  },
};

export const accountExpiry = {
  verificationMs: VERIFICATION_SECONDS * 1000,
  resetMs: RESET_SECONDS * 1000,
};
