const express = require("express");
const {
  startConversation,
  getConversations,
  getMessages,
  sendMessage,
  markAsRead,
} = require("../controllers/conversationController");
const authGuard = require("../middleware/authGuard");

const router = express.Router();

// All conversation routes require authentication
router.use(authGuard);

// Start or reuse a conversation + send first message (employer only)
router.post("/", startConversation);

// List all conversations for the current user
router.get("/", getConversations);

// Messages within a thread
router.get("/:id/messages", getMessages);
router.post("/:id/messages", sendMessage);

// Mark messages in a thread as read
router.patch("/:id/read", markAsRead);

module.exports = router;
