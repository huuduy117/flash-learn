import express from "express";
import { signup, signin, getProfile } from "../controllers/auth.controller";
import { authMiddleware } from "../middleware/auth";
const router = express.Router();
router.post("/signup", signup);
router.post("/signin", signin);
router.get("/profile", authMiddleware, getProfile);
export default router;
//# sourceMappingURL=auth.routes.js.map