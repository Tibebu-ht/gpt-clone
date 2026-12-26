import db from "../../../../db/db.config.js";

import { GoogleGenAI } from "@google/genai";
//before step 4 create api key connect to api
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL;
// after connecting to api create gemini client
const geminiClient = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

// a function  (get fuction ) serves as new response for finished path and old history for new path
export const getRecentConversationsRows = async (userId, limit = 5) => {
  const normalizedLimit = Number.parseInt(limit, 10);
  const safeLimit =
    Number.isNaN(normalizedLimit) || normalizedLimit <= 0
      ? 20
      : Math.min(normalizedLimit, 200);
  const [rows] = await db.execute(
    `SELECT id, role, content, created_at
    FROM conversations
    WHERE user_id = ?
    ORDER BY id DESC
    LIMIT ${safeLimit}`,
    [userId],
  );
  return rows.reverse();
};
// 4th step creat a function with parameters that brings answer from assistant(ai)
const generateAssistantAnswer = async ({ historyRows=[], question }) => {
  //1st of 4th bring and formatt the history according to the model type 
  const formattedHistory = historyRows.map((row) => ({
    role: row.role === "assistant" ? "model" : "user",
    parts: [{ text: row.content }],
  }));
// 2nd of 4th create chat
  const chat = geminiClient.chats.create({
    model: MODEL,
    history: formattedHistory,
    max_completion_tokens: 500,
  });
// 3rd of 4th the created chat(question) sent to ai as message format
//• const result =: Saves the full response object returned by the Gemini API into a constant named result.
// • chat.sendMessage(...): Calls the method on your initialized chat object (const chat = ai.chats.create(...)) that automatically remembers previous messages in the conversation and appends your new message to that history.
// • { message: question }: Passes an object containing the user's text prompt (stored in the question variable) as the new message for the AI to answer.*//
  const result = await chat.sendMessage({ message: question });
  console.log(result.text);

  return {
    text: result.text,
    totalTokens: result.usageMetadata?.totalTokenCount ?? 0,
  };
};

const getMessageById = async (messageId, userId) => {
  const [rows] = await db.execute(
    "SELECT id, role, content, token_count, created_at FROM conversations WHERE id=? AND user_id=? LIMIT 1",
    [messageId, userId],
  );
  if (!rows[0]) return null;
  return {
    id: rows[0].id,
    role: rows[0].role,
    content: rows[0].content,
    tokenCount: Number(rows[0].token_count || 0),
    createdAt: rows[0].created_at,
  };
};

export async function createConversationService(userId, question) {
  // start with try catch
  try {
    //1st step accepts question with validation
    if (!question || question.trim() === "") {
      const error = new Error("Question is required");
      error.status = 400;
      throw error;
    }
    //3rd get rescent converstion or history(create the get fuction which can act as new response for finished path and old history for new path)
    const historyRows = await getRecentConversationsRows(userId, 5);

    // 2nd step inserts new conversation(question) int db(you can use "query" or "excute" function) in this case in to content
    const [result] = await db.execute(
      'INSERT INTO conversations (user_id, content, role) VALUES (?, ?, "user")',
      [userId, question],
    );

    //5th step bring or fetching assistant answer from ai(created above)
    const { text, totalTokens } = await generateAssistantAnswer({
      historyRows,
      question,
    });
//6th step insert the response from ai into tables of db
    const [createAssistantMessageResult] = await db.execute(
      "INSERT INTO conversations (user_id, role, content, token_count) VALUES (?,?,?,?)",
      [userId, "assistant", text, totalTokens],
    );

    //7th step fetch conversations of user question(saved in step -2)  and assitant assistant answer(saved instep -6) from db
    const userConversation = await getMessageById(result.insertId, userId);
    const assistantConversation = await getMessageById(
      createAssistantMessageResult.insertId,
      userId,
    );
// 8th send or return to the client through get function
    return {
      // historyrows,
      // assistantAnswer: text
      userConversation,
      assistantConversation,
    };
  } catch (error) {
    throw error;
  }
}
