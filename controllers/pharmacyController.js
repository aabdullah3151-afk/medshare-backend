const User = require("../models/User");
const Donation = require("../models/Donation");
const Notification = require("../models/Notification");
const bcrypt = require("bcryptjs");

// ================= GET APPROVED PHARMACIES =================
exports.getApprovedPharmacies = async (req, res) => {
  try {
    const pharmacies = await User.find({
      role: "pharmacy",
      isApproved: true,
    })
      .select("-password -verifyToken -resetPasswordToken -resetPasswordExpires")
      .sort({ createdAt: -1 });

    res.status(200).json(pharmacies);
  } catch (err) {
    res.status(500).json({
      message: "فشل في جلب الصيدليات",
      error: err.message,
    });
  }
};

// ================= ADMIN CREATE PHARMACY =================
exports.createPharmacy = async (req, res) => {
  try {
    const { name, email, password, phone, address } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "من فضلك أدخل اسم الصيدلية والإيميل وكلمة المرور",
      });
    }

    const existing = await User.findOne({ email });

    if (existing) {
      return res.status(400).json({
        message: "هذا البريد الإلكتروني مستخدم بالفعل",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const pharmacy = await User.create({
      name,
      email,
      password: hashedPassword,
      phone: phone || "",
      address: address || "",
      role: "pharmacy",
      isApproved: true,
      isVerified: true,
    });

    res.status(201).json({
      message: "تم إنشاء الصيدلية بنجاح",
      pharmacy,
    });
  } catch (err) {
    res.status(500).json({
      message: "فشل إنشاء الصيدلية",
      error: err.message,
    });
  }
};

// ================= ADMIN GET ALL PHARMACIES =================
exports.getAllPharmacies = async (req, res) => {
  try {
    const pharmacies = await User.find({ role: "pharmacy" })
      .select("-password -verifyToken -resetPasswordToken -resetPasswordExpires")
      .sort({ createdAt: -1 });

    res.status(200).json(pharmacies);
  } catch (err) {
    res.status(500).json({
      message: "فشل في جلب الصيدليات",
      error: err.message,
    });
  }
};

// ================= ADMIN DELETE PHARMACY =================
exports.deletePharmacy = async (req, res) => {
  try {
    const pharmacy = await User.findOneAndDelete({
      _id: req.params.id,
      role: "pharmacy",
    });

    if (!pharmacy) {
      return res.status(404).json({
        message: "الصيدلية غير موجودة",
      });
    }

    await Donation.deleteMany({ pharmacyId: req.params.id });

    res.status(200).json({
      message: "تم حذف الصيدلية وكل التبرعات المرتبطة بها",
    });
  } catch (err) {
    res.status(500).json({
      message: "فشل حذف الصيدلية",
      error: err.message,
    });
  }
};

// ================= PHARMACY DASHBOARD DONATIONS =================
exports.getAvailableDonations = async (req, res) => {
  try {
    const donations = await Donation.find({
      pharmacyId: req.user.id,
    })
      .populate("donorId", "name email phone address")
      .populate("pharmacyId", "name email phone address")
      .sort({ createdAt: -1 });

    res.status(200).json(donations);
  } catch (err) {
    res.status(500).json({
      message: "فشل في جلب تبرعات الصيدلية",
      error: err.message,
    });
  }
};

// ================= ACCEPT DONATION =================
exports.acceptDonation = async (req, res) => {
  try {
    const donation = await Donation.findOneAndUpdate(
      {
        _id: req.params.donationId,
        pharmacyId: req.user.id,
      },
      { status: "accepted" },
      { new: true }
    )
      .populate("donorId", "name email phone address")
      .populate("pharmacyId", "name email phone address");

    if (!donation) {
      return res.status(404).json({
        message: "التبرع غير موجود أو غير تابع لهذه الصيدلية",
      });
    }

    await Notification.create({
      recipient: donation.donorId._id,
      title: "تم قبول التبرع",
      message: `تم قبول تبرعك: ${donation.medicineName}`,
      type: "donation_status",
      isRead: false,
    });

    res.status(200).json({
      message: "تم قبول التبرع بنجاح",
      donation,
    });
  } catch (err) {
    res.status(500).json({
      message: "فشل قبول التبرع",
      error: err.message,
    });
  }
};

// ================= REJECT DONATION =================
exports.rejectDonation = async (req, res) => {
  try {
    const donation = await Donation.findOneAndUpdate(
      {
        _id: req.params.donationId,
        pharmacyId: req.user.id,
      },
      { status: "rejected" },
      { new: true }
    )
      .populate("donorId", "name email phone address")
      .populate("pharmacyId", "name email phone address");

    if (!donation) {
      return res.status(404).json({
        message: "التبرع غير موجود أو غير تابع لهذه الصيدلية",
      });
    }

    await Notification.create({
      recipient: donation.donorId._id,
      title: "تم رفض التبرع",
      message: `تم رفض تبرعك: ${donation.medicineName}`,
      type: "donation_status",
      isRead: false,
    });

    res.status(200).json({
      message: "تم رفض التبرع",
      donation,
    });
  } catch (err) {
    res.status(500).json({
      message: "فشل رفض التبرع",
      error: err.message,
    });
  }
};

// ================= DELETE DONATION =================
exports.deleteDonation = async (req, res) => {
  try {
    const donation = await Donation.findOneAndDelete({
      _id: req.params.donationId,
      pharmacyId: req.user.id,
    });

    if (!donation) {
      return res.status(404).json({
        message: "التبرع غير موجود أو غير تابع لهذه الصيدلية",
      });
    }

    res.status(200).json({
      message: "تم حذف التبرع بنجاح",
    });
  } catch (err) {
    res.status(500).json({
      message: "فشل حذف التبرع",
      error: err.message,
    });
  }
};