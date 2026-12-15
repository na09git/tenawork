const express = require("express");
const Notification = require("../repositories/notification.repository");
const { requireAuth } = require("../middleware/auth.middleware");
const ApiError = require("../utils/apiError");
const catchAsync = require("../utils/catchAsync");

const router = express.Router();

router.use(requireAuth);

router.get(
  "/",
  catchAsync(async (req, res) => {
    const unreadOnly = String(req.query.unreadOnly || "").toLowerCase() === "true";
    const result = await Notification.listForUser(req.user.id, {
      unreadOnly,
      limit: req.query.limit,
    });
    res.json({
      success: true,
      data: result.notifications,
      unreadCount: result.unreadCount,
    });
  }),
);

router.patch(
  "/read-all",
  catchAsync(async (req, res) => {
    await Notification.markAllAsRead(req.user.id);
    res.json({ success: true, message: "All notifications marked as read" });
  }),
);

router.patch(
  "/:id/read",
  catchAsync(async (req, res, next) => {
    const updated = await Notification.markAsRead(req.params.id, req.user.id);
    if (!updated) {
      return next(new ApiError("Notification not found", 404));
    }
    res.json({ success: true, data: updated });
  }),
);

module.exports = router;
