const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const cron = require("node-cron");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const Donation = require("./models/Donation");
const User = require("./models/User");
const { verifyToken } = require("./middleware/authMiddleware");
const Notification = require("./models/Notification");

const app = express();

// ================= MIDDLEWARE =================
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static("uploads"));

// ================= CRON JOB =================
cron.schedule("0 0 * * *", async () => {
  console.log("--- 🧹 جاري فحص الأدوية منتهية الصلاحية ---");
  try {
    const today = new Date().toISOString().split("T")[0];

    const result = await Donation.updateMany(
      {
        expiryDate: { $lt: today },
        status: { $ne: "expired" },
      },
      { $set: { status: "expired" } }
    );

    console.log(
      `✅ تم تحديث ${result.modifiedCount} دواء لحالة "منتهي الصلاحية"`
    );
  } catch (err) {
    console.error("❌ خطأ في مهمة التنظيف التلقائي:", err.message);
  }
});

// ================= CREATE DEFAULT ADMIN =================
const createDefaultAdmin = async () => {
  try {
    const adminEmail = "admin@medshare.com";
    const adminPassword = "admin123";

    const existingAdmin = await User.findOne({ email: adminEmail });

    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash(adminPassword, 10);

      await User.create({
        name: "System Admin",
        email: adminEmail,
        password: hashedPassword,
        role: "admin",
        isApproved: true,
        isVerified: true,
      });

      console.log("✅ Default admin created");
    } else {
      console.log("ℹ️ Default admin already exists");
    }
  } catch (error) {
    console.error("❌ Error creating default admin:", error.message);
  }
};

// ================= ROUTES (المظبوطة حسب ملفاتك) =================
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/donations", require("./routes/donationRoutes")); // ✔ موجود
app.use("/api/requests", require("./routes/requests"));        // ✔ موجود
app.use("/api/pharmacies", require("./routes/pharmacyRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));

// ================= NOTIFICATIONS =================
app.get("/api/notifications", verifyToken, async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user.id })
      .sort({ createdAt: -1 })
      .limit(20);

    res.json(notifications);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/notifications/read-all", verifyToken, async (req, res) => {
  try {
    await Notification.updateMany(
      { recipient: req.user.id, isRead: false },
      { isRead: true }
    );

    res.json({ message: "تم تحديد الكل كمقروء" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= PROFILE =================
app.get("/api/profile", verifyToken, (req, res) => {
  res.json({
    message: "Welcome user",
    user: req.user,
  });
});

// ================= TEST =================
app.get("/api/admin/check", (req, res) => {
  res.send("Admin route is working!");
});

app.get("/", (req, res) => {
  res.send("MedShare API is running ✅");
});

// ================= ERROR HANDLER =================
app.use((err, req, res, next) => {
  console.error("❌ Server Error:", err);

  if (res.headersSent) {
    return next(err);
  }

  return res.status(err.status || 500).json({
    message: err.message || "حدث خطأ غير متوقع في السيرفر",
  });
});

// ================= DATABASE + SERVER =================
mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("✅ Mongo connected successfully");

    await createDefaultAdmin();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.log("❌ MongoDB Connection Error:", err.message);
  });