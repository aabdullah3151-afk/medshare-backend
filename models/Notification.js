const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },

  message: {
    type: String,
    required: true,
  },

  type: {
    type: String,
    // 🔥 ضفنا request و donation عشان كل السيستم يشتغل
    enum: [
      'info',
      'success',
      'warning',
      'request',          // 👈 مهم جدًا
      'donation',
      'donation_status',
      'admin_approval',
    ],
    default: 'info',
  },

  isRead: {
    type: Boolean,
    default: false,
  },

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Notification', notificationSchema);