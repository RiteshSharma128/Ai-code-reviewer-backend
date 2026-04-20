const express = require("express");
const { protect } = require("../middleware/auth");
const Review = require("../models/Review");
const { reviewWithGroq, reviewWithGroqStream, runCustomPromptStream } = require("../services/groqService");
const { reviewWithClaude } = require("../services/claudeService");
const { reviewLimiter } = require("../middleware/rateLimiter");

const router = express.Router();

// Normal Review Route
router.post("/", protect, reviewLimiter, async (req, res) => {
  try {
    const { code, language, aiEngine, title } = req.body;

    if (!code)
      return res.status(400).json({ success: false, message: "Code is required" });

    const engine = aiEngine || req.user.preferredAI || "groq";
    console.log(`🤖 Using AI Engine: ${engine}`);

    let aiResult;
    if (engine === "groq") {
      aiResult = await reviewWithGroq(code, language || "auto");
    } else if (engine === "claude") {
      aiResult = await reviewWithClaude(code, language || "auto");
    } else {
      return res.status(400).json({ success: false, message: "Invalid AI engine" });
    }

    const review = await Review.create({
      userId: req.user._id,
      code,
      language: aiResult.language,
      aiEngine: engine,
      title: title || `Review #${req.user.reviewCount + 1}`,
      score: aiResult.score,
      summary: aiResult.summary,
      issues: aiResult.issues,
      positives: aiResult.positives,
      rawResponse: JSON.stringify(aiResult),
    });

    await req.user.updateOne({ $inc: { reviewCount: 1 } });
    res.status(201).json({ success: true, review });
  } catch (err) {
    console.error("Review Error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// Streaming Route
router.post("/stream", protect, async (req, res) => {
  try {
    const { code, language, title } = req.body;

    if (!code)
      return res.status(400).json({ success: false, message: "Code is required" });

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.flushHeaders();

    let fullText = "";

    await reviewWithGroqStream(code, language || "auto", (chunk) => {
      fullText += chunk;
      res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
    });

    const { parseAIResponse } = require("../services/aiHelpers");
    const aiResult = parseAIResponse(fullText);

    const review = await Review.create({
      userId: req.user._id,
      code,
      language: aiResult.language,
      aiEngine: "groq",
      title: title || `Review #${req.user.reviewCount + 1}`,
      score: aiResult.score,
      summary: aiResult.summary,
      issues: aiResult.issues,
      positives: aiResult.positives,
      rawResponse: fullText,
    });

    await req.user.updateOne({ $inc: { reviewCount: 1 } });
    res.write(`data: ${JSON.stringify({ done: true, review })}\n\n`);
    res.end();

  } catch (err) {
    console.error("Stream Error:", err.message);
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
});

// ✅ Custom Prompt Streaming Route
router.post("/custom-stream", protect, async (req, res) => {
  try {
    const { code, language, userPrompt, title } = req.body;

   if (!userPrompt)
  return res.status(400).json({ success: false, message: "Prompt required" });

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.flushHeaders();

    let fullText = "";

    await runCustomPromptStream(code, language || "auto", userPrompt, (chunk) => {
      fullText += chunk;
      res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
    });

    const { parseAIResponse } = require("../services/aiHelpers");
    const aiResult = parseAIResponse(fullText);

    console.log("🔍 AI Result:", JSON.stringify(aiResult, null, 2));
    console.log("🔍 transformedCode:", aiResult.transformedCode ? "AYA ✅" : "NAHI AYA ❌");

    const review = await Review.create({
      userId: req.user._id,
      code,
      language: aiResult.language,
      aiEngine: "groq",
      title: title || `Prompt: ${userPrompt.slice(0, 30)}...`,
      score: aiResult.score,
      summary: aiResult.summary,
      issues: aiResult.issues,
      positives: aiResult.positives,
      rawResponse: fullText,
      transformedCode: aiResult.transformedCode,
    });

    await req.user.updateOne({ $inc: { reviewCount: 1 } });
    res.write(`data: ${JSON.stringify({ done: true, review })}\n\n`);
    res.end();

  } catch (err) {
    console.error("Custom Prompt Error:", err.message);
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
});

// AI Fix Route
router.post("/fix", protect, async (req, res) => {
  try {
    const { code, issue } = req.body;

    if (!code || !issue)
      return res.status(400).json({ success: false, message: "Code and issue required" });

    const prompt = `You are an expert code fixer. Fix ONLY the specific issue mentioned below in the code.

Issue: ${issue.message}
Severity: ${issue.severity}
Line: ${issue.line || "unknown"}
Suggestion: ${issue.suggestion || ""}

Original Code:
\`\`\`
${code}
\`\`\`

Respond ONLY in this exact JSON format:
{
  "fixedCode": "complete fixed code here",
  "explanation": "what was changed and why in 1-2 lines"
}

Rules:
- Return the COMPLETE fixed code, not just the changed part
- Make minimal changes — only fix the specific issue
- Do not change anything else
- No markdown, no explanation outside JSON`;

    const Groq = require("groq-sdk");
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: "You are an expert code fixer. Always respond in valid JSON only." },
        { role: "user", content: prompt },
      ],
      temperature: 0.2,
      max_tokens: 2000,
    });

    const raw = response.choices[0].message.content;
    const clean = raw.replace(/```json/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(clean);

    res.json({
      success: true,
      fixedCode: parsed.fixedCode,
      explanation: parsed.explanation,
    });

  } catch (err) {
    console.error("Fix Error:", err.message);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;