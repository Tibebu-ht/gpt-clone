import {
  AUTH_COOKIE_NAME,
  OAUTH_STATE_COOKIE_NAME,
  getAuthCookieOptions,
  getOAuthStateCookieOptions,
  signAuthToken,
} from "../../../utils/jwt.js";
import {
  buildGitHubAuthUrl,
  buildGoogleAuthUrl,
  exchangeGitHubCode,
  exchangeGoogleCode,
  generateOAuthState,
  getFrontendUrl,
  getOAuthProvidersStatus,
  loginUser,
  registerUser,
  upsertOAuthUser,
  verifyOAuthState,
} from "../service/auth.service.js";

function redirectWithAuthError(res, message) {
  const params = new URLSearchParams({ auth_error: message });
  return res.redirect(`${getFrontendUrl()}/?${params.toString()}`);
}

export function getProvidersController(req, res) {
  res.status(200).json({
    success: true,
    data: getOAuthProvidersStatus(),
  });
}

export async function registerController(req, res, next) {
  try {
    const { name, email, password } = req.body || {};
    const user = await registerUser({ name, email, password });
    const token = signAuthToken(user);

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: { user, token },
    });
  } catch (error) {
    next(error);
  }
}

export async function loginController(req, res, next) {
  try {
    const { email, password } = req.body || {};
    const user = await loginUser({ email, password });
    const token = signAuthToken(user);

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    res.status(200).json({
      success: true,
      message: "Signed in successfully",
      data: { user, token },
    });
  } catch (error) {
    next(error);
  }
}

export function logoutController(req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  res.status(200).json({
    success: true,
    message: "Signed out successfully",
  });
}

export function meController(req, res) {
  res.status(200).json({
    success: true,
    data: { user: req.user },
  });
}

function createOAuthStartController(provider) {
  return (req, res) => {
    try {
      const state = generateOAuthState();
      const authUrl =
        provider === "google"
          ? buildGoogleAuthUrl(state)
          : buildGitHubAuthUrl(state);

      res.cookie(
        OAUTH_STATE_COOKIE_NAME,
        `${provider}:${state}`,
        getOAuthStateCookieOptions(),
      );
      return res.redirect(authUrl);
    } catch (error) {
      return redirectWithAuthError(
        res,
        error.message || `Could not start ${provider} sign-in.`,
      );
    }
  };
}

function createOAuthCallbackController(provider) {
  return async (req, res) => {
    const rawStateCookie = req.cookies?.[OAUTH_STATE_COOKIE_NAME] || "";
    res.clearCookie(OAUTH_STATE_COOKIE_NAME, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/auth",
    });

    try {
      if (req.query.error) {
        const desc =
          req.query.error_description ||
          `${provider === "github" ? "GitHub" : "Google"} sign-in was cancelled.`;
        return redirectWithAuthError(res, String(desc));
      }

      const code = typeof req.query.code === "string" ? req.query.code : "";
      const receivedState =
        typeof req.query.state === "string" ? req.query.state : "";
      const expectedPrefix = `${provider}:`;
      const expectedState = rawStateCookie.startsWith(expectedPrefix)
        ? rawStateCookie.slice(expectedPrefix.length)
        : "";

      if (!code || !verifyOAuthState(expectedState, receivedState)) {
        return redirectWithAuthError(
          res,
          "Invalid or expired OAuth session. Please try signing in again.",
        );
      }

      const oauthProfile =
        provider === "google"
          ? await exchangeGoogleCode(code)
          : await exchangeGitHubCode(code);

      const user = await upsertOAuthUser(oauthProfile);
      const token = signAuthToken(user);

      res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
      return res.redirect(`${getFrontendUrl()}/?auth=success`);
    } catch (error) {
      console.error(`${provider} OAuth callback error:`, error.message);
      return redirectWithAuthError(
        res,
        error.message || `Failed to complete ${provider} sign-in.`,
      );
    }
  };
}

export const startGoogleAuthController = createOAuthStartController("google");
export const googleCallbackController = createOAuthCallbackController("google");
export const startGitHubAuthController = createOAuthStartController("github");
export const githubCallbackController = createOAuthCallbackController("github");
