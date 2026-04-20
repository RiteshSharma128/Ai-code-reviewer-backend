// const express = require("express");
// const router = express.Router();
// const { protect } = require("../middleware/auth");
// const { reviewWithGroqStream } = require("../services/groqService");
// const { parseAIResponse } = require("../services/aiHelpers");
// const Review = require("../models/Review");

// // ✅ Multiple files review
// router.post("/stream", protect, async (req, res) => {
//   try {
//     const { files } = req.body;
//     // files = [{ name: "index.js", code: "...", language: "javascript" }]

//     if (!files || files.length === 0) {
//       return res
//         .status(400)
//         .json({ success: false, message: "Files required" });
//     }

//     res.setHeader("Content-Type", "text/event-stream");
//     res.setHeader("Cache-Control", "no-cache");
//     res.setHeader("Connection", "keep-alive");
//     res.flushHeaders();

//     const results = [];

//     for (let i = 0; i < files.length; i++) {
//       const file = files[i];

//       // ✅ File start event
//       res.write(
//         `data: ${JSON.stringify({ fileStart: true, fileName: file.name, index: i, total: files.length })}\n\n`,
//       );

//       let fullText = "";

//       await reviewWithGroqStream(
//         file.code,
//         file.language || "auto",
//         (chunk) => {
//           fullText += chunk;
//           res.write(`data: ${JSON.stringify({ chunk, fileIndex: i })}\n\n`);
//         },
//       );

//       const aiResult = parseAIResponse(fullText);

//       // ✅ Save to DB
//       const review = await Review.create({
//         userId: req.user._id,
//         code: file.code,
//         language: aiResult.language,
//         aiEngine: "groq",
//         title: file.name,
//         score: aiResult.score,
//         summary: aiResult.summary,
//         issues: aiResult.issues,
//         positives: aiResult.positives,
//         transformedCode: aiResult.transformedCode,
//       });

//       results.push({
//         fileName: file.name,
//         review: { ...aiResult, _id: review._id },
//       });

//       // ✅ File done event
//       res.write(
//         `data: ${JSON.stringify({ fileDone: true, fileName: file.name, index: i, review: { ...aiResult, _id: review._id } })}\n\n`,
//       );
//     }

//     // ✅ All done
//     const avgScore = Math.round(
//       results.reduce((a, b) => a + (b.review.score || 0), 0) / results.length,
//     );
//     res.write(
//       `data: ${JSON.stringify({ allDone: true, results, avgScore })}\n\n`,
//     );
//     res.end();
//   } catch (err) {
//     console.error("Multi review error:", err);
//     res.write(`data: ${JSON.stringify({ error: "Review failed" })}\n\n`);
//     res.end();
//   }
// });

// module.exports = router;



const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth");
const { reviewWithGroqStream } = require("../services/groqService");
const { parseAIResponse } = require("../services/aiHelpers");
const Review = require("../models/Review");

router.post("/stream", protect, async (req, res) => {
  try {
    const { files } = req.body;

    if (!files || files.length === 0) {
      return res.status(400).json({ success: false, message: "Files required" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const results = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      res.write(`data: ${JSON.stringify({ fileStart: true, fileName: file.name, index: i, total: files.length })}\n\n`);

      let fullText = "";

      await reviewWithGroqStream(
        file.code,
        file.language || "auto",
        (chunk) => {
          fullText += chunk;
          res.write(`data: ${JSON.stringify({ chunk, fileIndex: i })}\n\n`);
        },
      );

      const aiResult = parseAIResponse(fullText);

      // ✅ [MULTI] prefix — history filter ke liye
      const review = await Review.create({
        userId: req.user._id,
        code: file.code,
        language: aiResult.language,
        aiEngine: "groq",
        title: `[MULTI] ${file.name}`,
        score: aiResult.score,
        summary: aiResult.summary,
        issues: aiResult.issues,
        positives: aiResult.positives,
        transformedCode: aiResult.transformedCode,
      });

      results.push({
        fileName: file.name,
        review: { ...aiResult, _id: review._id },
      });

      res.write(`data: ${JSON.stringify({ fileDone: true, fileName: file.name, index: i, review: { ...aiResult, _id: review._id } })}\n\n`);
    }

    const avgScore = Math.round(
      results.reduce((a, b) => a + (b.review.score || 0), 0) / results.length,
    );
    res.write(`data: ${JSON.stringify({ allDone: true, results, avgScore })}\n\n`);
    res.end();
  } catch (err) {
    console.error("Multi review error:", err);
    res.write(`data: ${JSON.stringify({ error: "Review failed" })}\n\n`);
    res.end();
  }
});

module.exports = router;