import { useEffect, useState } from 'react';
import {
  getTeachers,
  addTeacher,
  updateTeacher,
  deleteTeacher,
  getGroups,
} from '../../services/adminApi';
import Modal from '../../components/admin/Modal';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import TeacherForm from '../../components/admin/TeacherForm';
import TeacherCard from '../../components/admin/TeacherCard';

export default function AdminTeachers() {
  const [teachers, setTeachers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [deletingTeacher, setDeletingTeacher] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  async function loadData() {
    try {
      setLoading(true);
      setError(null);
      const [t, g] = await Promise.all([getTeachers(), getGroups()]);
      setTeachers(Array.isArray(t) ? t : []);
      setGroups(Array.isArray(g) ? g : []);
    } catch (err) {
      console.error("Ustozlarni yuklashda xatolik:", err);
      setError("Ma'lumotlarni yuklab bo'lmadi. Tarmoqni tekshiring.");
      showToast("Ma'lumotlarni yuklab bo'lmadi", "error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleTeacherSubmit(values) {
    setIsSubmitting(true);
    try {
      const teacherId = editingTeacher?.id || editingTeacher?._id;

      if (editingTeacher && teacherId) {
        await updateTeacher(teacherId, values);
        showToast("Ustoz muvaffaqiyatli tahrirlandi!");
      } else {
        await addTeacher(values);
        showToast("Yangi ustoz muvaffaqiyatli qo'shildi!");
      }

      setIsTeacherModalOpen(false);
      setEditingTeacher(null);
      await loadData();
    } catch (err) {
      console.error("Ustozni saqlashda xatolik:", err);
      const msg = err?.response?.data?.message || err?.message || "Ustozni saqlab bo'lmadi";
      showToast(msg, "error");
      throw new Error(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteTeacherConfirm() {
    setIsSubmitting(true);
    try {
      const teacherId = deletingTeacher?.id || deletingTeacher?._id;
      if (teacherId) {
        await deleteTeacher(teacherId);
        showToast("Ustoz muvaffaqiyatli o'chirildi!");
      }
      setDeletingTeacher(null);
      await loadData();
    } catch (err) {
      console.error("Ustozni o'chirishda xatolik:", err);
      const msg = err?.message || "O'chirishda xatolik yuz berdi";
      showToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  const deletingTeacherId = deletingTeacher?.id || deletingTeacher?._id;
  const affectedGroupsCount = deletingTeacher
    ? groups.filter((g) => (g.teacherId || g.teacher?._id || g.teacher) === deletingTeacherId).length
    : 0;

  return (
    <div className="flex flex-col gap-8 relative">
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all ${toast.type === 'error' ? 'bg-red-500' : 'bg-emerald-500'}`}>
          <span>{toast.type === 'error' ? '⚠️' : '✅'}</span>
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1B365D] dark:text-white">
            Ustozlar boshqaruvi
          </h1>
          <p className="mt-1 text-sm text-gray-400 dark:text-slate-400">
            Real vaqtda ustozlarni ro'yxatdan o'tkazish, tahrirlash va boshqarish
          </p>
        </div>
        <button
          onClick={() => {
            setEditingTeacher(null);
            setIsTeacherModalOpen(true);
          }}
          className="rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-colors hover:bg-orange-600 active:scale-95"
        >
          + Yangi ustoz
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Teachers Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-36 animate-pulse rounded-2xl bg-gray-100 dark:bg-slate-800" />
            ))
          : teachers.length === 0 ? (
              <div className="col-span-full py-12 text-center text-gray-400 dark:text-slate-500">
                Hozircha ustozlar mavjud emas. Yangi ustoz qo'shing.
              </div>
            ) : (
              teachers.map((teacher, index) => (
                <TeacherCard
                  key={teacher.id || teacher._id || index}
                  teacher={teacher}
                  onEdit={(t) => {
                    setEditingTeacher(t);
                    setIsTeacherModalOpen(true);
                  }}
                  onDelete={(t) => setDeletingTeacher(t)}
                />
              ))
            )}
      </div>

      {/* Teacher Modal */}
      <Modal
        open={isTeacherModalOpen}
        onClose={() => {
          setIsTeacherModalOpen(false);
          setEditingTeacher(null);
        }}
        title={editingTeacher ? 'Ustozni tahrirlash' : "Yangi ustoz qo'shish"}
      >
        <TeacherForm
          initialValues={editingTeacher}
          onSubmit={handleTeacherSubmit}
          onCancel={() => {
            setIsTeacherModalOpen(false);
            setEditingTeacher(null);
          }}
          isSubmitting={isSubmitting}
        />
      </Modal>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={Boolean(deletingTeacher)}
        title="Ustozni o'chirish"
        message={
          affectedGroupsCount > 0
            ? `Diqqat: "${deletingTeacher?.name}" o'chirilsa, unga bog'langan ${affectedGroupsCount} ta guruh ustozsiz qoladi. Davom etasizmi?`
            : `"${deletingTeacher?.name}" haqiqatan ham o'chirilsinmi?`
        }
        confirmLabel="Ha, o'chirish"
        onConfirm={handleDeleteTeacherConfirm}
        onCancel={() => setDeletingTeacher(null)}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
