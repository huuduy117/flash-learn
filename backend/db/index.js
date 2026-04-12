import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();
export const db = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "flashcard_app",
    port: parseInt(process.env.DB_PORT || "3306"),
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
});
export const testConnection = async () => {
    try {
        const connection = await db.getConnection();
        console.log("Database connected successfully");
        connection.release();
        return true;
    }
    catch (error) {
        console.error("Database connection failed:", error);
        return false;
    }
};
//# sourceMappingURL=index.js.map