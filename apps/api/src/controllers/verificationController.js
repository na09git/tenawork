const Verification = require("../repositories/verification.repository");
const ApiError = require("../utils/apiError");
const catchAsync = require("../utils/catchAsync");
const {
  toPublicVerificationUrl,
  cleanupUploadedFiles,
} = require("../middleware/uploadVerification");

const getMyVerificationStatus = catchAsync(async (req, res, next) => {
  const record = await Verification.getMyVerification(req.user.id, req.user.role);
  if (!record) {
    return next(new ApiError("User not found", 404));
  }

  res.json({
    success: true,
    data: record,
  });
});

const submitVerification = catchAsync(async (req, res, next) => {
  const role = req.user?.role;
  const files = req.files || {};
  const licenseFile = Array.isArray(files.license_document)
    ? files.license_document[0]
    : null;
  const degreeFile = Array.isArray(files.degree_document)
    ? files.degree_document[0]
    : null;

  try {
    if (!["EMPLOYEE", "EMPLOYER"].includes(role)) {
      throw new ApiError(
        "Only EMPLOYEE and EMPLOYER accounts can submit verification documents",
        403,
      );
    }

    const existing = await Verification.getMyVerification(req.user.id, role);
    const licenseDocumentUrl = toPublicVerificationUrl(licenseFile);
    const degreeDocumentUrl = toPublicVerificationUrl(degreeFile);

    if (role === "EMPLOYEE") {
      const licenseNumber = String(req.body?.license_number || "").trim();
      const rawExpiry = String(req.body?.license_expiry_date || "").trim();

      if (!licenseNumber) {
        throw new ApiError("License number is required", 400);
      }
      if (licenseNumber.length > 100) {
        throw new ApiError("License number must be 100 characters or fewer", 400);
      }
      if (!rawExpiry || !/^\d{4}-\d{2}-\d{2}$/.test(rawExpiry)) {
        throw new ApiError(
          "Valid license expiry date (YYYY-MM-DD) is required",
          400,
        );
      }
      const parsedDate = new Date(`${rawExpiry}T00:00:00Z`);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new ApiError("Valid license expiry date is required", 400);
      }

      if (!licenseDocumentUrl && !existing?.license_document_url) {
        throw new ApiError(
          "Please upload your license document (PDF, JPG, PNG, or WebP)",
          400,
        );
      }

      await Verification.submitEmployeeVerification(req.user.id, {
        licenseNumber,
        licenseExpiryDate: rawExpiry,
        licenseDocumentUrl,
        degreeDocumentUrl,
      });
    } else {
      const facilityLicenseNumber = String(
        req.body?.facility_license_number || "",
      ).trim();
      const tinNumber = String(req.body?.tin_number || "").trim();

      if (!facilityLicenseNumber) {
        throw new ApiError("Facility license number is required", 400);
      }
      if (facilityLicenseNumber.length > 100) {
        throw new ApiError(
          "Facility license number must be 100 characters or fewer",
          400,
        );
      }
      if (!tinNumber) {
        throw new ApiError("TIN number is required", 400);
      }
      if (tinNumber.length > 50) {
        throw new ApiError("TIN number must be 50 characters or fewer", 400);
      }

      if (!licenseDocumentUrl && !existing?.license_document_url) {
        throw new ApiError(
          "Please upload your facility operating license document (PDF, JPG, PNG, or WebP)",
          400,
        );
      }

      await Verification.submitEmployerVerification(req.user.id, {
        facilityLicenseNumber,
        tinNumber,
        licenseDocumentUrl,
      });
    }

    const updated = await Verification.getMyVerification(req.user.id, role);
    res.status(200).json({
      success: true,
      message: "Verification documents submitted and pending review",
      data: updated,
    });
  } catch (err) {
    cleanupUploadedFiles(files);
    return next(err);
  }
});

module.exports = {
  getMyVerificationStatus,
  submitVerification,
};
