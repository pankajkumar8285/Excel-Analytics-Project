import express from "express";
import upload from '../middleware/multer.middleware.js';
import { downloadExcel, getFileStats, getRecentActivity, getUploadHistory, getUploadsPerDay, uploadExcel } from "../controllers/upload.controller.js";
import { verifyUser } from "../middleware/auth.middleware.js";


const router = express.Router();


router.route('/upload').post(verifyUser,upload.single("file"), uploadExcel)
router.route('/data').get(verifyUser,getFileStats)
router.route('/recent').get(verifyUser,getRecentActivity)
router.route('/history').get(verifyUser,getUploadHistory)
router.route('/getuploads').get(verifyUser,getUploadsPerDay)
router.route('/download/:id').get(verifyUser,downloadExcel)

export default router;
