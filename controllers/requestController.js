const Request = require("../models/Request");
const Donation = require("../models/Donation");
const Notification = require("../models/Notification");

// ================= CREATE REQUEST =================
exports.createRequest = async (req, res) => {
  try {
    const { donationId } = req.body;

    if (!donationId) {
      return res.status(400).json({
        message: "يجب تحديد العلاج المطلوب",
      });
    }

    const donation = await Donation.findById(donationId);

    if (!donation) {
      return res.status(404).json({
        message: "العلاج غير موجود",
      });
    }

    if (donation.status !== "accepted") {
      return res.status(400).json({
        message: "هذا العلاج غير متاح للطلب حالياً",
      });
    }

    const existingRequest = await Request.findOne({
      userId: req.user.id,
      donationId,
      status: "pending",
    });

    if (existingRequest) {
      return res.status(400).json({
        message: "أنت بالفعل طلبت هذا العلاج",
      });
    }

    const request = await Request.create({
      userId: req.user.id,
      donationId,
      pharmacyId: donation.pharmacyId,
      status: "pending",
    });

    try {
      await Notification.create({
        recipient: donation.pharmacyId,
        title: "طلب علاج جديد",
        message: `يوجد طلب جديد على العلاج: ${donation.medicineName}`,
        type: "request",
        isRead: false,
      });
    } catch (err) {
      console.log("Notification error:", err.message);
    }

    const populatedRequest = await Request.findById(request._id)
      .populate("userId", "name email phone")
      .populate("donationId")
      .populate("pharmacyId", "name email phone address");

    return res.status(201).json({
      message: "تم إرسال طلب العلاج بنجاح",
      request: populatedRequest,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
};

// ================= GET MY REQUESTS =================
exports.getMyRequests = async (req, res) => {
  try {
    const requests = await Request.find({ userId: req.user.id })
      .populate("donationId")
      .populate("pharmacyId", "name email phone address")
      .sort({ createdAt: -1 });

    return res.status(200).json(requests);
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
};

// ================= GET PHARMACY REQUESTS =================
exports.getPharmacyRequests = async (req, res) => {
  try {
    const requests = await Request.find({ pharmacyId: req.user.id })
      .populate("userId", "name email phone")
      .populate("donationId")
      .populate("pharmacyId", "name email phone address")
      .sort({ createdAt: -1 });

    return res.status(200).json(requests);
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
};

// ================= ACCEPT REQUEST =================
exports.acceptRequest = async (req, res) => {
  try {
    const request = await Request.findOne({
      _id: req.params.id,
      pharmacyId: req.user.id,
    }).populate("donationId");

    if (!request) {
      return res.status(404).json({
        message: "الطلب غير موجود أو غير تابع لهذه الصيدلية",
      });
    }

    request.status = "accepted";
    await request.save();

    await Donation.findByIdAndUpdate(request.donationId._id, {
      status: "completed",
    });

    await Request.updateMany(
      {
        donationId: request.donationId._id,
        _id: { $ne: request._id },
        status: "pending",
      },
      { status: "rejected" }
    );

    try {
      await Notification.create({
        recipient: request.userId,
        title: "تم قبول طلبك",
        message: `تم قبول طلبك للعلاج: ${request.donationId.medicineName}`,
        type: "request_status",
        isRead: false,
      });
    } catch (err) {
      console.log("Notification error:", err.message);
    }

    return res.status(200).json({
      message: "تم قبول الطلب",
      request,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
};

// ================= REJECT REQUEST =================
exports.rejectRequest = async (req, res) => {
  try {
    const request = await Request.findOne({
      _id: req.params.id,
      pharmacyId: req.user.id,
    }).populate("donationId");

    if (!request) {
      return res.status(404).json({
        message: "الطلب غير موجود أو غير تابع لهذه الصيدلية",
      });
    }

    request.status = "rejected";
    await request.save();

    try {
      await Notification.create({
        recipient: request.userId,
        title: "تم رفض طلبك",
        message: `تم رفض طلبك للعلاج: ${request.donationId.medicineName}`,
        type: "request_status",
        isRead: false,
      });
    } catch (err) {
      console.log("Notification error:", err.message);
    }

    return res.status(200).json({
      message: "تم رفض الطلب",
      request,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
};