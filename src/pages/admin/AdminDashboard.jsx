import { useCallback, useEffect, useRef, useState } from 'react';
import { getStudents, getTeachers, getGroups } from '../../services/api';

// AdminGroups sahifasi har qanday qo'shish/tahrirlash/o'chirishdan keyin shu hodisani yuboradi
const DATA_CHANGED_EVENT = 'admin:data-changed';
const REFRESH_MS = 10000;

const LIST_KEYS = ['data', 'students', 'result', 'items'];

function pickList(obj) {
  if (Array.isArray(obj)) return obj;
  if (!obj || typeof obj !== 'object') return null;
  for (const key of LIST_KEYS) {
    if (Array.isArray(obj[key])) return obj[key];
  }
  return null;
}

// Backend javobi { success, data: [...] } shaklida keladi.
// Axios response, { success, data }, { students: [...] } yoki to'g'ridan-to'g'ri massiv — hammasini o'qiydi.
function toList(res) {
  const body = res && !Array.isArray(res) && res.data !== undefined ? res.data : res;
  return pickList(body) || pickList(body?.data) || [];
}

// O'quvchi hujjatida XP maydoni nomi boshqacha bo'lsa, faqat shu yerni o'zgartiring
const getXp = (student) => Number(student?.xp ?? student?.totalXp ?? student?.points ?? 0) || 0;

const formatValue = (value) =>
  value === null || value === undefined ? '—' : Number(value).toLocaleString('ru-RU');

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(false);
  const mounted = useRef(true);

  const fetchStats = useCallback(async () => {
    // Faqat bazadagi haqiqiy ro'yxatlar so'raladi. Buyurtmalarga oid hech narsa chaqirilmaydi.
    const [students, teachers, groups] = await Promise.allSettled([
      getStudents(),
      getTeachers(),
      getGroups(),
    ]);

    if (!mounted.current) return;

    const results = [students, teachers, groups];
    results
      .filter((r) => r.status === 'rejected')
      .forEach((r) => console.error("Dashboard statistikani olishda xatolik:", r.reason));

    if (results.every((r) => r.status === 'rejected')) {
      setError(true);
      return;
    }
    setError(false);

    // Bitta so'rov muvaffaqiyatsiz bo'lsa, o'sha kartochka eski qiymatini saqlab qoladi
    setStats((prev) => {
      const studentList = students.status === 'fulfilled' ? toList(students.value) : null;
      return {
        totalStudents: studentList ? studentList.length : prev?.totalStudents ?? null,
        totalXp: studentList
          ? studentList.reduce((sum, s) => sum + getXp(s), 0)
          : prev?.totalXp ?? null,
        totalTeachers:
          teachers.status === 'fulfilled' ? toList(teachers.value).length : prev?.totalTeachers ?? null,
        totalGroups:
          groups.status === 'fulfilled' ? toList(groups.value).length : prev?.totalGroups ?? null,
      };
    });
  }, []);

  useEffect(() => {
    mounted.current = true;

    // 1. Sahifa ochilganda darhol yuklaymiz
    fetchStats();

    // 2. Fonda avto-yangilash (tab yashirin bo'lsa so'rov yubormaydi)
    const intervalId = setInterval(() => {
      if (!document.hidden) fetchStats();
    }, REFRESH_MS);

    // 3. Guruh/ustoz o'zgarganda yoki oynaga qaytilganda darhol yangilash
    window.addEventListener(DATA_CHANGED_EVENT, fetchStats);
    window.addEventListener('focus', fetchStats);

    return () => {
      mounted.current = false;
      clearInterval(intervalId);
      window.removeEventListener(DATA_CHANGED_EVENT, fetchStats);
      window.removeEventListener('focus', fetchStats);
    };
  }, [fetchStats]);

  const cards = stats
    ? [
        { label: "Faol o'quvchilar", value: stats.totalStudents, icon: '🎓' },
        { label: 'Ustozlar', value: stats.totalTeachers, icon: '👩‍🏫' },
        { label: 'Guruhlar', value: stats.totalGroups, icon: '📚' },
        { label: 'Muomaladagi XP', value: stats.totalXp, icon: '⚡' },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1B365D] dark:text-white">
          Umumiy ko'rinish
        </h1>
        <p className="mt-1 text-sm text-gray-400 dark:text-slate-400">
          UniSphere Academy — joriy holat
        </p>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          <span>Ma'lumotlarni yuklab bo'lmadi. Tarmoqni tekshiring.</span>
          <button
            onClick={fetchStats}
            className="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-600"
          >
            Qayta urinish
          </button>
        </div>
      )}

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats
          ? cards.map((card) => (
              <div
                key={card.label}
                className="rounded-2xl border border-gray-100 bg-white p-5 shadow-card transition-all hover:border-[#1B365D]/40 dark:border-slate-700 dark:bg-slate-800"
              >
                <span className="text-2xl">{card.icon}</span>
                <p className="mt-4 font-mono text-2xl font-semibold text-[#1B365D] dark:text-white">
                  {formatValue(card.value)}
                </p>
                <p className="mt-1 text-xs text-gray-400 dark:text-slate-400">{card.label}</p>
              </div>
            ))
          : !error &&
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-2xl bg-gray-100 dark:bg-slate-800" />
            ))}
      </div>
    </div>
  );
}
