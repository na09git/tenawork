// ACTION: CREATE
// FILE: src/middleware/validate.js
const { validationResult } = require('express-validator');

const validate = (rules) => {
  return [
    ...rules,
    (req, res, next) => {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        const list = errors.array();
        const errorMessages = list.map((err) => err.msg);
        return res.status(400).json({
          success: false,
          error: errorMessages,
          errors: list.map((err) => ({ field: err.path, message: err.msg })),
        });
      }
      next();
    },
  ];
};

module.exports = validate;
