import express from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import {
  getProvidersController,
  githubCallbackController,
  googleCallbackController,
  loginController,
  logoutController,
  meController,
  registerController,
  startGitHubAuthController,
  startGoogleAuthController,
} from "./controller/auth.controller.js";

const authRouter = express.Router();

// Provider availability
authRouter.get("/providers", getProvidersController);

// Email / password auth
authRouter.post("/register", registerController);
authRouter.post("/login", loginController);
authRouter.post("/logout", logoutController);
authRouter.get("/me", requireAuth, meController);

// Google OAuth 2.0
authRouter.get("/google", startGoogleAuthController);
authRouter.get("/google/callback", googleCallbackController);

// GitHub OAuth 2.0
authRouter.get("/github", startGitHubAuthController);
authRouter.get("/github/callback", githubCallbackController);

export default authRouter;
