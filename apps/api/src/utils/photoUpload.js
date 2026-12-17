const { v2: cloudinary } = require("cloudinary");
const multer = require("multer");
const sharp = require("sharp");
const path = require("path");
const ApiError = require("./apiError");

// Resolve the API env file independently of the directory used to start Node.
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const cloudinaryConfig = {
  cloud_name: String(process.env.CLOUDINARY_CLOUD_NAME || "").trim(),
  api_key: String(process.env.CLOUDINARY_API_KEY || "").trim(),
  api_secret: String(process.env.CLOUDINARY_API_SECRET || "").trim(),
};

cloudinary.config(cloudinaryConfig);
console.log("Cloudinary Configuration Check:", {
  cloud_name: cloudinaryConfig.cloud_name,
  api_key_exists: Boolean(cloudinaryConfig.api_key),
  api_secret_exists: Boolean(cloudinaryConfig.api_secret),
  api_secret_length: cloudinaryConfig.api_secret.length,
});

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_FORMATS = ["jpeg", "png", "webp"];

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) return cb(null, true);
    cb(new ApiError("Only JPEG, PNG or WebP images are allowed", 400));
  },
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 5 },
});

const singlePhoto = upload.single("photo");

const uploadUserPhoto = (req, res, next) => {
  singlePhoto(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const message =
        err.code === "LIMIT_FILE_SIZE"
          ? "Image must be 2 MB or smaller"
          : "Invalid upload";
      return next(new ApiError(message, 400));
    }
    next(err);
  });
};

// Validates and resizes only. The upload happens in updateMe,
// after the other fields have been checked.
const resizeUserPhoto = async (req, res, next) => {
  if (!req.file) return next();

  try {
    const image = sharp(req.file.buffer, { limitInputPixels: 25_000_000 });
    const { format } = await image.metadata();
    if (!ALLOWED_FORMATS.includes(format)) {
      return next(
        new ApiError("Only JPEG, PNG or WebP images are allowed", 400),
      );
    }

    req.file.buffer = await image
      .rotate()
      .resize(500, 500)
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 90 })
      .toBuffer();

    next();
  } catch (err) {
    next(new ApiError("Could not process image", 400));
  }
};

const uploadToCloudinary = (buffer, options) =>
  new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(options, (err, result) =>
        err ? reject(err) : resolve(result),
      )
      .end(buffer);
  });

// Uploads the processed image and returns its URL
const saveUserPhoto = async (buffer, userId) => {
  if (
    !cloudinaryConfig.cloud_name ||
    !cloudinaryConfig.api_key ||
    !cloudinaryConfig.api_secret
  ) {
    throw new ApiError("Profile photo storage is not configured", 503);
  }

  // The Cloudinary SDK creates a fresh Unix timestamp and signs these same
  // normalized upload parameters before it sends the request.
  const result = await uploadToCloudinary(buffer, {
    folder: "users",
    public_id: `user-${userId}`,
    overwrite: true,
    invalidate: true,
  });
  return result.secure_url;
};

module.exports = { uploadUserPhoto, resizeUserPhoto, saveUserPhoto };
