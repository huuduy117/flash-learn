import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";

import authRoutes from "../routes/auth.routes";
import deckRoutes from "../routes/deck.routes";
import cardRoutes from "../routes/card.routes";
import aiRoutes from "../routes/ai.routes";
import sessionRoutes from "../routes/session.routes";
import userRoutes from "../routes/user.routes";
import { testConnection } from "../db/index";

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/decks", deckRoutes);
app.use("/api/cards", cardRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/sessions", sessionRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    ok: true,
    service: "FlashLearn API",
    time: new Date().toISOString(),
    requestPath: req.path,
  });
});

app.get("/", (req, res) => {
  res.json({ message: "Flashcard API is running" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  // Test database connection
  const dbConnected = await testConnection();
  if (!dbConnected) {
    console.error(
      "Failed to connect to database. Please check your Database configuration.",
    );
  }
});
