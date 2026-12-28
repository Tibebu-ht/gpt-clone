import crypto from "crypto";
import bcrypt from "bcryptjs";
import db from "../../../../db/db.config.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = 12;

function createHttpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function getBackendUrl() {
  return (process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/+$/, "");
}

export function getFrontendUrl() {
  const firstOrigin = (process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")[0]
    .trim();
  return firstOrigin.replace(/\/+$/, "");
}

function formatUserRow(row, providers = []) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    avatarUrl: row.avatar_url || null,
    emailVerified: Boolean(row.email_verified),
    hasPassword: Boolean(row.password_hash),
    providers,
    createdAt: row.created_at,
  };
}

export function getOAuthConfig(provider) {
  if (provider === "google") {
    const clientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
    const callbackUrl = (
      process.env.GOOGLE_CALLBACK_URL ||
      `${getBackendUrl()}/api/auth/google/callback`
    ).trim();
    return {
      enabled: Boolean(clientId && clientSecret),
      clientId,
      clientSecret,
      callbackUrl,
    };
  }

  if (provider === "github") {
    const clientId = (process.env.GITHUB_CLIENT_ID || "").trim();
    const clientSecret = (process.env.GITHUB_CLIENT_SECRET || "").trim();
    const callbackUrl = (
      process.env.GITHUB_CALLBACK_URL ||
      `${getBackendUrl()}/api/auth/github/callback`
    ).trim();
    return {
      enabled: Boolean(clientId && clientSecret),
      clientId,
      clientSecret,
      callbackUrl,
    };
  }

  return { enabled: false };
}

export function getOAuthProvidersStatus() {
  return {
    google: getOAuthConfig("google").enabled,
    github: getOAuthConfig("github").enabled,
  };
}

export function generateOAuthState() {
  return crypto.randomBytes(24).toString("hex");
}

