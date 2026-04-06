const router = require("express").Router();
const SavedArticle = require("../models/SavedArticle");
const { isAuthenticated } = require("../middleware/auth");

// All library routes require authentication
router.use(isAuthenticated);

// ──────────────────────────────────────────
// GET /api/library — get saved articles
// ──────────────────────────────────────────
router.get("/", async (req, res) => {
  try {
    const articles = await SavedArticle.find({ userId: req.user._id }).sort({ createdAt: -1 });
    res.json({ articles });
  } catch (err) {
    console.error("Library fetch error:", err);
    res.status(500).json({ message: "Failed to fetch saved articles." });
  }
});

// ──────────────────────────────────────────
// POST /api/library/save — save an article
// ──────────────────────────────────────────
router.post("/save", async (req, res) => {
  try {
    const { title, description, url, urlToImage, source, publishedAt, aiSummary } = req.body;

    if (!title || !url) {
      return res.status(400).json({ message: "Title and URL are required." });
    }

    // Check if already saved
    const existing = await SavedArticle.findOne({ userId: req.user._id, url });
    if (existing) {
      return res.status(409).json({ message: "Article already saved.", article: existing });
    }

    const article = await SavedArticle.create({
      userId: req.user._id,
      title,
      description: description || "",
      url,
      urlToImage: urlToImage || "",
      source: source || "Unknown",
      publishedAt: publishedAt || "",
      aiSummary: aiSummary || "",
    });

    res.status(201).json({ article });
  } catch (err) {
    console.error("Save article error:", err);
    res.status(500).json({ message: "Failed to save article." });
  }
});

// ──────────────────────────────────────────
// DELETE /api/library/:id — remove a saved article
// ──────────────────────────────────────────
router.delete("/:id", async (req, res) => {
  try {
    const article = await SavedArticle.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id, // Ensure user can only delete their own
    });

    if (!article) {
      return res.status(404).json({ message: "Article not found." });
    }

    res.json({ message: "Article removed." });
  } catch (err) {
    console.error("Delete article error:", err);
    res.status(500).json({ message: "Failed to remove article." });
  }
});

// ──────────────────────────────────────────
// GET /api/library/check?url=... — check if already saved
// ──────────────────────────────────────────
router.get("/check", async (req, res) => {
  try {
    const { url } = req.query;
    if (!url) return res.json({ saved: false });

    const article = await SavedArticle.findOne({ userId: req.user._id, url });
    res.json({ saved: !!article, articleId: article?._id || null });
  } catch (err) {
    res.status(500).json({ message: "Failed to check article." });
  }
});

module.exports = router;
