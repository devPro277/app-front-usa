import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getTeachers,
  getGroups,
  getStudents,
  updateStudent,
  createTeacher,
  updateTeacher,
  deleteTeacher,
  createGroup,
  updateGroup,
  deleteGroup,
} from '../../services/api';
import Modal from '../../components/admin/Modal';
import ConfirmDialog from '../../components/admin/ConfirmDialog';

// Dashboard shu hodisani eshitib, sonlarini darhol yangilaydi
const DATA_CHANGED_EVENT = 'admin:data-changed';

const getId = (item) => item?._id || item?.id || null;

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

// O'quvchi guruhga nom (string) orqali bog'langan: bo'sh joy va harf registri e'tiborga olinmaydi
const normName = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

const studentName = (student) => student?.fullName || student?.name || '';
const studentXp = (student) => student?.xp ?? student?.points ?? 0;

const errMsg = (err, fallback) => err?.response?.data?.message || err?.message || fallback;

// Guruhdagi teacher: populate qilingan obyekt, oddiy ID yoki null bo'lishi mumkin
const teacherIdOf = (group) => {
  const t = group?.teacher;
  if (!t) return null;
  return typeof t === 'object' ? getId(t) : t;
};

function resolveTeacher(group, teachers) {
  const t = group?.teacher;
  if (!t) return null;
  if (typeof t === 'object') return t;
  return teachers.find((x) => getId(x) === t) || null;
}

