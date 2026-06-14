const Donation = require("../models/Donation");
const Notification = require("../models/Notification");
const Tesseract = require("tesseract.js");
const uploadBufferToCloudinary = require("../utils/uploadToCloudinary");

// ================= HELPERS =================
function getCloudinaryReady() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function normalizeText(value) {
  return value ? value.toString().trim() : "";
}

// ================= CREATE DONATION =================
exports.createDonation = async (req, res) => {
  try {
    const {
      medicineName,
      quantity,
      expiryDate,
      pharmacyId,
      dosage,
      activeIngredient,
      manufacturer,
      batchNumber,
      condition,
      notes,
      accuracy,
    } = req.body;

    if (!pharmacyId) {
      return res.status(400).json({
        message: "اختيار الصيدلية مطلوب",
      });
    }

    let imageUrl = "";

    if (req.file) {
      if (!getCloudinaryReady()) {
        return res.status(500).json({
          message:
            "Cloudinary غير متوصل. تأكد من CLOUDINARY_CLOUD_NAME و CLOUDINARY_API_KEY و CLOUDINARY_API_SECRET في Render Environment.",
        });
      }

      const uploadedImage = await uploadBufferToCloudinary(
        req.file.buffer,
        "medshare/medicines"
      );

      imageUrl = uploadedImage.secure_url;
    }

    const safeMedicineName = normalizeText(medicineName) || "دواء غير محدد";

    const donation = await Donation.create({
      donorId: req.user.id,
      medicineName: safeMedicineName,
      quantity: quantity ? Number(quantity) : 1,
      expiryDate: normalizeText(expiryDate),
      pharmacyId,
      dosage: normalizeText(dosage),
      activeIngredient: normalizeText(activeIngredient),
      manufacturer: normalizeText(manufacturer),
      batchNumber: normalizeText(batchNumber),
      condition: ["opened", "unopened"].includes(condition)
        ? condition
        : "unopened",
      notes: normalizeText(notes),
      accuracy: accuracy ? Number(accuracy) : 0,
      status: "pending",
      image: imageUrl,
    });

    await Notification.create({
      recipient: pharmacyId,
      message: `وصل تبرع جديد بدواء ${safeMedicineName}`,
      type: "donation",
      isRead: false,
    });

    return res.status(201).json({
      message: "تم إرسال التبرع",
      donation,
    });
  } catch (err) {
    return res.status(500).json({
      message: "حدث خطأ أثناء الإرسال",
      error: err.message,
    });
  }
};

// ================= GET MY DONATIONS =================
exports.getMyDonations = async (req, res) => {
  try {
    const donations = await Donation.find({ donorId: req.user.id })
      .populate("pharmacyId", "name email phone address")
      .sort({ createdAt: -1 });

    return res.status(200).json(donations);
  } catch (err) {
    return res.status(500).json({
      message: "فشل في جلب تبرعاتك",
      error: err.message,
    });
  }
};

// ================= GET ACCEPTED + REQUESTED DONATIONS =================
exports.getAcceptedDonations = async (req, res) => {
  try {
    const donations = await Donation.find({
      status: { $in: ["accepted", "requested"] },
    })
      .populate("donorId", "name email phone address")
      .populate("pharmacyId", "name email phone address")
      .sort({ createdAt: -1 });

    return res.status(200).json(donations);
  } catch (err) {
    return res.status(500).json({
      message: "فشل في جلب الأدوية",
      error: err.message,
    });
  }
};

// ================= GET PHARMACY DONATIONS =================
exports.getPharmacyDonations = async (req, res) => {
  try {
    const donations = await Donation.find({
      pharmacyId: req.user.id,
    })
      .populate("donorId", "name email phone address")
      .populate("pharmacyId", "name email phone address")
      .sort({ createdAt: -1 });

    return res.status(200).json(donations);
  } catch (err) {
    return res.status(500).json({
      message: "فشل في جلب تبرعات الصيدلية",
      error: err.message,
    });
  }
};

