import { useEffect, useState } from 'react';
import {
  getTeachers,
  getGroups,
  addTeacher,
  addGroup,
  updateGroup,
  deleteGroup,
  getStudents,
} from '../../services/adminApi';
import Modal from '../../components/admin/Modal';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import GroupForm from '../../components/admin/GroupForm';
import TeacherForm from '../../components/admin/TeacherForm';
import GroupAccordion from '../../components/admin/GroupAccordion';

export default function AdminGroups() {
  const [teachers, setTeachers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [deletingGroup, setDeletingGroup] = useState(null);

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
      const [t, g, s] = await Promise.all([
        getTeachers(),
        getGroups(),
        getStudents(),
      ]);
      setTeachers(Array.isArray(t) ? t : []);
      setGroups(Array.isArray(g) ? g : []);
      setStudents(Array.isArray(s) ? s : []);
    } catch (err) {
      console.error("Ma'lumotlarni yuklashda xatolik:", err);
      setError("Guruhlar va ustozlarni yuklab bo'lmadi.");
      showToast("Ma'lumotlarni yuklab bo'lmadi", "error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleGroupSubmit(values) {
    setIsSubmitting(true);
    try {
      const selectedTeacher = teachers.find(
        (t) => (t.id || t._id) === values.teacherId
      );
      
      const payload = {
        ...values,
        teacherName: selectedTeacher ? selectedTeacher.name : (values.teacherName || ''),
      };

      const groupId = editingGroup?.id || editingGroup?._id;

      if (editingGroup && groupId) {
        await updateGroup(groupId, payload);
        showToast("Guruh muvaffaqiyatli tahrirlandi!");
      } else {
        await addGroup(payload);
        showToast("Yangi guruh muvaffaqiyatli yaratildi!");
      }

      setIsGroupModalOpen(false);
      setEditingGroup(null);
      await loadData();
    } catch (err) {
      console.error("Guruhni saqlashda xatolik:", err);
      const msg = err?.response?.data?.message || err?.message || "Guruhni saqlab bo'lmadi";
      showToast(msg, "error");
      throw new Error(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleTeacherSubmit(values) {
    setIsSubmitting(true);
    try {
      await addTeacher(values);

      // Ro'yxatni darhol yangilaymiz: GroupForm dagi ustozlar dropdown'i shu state'dan oziqlanadi
      const t = await getTeachers();
      setTeachers(Array.isArray(t) ? t : []);

      setIsTeacherModalOpen(false);
      showToast("Yangi ustoz muvaffaqiyatli qo'shildi!");
    } catch (err) {
      console.error("Ustozni saqlashda xatolik:", err);
      const msg = err?.response?.data?.message || err?.message || "Ustozni saqlab bo'lmadi";
      showToast(msg, "error");
      throw new Error(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteGroupConfirm() {
    setIsSubmitting(true);
    try {
      const groupId = deletingGroup?.id || deletingGroup?._id;
      if (groupId) {
        await deleteGroup(groupId);
        showToast("Guruh muvaffaqiyatli o'chirildi!");
      }
      setDeletingGroup(null);
      await loadData();
    } catch (err) {
      console.error("Guruhni o'chirishda xatolik:", err);
      showToast("Guruhni o'chirishda xatolik yuz berdi", "error");
    } finally {
      setIsSubmitting(false);
    }
  }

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
            Guruhlar va Ustozlar bog'lamasi
          </h1>
          <p className="mt-1 text-sm text-gray-400 dark:text-slate-400">
            Guruhlar ro'yxati va ularga biriktirilgan ustozlar boshqaruvi
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsTeacherModalOpen(true)}
            className="rounded-xl border border-orange-500 bg-white px-4 py-2.5 text-sm font-semibold text-orange-600 transition-colors hover:bg-orange-50 active:scale-95 dark:bg-transparent dark:text-orange-400 dark:hover:bg-orange-500/10"
          >
            + Yangi ustoz
          </button>
          <button
            onClick={() => {
              setEditingGroup(null);
              setIsGroupModalOpen(true);
            }}
            className="rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-colors hover:bg-orange-600 active:scale-95"
          >
            + Yangi guruh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Groups List */}
      <div className="flex flex-col gap-3">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-2xl bg-gray-100 dark:bg-slate-800" />
            ))
          : groups.length === 0 ? (
              <div className="py-12 text-center text-gray-400 dark:text-slate-500">
                Hozircha guruhlar mavjud emas. Yangi guruh oching.
              </div>
            ) : (
              groups.map((group, index) => (
                <GroupAccordion
                  key={group.id || group._id || index}
                  group={group}
                  students={students}
                  onEdit={(g) => {
                    setEditingGroup(g);
                    setIsGroupModalOpen(true);
                  }}
                  onDelete={(g) => setDeletingGroup(g)}
                />
              ))
            )}
      </div>

      {/* Group Modal with Teacher Dropdown */}
      <Modal
        open={isGroupModalOpen}
        onClose={() => {
          setIsGroupModalOpen(false);
          setEditingGroup(null);
        }}
        title={editingGroup ? 'Guruhni tahrirlash' : 'Yangi guruh ochish'}
      >
        <GroupForm
          initialData={editingGroup}
          teachers={teachers}
          onSubmit={handleGroupSubmit}
          onClose={() => {
            setIsGroupModalOpen(false);
            setEditingGroup(null);
          }}
          isSubmitting={isSubmitting}
        />
      </Modal>

      {/* New Teacher Modal */}
      <Modal
        open={isTeacherModalOpen}
        onClose={() => setIsTeacherModalOpen(false)}
        title="Yangi ustoz qo'shish"
      >
        <TeacherForm
          initialValues={null}
          onSubmit={handleTeacherSubmit}
          onCancel={() => setIsTeacherModalOpen(false)}
          isSubmitting={isSubmitting}
        />
      </Modal>

      {/* Confirm Delete Group */}
      <ConfirmDialog
        open={Boolean(deletingGroup)}
        title="Guruhni o'chirish"
        message={`"${deletingGroup?.name}" guruhi haqiqatan ham o'chirilsinmi?`}
        confirmLabel="Ha, o'chirish"
        onConfirm={handleDeleteGroupConfirm}
        onCancel={() => setDeletingGroup(null)}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
