const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { protect } = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimiter");
const router = express.Router();

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });

// Register
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password)
      return res.status(400).json({ success: false, message: "All fields required" });

    const exists = await User.findOne({ email });
    if (exists)
      return res.status(400).json({ success: false, message: "Email already exists" });

    const user = await User.create({ name, email, password });

    res.status(201).json({
      success: true,
      token: generateToken(user._id),
      user: { id: user._id, name: user.name, email: user.email, preferredAI: user.preferredAI },
    });
  } catch (err) {
    console.error("❌ REGISTER ERROR:", err.message); // ← yeh add kiya
    console.error("❌ FULL ERROR:", err); // ← yeh bhi
    res.status(500).json({ success: false, message: err.message });
  }
});

// Login
router.post("/login", authLimiter,async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password)))
      return res.status(401).json({ success: false, message: "Invalid credentials" });

    res.json({
      success: true,
      token: generateToken(user._id),
      user: { id: user._id, name: user.name, email: user.email, preferredAI: user.preferredAI },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Get me
router.get("/me", protect, async (req, res) => {
  res.json({ success: true, user: req.user });
});


// Update preferred AI
router.patch("/preferences", protect, async (req, res) => {
  try {
    const { preferredAI } = req.body;

    if (!["groq", "claude"].includes(preferredAI)) {
      return res.status(400).json({ success: false, message: "Invalid AI engine" });
    }

    await req.user.updateOne({ preferredAI });
    res.json({ success: true, message: "Preference updated!" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;