import jwt from "jsonwebtoken";

export const AUTH_COOKIE_NAME = "gpt_auth_token";
export const OAUTH_STATE_COOKIE_NAME = "gpt_oauth_state";

const DEFAULT_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 16) {
    const error = new Error(
      "Server auth is misconfigured: JWT_SECRET must be set (min 16 chars).",
    );
    error.status = 500;
    throw error;
  }
  return secret;
}

function getCookieSameSite() {
  const value = String(process.env.COOKIE_SAME_SITE || "lax")
    .trim()
    .toLowerCase();
  if (value === "none" || value === "strict" || value === "lax") {
    return value;
  }
  return "lax";
}

function isSecureCookie(sameSite) {
  return process.env.NODE_ENV === "production" || sameSite === "none";
}

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: String(user.id),
      email: user.email,
    },
    getJwtSecret(),
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    },
  );
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export function getAuthCookieOptions() {
  const sameSite = getCookieSameSite();
  return {
    httpOnly: true,
    sameSite,
    secure: isSecureCookie(sameSite),
    path: "/",
    maxAge: DEFAULT_COOKIE_MAX_AGE_MS,
  };
}

export function getClearAuthCookieOptions() {
  const sameSite = getCookieSameSite();
  return {
    httpOnly: true,
    sameSite,
    secure: isSecureCookie(sameSite),
    path: "/",
  };
}

export function getOAuthStateCookieOptions() {
  const sameSite = getCookieSameSite();
  return {
    httpOnly: true,
    sameSite,
    secure: isSecureCookie(sameSite),
    path: "/api/auth",
    maxAge: 10 * 60 * 1000, // 10 minutes
  };
}

export function getClearOAuthStateCookieOptions() {
  const sameSite = getCookieSameSite();
  return {
    httpOnly: true,
    sameSite,
    secure: isSecureCookie(sameSite),
    path: "/api/auth",
  };
}
