const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      email: user.email,
      role: user.role,
    },
    process.env.JWT_SECRET || "medshare_secret_key",
    { expiresIn: "7d" }
  );
};

// Register user
exports.register = async (req, res) => {
  try {
    const { name, email, password, phone, address } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "يرجى ملء جميع الحقول المطلوبة",
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });

    if (existingUser) {
      return res.status(400).json({
        message: "البريد الإلكتروني مستخدم بالفعل",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      phone,
      address,
      role: "user",
      isApproved: true,
      isVerified: true,
    });

    const token = generateToken(user);

    return res.status(201).json({
      message: "تم إنشاء الحساب بنجاح",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        address: user.address,
        isApproved: user.isApproved,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "حدث خطأ أثناء إنشاء الحساب",
      error: error.message,
    });
  }
};

// Login user/admin/pharmacy
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "يرجى إدخال البريد الإلكتروني وكلمة المرور",
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(404).json({
        message: "المستخدم غير موجود",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        message: "كلمة المرور غير صحيحة",
      });
    }

    if (user.role === "pharmacy" && user.isApproved === false) {
      return res.status(403).json({
        message: "حساب الصيدلية لم تتم الموافقة عليه بعد",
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
        phone: user.phone,
        address: user.address,
        isApproved: user.isApproved,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "حدث خطأ أثناء تسجيل الدخول",
      error: error.message,
    });
  }
};