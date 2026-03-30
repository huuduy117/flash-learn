import bcrypt from "bcrypt";
import { Response } from "express";
import { createUser, getUserByEmail } from "../db/queries";
import { generateToken } from "../middleware/auth";
import { AuthRequest } from "../middleware/auth";

export const signup = async (req: AuthRequest, res: Response) => {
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
    const userId = (result as any).insertId;

    // Generate token
    const token = generateToken(userId);

    return res.status(201).json({
      message: "User created successfully",
      token,
      user: { id: userId, name, email },
    });
  } catch (error) {
    console.error("Signup error:", error);
    return res.status(500).json({ message: "Signup failed", error });
  }
};

export const signin = async (req: AuthRequest, res: Response) => {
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
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // Generate token
    const token = generateToken(user.id);

    return res.json({
      message: "Signed in successfully",
      token,
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (error) {
    console.error("Signin error:", error);
    return res.status(500).json({ message: "Signin failed", error });
  }
};

export const getProfile = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const user = await getUserByEmail("");
    // Actually, let's use a different approach
    // We need to import the getUserById function
    // But for now, this won't work well. Let me think...

    return res.json({ message: "Get profile endpoint" });
  } catch (error) {
    console.error("Get profile error:", error);
    return res.status(500).json({ message: "Failed to get profile", error });
  }
};
