const jwt = require("jsonwebtoken");
const User = require("../models/User");

const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "غير مصرح لك بالدخول، يرجى تسجيل الدخول أولاً",
    });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || "medshare_secret_key"
    );

    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({
      message: "انتهت صلاحية الجلسة أو التوكن غير صالح",
    });
  }
};

const authorizeRole = (...roles) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          message: "المستخدم غير مسجل الدخول",
        });
      }

      if (!roles.includes(req.user.role) && req.user.role !== "admin") {
        return res.status(403).json({
          message: `دخول ممنوع! هذه الصفحة مخصصة لـ ${roles.join(" أو ")} فقط`,
        });
      }

      if (req.user.role === "pharmacy") {
        const pharmacy = await User.findById(req.user.id);

        if (!pharmacy || pharmacy.isApproved !== true) {
          return res.status(403).json({
            message:
              "حساب الصيدلية الخاص بك قيد المراجعة من قبل الإدارة",
          });
        }
      }

      next();
    } catch (error) {
      return res.status(500).json({
        message: error.message,
      });
    }
  };
};

module.exports = {
  verifyToken,
  authorizeRole,
};