import express from "express";
import { createConversationService, getRecentConversationsRows } from "../service/chat.service.js";


// const response = await geminiClient.models.generateContent({
//   model: MODEL,
//   contents: "where is ethiopia?",
// });
// console.log(response.text);


export async function createConversationController(req, res, next) {
  try {
    const { question } = req.body;

    const result = await createConversationService(req.user.id, question);
    res.status(201).json({
      success: true,
      message: "Conversation created successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
export async function getConversationsController(req, res, next) {
  try {
    const result = await getRecentConversationsRows(req.user.id, 100);
    res.status(200).json({
      success: true,
      message: "Conversation fetched successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}