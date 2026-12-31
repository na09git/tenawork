const { body } = require("express-validator");
const validate = require("../middleware/validate");

const registerValidation = validate([
    body("full_name")
        .trim()
        .notEmpty()
        .withMessage("Full name is required"),
    body("email")
        .trim()
        .isEmail()
        .withMessage("Valid email is required")
        .normalizeEmail(),
    body("password")
        .isLength({ min: 8 })
        .withMessage("Password must be at least 8 characters"),
    body("role")
        .isIn(["EMPLOYEE", "EMPLOYER"])
        .withMessage("Role must be EMPLOYEE or EMPLOYER"),
]);

const loginValidation = validate([
    body("email")
        .trim()
        .isEmail()
        .withMessage("Valid email is required")
        .normalizeEmail(),
    body("password")
        .notEmpty()
        .withMessage("Password is required"),
]);

const refreshValidation = validate([
    body("refreshToken")
        .notEmpty()
        .withMessage("Refresh token is required"),
]);

const updateMeValidation = validate([
    body("full_name")
        .trim()
        .notEmpty()
        .withMessage("Full name is required"),
    body("email")
        .trim()
        .isEmail()
        .withMessage("Valid email is required")
        .normalizeEmail(),
]);
const changePasswordValidation = validate([
    body("currentPassword")
        .notEmpty()
        .withMessage("Current password is required"),
    body("newPassword")
        .isLength({ min: 8 })
        .withMessage("New password must be at least 8 characters"),
]);
const resetPasswordValidation = validate([
    body("password")
        .isLength({ min: 8 })
        .withMessage("Password must be at least 8 characters"),
    body("passwordConfirm")
        .notEmpty()
        .withMessage("Confirm password is required")
        .custom((value, { req }) => {
            if (value !== req.body.password) {
                throw new Error("Passwords do not match");
            }
            return true;
        }),
]);

const forgotPasswordValidation = validate([
    body("email")
        .trim()
        .isEmail()
        .withMessage("Valid email is required")
        .normalizeEmail(),
]);

const verifyEmailValidation = validate([
    body("code")
        .isString()
        .withMessage("A verification code is required")
        .isLength({ min: 1, max: 128 })
        .withMessage("A valid verification code is required"),
]);

module.exports = {
    registerValidation,
    loginValidation,
    refreshValidation,
    updateMeValidation,
    changePasswordValidation,
    resetPasswordValidation,
    forgotPasswordValidation,
    verifyEmailValidation,
};
