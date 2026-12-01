import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, ScrollText, Feather, FileText, GraduationCap, Sparkles, Loader2, ChevronLeft } from 'lucide-react'
import { db } from '../lib/db'
import { ai } from '../lib/ai'
import { gradeLabel } from '../levels'
import FooterCredit from '../components/FooterCredit'
import PassionPath from '../components/PassionPath'
import { FAHIM } from '../badges'
import { Mic, Activity } from 'lucide-react'
import { auth } from '../lib/auth'
import Assignments from '../components/Assignments'
import RemedyCards from '../components/RemedyCards'

const TRACKS = [
  { key: 'poetry', name: 'مسار الشعر عبر العصور', desc: 'من المعلقات الجاهلية إلى شعر التفعيلة الحديث', icon: Feather, tint: 'from-amber-500/20 to-amber-500/5' },
  { key: 'prose', name: 'مسار النصوص الأدبية النثرية', desc: 'القصة القصيرة، المقال الأدبي، الخطابة، والمقامات', icon: ScrollText, tint: 'from-emerald-500/20 to-emerald-500/5' },
  { key: 'info', name: 'مسار النصوص المعلوماتية', desc: 'المقالات العلمية والتقارير المقارنة والتحليلية', icon: FileText, tint: 'from-sky-500/20 to-sky-500/5' },
]