// ================= ACCEPT DONATION =================
exports.acceptDonation = async (req, res) => {
  try {
    const donation = await Donation.findOne({
      _id: req.params.id,
      pharmacyId: req.user.id,
    });

    if (!donation) {
      return res.status(404).json({
        message: "التبرع غير موجود",
      });
    }

    donation.status = "accepted";
    await donation.save();

    await Notification.create({
      recipient: donation.donorId,
      message: `تم قبول تبرعك لدواء ${donation.medicineName}`,
      type: "donation_status",
      isRead: false,
    });

    return res.status(200).json({
      message: "تم القبول",
      donation,
    });
  } catch (err) {
    return res.status(500).json({
      message: "حدث خطأ أثناء قبول التبرع",
      error: err.message,
    });
  }
};

// ================= REJECT DONATION =================
exports.rejectDonation = async (req, res) => {
  try {
    const donation = await Donation.findOne({
      _id: req.params.id,
      pharmacyId: req.user.id,
    });

    if (!donation) {
      return res.status(404).json({
        message: "التبرع غير موجود",
      });
    }

    donation.status = "rejected";
    await donation.save();

    await Notification.create({
      recipient: donation.donorId,
      message: `تم رفض تبرعك لدواء ${donation.medicineName}`,
      type: "donation_status",
      isRead: false,
    });

    return res.status(200).json({
      message: "تم الرفض",
      donation,
    });
  } catch (err) {
    return res.status(500).json({
      message: "حدث خطأ أثناء رفض التبرع",
      error: err.message,
    });
  }
};

