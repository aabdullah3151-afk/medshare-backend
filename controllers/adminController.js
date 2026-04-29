const User = require("../models/User");
const Donation = require("../models/Donation");
const Request = require("../models/Request");
const bcrypt = require("bcryptjs");

// ================= ADD PHARMACY =================
exports.addPharmacy = async (req, res) => {
  try {
    const { name, email, password, address, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "الاسم والإيميل والباسورد مطلوبين",
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        message: "هذا البريد الإلكتروني مسجل بالفعل",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newPharmacy = await User.create({
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      address,
      phone,
      role: "pharmacy",
      isApproved: true,
      isVerified: true,
    });

    return res.status(201).json({
      message: "تم إضافة الصيدلية بنجاح",
      pharmacy: {
        id: newPharmacy._id,
        _id: newPharmacy._id,
        name: newPharmacy.name,
        email: newPharmacy.email,
        phone: newPharmacy.phone,
        address: newPharmacy.address,
        role: newPharmacy.role,
        isApproved: newPharmacy.isApproved,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ================= GET ALL PHARMACIES =================
exports.getAllPharmacies = async (req, res) => {
  try {
    const pharmacies = await User.find({ role: "pharmacy" })
      .select("-password -resetPasswordToken -resetPasswordExpires")
      .sort({ createdAt: -1 });

    const data = await Promise.all(
      pharmacies.map(async (pharmacy) => {
        const [
          donationsCount,
          pendingDonations,
          acceptedDonations,
          requestedDonations,
          completedDonations,
          rejectedDonations,
          requestsCount,
          pendingRequests,
          acceptedRequests,
          rejectedRequests,
        ] = await Promise.all([
          Donation.countDocuments({ pharmacyId: pharmacy._id }),
          Donation.countDocuments({ pharmacyId: pharmacy._id, status: "pending" }),
          Donation.countDocuments({ pharmacyId: pharmacy._id, status: "accepted" }),
          Donation.countDocuments({ pharmacyId: pharmacy._id, status: "requested" }),
          Donation.countDocuments({ pharmacyId: pharmacy._id, status: "completed" }),
          Donation.countDocuments({ pharmacyId: pharmacy._id, status: "rejected" }),
          Request.countDocuments({ pharmacyId: pharmacy._id }),
          Request.countDocuments({ pharmacyId: pharmacy._id, status: "pending" }),
          Request.countDocuments({ pharmacyId: pharmacy._id, status: "accepted" }),
          Request.countDocuments({ pharmacyId: pharmacy._id, status: "rejected" }),
        ]);

        return {
          ...pharmacy.toObject(),
          donationsCount,
          availableCount: acceptedDonations,
          requestsCount,
          stats: {
            donations: {
              total: donationsCount,
              pending: pendingDonations,
              accepted: acceptedDonations,
              requested: requestedDonations,
              completed: completedDonations,
              rejected: rejectedDonations,
            },
            requests: {
              total: requestsCount,
              pending: pendingRequests,
              accepted: acceptedRequests,
              rejected: rejectedRequests,
            },
          },
        };
      })
    );

    return res.status(200).json(data);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ================= GET PENDING PHARMACIES =================
exports.getPendingPharmacies = async (req, res) => {
  try {
    const pending = await User.find({
      role: "pharmacy",
      isApproved: false,
    }).select("-password");

    return res.status(200).json(pending);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ================= APPROVE PHARMACY =================
exports.approvePharmacy = async (req, res) => {
  try {
    const pharmacy = await User.findOneAndUpdate(
      { _id: req.params.id, role: "pharmacy" },
      { isApproved: true },
      { new: true }
    ).select("-password");

    if (!pharmacy) {
      return res.status(404).json({ message: "الصيدلية غير موجودة" });
    }

    return res.status(200).json({
      message: "تم تفعيل حساب الصيدلية بنجاح",
      pharmacy,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ================= DELETE PHARMACY =================
exports.deletePharmacy = async (req, res) => {
  try {
    const pharmacy = await User.findOneAndDelete({
      _id: req.params.id,
      role: "pharmacy",
    });

    if (!pharmacy) {
      return res.status(404).json({ message: "الصيدلية غير موجودة" });
    }

    return res.status(200).json({ message: "تم حذف الصيدلية بنجاح" });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ================= UPDATE PHARMACY DATA =================
exports.updatePharmacy = async (req, res) => {
  try {
    const { name, email, phone, address, isApproved } = req.body;

    const pharmacy = await User.findOne({
      _id: req.params.id,
      role: "pharmacy",
    });

    if (!pharmacy) {
      return res.status(404).json({ message: "الصيدلية غير موجودة" });
    }

    if (email && email.toLowerCase() !== pharmacy.email) {
      const existingEmail = await User.findOne({
        email: email.toLowerCase(),
        _id: { $ne: pharmacy._id },
      });

      if (existingEmail) {
        return res.status(400).json({
          message: "هذا الإيميل مستخدم بالفعل",
        });
      }

      pharmacy.email = email.toLowerCase();
    }

    if (name !== undefined) pharmacy.name = name;
    if (phone !== undefined) pharmacy.phone = phone;
    if (address !== undefined) pharmacy.address = address;
    if (isApproved !== undefined) pharmacy.isApproved = isApproved;

    await pharmacy.save();

    return res.status(200).json({
      message: "تم تعديل بيانات الصيدلية بنجاح",
      pharmacy: {
        id: pharmacy._id,
        _id: pharmacy._id,
        name: pharmacy.name,
        email: pharmacy.email,
        phone: pharmacy.phone,
        address: pharmacy.address,
        role: pharmacy.role,
        isApproved: pharmacy.isApproved,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ================= UPDATE PHARMACY PASSWORD =================
exports.updatePharmacyPassword = async (req, res) => {
  try {
    const { password } = req.body;

    if (!password || password.length < 6) {
      return res.status(400).json({
        message: "الباسورد لازم يكون 6 حروف على الأقل",
      });
    }

    const pharmacy = await User.findOne({
      _id: req.params.id,
      role: "pharmacy",
    });

    if (!pharmacy) {
      return res.status(404).json({ message: "الصيدلية غير موجودة" });
    }

    pharmacy.password = await bcrypt.hash(password, 10);
    await pharmacy.save();

    return res.status(200).json({
      message: "تم تغيير باسورد الصيدلية بنجاح",
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ================= REAL DASHBOARD STATS =================
exports.getDashboardStats = async (req, res) => {
  try {
    const [
      totalPharmacies,
      approvedPharmacies,
      pendingPharmacies,
      totalUsers,
      totalDonations,
      pendingDonations,
      acceptedDonations,
      requestedDonations,
      rejectedDonations,
      completedDonations,
      totalRequests,
      pendingRequests,
      acceptedRequests,
      rejectedRequests,
    ] = await Promise.all([
      User.countDocuments({ role: "pharmacy" }),
      User.countDocuments({ role: "pharmacy", isApproved: true }),
      User.countDocuments({ role: "pharmacy", isApproved: false }),
      User.countDocuments({ role: "user" }),
      Donation.countDocuments(),
      Donation.countDocuments({ status: "pending" }),
      Donation.countDocuments({ status: "accepted" }),
      Donation.countDocuments({ status: "requested" }),
      Donation.countDocuments({ status: "rejected" }),
      Donation.countDocuments({ status: "completed" }),
      Request.countDocuments(),
      Request.countDocuments({ status: "pending" }),
      Request.countDocuments({ status: "accepted" }),
      Request.countDocuments({ status: "rejected" }),
    ]);

    return res.status(200).json({
      pharmacies: totalPharmacies,
      approvedPharmacies,
      pendingPharmacies,
      users: totalUsers,
      donations: totalDonations,
      requests: totalRequests,
      donationStatus: {
        pending: pendingDonations,
        accepted: acceptedDonations,
        requested: requestedDonations,
        rejected: rejectedDonations,
        completed: completedDonations,
      },
      requestStatus: {
        pending: pendingRequests,
        accepted: acceptedRequests,
        rejected: rejectedRequests,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ================= DETAILED REPORTS =================
exports.getDetailedReports = async (req, res) => {
  try {
    const donationStats = await Donation.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const requestStats = await Request.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const topMedicines = await Donation.aggregate([
      { $group: { _id: "$medicineName", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);

    const topPharmacies = await Donation.aggregate([
      { $match: { pharmacyId: { $ne: null } } },
      { $group: { _id: "$pharmacyId", totalDonations: { $sum: 1 } } },
      { $sort: { totalDonations: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "details",
        },
      },
      { $unwind: "$details" },
      {
        $project: {
          pharmacyId: "$_id",
          name: "$details.name",
          email: "$details.email",
          totalDonations: 1,
        },
      },
    ]);

    return res.status(200).json({
      donationStatusBreakdown: donationStats,
      requestStatusBreakdown: requestStats,
      mostDonatedMedicines: topMedicines,
      activePharmaciesRanking: topPharmacies,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ================= PHARMACY FULL DETAILS FOR ADMIN =================
exports.getPharmacyDetails = async (req, res) => {
  try {
    const pharmacy = await User.findOne({
      _id: req.params.id,
      role: "pharmacy",
    }).select("-password -resetPasswordToken -resetPasswordExpires");

    if (!pharmacy) {
      return res.status(404).json({ message: "الصيدلية غير موجودة" });
    }

    const donations = await Donation.find({ pharmacyId: pharmacy._id })
      .populate("donorId", "name email phone")
      .populate("pharmacyId", "name email phone address")
      .sort({ createdAt: -1 });

    const requests = await Request.find({ pharmacyId: pharmacy._id })
      .populate("userId", "name email phone")
      .populate("donationId")
      .populate("pharmacyId", "name email phone address")
      .sort({ createdAt: -1 });

    const donationStatus = await Donation.aggregate([
      { $match: { pharmacyId: pharmacy._id } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const requestStatus = await Request.aggregate([
      { $match: { pharmacyId: pharmacy._id } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    return res.status(200).json({
      pharmacy,
      stats: {
        donationsCount: donations.length,
        requestsCount: requests.length,
        donationStatus,
        requestStatus,
      },
      donations,
      requests,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};