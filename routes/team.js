const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth");
const Team = require("../models/Team");
const Review = require("../models/Review");
const crypto = require("crypto");

// ✅ Team banao
router.post("/create", protect, async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name)
      return res
        .status(400)
        .json({ success: false, message: "Team name required" });

    const inviteCode = crypto.randomBytes(6).toString("hex").toUpperCase();

    const team = await Team.create({
      name,
      description,
      owner: req.user._id,
      members: [{ user: req.user._id, role: "admin" }],
      inviteCode,
    });

    res.json({ success: true, team });
  } catch (err) {
    res.status(500).json({ success: false, message: "Team create failed" });
  }
});

// ✅ Mere teams
router.get("/my-teams", protect, async (req, res) => {
  try {
    const teams = await Team.find({
      "members.user": req.user._id,
    }).populate("members.user", "name email");

    res.json({ success: true, teams });
  } catch (err) {
    res.status(500).json({ success: false, message: "Teams fetch failed" });
  }
});

// ✅ Team join karo invite code se
router.post("/join", protect, async (req, res) => {
  try {
    const { inviteCode } = req.body;

    const team = await Team.findOne({ inviteCode });
    if (!team)
      return res
        .status(404)
        .json({ success: false, message: "Invalid invite code" });

    const alreadyMember = team.members.find(
      (m) => m.user.toString() === req.user._id.toString(),
    );
    if (alreadyMember)
      return res
        .status(400)
        .json({ success: false, message: "Already a member" });

    team.members.push({ user: req.user._id, role: "member" });
    await team.save();

    res.json({ success: true, team });
  } catch (err) {
    res.status(500).json({ success: false, message: "Join failed" });
  }
});

// ✅ Team details
router.get("/:id", protect, async (req, res) => {
  try {
    const team = await Team.findById(req.params.id)
      .populate("members.user", "name email")
      .populate("owner", "name email");

    if (!team)
      return res
        .status(404)
        .json({ success: false, message: "Team not found" });

    const isMember = team.members.find(
      (m) => m.user._id.toString() === req.user._id.toString(),
    );
    if (!isMember)
      return res.status(403).json({ success: false, message: "Not a member" });

    res.json({ success: true, team });
  } catch (err) {
    res.status(500).json({ success: false, message: "Team fetch failed" });
  }
});

// ✅ Team shared history
router.get("/:id/reviews", protect, async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team)
      return res
        .status(404)
        .json({ success: false, message: "Team not found" });

    const memberIds = team.members.map((m) => m.user);

    const reviews = await Review.find({ userId: { $in: memberIds } })
      .populate("userId", "name email")
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ success: true, reviews });
  } catch (err) {
    res.status(500).json({ success: false, message: "Reviews fetch failed" });
  }
});

// ✅ Team stats
router.get("/:id/stats", protect, async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team)
      return res
        .status(404)
        .json({ success: false, message: "Team not found" });

    const memberIds = team.members.map((m) => m.user);

    const totalReviews = await Review.countDocuments({
      userId: { $in: memberIds },
    });

    const avgScoreAgg = await Review.aggregate([
      { $match: { userId: { $in: memberIds }, score: { $gt: 0 } } },
      { $group: { _id: null, avg: { $avg: "$score" } } },
    ]);

    const memberStats = await Review.aggregate([
      { $match: { userId: { $in: memberIds } } },
      {
        $group: {
          _id: "$userId",
          count: { $sum: 1 },
          avgScore: { $avg: "$score" },
        },
      },
    ]);

    const topLanguages = await Review.aggregate([
      { $match: { userId: { $in: memberIds } } },
      { $group: { _id: "$language", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]);

    res.json({
      success: true,
      stats: {
        totalReviews,
        avgScore: avgScoreAgg[0]?.avg?.toFixed(1) || 0,
        memberStats,
        topLanguages,
        totalMembers: team.members.length,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: "Stats fetch failed" });
  }
});

// ✅ Member remove karo
router.delete("/:id/member/:userId", protect, async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team)
      return res
        .status(404)
        .json({ success: false, message: "Team not found" });

    if (team.owner.toString() !== req.user._id.toString()) {
      return res
        .status(403)
        .json({ success: false, message: "Only owner can remove members" });
    }

    team.members = team.members.filter(
      (m) => m.user.toString() !== req.params.userId,
    );
    await team.save();

    res.json({ success: true, message: "Member removed" });
  } catch (err) {
    res.status(500).json({ success: false, message: "Remove failed" });
  }
});

module.exports = router;
