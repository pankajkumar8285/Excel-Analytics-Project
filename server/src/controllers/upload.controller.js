import XLSX from "xlsx";
import fs from "fs/promises";
import path from "path";
import mongoose from "mongoose";
import moment from "moment";
import ExcelUpload from "../models/upload.model.js";

const MAX_ROWS = 50000;
const MAX_COLUMNS = 200;
const BLOCKED_KEYS = ["__proto__", "constructor", "prototype"];
const LIST_FIELDS = "filename fileSize totalRows totalColumns dataQualityScore createdAt";

const getUserId = (req) => {
  const id = req.user?._id;
  if (!id || !mongoose.Types.ObjectId.isValid(String(id))) return null;
  return new mongoose.Types.ObjectId(String(id));
};

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const getColumnType = (values) => {
  if (values.length === 0) return "categorical";
  const numericCount = values.filter((v) => typeof v === "number").length;
  return numericCount / values.length > 0.6 ? "numeric" : "categorical";
};

const looksLikeSpreadsheet = (buffer, ext) => {
  if (ext === ".csv") return true;
  const signature = buffer.subarray(0, 4).toString("hex");
  if (ext === ".xlsx") return signature === "504b0304";
  if (ext === ".xls") return signature === "d0cf11e0";
  return false;
};

// mongo doesn't like "$" or "." in keys, and __proto__ & co. can pollute objects
const cleanHeader = (header, index) => {
  let name = String(header ?? "")
    .trim()
    .replace(/^\$+/, "")
    .replace(/\./g, "_")
    .slice(0, 100);

  if (!name || BLOCKED_KEYS.includes(name)) name = `column_${index + 1}`;
  return name;
};

const buildHeaders = (headerRow) => {
  const seen = new Map();

  return headerRow.map((header, i) => {
    const name = cleanHeader(header, i);
    const count = seen.get(name) || 0;
    seen.set(name, count + 1);
    return count === 0 ? name : `${name}_${count + 1}`;
  });
};

const safeFilename = (name) =>
  path.basename(name).replace(/[^\w.\- ]/g, "_").slice(0, 150);

const uploadExcel = async (req, res) => {
  const filePath = req.file?.path;

  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ success: false, message: "Not authorized." });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: "Please upload an Excel file." });
    }

    const ext = path.extname(req.file.originalname).toLowerCase();
    const buffer = await fs.readFile(filePath);

    if (!looksLikeSpreadsheet(buffer, ext)) {
      return res.status(400).json({ success: false, message: "File is not a valid spreadsheet." });
    }

    const workbook = XLSX.read(buffer, {
      type: "buffer",
      sheetRows: MAX_ROWS + 1,
      cellFormula: false,
      cellHTML: false,
      cellStyles: false,
      bookVBA: false,
    });

    const sheetName = workbook.SheetNames?.[0];
    const sheet = sheetName && workbook.Sheets[sheetName];

    if (!sheet) {
      return res.status(400).json({ success: false, message: "No worksheet found in Excel file." });
    }

    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null, blankrows: false });
    const [headerRow, ...body] = rows;

    if (!headerRow || headerRow.every((h) => h === null || h === "")) {
      return res.status(400).json({ success: false, message: "No columns found in Excel file." });
    }

    if (headerRow.length > MAX_COLUMNS) {
      return res.status(400).json({
        success: false,
        message: `Too many columns. Max allowed is ${MAX_COLUMNS}.`,
      });
    }

    if (body.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Excel file is empty or contains no readable data.",
      });
    }

    const columns = buildHeaders(headerRow);

    const jsonData = body.slice(0, MAX_ROWS).map((row) => {
      const obj = {};
      columns.forEach((col, i) => {
        obj[col] = row[i] ?? null;
      });
      return obj;
    });

    const totalRows = jsonData.length;
    const columnAnalysis = {};

    columns.forEach((col) => {
      const values = jsonData
        .map((row) => row[col])
        .filter((v) => v !== null && v !== undefined && v !== "");

      columnAnalysis[col] = {
        type: getColumnType(values),
        nullCount: totalRows - values.length,
        uniqueCount: new Set(values).size,
        sampleValues: values.slice(0, 5),
      };
    });

    const totalCells = totalRows * columns.length;
    const nullCells = Object.values(columnAnalysis).reduce((sum, c) => sum + c.nullCount, 0);
    const dataQualityScore = totalCells > 0
      ? Number((((totalCells - nullCells) / totalCells) * 100).toFixed(2))
      : 0;

    const dataPreview = jsonData.slice(0, 10);

    await ExcelUpload.create({
      filename: safeFilename(req.file.originalname),
      fileSize: req.file.size,
      uploadedBy: userId,
      totalRows,
      totalColumns: columns.length,
      columns,
      dataPreview,
      columnAnalysis,
      dataQualityScore,
    });

    return res.status(200).json({
      success: true,
      message: "File uploaded and parsed successfully.",
      metadata: {
        totalRows,
        totalColumns: columns.length,
        truncated: body.length > MAX_ROWS,
        columns,
        columnAnalysis,
        dataQualityScore,
      },
      dataPreview,
    });
  } catch (err) {
    console.error("Error parsing file:", err);

    return res.status(500).json({
      success: false,
      message: "Parsing failed",
      error: process.env.NODE_ENV === "development" ? err.message : undefined,
    });
  } finally {
    if (filePath) {
      await fs.unlink(filePath).catch((e) => console.error("File cleanup failed:", e));
    }
  }
};

