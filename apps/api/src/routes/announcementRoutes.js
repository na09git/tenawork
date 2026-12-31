const router = require("express").Router();
const handler = require("../controllers/announcementController");
const { requireAuth } = require("../middleware/auth.middleware");
const { requireAdminPermission } = require("../middleware/adminPermission.middleware");
const { adminSensitiveLimiter } = require("../middleware/rateLimit.middleware");

router.use(requireAuth);

router.get("/", handler.list);
router.post(
  "/",
  adminSensitiveLimiter,
  requireAdminPermission("announcements:manage"),
  handler.create,
);
router.put(
  "/:id(\\d+)",
  adminSensitiveLimiter,
  requireAdminPermission("announcements:manage"),
  handler.update,
);
router.delete(
  "/:id(\\d+)",
  adminSensitiveLimiter,
  requireAdminPermission("announcements:manage"),
  handler.remove,
);

module.exports = router;
