import express from "express";
import { testDB } from "../controllers/test.controller";
const router = express.Router();
router.get("/db", testDB);
export default router;
//# sourceMappingURL=test.routes.js.map