

/**
 * POST /api/uploads
 * Generic signed-in file upload.
 * Validates type and size (via multer & magic-byte middleware).
 * Returns { fileUrl } without creating user-document database record.
 */
const uploadGenericFile = async (req, res, next) => {
  try {
    if (!req.file) {
      const error = new Error("No file uploaded or file rejected by validator.");
      error.statusCode = 400;
      throw error;
    }

    // Return accessible fileUrl or relative path
    const fileUrl = `/uploads/${req.user._id}/${req.file.filename}`;

    res.status(201).json({
      success: true,
      message: "File uploaded successfully.",
      data: {
        fileUrl,
        filename: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size,
        mimeType: req.file.mimetype
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  uploadGenericFile
};
