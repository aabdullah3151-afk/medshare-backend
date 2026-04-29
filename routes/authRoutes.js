const router = require("express").Router();
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
      isApproved: user.isApproved,
    },
    process.env.JWT_SECRET || "medshare_secret_key",
    { expiresIn: "7d" }
  );
};

// ================= REGISTER =================
router.post("/register", async (req, res) => {
  try {
    const { name, email, password, address, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "يرجى ملء جميع الحقول الأساسية",
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        message: "هذا البريد الإلكتروني مسجل بالفعل",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = new User({
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      role: "user",
      address,
      phone,
      isApproved: true,
      isVerified: true,
    });

    await user.save();

    const token = generateToken(user);

    return res.status(201).json({
      message: "تم إنشاء الحساب بنجاح",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isApproved: user.isApproved,
      },
    });
  } catch (err) {
    return res.status(500).json({
      message: err.message || "Server error",
    });
  }
});

// ================= LOGIN =================
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "الإيميل والباسورد مطلوبين",
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({
        message: "المستخدم غير موجود",
      });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(400).json({
        message: "كلمة المرور خاطئة",
      });
    }

    if (user.role === "pharmacy" && !user.isApproved) {
      return res.status(403).json({
        message: "حساب الصيدلية قيد المراجعة، يرجى انتظار موافقة الإدارة",
      });
    }

    const token = generateToken(user);

    return res.status(200).json({
      message: "تم تسجيل الدخول بنجاح",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isApproved: user.isApproved,
      },
    });
  } catch (err) {
    return res.status(500).json({
      message: err.message || "Server error",
    });
  }
});

// ================= GUEST LOGIN =================
router.post("/guest", async (req, res) => {
  try {
    const guestEmail = `guest_${Date.now()}_${Math.floor(
      Math.random() * 100000
    )}@medshare.guest`;

    const hashedPassword = await bcrypt.hash(
      Math.random().toString(36).slice(2),
      10
    );

    const guestUser = await User.create({
      name: "Guest",
      email: guestEmail,
      password: hashedPassword,
      role: "user",
      isApproved: true,
      isVerified: true,
      isGuest: true,
    });

    const token = generateToken(guestUser);

    return res.status(201).json({
      message: "تم الدخول كضيف بنجاح",
      token,
      user: {
        id: guestUser._id,
        name: guestUser.name,
        email: guestUser.email,
        role: guestUser.role,
        isApproved: guestUser.isApproved,
        isGuest: true,
      },
    });
  } catch (err) {
    return res.status(500).json({
      message: err.message || "Server error",
    });
  }
});

// ================= FORGOT PASSWORD =================
router.post("/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: "الإيميل مطلوب",
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    // عشان الأمان منقولش الإيميل موجود ولا لا
    if (!user) {
      return res.status(200).json({
        message: "لو الإيميل موجود، سيتم إنشاء رابط استعادة كلمة المرور",
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = Date.now() + 15 * 60 * 1000; // 15 minutes

    await user.save();

    // في مشروع التخرج نرجع التوكن في response
    // بعدين تقدر تبعته بإيميل حقيقي
    return res.status(200).json({
      message: "تم إنشاء كود استعادة كلمة المرور",
      resetToken,
    });
  } catch (err) {
    return res.status(500).json({
      message: err.message || "Server error",
    });
  }
});

// ================= RESET PASSWORD =================
router.post("/reset-password/:token", async (req, res) => {
  try {
    const { password } = req.body;
    const { token } = req.params;

    if (!password || password.length < 6) {
      return res.status(400).json({
        message: "الباسورد لازم يكون 6 حروف على الأقل",
      });
    }

    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        message: "كود الاستعادة غير صالح أو انتهت صلاحيته",
      });
    }

    user.password = await bcrypt.hash(password, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    await user.save();

    return res.status(200).json({
      message: "تم تغيير كلمة المرور بنجاح",
    });
  } catch (err) {
    return res.status(500).json({
      message: err.message || "Server error",
    });
  }
});

module.exports = router;