// ================= AI SCAN MEDICINE IMAGE =================
exports.scanMedicineImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "ارفع صورة الدواء أولاً",
      });
    }

    // Tesseract can read from the file buffer directly.
    // This avoids writing temporary scan images to Render's filesystem.
    const result = await Tesseract.recognize(req.file.buffer, "eng+ara", {
      tessedit_pageseg_mode: "6",
      preserve_interword_spaces: "1",
    });

    const text = result?.data?.text || "";
    const confidence = Math.round(result?.data?.confidence || 0);

    const cleanedText = text
      .replace(/\n/g, " ")
      .replace(/\s+/g, " ")
      .replace(/[|]/g, "I")
      .trim()
      .toLowerCase();

    const lines = text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 1);

    // ================= DOSAGE =================
    const dosageMatch = cleanedText.match(
      /\b\d+(\.\d+)?\s?(mg|ml|g|mcg|iu|%)\b/i
    );
    const dosage = dosageMatch ? dosageMatch[0].replace(/\s+/g, "") : "";

    // ================= EXPIRY DATE =================
    const expiryMatch =
      cleanedText.match(/\b(exp|expiry|expires?)[:\s]*\d{1,2}[-\/]\d{2,4}\b/i) ||
      cleanedText.match(/\b\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}\b/i) ||
      cleanedText.match(/\b20\d{2}[-\/]\d{1,2}[-\/]\d{1,2}\b/i);

    const expiryDate = expiryMatch
      ? expiryMatch[0].replace(/exp|expiry|expires?|:/gi, "").trim()
      : "";

    // ================= MANUFACTURER =================
    const companiesMap = [
      { keys: ["novartis"], value: "NOVARTIS" },
      { keys: ["pfizer"], value: "Pfizer" },
      { keys: ["sanofi"], value: "Sanofi" },
      { keys: ["bayer"], value: "Bayer" },
      { keys: ["roche"], value: "Roche" },
      { keys: ["gsk", "glaxosmithkline"], value: "GSK" },
      { keys: ["hikma"], value: "Hikma" },
      { keys: ["eva"], value: "Eva Pharma" },
      { keys: ["amoun"], value: "Amoun" },
      { keys: ["pharco"], value: "Pharco" },
      { keys: ["astrazeneca"], value: "AstraZeneca" },
      { keys: ["abbott"], value: "Abbott" },
      { keys: ["epico"], value: "EIPICO" },
      { keys: ["sedico"], value: "SEDICO" },
      { keys: ["memphis"], value: "Memphis" },
    ];

    let manufacturer = "";
    for (const company of companiesMap) {
      if (company.keys.some((key) => cleanedText.includes(key))) {
        manufacturer = company.value;
        break;
      }
    }

    // ================= MEDICINE + ACTIVE INGREDIENT DATABASE =================
    const medicinesDb = [
      {
        names: ["cataflam", "cata flam", "kataflam"],
        medicineName: "Cataflam",
        activeIngredient: "Diclofenac Potassium",
      },
      {
        names: ["voltaren"],
        medicineName: "Voltaren",
        activeIngredient: "Diclofenac Sodium",
      },
      {
        names: ["panadol"],
        medicineName: "Panadol",
        activeIngredient: "Paracetamol",
      },
      {
        names: ["brufen"],
        medicineName: "Brufen",
        activeIngredient: "Ibuprofen",
      },
      {
        names: ["augmentin"],
        medicineName: "Augmentin",
        activeIngredient: "Amoxicillin + Clavulanic Acid",
      },
      {
        names: ["amoxil"],
        medicineName: "Amoxil",
        activeIngredient: "Amoxicillin",
      },
      {
        names: ["flagyl"],
        medicineName: "Flagyl",
        activeIngredient: "Metronidazole",
      },
      {
        names: ["zyrtec"],
        medicineName: "Zyrtec",
        activeIngredient: "Cetirizine",
      },
      {
        names: ["claritine", "claritin"],
        medicineName: "Claritine",
        activeIngredient: "Loratadine",
      },
      {
        names: ["concor"],
        medicineName: "Concor",
        activeIngredient: "Bisoprolol",
      },
      {
        names: ["aspirin"],
        medicineName: "Aspirin",
        activeIngredient: "Acetylsalicylic Acid",
      },
      {
        names: ["lasix"],
        medicineName: "Lasix",
        activeIngredient: "Furosemide",
      },
      {
        names: ["glucophage"],
        medicineName: "Glucophage",
        activeIngredient: "Metformin",
      },
      {
        names: ["lipitor"],
        medicineName: "Lipitor",
        activeIngredient: "Atorvastatin",
      },
      {
        names: ["nexium"],
        medicineName: "Nexium",
        activeIngredient: "Esomeprazole",
      },
      {
        names: ["losec"],
        medicineName: "Losec",
        activeIngredient: "Omeprazole",
      },
    ];

    const activeIngredientsDb = [
      {
        keys: [
          "diclofenac potassium",
          "diclofenac pot",
          "diclofenac k",
          "diclofenac kal",
          "diclofenac. kal",
        ],
        value: "Diclofenac Potassium",
      },
      {
        keys: ["diclofenac sodium", "diclofenac na"],
        value: "Diclofenac Sodium",
      },
      { keys: ["diclofenac"], value: "Diclofenac" },
      { keys: ["paracetamol", "acetaminophen"], value: "Paracetamol" },
      { keys: ["ibuprofen"], value: "Ibuprofen" },
      { keys: ["amoxicillin", "amoxycillin"], value: "Amoxicillin" },
      { keys: ["clavulanic acid", "clavulanate"], value: "Clavulanic Acid" },
      { keys: ["metronidazole"], value: "Metronidazole" },
      { keys: ["cetirizine"], value: "Cetirizine" },
      { keys: ["loratadine"], value: "Loratadine" },
      { keys: ["bisoprolol"], value: "Bisoprolol" },
      { keys: ["metformin"], value: "Metformin" },
      { keys: ["atorvastatin"], value: "Atorvastatin" },
      { keys: ["omeprazole"], value: "Omeprazole" },
      { keys: ["esomeprazole"], value: "Esomeprazole" },
      { keys: ["furosemide"], value: "Furosemide" },
      { keys: ["acetylsalicylic acid"], value: "Acetylsalicylic Acid" },
    ];

    let medicineName = "";
    let activeIngredient = "";

    // 1) Detect medicine name from known medicines.
    for (const med of medicinesDb) {
      if (med.names.some((name) => cleanedText.includes(name))) {
        medicineName = med.medicineName;
        activeIngredient = med.activeIngredient;
        break;
      }
    }

    // 2) Detect active ingredient directly from the image text.
    for (const item of activeIngredientsDb) {
      if (item.keys.some((key) => cleanedText.includes(key))) {
        activeIngredient = item.value;
        break;
      }
    }

    // 3) If still empty and medicine known, use medicine database.
    if (!activeIngredient && medicineName) {
      const found = medicinesDb.find((item) => item.medicineName === medicineName);
      if (found) activeIngredient = found.activeIngredient;
    }

    // 4) Fallback medicine name from visible text.
    if (!medicineName) {
      const badWords = [
        "novartis",
        "pfizer",
        "sanofi",
        "bayer",
        "roche",
        "gsk",
        "hikma",
        "eva",
        "amoun",
        "pharco",
        "mg",
        "ml",
        "exp",
        "expiry",
        "batch",
        "lot",
        "composition",
        "tablets",
        "tablet",
        "capsules",
        "capsule",
        "coated",
        "film",
        "active",
        "ingredient",
        "contains",
        "oral",
        "solution",
        "suspension",
      ];

      medicineName =
        lines.find((line) => {
          const lower = line.toLowerCase();
          const hasBadWord = badWords.some((word) => lower.includes(word));
          const isCompany = companiesMap.some((company) =>
            company.keys.some((key) => lower.includes(key))
          );
          const isNumbers = /^[\d\s\-\/:.]+$/.test(line);
          const hasLetters = /[a-zA-Z]{3,}/.test(line);
          const isDosage = /\b\d+(\.\d+)?\s?(mg|ml|g|mcg|iu|%)\b/i.test(
            line
          );
          const tooLong = line.length > 35;

          return (
            hasLetters &&
            !hasBadWord &&
            !isCompany &&
            !isNumbers &&
            !isDosage &&
            !tooLong
          );
        }) || "";
    }

    return res.status(200).json({
      medicineName,
      activeIngredient,
      dosage,
      quantity: 1,
      expiryDate,
      manufacturer,
      batchNumber: "",
      accuracy: confidence,
      extractedText: text,
    });
  } catch (err) {
    return res.status(500).json({
      message: "AI error",
      error: err.message,
    });
  }
};

