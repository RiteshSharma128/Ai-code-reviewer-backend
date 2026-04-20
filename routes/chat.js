// const express = require("express");
// const router = express.Router();
// const { protect } = require("../middleware/auth");
// const Groq = require("groq-sdk");
// const Chat = require("../models/Chat");

// const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// // ============================
// // NEW CHAT — Stream
// // ============================
// router.post("/", protect, async (req, res) => {
//   try {
//     const { message, code, reviewContext, history, chatId } = req.body;

//     if (!message) return res.status(400).json({ message: "Message required" });

//     res.setHeader("Content-Type", "text/event-stream");
//     res.setHeader("Cache-Control", "no-cache");
//     res.setHeader("Connection", "keep-alive");
//     res.flushHeaders();

//     const systemPrompt = `You are an expert AI code assistant.
// ${code ? `The user is working with this code:\n\`\`\`\n${code}\n\`\`\`` : ""}
// ${reviewContext ? `Previous review: Score: ${reviewContext.score}, Issues: ${reviewContext.issues?.length || 0}, Summary: ${reviewContext.summary}` : ""}
// Help the user understand their code, fix issues, and improve code quality.
// Be concise, helpful, and technical.`;

//     const messages = [
//       { role: "system", content: systemPrompt },
//       ...(history || []),
//       { role: "user", content: message },
//     ];

//     const stream = await groq.chat.completions.create({
//       model: "llama-3.1-8b-instant",
//       messages,
//       stream: true,
//       max_tokens: 1000,
//     });

//     let fullResponse = "";
//     for await (const chunk of stream) {
//       const text = chunk.choices[0]?.delta?.content || "";
//       fullResponse += text;
//       if (text) res.write(`data: ${JSON.stringify({ chunk: text })}\n\n`);
//     }

//     // ✅ Save to MongoDB
//     let chat;
//     if (chatId) {
//       // Existing chat mein add karo
//       chat = await Chat.findOneAndUpdate(
//         { _id: chatId, userId: req.user._id },
//         {
//           $push: {
//             messages: {
//               $each: [
//                 { role: "user", content: message },
//                 { role: "assistant", content: fullResponse },
//               ]
//             }
//           }
//         },
//         { new: true }
//       );
//     } else {
//       // Naya chat banao
//       chat = await Chat.create({
//         userId: req.user._id,
//         title: message.slice(0, 50),
//         messages: [
//           { role: "user", content: message },
//           { role: "assistant", content: fullResponse },
//         ],
//       });
//     }

//     res.write(`data: ${JSON.stringify({ done: true, chatId: chat._id })}\n\n`);
//     res.end();

//   } catch (err) {
//     console.error("Chat error:", err);
//     res.write(`data: ${JSON.stringify({ error: "Chat failed" })}\n\n`);
//     res.end();
//   }
// });

// // ============================
// // GET ALL CHATS
// // ============================
// router.get("/", protect, async (req, res) => {
//   try {
//     const chats = await Chat.find({ userId: req.user._id })
//       .sort({ updatedAt: -1 })
//       .select("title createdAt updatedAt messages")
//       .limit(50);

//     res.json({ success: true, chats });
//   } catch {
//     res.status(500).json({ message: "Fetch failed" });
//   }
// });

// // ============================
// // GET SINGLE CHAT
// // ============================
// router.get("/:id", protect, async (req, res) => {
//   try {
//     const chat = await Chat.findOne({ _id: req.params.id, userId: req.user._id });
//     if (!chat) return res.status(404).json({ message: "Chat not found" });
//     res.json({ success: true, chat });
//   } catch {
//     res.status(500).json({ message: "Fetch failed" });
//   }
// });

// // ============================
// // DELETE CHAT
// // ============================
// router.delete("/:id", protect, async (req, res) => {
//   try {
//     await Chat.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
//     res.json({ success: true });
//   } catch {
//     res.status(500).json({ message: "Delete failed" });
//   }
// });

