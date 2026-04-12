import { db } from "../db";
export const testDB = async (req, res) => {
    try {
        const [rows] = await db.execute("SELECT 1 + 1 AS result");
        res.json({
            message: "DB connected",
            data: rows,
        });
    }
    catch (error) {
        res.status(500).json({
            message: "DB connection failed",
            error,
        });
    }
};
//# sourceMappingURL=test.controller.js.map