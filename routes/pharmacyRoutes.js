const express = require("express");
const router = express.Router();
const pharmacyController = require("../controllers/pharmacyController");

const { verifyToken, authorizeRole } = require("../middleware/authMiddleware");

// ================= USER: GET APPROVED PHARMACIES =================
router.get("/approved", verifyToken, pharmacyController.getApprovedPharmacies);

// ================= ADMIN PHARMACY MANAGEMENT =================

// الأدمن ينشئ صيدلية جديدة
router.post(
  "/create",
  verifyToken,
  authorizeRole("admin"),
  pharmacyController.createPharmacy
);

// الأدمن يجيب كل الصيدليات
router.get(
  "/",
  verifyToken,
  authorizeRole("admin"),
  pharmacyController.getAllPharmacies
);

// الأدمن يحذف صيدلية
router.delete(
  "/:id",
  verifyToken,
  authorizeRole("admin"),
  pharmacyController.deletePharmacy
);

module.exports = router;