// // ============================
// // RENAME CHAT
// // ============================
// router.patch("/:id", protect, async (req, res) => {
//   try {
//     const { title } = req.body;
//     const chat = await Chat.findOneAndUpdate(
//       { _id: req.params.id, userId: req.user._id },
//       { title },
//       { new: true }
//     );
//     res.json({ success: true, chat });
//   } catch {
//     res.status(500).json({ message: "Update failed" });
//   }
// });

// module.exports = router;




const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth");
const Groq = require("groq-sdk");
const Chat = require("../models/Chat");

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ============================
// NEW CHAT — Stream
// ============================
router.post("/", protect, async (req, res) => {
  try {
    const { message, code, reviewContext, history, chatId } = req.body;

    if (!message) return res.status(400).json({ message: "Message required" });

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const systemPrompt = `You are an expert AI code assistant.
${code ? `The user is working with this code:\n\`\`\`\n${code}\n\`\`\`` : ""}
${reviewContext ? `Previous review: Score: ${reviewContext.score}, Issues: ${reviewContext.issues?.length || 0}, Summary: ${reviewContext.summary}` : ""}
Help the user understand their code, fix issues, and improve code quality.
Be concise, helpful, and technical.`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...(history || []),
      { role: "user", content: message },
    ];

    const stream = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages,
      stream: true,
      max_tokens: 1000,
    });

    let fullResponse = "";
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content || "";
      fullResponse += text;
      if (text) res.write(`data: ${JSON.stringify({ chunk: text })}\n\n`);
    }

    // ✅ Save to MongoDB
    let chat;
    if (chatId) {
      // ✅ Existing chat mein add karo
      chat = await Chat.findOneAndUpdate(
        { _id: chatId, userId: req.user._id },
        {
          $push: {
            messages: {
              $each: [
                { role: "user", content: message },
                { role: "assistant", content: fullResponse },
              ]
            }
          }
        },
        { returnDocument: "after" } // ✅ deprecated `new: true` fix
      );

      // ✅ Agar chat nahi mila toh naya banao
      if (!chat) {
        chat = await Chat.create({
          userId: req.user._id,
          title: message.slice(0, 50),
          messages: [
            { role: "user", content: message },
            { role: "assistant", content: fullResponse },
          ],
        });
      }
    } else {
      // ✅ Naya chat banao
      chat = await Chat.create({
        userId: req.user._id,
        title: message.slice(0, 50),
        messages: [
          { role: "user", content: message },
          { role: "assistant", content: fullResponse },
        ],
      });
    }

    res.write(`data: ${JSON.stringify({ done: true, chatId: chat._id })}\n\n`);
    res.end();

  } catch (err) {
    console.error("Chat error:", err);
    res.write(`data: ${JSON.stringify({ error: "Chat failed" })}\n\n`);
    res.end();
  }
});

// ============================
// GET ALL CHATS
// ============================
router.get("/", protect, async (req, res) => {
  try {
    const chats = await Chat.find({ userId: req.user._id })
      .sort({ updatedAt: -1 })
      .select("title createdAt updatedAt messages")
      .limit(50);

    res.json({ success: true, chats });
  } catch {
    res.status(500).json({ message: "Fetch failed" });
  }
});

// ============================
// GET SINGLE CHAT
// ============================
router.get("/:id", protect, async (req, res) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.id, userId: req.user._id });
    if (!chat) return res.status(404).json({ message: "Chat not found" });
    res.json({ success: true, chat });
  } catch {
    res.status(500).json({ message: "Fetch failed" });
  }
});

// ============================
// DELETE CHAT
// ============================
router.delete("/:id", protect, async (req, res) => {
  try {
    await Chat.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    res.json({ success: true });
  } catch {
    res.status(500).json({ message: "Delete failed" });
  }
});

// ============================
// RENAME CHAT
// ============================
router.patch("/:id", protect, async (req, res) => {
  try {
    const { title } = req.body;
    const chat = await Chat.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { title },
      { returnDocument: "after" } // ✅ deprecated fix
    );
    res.json({ success: true, chat });
  } catch {
    res.status(500).json({ message: "Update failed" });
  }
});

module.exports = router;