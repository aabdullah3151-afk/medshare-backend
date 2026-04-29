const express = require("express");
const router = express.Router();
const adminController = require("../controllers/adminController");
const { verifyToken, authorizeRole } = require("../middleware/authMiddleware");

router.use(verifyToken, authorizeRole("admin"));

router.get("/pending", adminController.getPendingPharmacies);
router.put("/approve/:id", adminController.approvePharmacy);

router.post("/add-pharmacy", adminController.addPharmacy);
router.get("/pharmacies", adminController.getAllPharmacies);
router.get("/pharmacy/:id/details", adminController.getPharmacyDetails);

router.put("/pharmacy/:id", adminController.updatePharmacy);
router.put("/pharmacy/:id/password", adminController.updatePharmacyPassword);

router.delete("/pharmacy/:id", adminController.deletePharmacy);

router.get("/stats", adminController.getDashboardStats);
router.get("/reports", adminController.getDetailedReports);

module.exports = router;