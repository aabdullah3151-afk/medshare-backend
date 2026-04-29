const mongoose = require("mongoose");

const donationSchema = new mongoose.Schema(
  {
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    medicineName: {
      type: String,
      required: true,
      trim: true,
    },

    activeIngredient: {
      type: String,
      default: "",
    },

    dosage: {
      type: String,
      default: "",
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
    },

    // ✅ التعديل هنا (مش required)
    expiryDate: {
      type: String,
      default: "",
    },

    manufacturer: {
      type: String,
      default: "",
    },

    batchNumber: {
      type: String,
      default: "",
    },

    image: {
      type: String,
      default: "",
    },

    accuracy: {
      type: Number,
      default: 98,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "accepted",
        "requested", // 👈 جديد
        "rejected",
        "completed",
      ],
      default: "pending",
    },

    pharmacyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    condition: {
      type: String,
      enum: ["unopened", "opened"],
      default: "unopened",
    },

    notes: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Donation", donationSchema);