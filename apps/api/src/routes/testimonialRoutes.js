const router = require("express").Router();
const { body, param, query } = require("express-validator");
const handler = require("../controllers/testimonialController");
const { requireAuth } = require("../middleware/auth.middleware");
const { requireAdminPermission } = require("../middleware/adminPermission.middleware");
const { adminSensitiveLimiter } = require("../middleware/rateLimit.middleware");
const validate = require("../middleware/validate");

const testimonialInput = [
  body("quote").isString().withMessage("Quote must be a string").bail()
    .trim().isLength({ min: 20, max: 400 }).withMessage("Quote must be between 20 and 400 characters"),
  body("consent").equals("true").withMessage("Consent must be true"),
];
const adminAccess = [requireAuth, requireAdminPermission("testimonials:manage")];

router.get("/", handler.listApproved);
router.post("/", requireAuth, adminSensitiveLimiter, validate(testimonialInput), handler.create);
router.get("/me", requireAuth, handler.getMine);
router.get("/eligibility", requireAuth, handler.getEligibility);
router.put("/me", requireAuth, adminSensitiveLimiter, validate(testimonialInput), handler.updateMine);
router.delete("/me", requireAuth, adminSensitiveLimiter, handler.withdraw);

router.get(
  "/admin",
  ...adminAccess,
  validate([query("status").optional().isIn(["pending", "approved", "rejected"])]),
  handler.listAdmin,
);
router.patch(
  "/admin/:id",
  ...adminAccess,
  adminSensitiveLimiter,
  validate([
    param("id").isUUID().withMessage("Valid testimonial id is required"),
    body("status").isIn(["approved", "rejected"]).withMessage("Status must be approved or rejected"),
  ]),
  handler.review,
);
router.delete(
  "/admin/:id",
  ...adminAccess,
  adminSensitiveLimiter,
  validate([param("id").isUUID().withMessage("Valid testimonial id is required")]),
  handler.remove,
);

module.exports = router;
