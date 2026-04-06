const mongoose = require("mongoose");

const savedArticleSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: "",
    },
    url: {
      type: String,
      required: true,
    },
    urlToImage: {
      type: String,
      default: "",
    },
    source: {
      type: String,
      default: "Unknown",
    },
    publishedAt: {
      type: String,
      default: "",
    },
    aiSummary: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index: a user can't save the same article URL twice
savedArticleSchema.index({ userId: 1, url: 1 }, { unique: true });

module.exports = mongoose.model("SavedArticle", savedArticleSchema);