const inputCls =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-[#1B365D] outline-none transition-colors placeholder:text-gray-300 focus:border-orange-500 dark:border-slate-600 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500';
const labelCls = 'mb-1 block text-xs font-semibold text-gray-500 dark:text-slate-400';

/* -------------------------------------------------------------------------- */
/* Formalar                                                                   */
/* -------------------------------------------------------------------------- */

function FormFooter({ onCancel, isSubmitting, submitLabel }) {
  return (
    <div className="mt-2 flex justify-end gap-2">
      <button
        type="button"
        onClick={onCancel}
        disabled={isSubmitting}
        className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
      >
        Bekor qilish
      </button>
      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-colors hover:bg-orange-600 disabled:opacity-60"
      >
        {isSubmitting ? 'Saqlanmoqda...' : submitLabel}
      </button>
    </div>
  );
}

function TeacherEditor({ initial, onSubmit, onCancel, isSubmitting }) {
  const [values, setValues] = useState({
    name: initial?.name || '',
    phone: initial?.phone || '',
    subject: initial?.subject || '',
    telegramChatId: initial?.telegramChatId || '',
  });
  const [formError, setFormError] = useState('');

  const setField = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    if (!values.name.trim()) {
      setFormError('Ustoz ismini kiriting');
      return;
    }
    setFormError('');
    try {
      await onSubmit({
        name: values.name.trim(),
        phone: values.phone.trim(),
        subject: values.subject.trim(),
        telegramChatId: values.telegramChatId.trim(),
      });
    } catch (err) {
      setFormError(errMsg(err, "Ustozni saqlab bo'lmadi"));
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label className={labelCls}>Ism familiya *</label>
        <input className={inputCls} value={values.name} onChange={setField('name')} placeholder="Masalan: Aziza Karimova" autoFocus />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Telefon</label>
          <input className={inputCls} value={values.phone} onChange={setField('phone')} placeholder="+998 90 123 45 67" />
        </div>
        <div>
          <label className={labelCls}>Fan / yo'nalish</label>
          <input className={inputCls} value={values.subject} onChange={setField('subject')} placeholder="Masalan: Python, Shaxmat" />
        </div>
      </div>
      <div>
        <label className={labelCls}>Telegram chat ID</label>
        <input className={inputCls} value={values.telegramChatId} onChange={setField('telegramChatId')} placeholder="Ixtiyoriy" />
      </div>
      {formError && <p className="text-sm font-medium text-red-500">{formError}</p>}
      <FormFooter onCancel={onCancel} isSubmitting={isSubmitting} submitLabel={initial ? 'Saqlash' : "Qo'shish"} />
    </form>
  );
}

function GroupEditor({ initial, teachers, onSubmit, onCancel, isSubmitting }) {
  const initialTeacherId = teacherIdOf(initial) || '';
  const [values, setValues] = useState({
    name: initial?.name || '',
    teacherId: teachers.some((t) => getId(t) === initialTeacherId) ? initialTeacherId : '',
    schedule: initial?.schedule || '',
    room: initial?.room || '',
  });
  const [formError, setFormError] = useState('');

  const setField = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    if (!values.name.trim()) {
      setFormError('Guruh nomini kiriting');
      return;
    }
    setFormError('');
    try {
      await onSubmit({
        name: values.name.trim(),
        // Backend `teacher` maydonini kutadi; bo'sh bo'lsa guruh ustozsiz saqlanadi
        teacher: values.teacherId || null,
        schedule: values.schedule.trim(),
        room: values.room.trim(),
      });
    } catch (err) {
      setFormError(errMsg(err, "Guruhni saqlab bo'lmadi"));
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label className={labelCls}>Guruh nomi *</label>
        <input className={inputCls} value={values.name} onChange={setField('name')} placeholder="Masalan: Python-1" autoFocus />
      </div>
      <div>
        <label className={labelCls}>Ustoz</label>
        <select className={inputCls} value={values.teacherId} onChange={setField('teacherId')}>
          <option value="">— Ustoz biriktirilmagan —</option>
          {teachers.map((t) => (
            <option key={getId(t)} value={getId(t)}>
              {t.name}
              {t.subject ? ` (${t.subject})` : ''}
            </option>
          ))}
        </select>
        {teachers.length === 0 && (
          <p className="mt-1 text-xs text-gray-400 dark:text-slate-500">
            Hozircha ustozlar yo'q — avval "+ Yangi ustoz" tugmasi orqali qo'shing yoki guruhni ustozsiz saqlang.
          </p>
        )}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Dars jadvali</label>
          <input className={inputCls} value={values.schedule} onChange={setField('schedule')} placeholder="Du-Chor-Ju 18:00" />
        </div>
        <div>
          <label className={labelCls}>Xona</label>
          <input className={inputCls} value={values.room} onChange={setField('room')} placeholder="Masalan: 3-xona" />
        </div>
      </div>
      {formError && <p className="text-sm font-medium text-red-500">{formError}</p>}
      <FormFooter onCancel={onCancel} isSubmitting={isSubmitting} submitLabel={initial ? 'Saqlash' : 'Yaratish'} />
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Ro'yxat elementlari                                                        */
/* -------------------------------------------------------------------------- */

function RowActions({ onEdit, onDelete }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <button
        onClick={onEdit}
        className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-[#1B365D] transition-colors hover:bg-gray-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        Tahrirlash
      </button>
      <button
        onClick={onDelete}
        className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-500 transition-colors hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/40"
      >
        O'chirish
      </button>
    </div>
  );
}

function SectionCard({ title, count, action, children }) {
  return (
    <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-card dark:border-slate-700 dark:bg-slate-800">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-[#1B365D] dark:text-white">
          {title}
          <span className="rounded-full bg-gray-100 px-2 py-0.5 font-mono text-xs font-semibold text-gray-500 dark:bg-slate-700 dark:text-slate-300">
            {count}
          </span>
        </h2>
        {action}
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

const itemCls =
  'flex items-start justify-between gap-3 rounded-xl border border-gray-100 p-4 dark:border-slate-700';

function Skeletons({ n }) {
  return Array.from({ length: n }).map((_, i) => (
    <div key={i} className="h-20 animate-pulse rounded-xl bg-gray-100 dark:bg-slate-700/50" />
  ));
}

function StudentsPanel({ students, failed }) {
  return (
    <div className="border-t border-gray-100 bg-gray-50/60 px-4 py-3 dark:border-slate-700 dark:bg-slate-900/40">
      {failed ? (
        <p className="py-2 text-center text-sm text-red-500">O'quvchilarni yuklab bo'lmadi</p>
      ) : students.length === 0 ? (
        <p className="py-2 text-center text-sm text-gray-400 dark:text-slate-500">
          Bu guruhda hozircha o'quvchilar yo'q
        </p>
      ) : (
        // Faqat ko'rish uchun: Tahrirlash/O'chirish tugmalari yo'q
        <ul className="divide-y divide-gray-100 dark:divide-slate-700">
          {students.map((student) => (
            <li key={getId(student)} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[#1B365D] dark:text-white">
                  {studentName(student)}
                </p>
                <p className="font-mono text-xs text-gray-400 dark:text-slate-500">
                  {student.phone || '—'}
                </p>
              </div>
              <span className="shrink-0 text-sm font-bold text-orange-500">{studentXp(student)} XP</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GroupCard({ group, teacher, students, studentsFailed, isOpen, onToggle, onEdit, onDelete }) {
  const meta = [group.schedule && `🕒 ${group.schedule}`, group.room && `🚪 ${group.room}`]
    .filter(Boolean)
    .join('  ·  ');

  return (
    <div className="rounded-xl border border-gray-100 dark:border-slate-700">
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0 flex-1">
          {/* Guruh nomi, badge va strelka — bitta bosiladigan sarlavha */}
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={isOpen}
            className="flex w-full items-center gap-2 text-left"
          >
            <span className="truncate font-semibold text-[#1B365D] dark:text-white">{group.name}</span>
            <span
              title="O'quvchilar soni"
              className="shrink-0 rounded-full bg-orange-50 px-2 py-0.5 font-mono text-xs font-semibold text-orange-600 dark:bg-orange-500/10 dark:text-orange-400"
            >
              👥 {studentsFailed ? '–' : students.length}
            </span>
            <span
              aria-hidden="true"
              className={`shrink-0 text-xs text-gray-400 transition-transform dark:text-slate-500 ${
                isOpen ? 'rotate-180' : ''
              }`}
            >
              ▼
            </span>
          </button>
          {teacher ? (
            <p className="mt-1 text-sm text-gray-600 dark:text-slate-300">
              👩‍🏫 {teacher.name}
              {teacher.subject ? ` · ${teacher.subject}` : ''}
              {teacher.phone ? ` · ${teacher.phone}` : ''}
            </p>
          ) : (
            <p className="mt-1 text-sm italic text-gray-400 dark:text-slate-500">Ustoz biriktirilmagan</p>
          )}
          {meta && <p className="mt-1 text-xs text-gray-400 dark:text-slate-500">{meta}</p>}
        </div>
        <RowActions onEdit={onEdit} onDelete={onDelete} />
      </div>
      {isOpen && <StudentsPanel students={students} failed={studentsFailed} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Sahifa                                                                     */
/* -------------------------------------------------------------------------- */

export default function AdminGroups() {
  const [teachers, setTeachers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [students, setStudents] = useState([]);
  const [studentsFailed, setStudentsFailed] = useState(false);
  const [expanded, setExpanded] = useState({}); // { [groupId]: true } — ochiq accordionlar
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [groupModal, setGroupModal] = useState({ open: false, item: null });
  const [teacherModal, setTeacherModal] = useState({ open: false, item: null });
  const [deleting, setDeleting] = useState(null); // { type: 'group' | 'teacher', item }
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // silent=true: o'zgarishdan keyin skeleton ko'rsatmasdan ro'yxatni jimgina yangilaydi
  const loadData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    const [t, g, st] = await Promise.allSettled([getTeachers(), getGroups(), getStudents()]);

    if (t.status === 'fulfilled') setTeachers(toList(t.value));
    else console.error("Ustozlarni yuklashda xatolik:", t.reason);

    if (g.status === 'fulfilled') setGroups(toList(g.value));
    else console.error("Guruhlarni yuklashda xatolik:", g.reason);

    if (st.status === 'fulfilled') {
      setStudents(toList(st.value));
      setStudentsFailed(false);
    } else {
      console.error("O'quvchilarni yuklashda xatolik:", st.reason);
      setStudentsFailed(true);
    }

    const failed = [];
    if (t.status === 'rejected') failed.push('ustozlar');
    if (g.status === 'rejected') failed.push('guruhlar');
    if (st.status === 'rejected') failed.push("o'quvchilar");
    setError(failed.length ? `Ro'yxatni yuklab bo'lmadi: ${failed.join(', ')}. Tarmoqni tekshiring.` : null);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Guruh nomi (normallashtirilgan) -> shu guruhdagi o'quvchilar
  const studentsByGroup = useMemo(() => {
    const map = new Map();
    students.forEach((student) => {
      const key = normName(student?.group);
      if (!key) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(student);
    });
    map.forEach((list) => list.sort((a, b) => studentName(a).localeCompare(studentName(b))));
    return map;
  }, [students]);

  const studentsOf = (group) => studentsByGroup.get(normName(group?.name)) || [];

  const toggleGroup = (id) => setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  // Har bir o'zgarishdan keyin: ro'yxatlarni yangilaymiz va Dashboard'ga xabar beramiz
  async function refreshAfterChange() {
    await loadData({ silent: true });
    window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
  }

  /* ---------------------------- Ustoz amallari ---------------------------- */

  async function handleTeacherSubmit(values) {
    const id = getId(teacherModal.item);
    setIsSubmitting(true);
    try {
      if (id) await updateTeacher(id, values);
      else await createTeacher(values);
    } finally {
      setIsSubmitting(false);
    }
    setTeacherModal({ open: false, item: null });
    showToast(id ? 'Ustoz muvaffaqiyatli tahrirlandi!' : "Yangi ustoz muvaffaqiyatli qo'shildi!");
    await refreshAfterChange();
  }

  /* ---------------------------- Guruh amallari ---------------------------- */

  async function handleGroupSubmit(payload) {
    const id = getId(groupModal.item);
    const oldName = String(groupModal.item?.name || '').trim();
    let notMoved = 0;

    setIsSubmitting(true);
    try {
      if (id) await updateGroup(id, payload);
      else await createGroup(payload);

      // O'quvchilar guruhga nom orqali bog'langan: nom o'zgarsa, ularning `group` maydoni ham
      // yangilanmasa, ular guruhdan "yo'qolib" qoladi.
      if (id && oldName && oldName !== payload.name) {
        const moving = studentsByGroup.get(normName(oldName)) || [];
        const results = await Promise.allSettled(
          moving.map((student) =>
            updateStudent(getId(student), {
              ...(studentName(student) && { fullName: studentName(student) }),
              ...(student.phone && { phone: student.phone }),
              group: payload.name,
            })
          )
        );
        notMoved = results.filter((r) => r.status === 'rejected').length;
      }
    } finally {
      setIsSubmitting(false);
    }

    setGroupModal({ open: false, item: null });
    if (notMoved > 0) {
      showToast(`Guruh saqlandi, lekin ${notMoved} ta o'quvchining guruh nomi yangilanmadi`, 'error');
    } else {
      showToast(id ? 'Guruh muvaffaqiyatli tahrirlandi!' : 'Yangi guruh muvaffaqiyatli yaratildi!');
    }
    await refreshAfterChange();
  }

  /* ------------------------------ O'chirish ------------------------------- */

  async function handleDeleteConfirm() {
    if (!deleting) return;
    const { type, item } = deleting;
    const id = getId(item);
    setIsSubmitting(true);
    try {
      if (type === 'group') await deleteGroup(id);
      else await deleteTeacher(id);
      setDeleting(null);
      showToast(type === 'group' ? "Guruh muvaffaqiyatli o'chirildi!" : "Ustoz muvaffaqiyatli o'chirildi!");
      await refreshAfterChange();
    } catch (err) {
      console.error("O'chirishda xatolik:", err);
      showToast(errMsg(err, "O'chirishda xatolik yuz berdi"), 'error');
    } finally {
      setIsSubmitting(false);
    }
  }

  const deletingId = getId(deleting?.item);
  const affectedGroups =
    deleting?.type === 'teacher' ? groups.filter((g) => teacherIdOf(g) === deletingId).length : 0;

  const deleteMessage = !deleting
    ? ''
    : deleting.type === 'group'
      ? studentsOf(deleting.item).length > 0
        ? `"${deleting.item?.name}" guruhi haqiqatan ham o'chirilsinmi? Guruhdagi ${studentsOf(deleting.item).length} ta o'quvchi o'chirilmaydi.`
        : `"${deleting.item?.name}" guruhi haqiqatan ham o'chirilsinmi?`
      : affectedGroups > 0
        ? `Diqqat: "${deleting.item?.name}" o'chirilsa, unga biriktirilgan ${affectedGroups} ta guruh ustozsiz qoladi. Davom etasizmi?`
        : `"${deleting.item?.name}" haqiqatan ham o'chirilsinmi?`;

  return (
    <div className="relative flex flex-col gap-8">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed right-5 top-5 z-[60] flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all ${
            toast.type === 'error' ? 'bg-red-500' : 'bg-emerald-500'
          }`}
        >
          <span>{toast.type === 'error' ? '⚠️' : '✅'}</span>
          <span>{toast.message}</span>
        </div>
      )}

      {/* Sarlavha */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1B365D] dark:text-white">
            Ustozlar va Guruhlar
          </h1>
          <p className="mt-1 text-sm text-gray-400 dark:text-slate-400">
            Guruhlar, ustozlar va ularning bog'lamasini boshqarish
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTeacherModal({ open: true, item: null })}
            className="rounded-xl border border-orange-500 bg-white px-4 py-2.5 text-sm font-semibold text-orange-600 transition-colors hover:bg-orange-50 active:scale-95 dark:bg-transparent dark:text-orange-400 dark:hover:bg-orange-500/10"
          >
            + Yangi ustoz
          </button>
          <button
            onClick={() => setGroupModal({ open: true, item: null })}
            className="rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-colors hover:bg-orange-600 active:scale-95"
          >
            + Yangi guruh
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          <span>{error}</span>
          <button
            onClick={() => loadData()}
            className="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-600"
          >
            Qayta urinish
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Guruhlar ro'yxati */}
        <SectionCard title="Guruhlar ro'yxati" count={groups.length}>
          {loading ? (
            <Skeletons n={3} />
          ) : groups.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-400 dark:text-slate-500">
              Hozircha guruhlar mavjud emas. "+ Yangi guruh" tugmasi orqali qo'shing.
            </div>
          ) : (
            groups.map((group) => {
              const gid = getId(group);
              return (
                <GroupCard
                  key={gid}
                  group={group}
                  teacher={resolveTeacher(group, teachers)}
                  students={studentsOf(group)}
                  studentsFailed={studentsFailed}
                  isOpen={Boolean(expanded[gid])}
                  onToggle={() => toggleGroup(gid)}
                  onEdit={() => setGroupModal({ open: true, item: group })}
                  onDelete={() => setDeleting({ type: 'group', item: group })}
                />
              );
            })
          )}
        </SectionCard>

        {/* Ustozlar ro'yxati */}
        <SectionCard title="Ustozlar ro'yxati" count={teachers.length}>
          {loading ? (
            <Skeletons n={3} />
          ) : teachers.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-400 dark:text-slate-500">
              Hozircha ustozlar mavjud emas. "+ Yangi ustoz" tugmasi orqali qo'shing.
            </div>
          ) : (
            teachers.map((teacher) => {
              const tid = getId(teacher);
              const teacherGroups = groups.filter((g) => teacherIdOf(g) === tid);
              const contact = [teacher.subject, teacher.phone].filter(Boolean).join(' · ');
              return (
                <div key={tid} className={itemCls}>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#1B365D] dark:text-white">{teacher.name}</p>
                    {contact && (
                      <p className="mt-1 text-sm text-gray-600 dark:text-slate-300">{contact}</p>
                    )}
                    <p className="mt-1 text-xs text-gray-400 dark:text-slate-500">
                      {teacherGroups.length > 0
                        ? `Guruhlari (${teacherGroups.length}): ${teacherGroups.map((g) => g.name).join(', ')}`
                        : 'Guruh biriktirilmagan'}
                    </p>
                  </div>
                  <RowActions
                    onEdit={() => setTeacherModal({ open: true, item: teacher })}
                    onDelete={() => setDeleting({ type: 'teacher', item: teacher })}
                  />
                </div>
              );
            })
          )}
        </SectionCard>
      </div>

      {/* Guruh modali (har ochilganda yangidan mount bo'ladi — forma tozalanadi) */}
      {groupModal.open && (
        <Modal
          open
          onClose={() => setGroupModal({ open: false, item: null })}
          title={groupModal.item ? 'Guruhni tahrirlash' : 'Yangi guruh ochish'}
        >
          <GroupEditor
            initial={groupModal.item}
            teachers={teachers}
            onSubmit={handleGroupSubmit}
            onCancel={() => setGroupModal({ open: false, item: null })}
            isSubmitting={isSubmitting}
          />
        </Modal>
      )}

      {/* Ustoz modali */}
      {teacherModal.open && (
        <Modal
          open
          onClose={() => setTeacherModal({ open: false, item: null })}
          title={teacherModal.item ? 'Ustozni tahrirlash' : "Yangi ustoz qo'shish"}
        >
          <TeacherEditor
            initial={teacherModal.item}
            onSubmit={handleTeacherSubmit}
            onCancel={() => setTeacherModal({ open: false, item: null })}
            isSubmitting={isSubmitting}
          />
        </Modal>
      )}

      {/* O'chirishni tasdiqlash */}
      <ConfirmDialog
        open={Boolean(deleting)}
        title={deleting?.type === 'teacher' ? "Ustozni o'chirish" : "Guruhni o'chirish"}
        message={deleteMessage}
        confirmLabel="Ha, o'chirish"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleting(null)}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
