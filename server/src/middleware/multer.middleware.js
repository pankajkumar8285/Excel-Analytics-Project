import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";

const UPLOAD_DIR = path.resolve("uploads/temp");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const createUploader = ({ allowed, maxSize }) =>
  multer({
    storage,
    limits: { fileSize: maxSize, files: 1, fields: 10 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!allowed.includes(ext)) {
        return cb(new multer.MulterError("LIMIT_UNEXPECTED_FILE", file.fieldname));
      }
      cb(null, true);
    },
  });

const upload = createUploader({
  allowed: [".xlsx", ".xls", ".csv"],
  maxSize: 5 * 1024 * 1024,
});

const uploadFile = createUploader({
  allowed: [".jpg", ".jpeg", ".png", ".webp", ".pdf"],
  maxSize: 2 * 1024 * 1024,
});

const handleUploadError = (err, req, res, next) => {
  if (!(err instanceof multer.MulterError)) return next(err);

  const messages = {
    LIMIT_FILE_SIZE: "File is too large.",
    LIMIT_FILE_COUNT: "Only one file is allowed.",
    LIMIT_UNEXPECTED_FILE: "This file type is not allowed.",
  };

  res.status(400).json({
    success: false,
    message: messages[err.code] || "Upload failed.",
  });
};

export default upload;
export { uploadFile, createUploader, handleUploadError };