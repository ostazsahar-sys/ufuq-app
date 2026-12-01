import { useEffect } from 'react'
import { HashRouter, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom'
import { Home, Library as LibraryIcon, ScanLine, BarChart3, UserRound, Loader2, Bookmark, Activity, BookOpen, Sprout } from 'lucide-react'
import { logActivity } from './activity'
import { profileReady, profileTag } from './levels'
import GrammarLab from './pages/GrammarLab'
import Lessons from './pages/Lessons'
import Novels from './pages/Novels'
import ExamPractice from './pages/ExamPractice'
import Dashboard from './pages/Dashboard'
import Remedy from './pages/Remedy'
import { useProfile } from './hooks/useProfile'
import Onboarding from './pages/Onboarding'
import HomePage from './pages/Home'
import Library from './pages/Library'
import TextDetail from './pages/TextDetail'
import Scanner from './pages/Scanner'
import Quiz from './pages/Quiz'
import Progress from './pages/Progress'
import Profile from './pages/Profile'
import MyShelf from './pages/MyShelf'
import TalkFahim from './pages/TalkFahim'
import FooterCredit from './components/FooterCredit'
import A11yPanel from './components/A11yPanel'

const auth = {
  isAppOwner: () => false,
}

const realtime = {
  presence: () => ({
    leave: () => {},
  }),
}

const TABS = [
  { to: '/', icon: Home, label: 'الرئيسية', end: true },
  { to: '/library', icon: LibraryIcon, label: 'المكتبة' },
  { to: '/scan', icon: ScanLine, label: 'الماسح' },
  { to: '/shelf', icon: Bookmark, label: 'مكتبتي' },
  { to: '/progress', icon: BarChart3, label: 'أدائي' },
  { to: '/profile', icon: UserRound, label: 'ملفي' },
]

function LabIcon({ size = 20 }) {
  return <span style={{ fontSize: size - 2, lineHeight: 1 }} aria-hidden>📐</span>
}

// عناصر إضافية في القائمة الجانبية (على الجوال تُفتح من بطاقات الرئيسية)
function ExamIcon({ size = 20 }) {
  return <span style={{ fontSize: size - 2, lineHeight: 1 }} aria-hidden>📝</span>
}

const EXTRA_TABS = [
  { to: '/exams', icon: ExamIcon, label: 'تدريبات الاختبارات' },
  { to: '/lab', icon: LabIcon, label: 'مختبر النحو والبلاغة' },
  { to: '/lessons', icon: BookOpen, label: 'دروس النحو والبلاغة' },
  { to: '/novels', icon: Sprout, label: 'مشاتل الرواية' },
]
const OWNER_TABS = [{ to: '/dashboard', icon: Activity, label: 'مركز المؤشرات' }]

function Splash() {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-4">
      <div className="w-16 h-16 rounded-3xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary glow-pulse">
        <span className="font-poetry text-3xl">أُ</span>
      </div>
      <div className="font-display text-2xl text-stone-900 tracking-wide">أُفُق</div>
      <Loader2 className="animate-spin text-primary/60" size={18} />
    </div>
  )
}

function BottomBar() {
  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-20 bg-white/95 backdrop-blur border-t border-stone-900/8 pb-[env(safe-area-inset-bottom,0px)]"
      style={{ paddingLeft: 'env(safe-area-inset-left, 0px)', paddingRight: 'env(safe-area-inset-right, 0px)' }}
    >
      <div className="flex items-stretch justify-around">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `flex-1 min-w-0 flex flex-col items-center gap-1 py-2.5 min-h-[56px] font-display text-[10px] sm:text-[11px] transition ${
                isActive ? 'text-primary' : 'text-stone-900/40'
              }`
            }
          >
            <t.icon size={21} />
            {t.label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

function SideNav() {
  return (
    <aside className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col border-l border-stone-900/8 bg-white/60 p-5">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-11 h-11 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
          <span className="font-poetry text-2xl">أُ</span>
        </div>
        <div>
          <div className="font-display text-xl text-stone-900">أُفُق</div>
          <div className="text-stone-900/35 text-[10px]">تحليل النصوص الشعرية والنثرية</div>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        {[...TABS, ...EXTRA_TABS, ...(auth.isAppOwner() ? OWNER_TABS : [])].map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-4 py-3 font-display text-sm transition min-h-[48px] ${
                isActive
                  ? 'bg-primary/12 text-primary border border-primary/30'
                  : 'text-stone-900/55 border border-transparent hover:bg-stone-900/[0.04] hover:text-stone-900'
              }`
            }
          >
            <t.icon size={19} />
            {t.label}
          </NavLink>
        ))}
      </div>
      <div className="mt-auto pt-6">
        <FooterCredit />
      </div>
    </aside>
  )
}

function Root() {
  const { user, profile, loading, signedIn, saveProfile } = useProfile()
  const location = useLocation()
  const ready = signedIn && profileReady(profile)

  // تسجيل دخول الطالبة + ظهورها في «نبض الضاد»
  useEffect(() => {
    if (!ready || auth.isAppOwner()) return
    logActivity('open', profile)
    const room = realtime.presence('nabd-aldad', { grade: Number(profile.grade) || 0 })
    return () => room.leave()
  }, [ready, user?.id, profile?.grade]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Splash />

  if (!ready) {
    return (
      <div className="h-full paper-texture pt-[env(safe-area-inset-top)]" dir="rtl">
        <Onboarding signedIn={signedIn} user={user} saveProfile={saveProfile} />
        <A11yPanel />
      </div>
    )
  }

  const hideBar = location.pathname === '/quiz' || location.pathname === '/fahim'

  return (
    <div className="h-full flex paper-texture" dir="rtl">
      <SideNav />
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* شريط علوي للجوال */}
        <header className="md:hidden shrink-0 flex items-center justify-between px-4 py-3 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] bg-white/80 backdrop-blur border-b border-stone-900/8 z-10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
              <span className="font-poetry text-lg">أُ</span>
            </div>
            <span className="font-display text-lg text-stone-900">أُفُق</span>
          </div>
          <span className="text-stone-900/40 text-[11px] font-display truncate max-w-[55%]">
            {profile.name.split(/\s+/)[0]} · {profileTag(profile)}
          </span>
        </header>

        <main
          className={`flex-1 min-h-0 overflow-hidden ${
            hideBar ? '' : 'pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:pb-0'
          }`}
        >
          <Routes>
            <Route path="/" element={<HomePage profile={profile} />} />
            <Route path="/library" element={<Library />} />
            <Route path="/library/:track" element={<Library />} />
            <Route path="/text/:slug" element={<TextDetail profile={profile} />} />
            <Route path="/scan" element={<Scanner profile={profile} />} />
            <Route path="/quiz" element={<Quiz profile={profile} />} />
            <Route path="/shelf" element={<MyShelf profile={profile} />} />
            <Route path="/fahim" element={<TalkFahim profile={profile} />} />
            <Route path="/progress" element={<Progress profile={profile} />} />
            <Route path="/lab" element={<GrammarLab profile={profile} />} />
            <Route path="/lessons" element={<Lessons profile={profile} />} />
            <Route path="/novels" element={<Novels profile={profile} />} />
            <Route path="/exams" element={<ExamPractice profile={profile} />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/remedy/:id" element={<Remedy profile={profile} />} />
            <Route path="/profile" element={<Profile user={user} profile={profile} saveProfile={saveProfile} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
      {!hideBar && <BottomBar />}
      {!hideBar && <A11yPanel />}
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Root />
    </HashRouter>
  )
}
