const express = require("express");
const { protect } = require("../middleware/auth");
const Review = require("../models/Review");

const router = express.Router();

// ✅ Get all reviews — limit support added
router.get("/", protect, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;

    const reviews = await Review.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select("-code -rawResponse");

    res.json({ success: true, count: reviews.length, reviews });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Get single review
router.get("/:id", protect, async (req, res) => {
  try {
    const review = await Review.findOne({ _id: req.params.id, userId: req.user._id });

    if (!review)
      return res.status(404).json({ success: false, message: "Review not found" });

    res.json({ success: true, review });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Delete review
router.delete("/:id", protect, async (req, res) => {
  try {
    await Review.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    res.json({ success: true, message: "Review deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;