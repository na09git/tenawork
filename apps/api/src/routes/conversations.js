const express = require("express");
const { body } = require("express-validator");
const {
  startConversation,
  getConversations,
  getMessages,
  sendMessage,
  markAsRead,
} = require("../controllers/conversationController");
const { requireAuth, authorize } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate");

const MAX_MESSAGE_LENGTH = 2000;

const messageBodyRule = body("message")
  .isString()
  .withMessage("Message must be text")
  .trim()
  .notEmpty()
  .withMessage("Message cannot be empty")
  .isLength({ max: MAX_MESSAGE_LENGTH })
  .withMessage(`Message must be ${MAX_MESSAGE_LENGTH} characters or fewer`);

const router = express.Router();

// All conversation routes require authentication
router.use(requireAuth);

// Start or reuse a conversation + send first message (employer only)
router.post(
  "/",
  authorize("EMPLOYER"),
  validate([
    body("candidateId").notEmpty().withMessage("candidateId is required"),
    messageBodyRule,
  ]),
  startConversation,
);

// List all conversations for the current user
router.get("/", getConversations);

// Messages within a thread
router.get("/:id/messages", getMessages);
router.post("/:id/messages", validate([messageBodyRule]), sendMessage);

// Mark messages in a thread as read
router.patch("/:id/read", markAsRead);

module.exports = router;