const getFileStats = handle(async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Not authorized." });

  const todayStart = moment().startOf("day").toDate();
  const weekStart = moment().startOf("isoWeek").toDate();

  const [totalFiles, todayFiles, thisWeekFiles, largestFiles] = await Promise.all([
    ExcelUpload.countDocuments({ uploadedBy: userId }),
    ExcelUpload.countDocuments({ uploadedBy: userId, createdAt: { $gte: todayStart } }),
    ExcelUpload.countDocuments({ uploadedBy: userId, createdAt: { $gte: weekStart } }),
    ExcelUpload.find({ uploadedBy: userId })
      .sort({ fileSize: -1 })
      .limit(5)
      .select(LIST_FIELDS)
      .lean(),
  ]);

  res.json({
    totalFiles,
    recentFilesCounts: Math.min(totalFiles, 5),
    largeFileCount: largestFiles.length,
    todayFiles,
    thisWeekFiles,
    largestFiles,
  });
});

const getRecentActivity = handle(async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Not authorized." });

  const recent = await ExcelUpload.find({ uploadedBy: userId })
    .sort({ createdAt: -1 })
    .limit(10)
    .select(LIST_FIELDS)
    .lean();

  res.json({ recent, recentFiles: recent.slice(0, 5) });
});

const getUploadHistory = handle(async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Not authorized." });

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);

  const [files, total] = await Promise.all([
    ExcelUpload.find({ uploadedBy: userId })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select("-dataPreview")
      .lean(),
    ExcelUpload.countDocuments({ uploadedBy: userId }),
  ]);

  res.json({ success: true, files, page, totalPages: Math.ceil(total / limit) });
});

const getUploadsPerDay = handle(async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Not authorized." });

  const sevenDaysAgo = moment().subtract(6, "days").startOf("day").toDate();

  const uploads = await ExcelUpload.aggregate([
    { $match: { uploadedBy: userId, createdAt: { $gte: sevenDaysAgo } } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  res.json(uploads);
});


const downloadExcel = handle(async (req, res) => {
  const userId = getUserId(req);

  if (!userId) {
    return res.status(401).json({
      success: false,
      message: "Not authorized.",
    });
  }

  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid file ID.",
    });
  }

  const file = await ExcelUpload.findOne({
    _id: id,
    uploadedBy: userId,
  }).lean();

  if (!file) {
    return res.status(404).json({
      success: false,
      message: "File not found.",
    });
  }


  const data = file.dataPreview || [];

  if (!data.length) {
    return res.status(404).json({
      success: false,
      message: "No Excel data available for download.",
    });
  }


  const workbook = XLSX.utils.book_new();

  const worksheet = XLSX.utils.json_to_sheet(data, {
    header: file.columns || [],
  });

  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    "Excel Data"
  );


  const buffer = XLSX.write(workbook, {
    type: "buffer",
    bookType: "xlsx",
  });

  const filename = safeFilename(
    path.parse(file.filename || "Excel-Analytics").name
  ) + ".xlsx";

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );

  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${filename}"`
  );

  res.setHeader("Content-Length", buffer.length);

  return res.send(buffer);
});

export { uploadExcel, getFileStats, getRecentActivity, getUploadHistory, getUploadsPerDay, downloadExcel };