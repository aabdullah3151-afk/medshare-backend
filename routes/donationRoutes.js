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
// Important: use memoryStorage on Render so uploaded images are not saved
// to Render's temporary filesystem. createDonation uploads the buffer to Cloudinary.
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "application/octet-stream",
  ];

  const ext = path.extname(file.originalname || "").toLowerCase();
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
  limits: { fileSize: 10 * 1024 * 1024 },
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
