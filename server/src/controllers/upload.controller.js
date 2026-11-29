import XLSX from "xlsx";
import fs from "fs";
import ExcelUpload from "../models/upload.model.js";
import moment from "moment";


const getColumnType = (values) => {
  const numericCount = values.filter((v) => typeof v === "number").length;
  const total = values.length;
  return numericCount / total > 0.6 ? "numeric" : "categorical";
};



const uploadExcel = async (req, res) => {
  let filePath;

  try {

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload an Excel file.",
      });
    }

    filePath = req.file.path;


    const workbook = XLSX.readFile(filePath);

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No worksheet found in Excel file.",
      });
    }

    
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    if (!sheet) {
      return res.status(400).json({
        success: false,
        message: "Unable to read worksheet.",
      });
    }

  
    const jsonData = XLSX.utils.sheet_to_json(sheet, {
      defval: null,
    });


    if (!jsonData || jsonData.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Excel file is empty or contains no readable data.",
      });
    }

 
    const columns = Object.keys(jsonData[0]);

    if (columns.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No columns found in Excel file.",
      });
    }

    const totalRows = jsonData.length;
    const columnAnalysis = {};


    columns.forEach((col) => {
      const values = jsonData
        .map((row) => row[col])
        .filter((value) => value !== null && value !== undefined && value !== "");

      const nullCount = totalRows - values.length;

      const uniqueValues = [...new Set(values)];

      const type = getColumnType(values);

      columnAnalysis[col] = {
        type,
        nullCount,
        uniqueCount: uniqueValues.length,
        sampleValues: values.slice(0, 5),
      };
    });


    const dataPreview = jsonData.slice(0, 10);


    const totalCells = totalRows * columns.length;

    const nullCells = Object.values(columnAnalysis).reduce(
      (sum, col) => sum + col.nullCount,
      0
    );

    const dataQualityScore =
      totalCells > 0
        ? ((totalCells - nullCells) / totalCells) * 100
        : 0;

    // 10. Save data in MongoDB
    const uploadDoc = new ExcelUpload({
      filename: req.file.originalname,
      uploadedBy: req.user?._id || null,
      totalRows,
      totalColumns: columns.length,
      columns,
      dataPreview,
      columnAnalysis,
      dataQualityScore: Number(dataQualityScore.toFixed(2)),
    });

    await uploadDoc.save();

    return res.status(200).json({
      success: true,
      message: "File uploaded and parsed successfully.",
      metadata: {
        totalRows,
        totalColumns: columns.length,
        columns,
        columnAnalysis,
        dataQualityScore: Number(dataQualityScore.toFixed(2)),
      },
      dataPreview,
    });

  } catch (err) {
    console.error("Error parsing file:", err);

    return res.status(500).json({
      success: false,
      message: "Parsing failed",
      error: process.env.NODE_ENV === "development"
        ? err.message
        : undefined,
    });

  } finally {
    if (filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (cleanupError) {
        console.error("File cleanup failed:", cleanupError);
      }
    }
  }
};



const getFileStats = async (req, res) => {
  const userId = req.user._id;
  const todayStart = moment().startOf("day").toDate();
  const weekStart = moment().startOf("isoWeek").toDate();

  const totalFiles = await ExcelUpload.countDocuments({ uploadedBy: userId });
  const todayFiles = await ExcelUpload.countDocuments({
    uploadedBy: userId,
    createdAt: { $gte: todayStart },
  });
  const thisWeekFiles = await ExcelUpload.countDocuments({
    uploadedBy: userId,
    createdAt: { $gte: weekStart },
  });

  const recentFilesCounts = await ExcelUpload.find({ uploadedBy: userId })
    .sort({ createdAt: -1 })
    .limit(5)
    .countDocuments();

  const largeFileCount = await ExcelUpload.find({ uploadedBy: userId })
    .sort({ fileSize: -1 })
    .limit(5)
    .countDocuments();

  const largestFiles = await ExcelUpload.find({ uploadedBy: userId })
    .sort({ fileSize: -1 })
    .limit(5);

  res.json({
    totalFiles,
    recentFilesCounts,
    largeFileCount,
    todayFiles,
    thisWeekFiles,
    largestFiles,
  });
};


const getRecentActivity = async (req, res) => {
  const userId = req.user._id;

  const recentFiles = await ExcelUpload.find({ uploadedBy: userId })
    .sort({ createdAt: -1 })
    .limit(5);
  const recent = await ExcelUpload.find({ uploadedBy: userId })
    .sort({ createdAt: -1 })
    .limit(10);

  res.json({ recent, recentFiles });
};

const getUploadHistory = async (req, res) => {
  try {
    const userId = req.user._id;
    const files = await ExcelUpload.find({ uploadedBy: userId })
      .sort({ createdAt: -1 });

    res.json({ success: true, files });
  } catch (err) {
    console.error("Error fetching upload history:", err);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};




const getUploadsPerDay = async (req, res) => {
  const sevenDaysAgo = moment().subtract(6, 'days').startOf('day');

  const uploads = await ExcelUpload.aggregate([
    {
      $match: {
        createdAt: { $gte: sevenDaysAgo.toDate() },
        ...(req.user && { uploadedBy: req.user._id }) // user-specific
      },
    },
    {
      $group: {
        _id: {
          $dateToString: { format: "%Y-%m-%d", date: "$createdAt" }
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  res.json(uploads);
};




export { uploadExcel, getFileStats, getRecentActivity, getUploadHistory,getUploadsPerDay };
