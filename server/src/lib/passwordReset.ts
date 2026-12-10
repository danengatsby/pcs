import { createHash, randomBytes } from "node:crypto";
import { withTransaction } from "./db.js";
import { env } from "./env.js";
import { AppError } from "./errors.js";
import { hashPassword } from "./password.js";
import { auditAdminSecurity, isAdminRole } from "./adminMfa.js";
import { sendPasswordResetEmail } from "./notificationEmails.js";

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
const invalidReset = () => new AppError(403, "AUTH_PASSWORD_RESET_INVALID", "Linkul de resetare este invalid, a expirat sau a fost deja folosit. Solicită un link nou.");

type ResetUser = { id: string; email: string; fullName: string; role: string };

export async function requestPasswordReset(rawEmail: string): Promise<void> {
  const email = rawEmail.trim().toLowerCase();
  const origin = new URL(env.publicBaseUrl || "http://localhost:5173");
  if (env.nodeEnv === "production" && (origin.protocol !== "https:" || !env.publicBaseUrl)) {
    throw new Error("Resetarea parolei necesită PUBLIC_BASE_URL HTTPS în producție.");
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  const user = await withTransaction(async (client) => {
    const account = (await client.query<ResetUser>(
      'SELECT id::text,email,full_name AS "fullName",role FROM users WHERE LOWER(email)=$1 FOR UPDATE',
      [email]
    )).rows[0];
    if (!account) { return null; }

    await client.query("DELETE FROM auth_password_reset_tokens WHERE user_id=$1", [account.id]);
    await client.query(
      "INSERT INTO auth_password_reset_tokens (user_id,token_hash,expires_at) VALUES ($1,$2,$3)",
      [account.id, tokenHash(token), expiresAt]
    );
    return account;
  });

  if (!user) { return; }

  const url = new URL("/auth/password-reset/complete", origin);
  url.hash = token;
  await sendPasswordResetEmail({
    email: user.email,
    fullName: user.fullName,
    url: url.toString(),
    expiresAt: expiresAt.toISOString(),
  });
}

export async function completePasswordReset(input: { token: string; password: string }): Promise<void> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(input.token)) { throw invalidReset(); }
  const passwordHash = await hashPassword(input.password);
  const result = await withTransaction(async (client) => {
    const user = (await client.query<ResetUser>(`SELECT u.id::text,u.email,u.full_name AS "fullName",u.role
      FROM auth_password_reset_tokens t
      JOIN users u ON u.id=t.user_id
      WHERE t.token_hash=$1 AND t.expires_at>NOW()
      FOR UPDATE OF t,u`, [tokenHash(input.token)])).rows[0];
    if (!user) { return false; }

    await client.query("UPDATE users SET password_hash=$2 WHERE id=$1", [user.id, passwordHash]);
    await client.query("DELETE FROM auth_password_reset_tokens WHERE user_id=$1", [user.id]);
    await client.query("DELETE FROM admin_auth_sessions WHERE user_id=$1", [user.id]);
    await client.query("UPDATE auth_refresh_tokens SET revoked_at=COALESCE(revoked_at,NOW()) WHERE user_id=$1", [user.id]);
    if (isAdminRole(user.role)) {
      await auditAdminSecurity(client, {
        userId: user.id,
        email: user.email,
        role: user.role,
        action: "auth.admin_password_reset",
        details: { method: "email_link" },
      });
    }
    return true;
  });

  if (!result) { throw invalidReset(); }
}
