const rateLimit = require("express-rate-limit");

const reviewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    message: "Too many reviews. Please wait 15 minutes.",
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => process.env.NODE_ENV === "development", // dev mein skip karo
});

const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: {
    success: false,
    message: "Too many attempts. Please try after 1 hour.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { reviewLimiter, authLimiter };