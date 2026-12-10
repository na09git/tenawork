// Unhandled promise rejections and uncaught exceptions are critical errors that can leave your application in an inconsistent state. It's important to handle them properly to avoid unexpected behavior.

process.on("uncaughtException", (err) => {
  console.error("UNCAUGHT EXCEPTION! 💥 Shutting down...");
  console.error(err.name, err.message);
  console.error(err.stack);
  process.exit(1); // Exit immediately because the app is in an unclean state
});

const dotenv = require("dotenv");
dotenv.config();

const app = require("./app");

const PORT = process.env.PORT || 3000;
const ENV = process.env.NODE_ENV || "development";

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT} in ${ENV} mode`);
});

process.on("unhandledRejection", (err) => {
  console.error("UNHANDLED REJECTION! 💥 Shutting down...");
  console.error(err.name, err.message);

  // Finish pending requests before shutting down
  server.close(() => {
    process.exit(1);
  });
});
