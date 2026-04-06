const router = require("express").Router();
const passport = require("passport");
const User = require("../models/User");
const { isAuthenticated } = require("../middleware/auth");

const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

// Email/Password Registration
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "All fields are required." });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ message: "An account with this email already exists." });
    }

    const user = await User.create({ name, email, password, provider: "local" });

    // Auto-login after registration
    req.login(user, (err) => {
      if (err) return res.status(500).json({ message: "Registration succeeded but login failed." });
      return res.status(201).json({
        user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar },
      });
    });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ message: "Server error during registration." });
  }
});

// Email/Password Login
router.post("/login", (req, res, next) => {
  passport.authenticate("local", (err, user, info) => {
    if (err) return res.status(500).json({ message: "Server error during login." });
    if (!user) return res.status(401).json({ message: info?.message || "Invalid credentials." });

    req.login(user, (err) => {
      if (err) return res.status(500).json({ message: "Login failed." });
      return res.json({
        user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar },
      });
    });
  })(req, res, next);
});

// Google OAuth
router.get("/google", passport.authenticate("google", { scope: ["profile", "email"] }));

router.get(
  "/google/callback",
  passport.authenticate("google", { failureRedirect: `${CLIENT_URL}/auth?error=google_failed` }),
  (req, res) => {
    res.redirect(CLIENT_URL);
  }
);

// GitHub OAuth
router.get("/github", passport.authenticate("github", { scope: ["user:email"] }));

router.get(
  "/github/callback",
  passport.authenticate("github", { failureRedirect: `${CLIENT_URL}/auth?error=github_failed` }),
  (req, res) => {
    res.redirect(CLIENT_URL);
  }
);

// Get current user
router.get("/me", (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ user: null });
  }
  const u = req.user;
  res.json({ user: { id: u._id, name: u.name, email: u.email, avatar: u.avatar } });
});

// Logout
router.post("/logout", (req, res) => {
  req.logout((err) => {
    if (err) return res.status(500).json({ message: "Logout failed." });
    req.session.destroy(() => {
      res.clearCookie("connect.sid");
      res.json({ message: "Logged out successfully." });
    });
  });
});

module.exports = router;