export function verifyOAuthState(expectedState, receivedState) {
  if (!expectedState || !receivedState || typeof expectedState !== "string" || typeof receivedState !== "string") {
    return false;
  }
  const a = Buffer.from(expectedState);
  const b = Buffer.from(receivedState);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function getUserProfile(userId) {
  const [rows] = await db.execute(
    `SELECT id, name, email, password_hash, avatar_url, email_verified, created_at
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [userId],
  );
  if (!rows[0]) return null;

  const [providerRows] = await db.execute(
    "SELECT provider FROM oauth_accounts WHERE user_id = ? ORDER BY provider ASC",
    [userId],
  );
  const providers = providerRows.map((p) => p.provider);

  return formatUserRow(rows[0], providers);
}

export async function registerUser({ name, email, password }) {
  const cleanName = typeof name === "string" ? name.trim() : "";
  const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const rawPassword = typeof password === "string" ? password : "";

  if (cleanName.length < 2 || cleanName.length > 120) {
    throw createHttpError("Name must be between 2 and 120 characters.", 400);
  }
  if (!EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 255) {
    throw createHttpError("Please enter a valid email address.", 400);
  }
  if (rawPassword.length < 8 || rawPassword.length > 128) {
    throw createHttpError("Password must be at least 8 characters long.", 400);
  }

  const [existing] = await db.execute(
    "SELECT id FROM users WHERE email = ? LIMIT 1",
    [cleanEmail],
  );
  if (existing.length > 0) {
    throw createHttpError("An account with this email already exists.", 409);
  }

  const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);

  try {
    const [result] = await db.execute(
      `INSERT INTO users (name, email, password_hash, email_verified)
       VALUES (?, ?, ?, FALSE)`,
      [cleanName, cleanEmail, passwordHash],
    );
    return await getUserProfile(result.insertId);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw createHttpError("An account with this email already exists.", 409);
    }
    throw error;
  }
}

export async function loginUser({ email, password }) {
  const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const rawPassword = typeof password === "string" ? password : "";

  if (!EMAIL_REGEX.test(cleanEmail) || !rawPassword) {
    throw createHttpError("Email and password are required.", 400);
  }

  const [rows] = await db.execute(
    `SELECT id, name, email, password_hash, avatar_url, email_verified, created_at
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [cleanEmail],
  );
  const userRow = rows[0];

  if (!userRow) {
    throw createHttpError("Invalid email or password.", 401);
  }

  if (!userRow.password_hash) {
    const [providerRows] = await db.execute(
      "SELECT provider FROM oauth_accounts WHERE user_id = ? ORDER BY provider ASC",
      [userRow.id],
    );
    const providerLabels = providerRows.map((p) =>
      p.provider === "github" ? "GitHub" : "Google",
    );
    const hint = providerLabels.length
      ? ` Please continue with ${providerLabels.join(" or ")}.`
      : "";
    throw createHttpError(`This account uses social sign-in.${hint}`, 401);
  }

  const isMatch = await bcrypt.compare(rawPassword, userRow.password_hash);
  if (!isMatch) {
    throw createHttpError("Invalid email or password.", 401);
  }

  return await getUserProfile(userRow.id);
}

export async function upsertOAuthUser({
  provider,
  providerUserId,
  email,
  name,
  avatarUrl,
  emailVerified,
}) {
  const cleanProviderUserId = String(providerUserId || "").trim();
  const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const cleanName =
    typeof name === "string" && name.trim()
      ? name.trim().slice(0, 120)
      : cleanEmail
        ? cleanEmail.split("@")[0].slice(0, 120)
        : "User";

  if (!cleanProviderUserId) {
    throw createHttpError(`Missing ${provider} user ID.`, 400);
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    // 1. Existing linked OAuth account
    const [linkedRows] = await connection.execute(
      `SELECT oa.id, oa.user_id, u.avatar_url, u.email_verified
       FROM oauth_accounts oa
       JOIN users u ON u.id = oa.user_id
       WHERE oa.provider = ? AND oa.provider_user_id = ?
       LIMIT 1`,
      [provider, cleanProviderUserId],
    );

    let userId;
    if (linkedRows[0]) {
      userId = linkedRows[0].user_id;
      await connection.execute(
        "UPDATE oauth_accounts SET provider_email = ? WHERE id = ?",
        [cleanEmail || null, linkedRows[0].id],
      );
      if ((!linkedRows[0].avatar_url && avatarUrl) || (!linkedRows[0].email_verified && emailVerified)) {
        await connection.execute(
          `UPDATE users
           SET avatar_url = COALESCE(avatar_url, ?),
               email_verified = IF(?, TRUE, email_verified)
           WHERE id = ?`,
          [avatarUrl || null, Boolean(emailVerified), userId],
        );
      }
    } else {
      if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
        throw createHttpError(
          `Could not retrieve a verified email address from ${provider}. Please make sure your email is visible or verified.`,
          400,
        );
      }

      // 2. Check for an existing user with the same email
      const [existingUsers] = await connection.execute(
        "SELECT id, avatar_url, email_verified FROM users WHERE email = ? LIMIT 1",
        [cleanEmail],
      );

      if (existingUsers[0]) {
        if (!emailVerified) {
          throw createHttpError(
            `An account with ${cleanEmail} already exists. Please verify your email with ${provider} before linking.`,
            409,
          );
        }
        userId = existingUsers[0].id;
        await connection.execute(
          `UPDATE users
           SET avatar_url = COALESCE(avatar_url, ?),
               email_verified = TRUE
           WHERE id = ?`,
          [avatarUrl || null, userId],
        );
      } else {
        // 3. Create new user
        const [newUserResult] = await connection.execute(
          `INSERT INTO users (name, email, password_hash, avatar_url, email_verified)
           VALUES (?, ?, NULL, ?, ?)`,
          [cleanName, cleanEmail, avatarUrl || null, Boolean(emailVerified)],
        );
        userId = newUserResult.insertId;
      }

      await connection.execute(
        `INSERT INTO oauth_accounts (user_id, provider, provider_user_id, provider_email)
         VALUES (?, ?, ?, ?)`,
        [userId, provider, cleanProviderUserId, cleanEmail],
      );
    }

    await connection.commit();
    return await getUserProfile(userId);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export function buildGoogleAuthUrl(state) {
  const config = getOAuthConfig("google");
  if (!config.enabled) {
    throw createHttpError(
      "Google login is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to BackEnd/.env.",
      503,
    );
  }

  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.callbackUrl,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeGoogleCode(code) {
  const config = getOAuthConfig("google");
  if (!config.enabled) {
    throw createHttpError("Google login is not configured.", 503);
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.callbackUrl,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    console.error("Google token exchange failed:", errText);
    throw createHttpError("Failed to verify Google login. Please try again.", 401);
  }

  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) {
    throw createHttpError("Google did not return an access token.", 401);
  }

  const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  if (!profileRes.ok) {
    throw createHttpError("Failed to fetch Google user profile.", 401);
  }

  const profile = await profileRes.json();
  return {
    provider: "google",
    providerUserId: profile.sub,
    email: profile.email,
    name: profile.name || profile.given_name || "",
    avatarUrl: profile.picture || null,
    emailVerified: Boolean(profile.email_verified),
  };
}

export function buildGitHubAuthUrl(state) {
  const config = getOAuthConfig("github");
  if (!config.enabled) {
    throw createHttpError(
      "GitHub login is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to BackEnd/.env.",
      503,
    );
  }

  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.callbackUrl,
    scope: "read:user user:email",
    state,
  });

  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

export async function exchangeGitHubCode(code) {
  const config = getOAuthConfig("github");
  if (!config.enabled) {
    throw createHttpError("GitHub login is not configured.", 503);
  }

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      redirect_uri: config.callbackUrl,
    }),
  });

  if (!tokenRes.ok) {
    throw createHttpError("Failed to verify GitHub login. Please try again.", 401);
  }

  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) {
    console.error("GitHub token error:", tokenData);
    throw createHttpError("GitHub did not return an access token.", 401);
  }

  const githubHeaders = {
    Authorization: `Bearer ${tokenData.access_token}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "gpt-clone-auth",
  };

  const userRes = await fetch("https://api.github.com/user", {
    headers: githubHeaders,
  });
  if (!userRes.ok) {
    throw createHttpError("Failed to fetch GitHub user profile.", 401);
  }
  const profile = await userRes.json();

  let email = profile.email || "";
  let emailVerified = false;

  // Always check /user/emails so we get verification status & private primary emails
  const emailsRes = await fetch("https://api.github.com/user/emails", {
    headers: githubHeaders,
  });
  if (emailsRes.ok) {
    const emails = await emailsRes.json();
    if (Array.isArray(emails)) {
      const primaryVerified = emails.find((e) => e.primary && e.verified);
      const anyVerified = emails.find((e) => e.verified);
      const chosen = primaryVerified || anyVerified || emails.find((e) => e.primary) || emails[0];
      if (chosen) {
        email = chosen.email;
        emailVerified = Boolean(chosen.verified);
      }
    }
  }

  return {
    provider: "github",
    providerUserId: String(profile.id),
    email,
    name: profile.name || profile.login || "",
    avatarUrl: profile.avatar_url || null,
    emailVerified,
  };
}
