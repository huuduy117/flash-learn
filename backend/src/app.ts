import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import authRoutes from "../routes/auth.routes";
import deckRoutes from "../routes/deck.routes";
import cardRoutes from "../routes/card.routes";
import aiRoutes from "../routes/ai.routes";
import testRoutes from "../routes/test.routes";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/decks", deckRoutes);
app.use("/api/cards", cardRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/test", testRoutes);

// Health check
app.get("/api/health", (req, res) => {
  // Keep this lightweight so it works even when DB/Auth is misconfigured.
  res.status(200).json({
    ok: true,
    service: "FlashLearn API",
    time: new Date().toISOString(),
    // Helpful when debugging reverse-proxy / port issues.
    requestPath: req.path,
  });
});

app.get("/", (req, res) => {
  res.json({ message: "Flashcard API is running" });
});

app.listen(process.env.PORT, () => {
  console.log(`Server running on port ${process.env.PORT}`);
});
