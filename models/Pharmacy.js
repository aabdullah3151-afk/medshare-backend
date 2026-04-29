const mongoose = require('mongoose');

const pharmacySchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'اسم الصيدلية مطلوب'],
        trim: true
    },
    email: {
        type: String,
        required: [true, 'البريد الإلكتروني مطلوب'],
        unique: true,
        lowercase: true
    },
    password: {
        type: String,
        required: [true, 'كلمة المرور مطلوبة'],
        minlength: 6
    },
    address: {
        type: String,
        required: [true, 'عنوان الصيدلية مطلوب']
    },
    phone: {
        type: String,
        required: [true, 'رقم التليفون مطلوب']
    },
    status: {
        type: String,
        enum: ['active', 'inactive'],
        default: 'active' // عشان لو الأدمن حب يوقف حساب صيدلية مؤقتاً
    }
}, { timestamps: true }); // السطر ده هيضيف وقت الإنشاء والتعديل أوتوماتيك (createdAt, updatedAt)

module.exports = mongoose.model('Pharmacy', pharmacySchema);