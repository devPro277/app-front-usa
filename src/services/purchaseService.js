const mongoose = require("mongoose");
const Product = require("../models/Product");
const Student = require("../models/Student");
const Order = require("../models/Order");
const Transaction = require("../models/Transaction");

// Xarid xatosi: code (mashina o'qiydi), status (HTTP), message (foydalanuvchiga ko'rsatiladi)
class PurchaseError extends Error {
  constructor(code, message, status = 400, extra = {}) {
    super(message);
    this.name = "PurchaseError";
    this.code = code;
    this.status = status;
    this.extra = extra;
  }
}

const isValidCost = (cost) => Number.isFinite(cost) && cost > 0;

// Talabani MongoDB _id, telegramId yoki telegram_id bo'yicha topish
const findStudent = async (studentId) => {
  const raw = String(studentId);
  let student = null;
  if (mongoose.Types.ObjectId.isValid(raw)) {
    student = await Student.findById(raw);
  }
  if (!student) {
    student = await Student.findOne({
      $or: [{ telegramId: raw }, { telegram_id: raw }],
    });
  }
  return student;
};

/**
 * Yagona xarid mantig'i. Telegram bot "Market" va Web App "Do'kon" ikkalasi shuni chaqiradi.
 *
 * Xavfsizlik: har bir qadam atomik shartli update (stock > 0, xp >= narx), shuning uchun
 * bir vaqtda kelgan so'rovlar omborni 0 dan pastga yoki XP ni manfiyga tushira olmaydi.
 * Keyingi qadam xato bersa, oldingi qadamlar qaytariladi (compensation).
 * Bu replica set talab qilmaydi (oddiy MongoDB'da ham ishlaydi).
 *
 * @param {object} params
 * @param {object} params.student  Student hujjati (bot: telegramId bo'yicha topilgan)
 * @param {string} params.productId Product _id
 * @returns {{ student, product, order, transaction }} yangilangan hujjatlar
 */
const purchaseProduct = async ({ student, productId }) => {
  if (!student || !student._id) {
    throw new PurchaseError("STUDENT_NOT_FOUND", "Talaba topilmadi!", 404);
  }
  if (!productId || !mongoose.Types.ObjectId.isValid(String(productId))) {
    throw new PurchaseError("PRODUCT_NOT_FOUND", "Mahsulot topilmadi!", 404);
  }

  const product = await Product.findById(productId);
  if (!product) {
    throw new PurchaseError("PRODUCT_NOT_FOUND", "Mahsulot topilmadi!", 404);
  }
  if (!isValidCost(Number(product.xp_cost))) {
    throw new PurchaseError("INVALID_PRICE", "Mahsulot narxi noto'g'ri belgilangan!", 400);
  }
  if ((product.stock || 0) <= 0) {
    throw new PurchaseError("OUT_OF_STOCK", "Afsuski, ushbu mahsulot omborda tugagan!", 400);
  }

  // 1) Omborni atomik kamaytirish (stock > 0 bo'lsagina)
  const updatedProduct = await Product.findOneAndUpdate(
    { _id: product._id, stock: { $gt: 0 } },
    { $inc: { stock: -1 } },
    { new: true }
  );
  if (!updatedProduct) {
    throw new PurchaseError("OUT_OF_STOCK", "Afsuski, ushbu mahsulot omborda tugagan!", 400);
  }

  const cost = Number(updatedProduct.xp_cost);
  const restoreStock = () =>
    Product.updateOne({ _id: updatedProduct._id }, { $inc: { stock: 1 } }).catch((e) =>
      console.error(`purchaseService: omborni qaytarishda xatolik: ${e.message}`)
    );

  if (!isValidCost(cost)) {
    await restoreStock();
    throw new PurchaseError("INVALID_PRICE", "Mahsulot narxi noto'g'ri belgilangan!", 400);
  }

  // 2) XP ni atomik yechish (xp >= narx bo'lsagina)
  let updatedStudent;
  try {
    updatedStudent = await Student.findOneAndUpdate(
      { _id: student._id, xp: { $gte: cost } },
      { $inc: { xp: -cost } },
      { new: true }
    );
  } catch (err) {
    await restoreStock();
    throw err;
  }

  if (!updatedStudent) {
    await restoreStock();
    const fresh = await Student.findById(student._id).select("xp").lean();
    const currentXp = fresh ? fresh.xp || 0 : student.xp || 0;
    throw new PurchaseError(
      "INSUFFICIENT_XP",
      `Sizda XP yetarli emas! Kerakli XP: ${cost}, sizda: ${currentXp} XP`,
      400,
      { required: cost, current: currentXp }
    );
  }

  // 3) Order (bot "Xaridlarim" shuni o'qiydi) va Transaction (Web App "Oxirgi tranzaksiyalar")
  let order = null;
  try {
    order = await Order.create({
      student: updatedStudent._id,
      product: updatedProduct._id,
      productName: updatedProduct.name,
      xpSpent: cost,
      status: "pending",
    });

    const transaction = await Transaction.create({
      student: updatedStudent._id,
      amount: -cost,
      type: "minus",
      title: `Xarid: ${updatedProduct.name}`,
      balanceAfter: Number(updatedStudent.xp) || 0,
    });

    return { student: updatedStudent, product: updatedProduct, order, transaction };
  } catch (err) {
    // Yozuvlar saqlanmadi: XP, ombor va Order ni joyiga qaytaramiz
    console.error(`purchaseService: yozuvlarni saqlashda xatolik, qaytarilmoqda: ${err.message}`);
    await Student.updateOne({ _id: updatedStudent._id }, { $inc: { xp: cost } }).catch(() => {});
    await restoreStock();
    if (order) await Order.deleteOne({ _id: order._id }).catch(() => {});
    throw err;
  }
};

module.exports = { purchaseProduct, findStudent, PurchaseError };