export default function Home({ profile }) {
  const navigate = useNavigate()
  const [stats, setStats] = useState({ attempts: 0, avg: null })
  const [mockBusy, setMockBusy] = useState(false)
  const [mockErr, setMockErr] = useState('')

  const firstName = (profile?.name || '').trim().split(/\s+/)[0] || 'الطالبة'

  useEffect(() => {
    let alive = true
    Promise.all([
      db.count('attempts').catch(() => 0),
      db.avg('attempts', 'percent').catch(() => null),
    ]).then(([attempts, avg]) => { if (alive) setStats({ attempts, avg }) })
    return () => { alive = false }
  }, [])

  async function startMock() {
    setMockBusy(true)
    setMockErr('')
    try {
      const texts = await db.selectShared('texts', {}, { limit: 100 })
      const poetry = texts.filter((t) => t.track === 'poetry')
      const info = texts.filter((t) => t.track === 'info')
      const p = poetry[Math.floor(Math.random() * poetry.length)]
      const n = info[Math.floor(Math.random() * info.length)]
      if (!p || !n) throw new Error('no texts')
      const { json } = await ai.run(
        [
          'أنت مُعدّ اختبارات محاكاة وطنية للغة العربية للمرحلة الثانوية.',
          'أنشئي اختبار محاكاة يدمج نصًا شعريًا ونصًا معلوماتيًا على نمط الاختبارات الوطنية.',
          `النص الشعري: «${p.title}» لـ${p.author}:\n${(p.body || []).join('\n')}`,
          `النص المعلوماتي: «${n.title}»:\n${(n.body || []).join('\n')}`,
          `صف الطالبة: ${gradeLabel(profile?.grade)}.`,
          'أنشئي 6 أسئلة: 4 اختيار من متعدد على النصين (مع شرح سبب صحة الجواب لكل سؤال)، وسؤالان مقاليان قصيران.',
          'أعيدي النتيجة JSON فقط بهذا الشكل بالضبط:',
          '{"questions":[{"type":"mcq","skill":"فهم|إعراب|بلاغة","source":"poetry|info","question":"...","choices":["أ","ب","ج","د"],"answer":0,"explanation":"...","rule":"..."},{"type":"open","skill":"تذوق","source":"poetry","question":"...","modelAnswer":"إجابة نموذجية","rule":""}]}',
        ].join('\n'),
        { json: true },
      )
      if (!json?.questions?.length) throw new Error('bad json')
      navigate('/quiz', { state: { questions: json.questions, title: `اختبار محاكاة: ${p.title} + ${n.title}`, mock: true } })
    } catch {
      setMockErr('تعذّر توليد اختبار المحاكاة الآن — حاولي مرة أخرى.')
    } finally {
      setMockBusy(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        {/* الترحيب */}
        <header className="rise-in">
          <div className="flex items-center gap-2 text-primary/70 text-xs font-display mb-2">
            <Sparkles size={14} /> أُفُق — تحليل النصوص الشعرية والنثرية
          </div>
          <h1 className="font-display text-2xl md:text-4xl text-stone-900 leading-snug">
            أهلاً بكِ الطالبة <span className="text-primary">{firstName}</span>
            {profile?.grade ? <span className="text-stone-900/50 text-lg md:text-2xl"> — {gradeLabel(profile.grade)}</span> : null}
          </h1>
          <p className="text-stone-900/50 text-sm md:text-base mt-2 max-w-2xl leading-relaxed">
            محتوى مخصص وفق المعايير الوزارية لصفك: مسارات أدبية، ماسح ضوئي ذكي، واختبارات بثلاثة مستويات تراعي الفروق الفردية.
          </p>
        </header>

        {/* بطاقة الإحصاء + المحاكاة */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 mt-6">
          <div className="rise-in bg-gradient-to-br from-primary/15 to-transparent border border-primary/25 rounded-2xl p-4 md:p-5" style={{ animationDelay: '80ms' }}>
            <div className="flex items-center gap-2 text-primary text-xs font-display mb-3">
              <GraduationCap size={15} /> أدائي حتى الآن
            </div>
            <div className="flex items-end gap-6">
              <div>
                <div className="text-3xl md:text-4xl font-extrabold text-stone-900">{stats.attempts}</div>
                <div className="text-stone-900/45 text-xs mt-1">اختبار مُنجَز</div>
              </div>
              <div>
                <div className="text-3xl md:text-4xl font-extrabold text-secondary">
                  {stats.avg != null ? `${Math.round(stats.avg)}%` : '—'}
                </div>
                <div className="text-stone-900/45 text-xs mt-1">متوسط الدرجات</div>
              </div>
            </div>
            <button
              onClick={() => navigate('/progress')}
              className="mt-4 inline-flex items-center gap-1 text-primary text-sm font-display hover:gap-2 transition-all"
            >
              تقرير الأداء التفصيلي <ChevronLeft size={16} />
            </button>
          </div>

          <div className="rise-in bg-gradient-to-br from-secondary/15 to-transparent border border-secondary/25 rounded-2xl p-4 md:p-5 flex flex-col" style={{ animationDelay: '160ms' }}>
            <div className="flex items-center gap-2 text-secondary text-xs font-display mb-2">
              <Sparkles size={15} /> اختبار محاكاة شامل
            </div>
            <p className="text-stone-900/60 text-sm leading-relaxed flex-1">
              يدمج نصًا شعريًا ونصًا معلوماتيًا على نمط الاختبارات الوطنية — يُولَّد خصيصًا لصفك.
            </p>
            {mockErr && <div className="text-xs text-red-700 mt-2">{mockErr}</div>}
            <button
              onClick={startMock}
              disabled={mockBusy}
              className="mt-4 bg-secondary text-[#08130f] font-display font-bold rounded-xl py-3 px-4 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition disabled:opacity-50 min-h-[48px]"
            >
              {mockBusy ? <><Loader2 className="animate-spin" size={18} /> جارٍ توليد الاختبار…</> : 'ابدئي اختبار المحاكاة'}
            </button>
          </div>
        </div>

        {/* الماسح الضوئي */}
        <button
          onClick={() => navigate('/scan')}
          className="rise-in w-full mt-3 md:mt-4 text-right bg-gradient-to-l from-[#fbf4e2] to-white border border-stone-900/10 rounded-2xl p-4 md:p-5 flex items-center gap-4 hover:border-primary/40 transition group"
          style={{ animationDelay: '240ms' }}
        >
          <div className="shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary group-hover:scale-105 transition">
            <Camera size={24} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-display text-stone-900 text-base md:text-lg">الماسح الضوئي الذكي للنصوص</div>
            <div className="text-stone-900/50 text-xs md:text-sm mt-0.5 leading-relaxed">
              صوّري أي صفحة من الكتاب أو أوراق العمل: استخراج فوري للنص، شرح، بلاغة، إعراب، واختبار تلقائي.
            </div>
          </div>
          <ChevronLeft className="text-primary/60 shrink-0" size={20} />
        </button>

        {/* تحدثي مع فاهم */}
        <button
          onClick={() => navigate('/fahim')}
          className="rise-in w-full mt-3 md:mt-4 text-right bg-gradient-to-l from-secondary/15 via-secondary/5 to-white border border-secondary/30 rounded-2xl p-4 md:p-5 flex items-center gap-4 hover:border-secondary/60 transition group"
          style={{ animationDelay: '260ms' }}
        >
          <div className="shrink-0 w-14 h-14 md:w-16 md:h-16 relative">
            <img src={FAHIM.idle} alt="فاهم" className="w-full h-full object-contain fahim-float" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-display text-stone-900 text-base md:text-lg">تحدثي مع فاهم بصوتك</div>
            <div className="text-stone-900/50 text-xs md:text-sm mt-0.5 leading-relaxed">
              افتحي المايكروفون واسألي: «يا فاهم، لماذا هذه الاستعارة مكنية؟» — ويجيبك صوتيًا بشرح وأمثلة.
            </div>
          </div>
          <div className="shrink-0 w-11 h-11 rounded-full bg-secondary text-white flex items-center justify-center group-hover:scale-105 transition"><Mic size={20} /></div>
        </button>

        {/* تدريبات الاختبارات الشاملة */}
        <button
          onClick={() => navigate('/exams')}
          className="rise-in w-full mt-3 md:mt-4 text-right bg-gradient-to-l from-amber-100 via-emerald-50 to-sky-50 border border-stone-900/12 rounded-2xl p-4 md:p-5 flex items-center gap-4 hover:border-primary/50 transition group"
          style={{ animationDelay: '270ms' }}
        >
          <div className="shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-stone-900 text-white flex items-center justify-center text-2xl md:text-3xl group-hover:-rotate-6 transition">📝</div>
          <div className="flex-1 min-w-0">
            <div className="font-display text-stone-900 text-base md:text-lg">تدريبات الاختبارات الشاملة</div>
            <div className="text-stone-900/50 text-xs md:text-sm mt-0.5 leading-relaxed">
              ثلاثة أقسام مطابقة للهيكل الوزاري: النص الشعري (مقالي)، النص السردي، والنص المعلوماتي — مع مفاتيح الإجابات والتعليلات.
            </div>
          </div>
          <ChevronLeft className="text-primary/60 shrink-0" size={20} />
        </button>

        {/* مختبر النحو والبلاغة */}
        <button
          onClick={() => navigate('/lab')}
          className="rise-in w-full mt-3 md:mt-4 text-right bg-gradient-to-l from-primary/15 via-primary/5 to-white border border-primary/30 rounded-2xl p-4 md:p-5 flex items-center gap-4 hover:border-primary/60 transition group"
          style={{ animationDelay: '280ms' }}
        >
          <div className="shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-white border border-primary/30 flex items-center justify-center text-2xl md:text-3xl group-hover:rotate-6 transition">📐</div>
          <div className="flex-1 min-w-0">
            <div className="font-display text-stone-900 text-base md:text-lg">مختبر النحو والبلاغة</div>
            <div className="text-stone-900/50 text-xs md:text-sm mt-0.5 leading-relaxed">
              فكّكي أي جملة أو بيت بنقرة: إعراب ملوّن، أساليب مفكّكة، تشبيهات واستعارات وكنايات بأركانها، ثم تدريبات فورية.
            </div>
          </div>
          <ChevronLeft className="text-primary/60 shrink-0" size={20} />
        </button>

        {/* دروس النحو والبلاغة — الصفوف 1 – 12 */}
        <button
          onClick={() => navigate('/lessons')}
          className="rise-in w-full mt-3 md:mt-4 text-right bg-gradient-to-l from-emerald-50 via-amber-50/60 to-white border border-secondary/25 rounded-2xl p-4 md:p-5 flex items-center gap-4 hover:border-secondary/55 transition group"
          style={{ animationDelay: '290ms' }}
        >
          <div className="shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-white border border-secondary/30 flex items-center justify-center text-2xl md:text-3xl group-hover:scale-105 transition">📖</div>
          <div className="flex-1 min-w-0">
            <div className="font-display text-stone-900 text-base md:text-lg">دروس النحو والبلاغة</div>
            <div className="text-stone-900/50 text-xs md:text-sm mt-0.5 leading-relaxed">
              من أقسام الكلمة إلى الممنوع من الصرف، ومن التشبيه إلى الجناس — قاعدة مشكّلة ومثال مع «فاهم» واختبار سريع، بفلتر للصفوف.
            </div>
          </div>
          <ChevronLeft className="text-secondary/60 shrink-0" size={20} />
        </button>

        {/* مشاتل الرواية — 9 – 12 */}
        <button
          onClick={() => navigate('/novels')}
          className="rise-in w-full mt-3 md:mt-4 text-right bg-gradient-to-l from-teal-50 via-emerald-50 to-white border border-teal-600/25 rounded-2xl p-4 md:p-5 flex items-center gap-4 hover:border-teal-600/55 transition group"
          style={{ animationDelay: '295ms' }}
        >
          <div className="shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-teal-900 text-white flex items-center justify-center text-2xl md:text-3xl group-hover:-rotate-6 transition">🌱</div>
          <div className="flex-1 min-w-0">
            <div className="font-display text-stone-900 text-base md:text-lg">مَشَاتِلُ الرِّوَايَة</div>
            <div className="text-stone-900/50 text-xs md:text-sm mt-0.5 leading-relaxed">
              الصف 9 «الأمير الصغير»، و10 «الشيخ والبحر»، و11 «آن في المرتفعات الخضراء»، و12 «الصقر» — فصول مصوّرة مشكّلة بأسئلة فورية وحفظ للتقدّم.
            </div>
          </div>
          <ChevronLeft className="text-teal-700/60 shrink-0" size={20} />
        </button>

        {auth.isAppOwner() && (
          <button
            onClick={() => navigate('/dashboard')}
            className="rise-in w-full mt-3 md:mt-4 text-right bg-stone-900 text-white rounded-2xl p-4 md:p-5 flex items-center gap-4 hover:bg-stone-800 transition"
          >
            <div className="shrink-0 w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-secondary"><Activity size={22} /></div>
            <div className="flex-1 min-w-0">
              <div className="font-display text-base md:text-lg">مركز المؤشرات — للمعلمة</div>
              <div className="text-white/55 text-xs md:text-sm mt-0.5">نبض الضاد، خريطة الحرارة، وسجل دخول كل طالبة.</div>
            </div>
            <ChevronLeft className="text-white/50 shrink-0" size={20} />
          </button>
        )}

        {!auth.isAppOwner() && <RemedyCards mode="pending" />}
        {!auth.isAppOwner() && <Assignments profile={profile} />}

        <PassionPath profile={profile} />

        {/* المسارات */}
        <h2 className="font-display text-stone-900 text-lg md:text-xl mt-8 mb-3 rise-in" style={{ animationDelay: '300ms' }}>
          المكتبة التعليمية — المسارات الثلاثة
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
          {TRACKS.map((t, i) => (
            <button
              key={t.key}
              onClick={() => navigate(`/library/${t.key}`)}
              className={`rise-in text-right bg-gradient-to-br ${t.tint} border border-stone-900/10 rounded-2xl p-4 md:p-5 hover:border-primary/40 hover:-translate-y-0.5 transition group`}
              style={{ animationDelay: `${340 + i * 80}ms` }}
            >
              <t.icon className="text-primary mb-3" size={26} />
              <div className="font-display text-stone-900 text-sm md:text-base leading-snug">{t.name}</div>
              <div className="text-stone-900/45 text-xs mt-1.5 leading-relaxed">{t.desc}</div>
            </button>
          ))}
        </div>

        <FooterCredit className="mt-10" />
      </div>
    </div>
  )
}
