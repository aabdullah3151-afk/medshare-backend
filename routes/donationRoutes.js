const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");

const {
  createDonation,
  getMyDonations,
  getAcceptedDonations,
  getPharmacyDonations,
  acceptDonation,
  rejectDonation,
  scanMedicineImage,
  updateDonationByPharmacy,
} = require("../controllers/donationController");

const { verifyToken, authorizeRole } = require("../middleware/authMiddleware");

// ================= MULTER SETUP =================
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    const uniqueName =
      Date.now() +
      "-" +
      Math.round(Math.random() * 1e9) +
      path.extname(file.originalname);

    cb(null, uniqueName);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "application/octet-stream",
  ];

  const ext = path.extname(file.originalname).toLowerCase();
  const allowedExt = [".jpg", ".jpeg", ".png", ".webp"];

  if (allowedMimeTypes.includes(file.mimetype) || allowedExt.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error("مسموح فقط برفع صور الدواء"));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

// ================= AI SCAN =================
router.post("/scan", verifyToken, upload.single("image"), scanMedicineImage);

// ================= CREATE DONATION =================
router.post("/", verifyToken, upload.single("image"), createDonation);

// ================= USER DONATIONS =================
router.get("/my", verifyToken, getMyDonations);

// ================= PHARMACY DONATIONS =================
router.get(
  "/pharmacy",
  verifyToken,
  authorizeRole("pharmacy"),
  getPharmacyDonations
);

// ================= PHARMACY UPDATE DONATION DATA =================
// الصيدلية تقدر تعدل بيانات التبرع اللي تابع لها فقط
router.put(
  "/pharmacy/:id",
  verifyToken,
  authorizeRole("pharmacy"),
  updateDonationByPharmacy
);

// ================= ACCEPT / REJECT =================
router.put(
  "/accept/:id",
  verifyToken,
  authorizeRole("pharmacy"),
  acceptDonation
);

router.put(
  "/reject/:id",
  verifyToken,
  authorizeRole("pharmacy"),
  rejectDonation
);

// ================= ACCEPTED DONATIONS =================
router.get("/", getAcceptedDonations);

module.exports = router;