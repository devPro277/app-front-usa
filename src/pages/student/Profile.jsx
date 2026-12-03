import { useEffect, useState } from 'react';
import { getStudentOverview } from '../../services/studentPortalApi';
import LeaderboardRow from '../../components/student/LeaderboardRow';
import ThemeToggle from '../../components/ThemeToggle';
import { FiPhone, FiUsers } from 'react-icons/fi';

const TIER_COLORS = {
  Bronze: 'text-amber-700 bg-amber-500/10 border-amber-500/20',
  Silver: 'text-slate-400 bg-slate-400/10 border-slate-400/20',
  Gold: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
};

export default function Profile() {
  const [student, setStudent] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [rank, setRank] = useState(null);
  const [totalInGroup, setTotalInGroup] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      setError('');

      // Profil, daraja, guruhdagi o'rin va reyting — "Asosiy" sahifa bilan bir xil manbadan
      const overview = await getStudentOverview();

      setStudent({
        id: overview.profile.id,
        fullName: overview.profile.name,
        phone: overview.profile.phone || '',
        group: overview.profile.group || "Noma'lum",
        tier: overview.level.tier,
        xp: overview.level.xp,
      });
      setLeaderboard(overview.leaderboard);
      setRank(overview.rank);
      setTotalInGroup(overview.totalInGroup);
    } catch (e) {
      console.warn('Profil API xatosi:', e);
      setError(
        e?.code === 'NO_TELEGRAM_ID'
          ? "Telegram ID topilmadi. Ilovani botdagi '🚀 Web App Profil' tugmasi orqali oching."
          : e?.code === 'NOT_LINKED' || e?.response?.status === 404
            ? "Siz hali talaba sifatida bog'lanmagansiz. Botda telefon raqamingizni yuboring yoki admin bilan bog'laning."
            : e?.response?.data?.message || e?.message || "Profilni yuklab bo'lmadi."
      );

      // Profil olinmasa ham sahifa Telegram'dagi ism bilan ochiladi
      const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
      setStudent({
        id: String(tgUser?.id || 'me'),
        fullName: tgUser ? `${tgUser.first_name} ${tgUser.last_name || ''}`.trim() : 'Talaba',
        phone: '',
        group: "Noma'lum",
        tier: 'Bronze',
        xp: 0,
      });
      setLeaderboard([]);
      setRank(null);
      setTotalInGroup(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading) {
    return <ProfileSkeleton />;
  }

  const currentStudent = student || {
    fullName: 'Talaba',
    phone: '',
    group: "Noma'lum",
    tier: 'Bronze',
    xp: 0,
  };

  const top3 = leaderboard.slice(0, 3);
  const rest = leaderboard.slice(3, 10);

  return (
    <div className="flex flex-col gap-5 px-4 pb-6 pt-4">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Profil kartasi */}
      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-800 dark:text-white">
              {currentStudent.fullName}
            </h1>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-gray-500 dark:text-slate-400">
              <FiUsers className="w-3.5 h-3.5 text-orange-500" />
              <span>{currentStudent.group}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                TIER_COLORS[currentStudent.tier] || TIER_COLORS.Bronze
              }`}
            >
              {currentStudent.tier}
            </span>
            <ThemeToggle />
          </div>
        </div>

        {/* Telefon raqam */}
        {currentStudent.phone && (
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/60 pt-2.5">
            <FiPhone className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-medium">{currentStudent.phone}</span>
          </div>
        )}

        {/* Dynamic Analytics: Balans va Guruhdagi o'rin */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/80">
            <p className="text-[11px] font-medium text-gray-500 dark:text-slate-400">Balans</p>
            <p className="font-mono text-lg font-black text-orange-500 dark:text-orange-400">
              {Number(currentStudent.xp || 0).toLocaleString()} XP
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/80">
            <p className="text-[11px] font-medium text-gray-500 dark:text-slate-400">
              Guruhdagi o'rin
            </p>
            <p className="font-mono text-lg font-bold text-amber-500 dark:text-amber-400">
              {rank ? (
                <>
                  #{rank}{' '}
                  <span className="text-[11px] font-medium text-gray-400 dark:text-slate-500">
                    / {totalInGroup} ta
                  </span>
                </>
              ) : (
                '—'
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Guruh Reytingi - TOP 10 */}
      <div>
        <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-slate-400">
          Guruh reytingi — TOP 10
        </h2>

        {leaderboard.length > 0 ? (
          <>
            <div className="flex items-end justify-center gap-3 pb-4">
              <PodiumCard student={top3[1]} rank={2} height="h-20" />
              <PodiumCard student={top3[0]} rank={1} height="h-28" />
              <PodiumCard student={top3[2]} rank={3} height="h-16" />
            </div>

            {rest.length > 0 && (
              <div className="rounded-2xl border border-gray-100 bg-white px-3 py-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                {rest.map((s, i) => (
                  <LeaderboardRow
                    key={s.id || s._id || `rest-row-${i}`}
                    rank={i + 4}
                    student={s}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="rounded-2xl border border-gray-100 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-gray-400 dark:text-slate-500">
              Reyting ma'lumotlari hali mavjud emas
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function PodiumCard({ student, rank, height }) {
  if (!student) return <div className="w-24 opacity-0 pointer-events-none" />;

  const badge = rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉';
  const accentColor =
    rank === 1 ? 'text-amber-500' : rank === 2 ? 'text-slate-400' : 'text-amber-700';

  const points = student.xp ?? student.points ?? student.balance ?? 0;

  return (
    <div className="flex w-24 flex-col items-center gap-1.5">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-xl dark:bg-slate-800">
        {badge}
      </div>
      <p className="w-full truncate text-center text-xs font-bold text-slate-800 dark:text-white">
        {student.fullName || student.name || "O'quvchi"}
      </p>
      <p className={`font-mono text-[11px] font-bold ${accentColor}`}>
        {Number(points).toLocaleString()} XP
      </p>
      <div
        className={`w-full rounded-t-xl border border-b-0 border-gray-100 bg-gray-50 dark:border-slate-800 dark:bg-slate-800 ${height}`}
      />
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="flex flex-col gap-6 px-4 pb-6 pt-6 animate-pulse">
      <div className="h-40 rounded-2xl bg-gray-100 dark:bg-slate-800" />
      <div className="h-64 rounded-2xl bg-gray-100 dark:bg-slate-800" />
    </div>
  );
}