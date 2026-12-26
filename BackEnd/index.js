import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import db from "./db/db.config.js";
import mainRouter from "./src/api/main.routes.js";
import { errorHandler } from "./src/middleware/error-handler.js";

const app = express();
//to parse the incoming request body as JSON(built-in middleware)

app.use(express.json());
app.use(cookieParser());

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";
const PORT = Number(process.env.PORT) || 3777;

app.use(
  cors({
    origin: FRONTEND_URL,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
  }),
);

app.use("/api", mainRouter);

app.use(errorHandler);

// app.post("/api/chat/conversations",  (req, res) => {
//     res.send('post method')
// })

// app.get("/api/chat/conversations",  (req, res) => {
//     res.send('get method')
// })

async function runServer() {
    
    try {
        const connection = await db.getConnection();
        connection.release();
        
        console.log("Connected to the database successfully!");
        app.listen(PORT, (error) =>{
            if(error) {
                throw error;
            }
    console.log(`server is running on port http://localhost:${PORT}`);
});
}catch (error) {
    console.error("Error starting server:", error.message);
}
}

runServer();



