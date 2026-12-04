import api, { getStudentByTelegramId, getTelegramId } from './api';

export { getTelegramId };

// Eski nom bilan ham ishlasin
export const getCurrentStudentId = getTelegramId;

/* -------------------------------------------------------------------------- */
/* Darajalar (YAGONA manba) — Dashboard va Profile shu yerdan oladi            */
/* -------------------------------------------------------------------------- */

// 0–499 XP = Bronze, 500–999 XP = Silver, 1000+ XP = Gold.
// Chegaralarni o'zgartirish yoki daraja qo'shish uchun faqat shu ro'yxatni tahrirlang.
export const LEVELS = [
  { name: 'Bronze', min: 0 },
  { name: 'Silver', min: 500 },
  { name: 'Gold', min: 1000 },
];

// XP bo'yicha daraja, keyingi darajagacha qolgan XP va joriy daraja ichidagi progress (0–100)
export const getLevelInfo = (rawXp) => {
  const xp = Math.max(0, Math.floor(Number(rawXp) || 0));

  let index = 0;
  LEVELS.forEach((level, i) => {
    if (xp >= level.min) index = i;
  });

  const current = LEVELS[index];
  const next = LEVELS[index + 1] || null;

  return {
    xp,
    tier: current.name,
    nextTier: next ? next.name : null,
    nextAt: next ? next.min : null,
    remaining: next ? next.min - xp : 0,
    progress: next ? Math.round(((xp - current.min) / (next.min - current.min)) * 100) : 100,
  };
};

/* -------------------------------------------------------------------------- */
/* Yordamchilar                                                               */
/* -------------------------------------------------------------------------- */

// Guruh nomlarini solishtirish: katta-kichik harf, ortiqcha bo'shliqlar e'tiborga olinmaydi
export const normalizeGroup = (value) =>
  String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

// Backend "guruh yo'q" holatini shu so'zlar bilan qaytaradi
const NO_GROUP = new Set(['', 'guruhsiz', "noma'lum", 'biriktirilmagan']);
const hasGroup = (group) => !NO_GROUP.has(normalizeGroup(group));

const unwrapObject = (res) => res?.data?.data || res?.data || res;

const unwrapList = (res) => {
  const body = res?.data?.data || res?.data || res;
  return Array.isArray(body) ? body : [];
};

const byXpThenName = (a, b) =>
  b.xp - a.xp || String(a.name || '').localeCompare(String(b.name || ''));

const normalizeTransactions = (list) =>
  (Array.isArray(list) ? list : []).map((tx, i) => {
    const amount = Number(tx?.amount) || 0;
    return {
      id: tx?.id || tx?._id || `tx-${i}`,
      title: tx?.title || tx?.reason || (amount >= 0 ? "XP qo'shildi" : 'XP ayirildi'),
      amount,
      type: amount >= 0 ? 'plus' : 'minus',
      date: tx?.date || tx?.createdAt || null,
    };
  });

/* -------------------------------------------------------------------------- */
/* API                                                                        */
/* -------------------------------------------------------------------------- */

// 1. Joriy o'quvchining profili (XP — bazadagi haqiqiy qiymat)
export const getStudentProfile = async () => {
  const telegramId = getTelegramId();

  if (!telegramId) {
    const err = new Error('Telegram ID topilmadi. Mini App bot ichidagi web_app tugmasi orqali ochilishi kerak.');
    err.code = 'NO_TELEGRAM_ID';
    throw err;
  }

  try {
    const res = await getStudentByTelegramId(telegramId);
    const data = unwrapObject(res) || {};

    const { xp, tier } = getLevelInfo(data.xp ?? data.points ?? 0);

    return {
      id: String(data._id || data.id || ''),
      telegramId,
      name: data.fullName || data.name || "O'quvchi",
      phone: data.phone,
      group: data.group,
      xp,
      tier,
      transactions: normalizeTransactions(data.transactions),
    };
  } catch (error) {
    if (error?.response?.status === 404) {
      const err = new Error("Siz hali talaba sifatida bog'lanmagansiz, admin bilan bog'laning.");
      err.code = 'NOT_LINKED';
      throw err;
    }
    throw error;
  }
};

// 2. Guruh reytingi (XP kamayish tartibida). Guruh nomi katta-kichik harfga sezgir emas.
export const getGroupLeaderboard = async (groupName) => {
  const res = await api.get('/students', { params: { group: groupName || '' } });
  const wanted = normalizeGroup(groupName);

  return unwrapList(res)
    // Backend eski versiyada bo'lsa ham to'g'ri ishlashi uchun mijoz tomonda ham filtrlaymiz
    .filter((s) => s?.group === undefined || normalizeGroup(s.group) === wanted)
    .map((s) => {
      const name = s.fullName || s.name || "O'quvchi";
      return {
        ...s,
        id: String(s._id || s.id),
        name,
        fullName: name,
        xp: getLevelInfo(s.xp ?? s.points ?? 0).xp,
      };
    })
    .sort(byXpThenName);
};

// 3. "Asosiy" va "Profil" sahifalari uchun YAGONA yuklovchi:
//    bir xil profil, bir xil daraja, bir xil o'rin va bir xil tranzaksiyalar.
export const getStudentOverview = async () => {
  const profile = await getStudentProfile(); // NO_TELEGRAM_ID / NOT_LINKED xatolarini tashlaydi
  const level = getLevelInfo(profile.xp);

  let leaderboard = [];
  let rank = null;
  let totalInGroup = 0;

  if (hasGroup(profile.group)) {
    try {
      leaderboard = await getGroupLeaderboard(profile.group);
    } catch (e) {
      console.warn("Guruh reytingini olib bo'lmadi:", e);
    }

    // O'quvchining o'z qatori har doim profil XP si bilan chiqadi (bitta manba)
    const self = {
      id: profile.id,
      name: profile.name,
      fullName: profile.name,
      phone: profile.phone,
      group: profile.group,
      xp: level.xp,
    };
    const hasSelf = leaderboard.some((s) => s.id === profile.id);
    leaderboard = (hasSelf
      ? leaderboard.map((s) => (s.id === profile.id ? { ...s, xp: level.xp } : s))
      : [...leaderboard, self]
    ).sort(byXpThenName);

    rank = leaderboard.findIndex((s) => s.id === profile.id) + 1;
    totalInGroup = leaderboard.length;
  }

  return {
    profile: { ...profile, xp: level.xp, tier: level.tier },
    level,
    leaderboard,
    rank,
    totalInGroup,
    transactions: profile.transactions,
  };
};

// 4. Do'kondan xarid: backend POST /api/products/buy (studentId = Telegram ID yoki Mongo _id, productId).
//    Narx serverda mahsulotdan olinadi, shuning uchun xpCost yuborilmaydi (eski chaqiruvlar buzilmasligi uchun parametr qoldirilgan).
export const buyProduct = async (productId, xpCost) => { // eslint-disable-line no-unused-vars
  const studentId = getTelegramId();
  const res = await api.post('/products/buy', { studentId, productId });
  return res?.data || { success: true };
};
