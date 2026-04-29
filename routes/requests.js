const express = require("express");
const router = express.Router();

const Request = require("../models/Request");
const Donation = require("../models/Donation");
const Notification = require("../models/Notification");
const { verifyToken, authorizeRole } = require("../middleware/authMiddleware");

// ================= USER: REQUEST MEDICINE =================
router.post("/", verifyToken, async (req, res) => {
  try {
    const { donationId } = req.body;

    if (!donationId) {
      return res.status(400).json({ message: "donationId مطلوب" });
    }

    const donation = await Donation.findOne({
      _id: donationId,
      status: "accepted",
    });

    if (!donation) {
      return res.status(400).json({
        message: "الدواء مش متاح أو حد طلبه قبلك",
      });
    }

    const existing = await Request.findOne({
      donationId,
      status: "pending",
    });

    if (existing) {
      return res.status(400).json({
        message: "في حد طلب الدواء بالفعل",
      });
    }

    const request = await Request.create({
      userId: req.user.id,
      donationId: donation._id,
      pharmacyId: donation.pharmacyId,
      status: "pending",
    });

    donation.status = "requested";
    await donation.save();

    await Notification.create({
      recipient: donation.pharmacyId,
      message: `طلب جديد على ${donation.medicineName}`,
      type: "request",
    });

    const populatedRequest = await Request.findById(request._id)
      .populate("userId", "name email phone")
      .populate("pharmacyId", "name email phone address")
      .populate("donationId");

    res.status(201).json({
      message: "قيد الانتظار",
      request: populatedRequest,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ================= USER: MY REQUESTS =================
router.get("/my", verifyToken, async (req, res) => {
  try {
    const requests = await Request.find({ userId: req.user.id })
      .populate("donationId")
      .populate("pharmacyId", "name email phone address")
      .sort({ createdAt: -1 });

    res.json(requests);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ================= PHARMACY: GET REQUESTS =================
router.get("/", verifyToken, authorizeRole("pharmacy"), async (req, res) => {
  try {
    const requests = await Request.find({ pharmacyId: req.user.id })
      .populate("userId", "name email phone")
      .populate("donationId")
      .sort({ createdAt: -1 });

    res.json(requests);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ================= PHARMACY: ACCEPT =================
router.put("/accept/:id", verifyToken, authorizeRole("pharmacy"), async (req, res) => {
  try {
    const request = await Request.findOne({
      _id: req.params.id,
      pharmacyId: req.user.id,
    }).populate("donationId");

    if (!request) {
      return res.status(404).json({ message: "الطلب غير موجود" });
    }

    request.status = "accepted";
    await request.save();

    await Donation.findByIdAndUpdate(request.donationId._id, {
      status: "completed",
    });

    await Notification.create({
      recipient: request.userId,
      message: `تم قبول طلبك لدواء ${request.donationId.medicineName}`,
      type: "donation_status",
    });

    const updatedRequest = await Request.findById(request._id)
      .populate("userId", "name email phone")
      .populate("donationId");

    res.json({
      message: "تم القبول",
      request: updatedRequest,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ================= PHARMACY: REJECT =================
router.put("/reject/:id", verifyToken, authorizeRole("pharmacy"), async (req, res) => {
  try {
    const request = await Request.findOne({
      _id: req.params.id,
      pharmacyId: req.user.id,
    }).populate("donationId");

    if (!request) {
      return res.status(404).json({ message: "الطلب غير موجود" });
    }

    request.status = "rejected";
    await request.save();

    await Donation.findByIdAndUpdate(request.donationId._id, {
      status: "accepted",
    });

    await Notification.create({
      recipient: request.userId,
      message: `تم رفض طلبك لدواء ${request.donationId.medicineName}`,
      type: "donation_status",
    });

    const updatedRequest = await Request.findById(request._id)
      .populate("userId", "name email phone")
      .populate("donationId");

    res.json({
      message: "تم الرفض",
      request: updatedRequest,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;