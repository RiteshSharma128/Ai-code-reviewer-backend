const express = require("express");
const router = express.Router();
const Review = require("../models/Review");
const { protect } = require("../middleware/auth");

// ✅ Dashboard Stats
router.get("/stats", protect, async (req, res) => {
  try {
    const userId = req.user._id;

    // Total reviews
    const totalReviews = await Review.countDocuments({ userId });

    // Average score
    const scoreAgg = await Review.aggregate([
      { $match: { userId, score: { $gt: 0 } } },
      { $group: { _id: null, avg: { $avg: "$score" } } },
    ]);
    const avgScore = scoreAgg[0]?.avg?.toFixed(1) || 0;

    // Most common issues
    const issuesAgg = await Review.aggregate([
      { $match: { userId } },
      { $unwind: "$issues" },
      { $group: { _id: "$issues.severity", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    // Score over time — last 10 reviews
    const recentReviews = await Review.find({ userId, score: { $gt: 0 } })
      .sort({ createdAt: -1 })
      .limit(10)
      .select("score createdAt title language");

    // Best reviewed code
    const bestReview = await Review.findOne({ userId })
      .sort({ score: -1 })
      .select("score title language createdAt");

    // Language breakdown
    const languageAgg = await Review.aggregate([
      { $match: { userId } },
      { $group: { _id: "$language", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]);

    // Streak — kitne din se review kar raha hai
    const reviews = await Review.find({ userId })
      .sort({ createdAt: -1 })
      .select("createdAt");

    let streak = 0;
    if (reviews.length > 0) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let checkDate = new Date(today);

      for (let i = 0; i < 30; i++) {
        const hasReview = reviews.some((r) => {
          const d = new Date(r.createdAt);
          d.setHours(0, 0, 0, 0);
          return d.getTime() === checkDate.getTime();
        });
        if (hasReview) {
          streak++;
          checkDate.setDate(checkDate.getDate() - 1);
        } else break;
      }
    }

    res.json({
      success: true,
      stats: {
        totalReviews,
        avgScore: Number(avgScore),
        issueBreakdown: issuesAgg,
        scoreOverTime: recentReviews.reverse(),
        bestReview,
        languageBreakdown: languageAgg,
        streak,
      },
    });
  } catch (err) {
    console.error("Dashboard error:", err);
    res.status(500).json({ success: false, message: "Stats load nahi hui" });
  }
});

module.exports = router;
