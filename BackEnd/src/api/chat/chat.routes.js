import express from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { createConversationController, getConversationsController } from "./controller/chat.controller.js";

const chatRouter = express.Router();
// /api/chat/conversations (protected)
chatRouter.use(requireAuth);
chatRouter.post("/conversations", createConversationController);
chatRouter.get("/conversations", getConversationsController);

export default chatRouter;