const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const issueSchema = new mongoose.Schema({
  line: { type: Number },
  severity: {
    type: String,
    enum: ["critical", "warning", "info", "good"],
    default: "info",
  },
  message: { type: String },
  suggestion: { type: String },
});

const reviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    code: { type: String, default: "" },
    language: { type: String, default: "auto" },
    aiEngine: {
      type: String,
      enum: ["groq", "claude", "openai"],
      default: "groq",
    },
    // ✅ min: -1 kiya taaki parse error save ho sake
    score: { type: Number, min: -1, max: 100 },
    summary: { type: String },
    issues: [issueSchema],
    positives: [{ type: String }],
    rawResponse: { type: String },
    title: { type: String, default: "Untitled Review" },
    transformedCode: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Review", reviewSchema);