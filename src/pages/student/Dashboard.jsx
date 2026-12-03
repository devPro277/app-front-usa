import React, { useState, useEffect, useCallback } from "react";
import { FiUsers, FiAward } from "react-icons/fi";
import { getStudentOverview } from "../../services/studentPortalApi";

// Daraja nomi -> rang. Daraja chegaralari studentPortalApi.js dagi LEVELS da (Profil bilan umumiy).
const TIER_STYLES = {
  Bronze: "bg-orange-500/20 text-orange-400 border-orange-500/40",
  Silver: "bg-slate-300/20 text-slate-300 border-slate-400/40",
  Gold: "bg-amber-500/20 text-amber-400 border-amber-500/40",
};

const formatDate = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

const errorText = (err) => {
  if (err?.code === "NO_TELEGRAM_ID" || err?.code === "NOT_LINKED") return err.message;
  return err?.response?.data?.message || "Profil ma'lumotlarini yuklab bo'lmadi";
};

export default function StudentDashboard() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const tg = window.Telegram?.WebApp;
      tg?.ready();
      tg?.expand();

      // Profil (XP, daraja), guruhdagi o'rin va tranzaksiyalar — Profil sahifasi bilan bir xil manbadan
      setOverview(await getStudentOverview());
    } catch (err) {
      console.error("Profilni yuklashda xatolik:", err);
      setOverview(null);
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
        <div className="animate-pulse text-xs font-semibold text-slate-400">Profil yuklanmoqda...</div>
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-sm font-medium text-red-400">{error || "Profil ma'lumotlarini yuklab bo'lmadi"}</p>
        <button
          onClick={load}
          className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white transition-all hover:bg-orange-600 active:scale-95"
        >
          Qayta urinish
        </button>
      </div>
    );
  }

  const { profile, level, rank, totalInGroup, transactions } = overview;

  return (
    <div className="p-5 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center pt-2">
        <div>
          <p className="text-xs text-slate-400 font-medium">Xush kelibsiz,</p>
          <h2 className="text-xl font-bold text-white tracking-tight">
            {profile.name || "O'quvchi"} 👋
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <span className={`px-3 py-1 text-xs font-bold rounded-full border ${TIER_STYLES[level.tier] || TIER_STYLES.Bronze}`}>
            {level.tier}
          </span>
        </div>
      </div>

      {/* Guruh va Reyting qisqa ma'lumot bloki */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex items-center gap-3">
          <div className="p-2 bg-orange-500/10 text-orange-400 rounded-xl">
            <FiUsers className="w-5 h-5" />
          </div>
          <div className="overflow-hidden">
            <p className="text-[10px] text-slate-400 font-medium uppercase">Guruh</p>
            <p className="text-xs font-bold text-white truncate">
              {profile.group || "Biriktirilmagan"}
            </p>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex items-center gap-3">
          <div className="p-2 bg-amber-500/10 text-amber-400 rounded-xl">
            <FiAward className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-medium uppercase">Guruh Reytingi</p>
            <p className="text-xs font-bold text-amber-400">
              {rank ? (
                <>
                  #{rank} <span className="text-[10px] text-slate-500">/ {totalInGroup} ta</span>
                </>
              ) : (
                "—"
              )}
            </p>
          </div>
        </div>
      </div>

      {/* XP Progress Ring */}
      <div className="bg-gradient-to-b from-slate-800/80 to-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col items-center justify-center text-center shadow-lg relative overflow-hidden">
        <div className="relative w-48 h-48 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="42" className="text-slate-800" strokeWidth="6" stroke="currentColor" fill="transparent" strokeDasharray="4, 3" />
            <circle
              cx="50" cy="50" r="42"
              className="text-orange-500 transition-all duration-1000 ease-out"
              strokeWidth="6"
              strokeDasharray={`${level.progress * 2.64} 264`}
              strokeLinecap="round"
              stroke="currentColor"
              fill="transparent"
            />
          </svg>

          <div className="absolute flex flex-col items-center justify-center">
            <span className="text-4xl font-black text-orange-500 tracking-tight">{level.xp}</span>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">XP BALANS</span>
          </div>
        </div>

        {level.nextTier ? (
          <p className="text-xs text-slate-400 mt-4 font-medium">
            Keyingi <span className="text-orange-400 font-bold">{level.nextTier}</span> mukofotigacha yana{" "}
            <span className="text-white font-extrabold">{level.remaining} XP</span> kerak
          </p>
        ) : (
          <p className="text-xs text-slate-400 mt-4 font-medium">
            Siz eng yuqori <span className="text-orange-400 font-bold">{level.tier}</span> darajasidasiz! 🏆
          </p>
        )}
      </div>

      {/* Oxirgi tranzaksiyalar tarixi */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-300">Oxirgi tranzaksiyalar</h3>

        {transactions.length > 0 ? (
          <div className="space-y-2">
            {transactions.map((tx) => (
              <div key={tx.id} className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex justify-between items-center">
                <div>
                  <p className="text-xs font-bold text-white">{tx.title}</p>
                  <p className="text-[10px] text-slate-400 font-medium">{formatDate(tx.date)}</p>
                </div>
                <span className={`text-sm font-extrabold ${tx.type === "plus" ? "text-emerald-400" : "text-rose-400"}`}>
                  {tx.type === "plus" ? "+" : ""}{tx.amount} XP
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl text-center">
            <p className="text-xs text-slate-500 font-medium">Hozircha tranzaksiyalar yo'q</p>
          </div>
        )}
      </div>
    </div>
  );
}
