const router = require("express").Router();
const axios = require("axios");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const NEWS_API_BASE = "https://newsapi.org/v2";

// GET /api/news/top-headlines
router.get("/top-headlines", async (req, res) => {
  try {
    const { category, q, page, pageSize, country } = req.query;

    const params = {
      apiKey: process.env.NEWS_API_KEY,
      country,
      page,
      pageSize,
    };

    if (category && category !== "general") params.category = category;
    if (q) params.q = q;

    const response = await axios.get(`${NEWS_API_BASE}/top-headlines`, { params });

    res.json({
      status: response.data.status,
      totalResults: response.data.totalResults,
      articles: response.data.articles.map((a) => ({
        title: a.title,
        description: a.description,
        url: a.url,
        urlToImage: a.urlToImage,
        source: a.source?.name || "Unknown",
        publishedAt: a.publishedAt,
        content: a.content,
        author: a.author,
      })),
    });
  } catch (err) {
    console.error("NewsAPI error:", err.response?.data || err.message);
    res.status(err.response?.status || 500).json({
      message: "Failed to fetch news.",
      error: err.response?.data?.message || err.message,
    });
  }
});

// GET /api/news/search
router.get("/search", async (req, res) => {
  try {
    const { q, page = 1, pageSize = 20, sortBy = "publishedAt" } = req.query;

    if (!q) {
      return res.status(400).json({ message: "Search query (q) is required." });
    }

    const params = {
      apiKey: process.env.NEWS_API_KEY,
      q,
      page,
      pageSize,
      sortBy,
      language: "en",
    };

    const response = await axios.get(`${NEWS_API_BASE}/everything`, { params });

    res.json({
      status: response.data.status,
      totalResults: response.data.totalResults,
      articles: response.data.articles.map((a) => ({
        title: a.title,
        description: a.description,
        url: a.url,
        urlToImage: a.urlToImage,
        source: a.source?.name || "Unknown",
        publishedAt: a.publishedAt,
        content: a.content,
        author: a.author,
      })),
    });
  } catch (err) {
    console.error("NewsAPI search error:", err.response?.data || err.message);
    res.status(err.response?.status || 500).json({
      message: "Failed to search news.",
      error: err.response?.data?.message || err.message,
    });
  }
});

// POST /api/news/summarize
router.post("/summarize", async (req, res) => {
  try {
    const { title, description, content } = req.body;

    if (!title) {
      return res.status(400).json({ message: "Article title is required." });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite" });

    const articleText = `Title: ${title}\n${description ? `Description: ${description}\n` : ""}${content ? `Content: ${content}` : ""}`;

    const prompt = `You are a concise news summarizer. Given the following news article information, provide exactly a 2-sentence summary that captures the key points. Be factual and informative. Do not include any preamble or labels — just the two sentences.\n\n${articleText}`;

    const result = await model.generateContent(prompt);
    const summary = result.response.text().trim();

    res.json({ summary });
  } catch (err) {
    console.error("Gemini error:", err.message);
    res.status(500).json({
      message: "Failed to generate summary.",
      error: err.message,
    });
  }
});

module.exports = router;
