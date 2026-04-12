import bcrypt from "bcrypt";
import { createUser, getUserByEmail, getUserById } from "../db/queries";
import { generateToken } from "../middleware/auth";
export const signup = async (req, res) => {
    try {
        const { name, email, password } = req.body;
        // Validation
        if (!name || !email || !password) {
            return res.status(400).json({ message: "Missing required fields" });
        }
        // Check if user exists
        const existingUser = await getUserByEmail(email);
        if (existingUser) {
            return res.status(409).json({ message: "User already exists" });
        }
        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);
        // Create user
        const result = await createUser(name, email, hashedPassword);
        const userId = result.insertId;
        // Generate token
        const token = generateToken(userId);
        return res.status(201).json({
            message: "User created successfully",
            token,
            user: { id: userId, name, email },
        });
    }
    catch (error) {
        console.error("Signup error:", error);
        return res.status(500).json({ message: "Signup failed" });
    }
};
export const signin = async (req, res) => {
    try {
        const { email, password } = req.body;
        // Validation
        if (!email || !password) {
            return res.status(400).json({ message: "Email and password required" });
        }
        // Get user
        const user = await getUserByEmail(email);
        if (!user) {
            return res.status(401).json({ message: "Invalid credentials" });
        }
        // Check password
        const isValidPassword = await bcrypt.compare(password, user.password_hash);
        if (!isValidPassword) {
            return res.status(401).json({ message: "Invalid credentials" });
        }
        // Generate token
        const token = generateToken(user.id);
        return res.json({
            message: "Signed in successfully",
            token,
            user: {
                id: user.id,
                name: user.name || user.email.split("@")[0],
                email: user.email,
            },
        });
    }
    catch (error) {
        console.error("Signin error:", error);
        return res.status(500).json({ message: "Signin failed" });
    }
};
export const getProfile = async (req, res) => {
    try {
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const user = await getUserById(userId);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        return res.json({
            message: "Profile fetched successfully",
            user: {
                id: user.id,
                name: user.name || user.email.split("@")[0],
                email: user.email,
                streak: user.streak ?? 0,
            },
        });
    }
    catch (error) {
        console.error("Get profile error:", error);
        return res.status(500).json({ message: "Failed to get profile", error });
    }
};
//# sourceMappingURL=auth.controller.js.map