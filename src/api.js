import axios from 'axios';

// Render backend bazaviy manzili
const API_URL = 'https://usa-backend-7teh.onrender.com/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Token bo'lsa avtomatik so'rovga qo'shib yuboradi
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // /students/profile ni qaysi komponent chaqirmasin, Telegram ID har doim qo'shib yuboriladi
    const url = String(config.url || '');
    if (url.startsWith('/students/profile') && !url.includes('telegram_id')) {
      const tgId = getTelegramId();
      if (tgId) {
        config.params = { ...(config.params || {}), telegram_id: tgId };
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ==========================================
// 1. TALABALAR (STUDENTS) API
// ==========================================
// Telegram ID'ni topish: WebApp -> initData -> ?telegram_id= (faqat test) -> localStorage
export const getTelegramId = () => {
  const tg = window.Telegram?.WebApp;

  const direct = tg?.initDataUnsafe?.user?.id;
  if (direct) return String(direct);

  try {
    const user = tg?.initData ? new URLSearchParams(tg.initData).get('user') : null;
    const id = user ? JSON.parse(user)?.id : null;
    if (id) return String(id);
  } catch (_) { /* e'tiborsiz */ }

  const fromUrl = new URLSearchParams(window.location.search).get('telegram_id');
  if (fromUrl) {
    localStorage.setItem('unisphere_telegram_id', fromUrl);
    return fromUrl;
  }
  return localStorage.getItem('unisphere_telegram_id') || null;
};

// Backendda mavjud route: GET /api/students/telegram/:telegramId
export const getStudentByTelegramId = (telegramId) =>
  api.get(`/students/telegram/${encodeURIComponent(telegramId)}`);

// ID berilmasa, o'zi Telegram'dan oladi (Profile.jsx argumentsiz chaqirardi -> 400 xatosi shundan edi)
export const getStudentProfile = (telegramId = getTelegramId()) => {
  if (!telegramId) {
    const err = new Error("Telegram ID topilmadi. Mini App botdagi web_app tugmasi orqali ochilishi kerak.");
    err.code = 'NO_TELEGRAM_ID';
    return Promise.reject(err);
  }
  return getStudentByTelegramId(telegramId);
};

// Guruh reytingi uchun (Profile.jsx shuni qidirardi, lekin u yo'q edi)
export const getLeaderboard = (group) => api.get('/students', { params: group ? { group } : {} });
export const getStudents = getLeaderboard;
export const getStudentById = (id) => api.get(`/students/${id}`);
export const createStudent = (data) => api.post('/students', data);
export const updateStudent = (id, data) => api.put(`/students/${id}`, data);
export const deleteStudent = (id) => api.delete(`/students/${id}`);

// ==========================================
// 2. USTOZLAR (TEACHERS) API
// ==========================================
export const getTeachers = () => api.get('/teachers');
export const getTeacherById = (id) => api.get(`/teachers/${id}`);
export const createTeacher = (data) => api.post('/teachers', data);
export const updateTeacher = (id, data) => api.put(`/teachers/${id}`, data);
export const deleteTeacher = (id) => api.delete(`/teachers/${id}`);

// ==========================================
// 3. GURUHLAR (GROUPS) API
// ==========================================
export const getGroups = () => api.get('/groups');
export const getGroupById = (id) => api.get(`/groups/${id}`);
export const createGroup = (data) => api.post('/groups', data);
export const updateGroup = (id, data) => api.put(`/groups/${id}`, data);
export const deleteGroup = (id) => api.delete(`/groups/${id}`);

// ==========================================
// 4. OMBOR / MAHSULOTLAR (PRODUCTS) API
// ==========================================
export const getProducts = () => api.get('/products');
export const getProductById = (id) => api.get(`/products/${id}`);
export const createProduct = (data) => api.post('/products', data);
export const updateProduct = (id, data) => api.put(`/products/${id}`, data);
export const deleteProduct = (id) => api.delete(`/products/${id}`);
export const buyProduct = (data) => api.post('/products/buy', data);

export default api;