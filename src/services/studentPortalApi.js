import api, { getStudentByTelegramId, getTelegramId } from './api';

export { getTelegramId };

// Eski nom bilan ham ishlasin
export const getCurrentStudentId = getTelegramId;

// 1. Joriy o'quvchining profili
export const getStudentProfile = async () => {
  const telegramId = getTelegramId();

  if (!telegramId) {
    const err = new Error('Telegram ID topilmadi. Mini App bot ichidagi web_app tugmasi orqali ochilishi kerak.');
    err.code = 'NO_TELEGRAM_ID';
    throw err;
  }

  try {
    const res = await getStudentByTelegramId(telegramId);
    const data = res?.data?.data || res?.data;

    const xp = Number(data.xp ?? data.points ?? 0);
    let tier = 'Bronze';
    if (xp >= 500) tier = 'Gold';
    else if (xp >= 250) tier = 'Silver';

    return {
      id: data._id || data.id,
      telegramId,
      name: data.fullName || data.name || "O'quvchi",
      phone: data.phone,
      group: data.group,
      xp,
      tier,
      rank: data.rank,
      totalGroupStudents: data.totalGroupStudents,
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

// 2. Guruh reytingi
export const getGroupLeaderboard = async (groupName) => {
  const res = await api.get(`/students?group=${encodeURIComponent(groupName || '')}`);
  const rawData = res?.data?.data || res?.data;
  if (!Array.isArray(rawData)) return [];
  return rawData
    .map((s) => ({
      id: s._id || s.id,
      name: s.fullName || s.name,
      xp: Number(s.xp ?? s.points ?? 0),
    }))
    .sort((a, b) => b.xp - a.xp);
};

// 3. Do'kondan xarid
// DIQQAT: backendda /api/orders route ulanmagan (server.js'da yo'q). Pastdagi 404 beradi.
export const buyProduct = async (productId, xpCost) => {
  const studentId = getTelegramId();
  const res = await api.post('/orders', { studentId, productId, xpCost });
  return res?.data || { success: true };
};
