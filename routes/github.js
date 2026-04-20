const express = require("express");
const router = express.Router();
const {protect} = require("../middleware/auth");
const axios = require("axios");

// ✅ GitHub OAuth — Login URL
router.get("/auth-url", protect, (req, res) => {
  const url = `https://github.com/login/oauth/authorize?client_id=${process.env.GITHUB_CLIENT_ID}&scope=repo,read:user&redirect_uri=http://localhost:5173/auth/github/callback`;
  res.json({ url });
});

// ✅ GitHub OAuth — Token Exchange
router.post("/callback", protect, async (req, res) => {
  try {
    const { code } = req.body;

    const { data } = await axios.post(
      "https://github.com/login/oauth/access_token",
      {
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
      },
      { headers: { Accept: "application/json" } }
    );

    if (data.error) {
      return res.status(400).json({ success: false, message: data.error_description });
    }

    res.json({ success: true, accessToken: data.access_token });
  } catch (err) {
    res.status(500).json({ success: false, message: "GitHub auth failed" });
  }
});

// ✅ Get user repos
router.get("/repos", protect, async (req, res) => {
  try {
    const { accessToken } = req.query;

    const { data } = await axios.get("https://api.github.com/user/repos", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github.v3+json",
      },
      params: { sort: "updated", per_page: 20 },
    });

    res.json({
      success: true,
      repos: data.map((r) => ({
        id: r.id,
        name: r.full_name,
        description: r.description,
        language: r.language,
        stars: r.stargazers_count,
        private: r.private,
        url: r.html_url,
        defaultBranch: r.default_branch,
      })),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: "Repos fetch failed" });
  }
});

// ✅ Get repo files tree
router.get("/tree", protect, async (req, res) => {
  try {
    const { accessToken, repo, branch } = req.query;

    const { data } = await axios.get(
      `https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github.v3+json",
        },
      }
    );

    const codeExtensions = [
      ".js", ".jsx", ".ts", ".tsx", ".py", ".java",
      ".cpp", ".c", ".cs", ".go", ".rs", ".php",
      ".rb", ".kt", ".swift", ".sh",
    ];

    const files = data.tree
      .filter((f) => f.type === "blob" && codeExtensions.some((ext) => f.path.endsWith(ext)))
      .slice(0, 50)
      .map((f) => ({ path: f.path, sha: f.sha, size: f.size }));

    res.json({ success: true, files });
  } catch (err) {
    res.status(500).json({ success: false, message: "Tree fetch failed" });
  }
});

// ✅ Get file content
router.get("/file", protect, async (req, res) => {
  try {
    const { accessToken, repo, path } = req.query;

    const { data } = await axios.get(
      `https://api.github.com/repos/${repo}/contents/${path}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github.v3+json",
        },
      }
    );

    const content = Buffer.from(data.content, "base64").toString("utf-8");
    res.json({ success: true, content, path });
  } catch (err) {
    res.status(500).json({ success: false, message: "File fetch failed" });
  }
});

module.exports = router;