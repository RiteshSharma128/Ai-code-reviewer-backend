// const { createServer } = require("http");
// const { Server } = require("socket.io");
// const express = require("express");
// const mongoose = require("mongoose");
// const cors = require("cors");
// const helmet = require("helmet");
// const morgan = require("morgan");
// require("dotenv").config();
// const authRoutes = require("./routes/auth");
// const reviewRoutes = require("./routes/review");
// const historyRoutes = require("./routes/history");
// const dashboardRoutes = require("./routes/dashboard");
// const chatRoutes = require("./routes/chat");
// const multiReviewRoutes = require("./routes/multiReview");
// const githubRoutes = require("./routes/github");
// const teamRoutes = require("./routes/team");

// const app = express();

// // Middleware
// app.use(helmet());
// app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
// app.use(morgan("dev"));
// app.use(express.json({ limit: "10mb" }));

// const httpServer = createServer(app);
// const io = new Server(httpServer, {
//   cors: { origin: process.env.CLIENT_URL, credentials: true }
// });

// // ✅ Real-time collaboration
// io.on("connection", (socket) => {
//   console.log("User connected:", socket.id);

//   // Team room join karo
//   socket.on("join-team", (teamId) => {
//     socket.join(`team-${teamId}`);
//     console.log(`User joined team: ${teamId}`);
//   });

//   // Code update broadcast karo
//   socket.on("code-update", ({ teamId, code, fileName, userId }) => {
//     socket.to(`team-${teamId}`).emit("code-updated", { code, fileName, userId });
//   });

//   // Review complete broadcast karo
//   socket.on("review-complete", ({ teamId, review, userId }) => {
//     socket.to(`team-${teamId}`).emit("review-completed", { review, userId });
//   });

//   socket.on("disconnect", () => {
//     console.log("User disconnected:", socket.id);
//   });
// });

// // Routes
// app.use("/api/auth", authRoutes);
// app.use("/api/review", reviewRoutes);
// app.use("/api/history", historyRoutes);
// app.use("/api/dashboard", dashboardRoutes);
// app.use("/api/chat", chatRoutes);
// app.use("/api/multi-review", multiReviewRoutes);
// app.use("/api/github", githubRoutes);
// app.use("/api/team", teamRoutes);
// // Health check
// app.get("/api/health", (req, res) => {
//   res.json({ status: "OK", message: "AI Code Reviewer API running 🚀" });
// });

// // Error handler
// app.use((err, req, res, next) => {
//   console.error(err.stack);
//   res.status(500).json({ success: false, message: err.message || "Server Error" });
// });

// // DB Connect + Start
// mongoose
//   .connect(process.env.MONGO_URI)
//   .then(() => {
//     console.log("✅ MongoDB connected");
//     app.listen(process.env.PORT || 5000, () => {
//       console.log(`🚀 Server running on port ${process.env.PORT || 5000}`);
//     });
//   })
//   .catch((err) => console.error("❌ DB Error:", err));

//   httpServer.listen(PORT, () => {
//   console.log(`🚀 Server running on port ${PORT}`);
// });

const { createServer } = require("http");
const { Server } = require("socket.io");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
require("dotenv").config();

const authRoutes = require("./routes/auth");
const reviewRoutes = require("./routes/review");
const historyRoutes = require("./routes/history");
const dashboardRoutes = require("./routes/dashboard");
const chatRoutes = require("./routes/chat");
const multiReviewRoutes = require("./routes/multiReview");
const githubRoutes = require("./routes/github");
const teamRoutes = require("./routes/team");

const app = express();
const PORT = process.env.PORT || 5000;

// ============================
// MIDDLEWARE
// ============================
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  }),
);
app.use(morgan("dev"));
app.use(express.json({ limit: "10mb" }));

// ============================
// HTTP + SOCKET.IO SERVER
// ============================
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  },
});

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("join-team", (teamId) => {
    socket.join(`team-${teamId}`);
    console.log(`User joined team: ${teamId}`);
  });

  socket.on("code-update", ({ teamId, code, fileName, userId }) => {
    socket
      .to(`team-${teamId}`)
      .emit("code-updated", { code, fileName, userId });
  });

  socket.on("review-complete", ({ teamId, review, userId }) => {
    socket.to(`team-${teamId}`).emit("review-completed", { review, userId });
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

// ============================
// ROUTES
// ============================
app.use("/api/auth", authRoutes);
app.use("/api/review", reviewRoutes);
app.use("/api/history", historyRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/multi-review", multiReviewRoutes);
app.use("/api/github", githubRoutes);
app.use("/api/team", teamRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", message: "AI Code Reviewer API running 🚀" });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res
    .status(500)
    .json({ success: false, message: err.message || "Server Error" });
});

// ============================
// DB + SERVER START
// ============================
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB connected");
    httpServer.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  })
  .catch((err) => console.error("❌ DB Error:", err));
