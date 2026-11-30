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
    return config;
  },
  (error) => Promise.reject(error)
);

// ==========================================
// 1. TALABALAR (STUDENTS) API
// ==========================================
export const getStudentProfile = (telegramId) => {
  if (telegramId) {
    return api.get(`/students/profile/${telegramId}`);
  }
  return api.get('/students/profile');
};

export const getStudentByTelegramId = (telegramId) => api.get(`/students/telegram/${telegramId}`);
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