// ================= UPDATE DONATION BY PHARMACY =================
exports.updateDonationByPharmacy = async (req, res) => {
  try {
    const donationId = req.params.id;
    const pharmacyId = req.user.id;

    const donation = await Donation.findOne({
      _id: donationId,
      pharmacyId,
    });

    if (!donation) {
      return res.status(404).json({
        message: "التبرع غير موجود أو لا يخص هذه الصيدلية",
      });
    }

    const {
      medicineName,
      activeIngredient,
      dosage,
      quantity,
      expiryDate,
      manufacturer,
      batchNumber,
      condition,
      notes,
    } = req.body;

    if (medicineName !== undefined) {
      if (!medicineName.toString().trim()) {
        return res.status(400).json({
          message: "اسم الدواء مطلوب",
        });
      }
      donation.medicineName = medicineName.toString().trim();
    }

    if (activeIngredient !== undefined) {
      donation.activeIngredient = activeIngredient.toString().trim();
    }

    if (dosage !== undefined) {
      donation.dosage = dosage.toString().trim();
    }

    if (quantity !== undefined) {
      const parsedQuantity = Number(quantity);
      if (!Number.isFinite(parsedQuantity) || parsedQuantity < 1) {
        return res.status(400).json({
          message: "الكمية يجب أن تكون رقم أكبر من صفر",
        });
      }
      donation.quantity = parsedQuantity;
    }

    if (expiryDate !== undefined) {
      donation.expiryDate = expiryDate.toString().trim();
    }

    if (manufacturer !== undefined) {
      donation.manufacturer = manufacturer.toString().trim();
    }

    if (batchNumber !== undefined) {
      donation.batchNumber = batchNumber.toString().trim();
    }

    if (condition !== undefined) {
      if (!["opened", "unopened"].includes(condition)) {
        return res.status(400).json({
          message: "حالة الدواء يجب أن تكون opened أو unopened",
        });
      }
      donation.condition = condition;
    }

    if (notes !== undefined) {
      donation.notes = notes.toString().trim();
    }

    await donation.save();
    await donation.populate("donorId", "name email phone");
    await donation.populate("pharmacyId", "name email phone address");

    return res.status(200).json({
      message: "تم تعديل بيانات التبرع بنجاح",
      donation,
    });
  } catch (err) {
    return res.status(500).json({
      message: err.message || "Server error",
    });
  }
};
