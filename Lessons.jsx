import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2, XCircle, ChevronLeft, ArrowRight, BookOpen,
  Sparkles, RotateCcw, Target, Loader2, Feather,
} from 'lucide-react'
import { db } from '../lib/db'
import { GRADES, gradeLabel } from '../levels'
import { LESSONS, LESSON_TRACKS, lessonsByTrack, trackInfo } from '../lessonsContent'
import Fahim from '../components/Fahim'
import FooterCredit from '../components/FooterCredit'

const BEST_KEY = (id) => id

export default function Lessons({ profile }) {
  const studentGrade = Number(profile?.grade) || 0
  const [grade, setGrade] = useState(studentGrade >= 1 && studentGrade <= 12 ? studentGrade : 0)
  const [track, setTrack] = useState('grammar')
  const [openId, setOpenId] = useState(null)
  const [progress, setProgress] = useState({})
  const [loading, setLoading] = useState(true)
  const scroller = useRef(null)

  useEffect(() => {
    let alive = true
    db.select('lesson_progress', {}, { limit: 200 })
      .then((rows) => {
        if (!alive) return
        const map = {}
        for (const r of rows || []) {
          if (r?.lessonId) map[r.lessonId] = { best: Number(r.best) || 0, last: Number(r.last) || 0 }
        }
        setProgress(map)
      })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  useEffect(() => { if (scroller.current) scroller.current.scrollTop = 0 }, [openId])

  const counts = useMemo(() => {
    const map = {}
    for (const l of LESSONS) {
      map[l.grade] = map[l.grade] || { grammar: 0, rhetoric: 0 }
      map[l.grade][l.track] += 1
    }
    return map
  }, [])

  const visible = useMemo(() => {
    const base = lessonsByTrack(track).filter((l) => !grade || l.grade === grade)
    return base.slice().sort((a, b) => a.grade - b.grade || LESSONS.indexOf(a) - LESSONS.indexOf(b))
  }, [track, grade])

  const mastered = visible.filter((l) => (progress[l.id]?.best || 0) >= 80).length

  async function saveResult(lesson, percent) {
    const prev = progress[lesson.id]?.best || 0
    const best = Math.max(prev, percent)
    setProgress((p) => ({ ...p, [lesson.id]: { best, last: percent } }))
    try {
      await db.upsert(
        'lesson_progress',
        {
          lessonId: lesson.id,
          track: lesson.track,
          title: lesson.title,
          grade: lesson.grade,
          best,
          last: percent,
          date: new Date().toISOString(),
        },
        BEST_KEY(lesson.id),
      )
    } catch {
      // الحفظ يتعذّر أحيانًا بلا إنترنت — النتيجة تظهر على أي حال
    }
  }

  const lesson = openId ? LESSONS.find((l) => l.id === openId) : null

  if (lesson) {
    return (
      <LessonView
        key={lesson.id}
        lesson={lesson}
        best={progress[lesson.id]?.best || 0}
        onBack={() => setOpenId(null)}
        onResult={(pct) => saveResult(lesson, pct)}
        onNext={() => {
          const sameTrack = LESSONS.filter((l) => l.track === lesson.track)
            .slice()
            .sort((a, b) => a.grade - b.grade || LESSONS.indexOf(a) - LESSONS.indexOf(b))
          const i = sameTrack.findIndex((l) => l.id === lesson.id)
          const nxt = sameTrack[i + 1]
          setOpenId(nxt ? nxt.id : null)
        }}
        hasNext={(() => {
          const sameTrack = LESSONS.filter((l) => l.track === lesson.track)
            .slice()
            .sort((a, b) => a.grade - b.grade || LESSONS.indexOf(a) - LESSONS.indexOf(b))
          const i = sameTrack.findIndex((l) => l.id === lesson.id)
          return i >= 0 && i < sameTrack.length - 1
        })()}
      />
    )
  }

  return (
    <div ref={scroller} className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        <header className="rise-in">
          <div className="flex items-center gap-2 text-primary/70 text-xs font-display mb-2">
            <BookOpen size={14} /> قسم النحو والبلاغة
          </div>
          <h1 className="font-display text-2xl md:text-3xl text-stone-900 leading-snug">دروس النحو والبلاغة</h1>
          <p className="text-stone-900/50 text-sm md:text-base mt-2 max-w-2xl leading-relaxed">
            {LESSONS.length} درسًا وفق المنهج الإماراتي، من الصف الخامس إلى الثاني عشر. لكل درس: قاعدة مشكّلة، ومثال مع «فاهم»، واختبار سريع من ثلاثة أسئلة بتغذية راجعة فورية.
          </p>
        </header>

        {/* فلتر الصفوف 1 – 12 */}
        <div className="rise-in mt-5" style={{ animationDelay: '60ms' }}>
          <div className="text-stone-900/45 text-[11px] font-display mb-2 flex items-center gap-1.5">
            <Target size={13} /> اختاري الصف الدراسي
          </div>
          <div className="-mx-4 px-4 overflow-x-auto">
            <div className="flex gap-2 w-max pb-1">
              <GradeChip active={grade === 0} onClick={() => setGrade(0)} label="كل الصفوف" />
              {GRADES.map((gr) => {
                const c = counts[gr.value] || { grammar: 0, rhetoric: 0 }
                const empty = c.grammar + c.rhetoric === 0
                return (
                  <GradeChip
                    key={gr.value}
                    active={grade === gr.value}
                    onClick={() => setGrade(gr.value)}
                    label={gr.label.replace('الصف ', '')}
                    dim={empty}
                  />
                )
              })}
            </div>
          </div>
        </div>

        {/* التبويبان */}
        <div className="rise-in mt-5 grid grid-cols-2 gap-2 bg-stone-900/[0.04] p-1.5 rounded-2xl" style={{ animationDelay: '120ms' }}>
          {LESSON_TRACKS.map((t) => {
            const n = lessonsByTrack(t.id).filter((l) => !grade || l.grade === grade).length
            return (
              <button
                key={t.id}
                onClick={() => setTrack(t.id)}
                className={`min-h-[52px] rounded-xl font-display text-sm transition flex items-center justify-center gap-2 ${
                  track === t.id ? 'bg-white text-primary shadow-sm border border-primary/25' : 'text-stone-900/50 hover:text-stone-900'
                }`}
              >
                <span aria-hidden>{t.icon}</span> {t.name}
                <span className={`text-[10px] rounded-full px-1.5 py-0.5 ${track === t.id ? 'bg-primary/15' : 'bg-stone-900/8'}`}>{n}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center justify-between mt-4 text-[11px] text-stone-900/45 font-display">
          <span>{grade ? gradeLabel(grade) : 'كل الصفوف'} · {visible.length} درسًا</span>
          {visible.length > 0 && <span>أتقنتِ {mastered} من {visible.length}</span>}
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 text-stone-900/40 py-14 text-sm">
            <Loader2 className="animate-spin" size={16} /> جارٍ تحميل تقدُّمك…
          </div>
        ) : visible.length === 0 ? (
          <div className="rise-in mt-8 text-center bg-white border border-dashed border-stone-900/15 rounded-2xl p-8">
            <div className="text-4xl mb-3" aria-hidden>{trackInfo(track).icon}</div>
            <div className="font-display text-stone-900">لا توجد دروس في {trackInfo(track).name} لهذا الصف</div>
            <p className="text-stone-900/45 text-sm mt-2 leading-relaxed">
              دروسُ النحو والبلاغة في هذه المكتبة تبدأ من الصف الخامس. اختاري صفًّا آخر أو اعرضي كل الصفوف.
            </p>
            <div className="flex flex-wrap gap-2 justify-center mt-5">
              <button onClick={() => setGrade(0)} className="bg-primary text-white font-display text-sm rounded-xl px-5 min-h-[46px] hover:brightness-110 transition">
                عرض كل الصفوف
              </button>
              <button onClick={() => setTrack(track === 'grammar' ? 'rhetoric' : 'grammar')} className="border border-stone-900/15 text-stone-900/70 font-display text-sm rounded-xl px-5 min-h-[46px] hover:border-primary/40 transition">
                إلى {trackInfo(track === 'grammar' ? 'rhetoric' : 'grammar').name}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visible.map((l, i) => {
              const best = progress[l.id]?.best
              return (
                <button
                  key={l.id}
                  onClick={() => setOpenId(l.id)}
                  className="rise-in text-right bg-white border border-stone-900/10 rounded-2xl p-4 hover:border-primary/45 hover:-translate-y-0.5 transition group flex flex-col"
                  style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <span className={`w-9 h-9 rounded-xl flex items-center justify-center font-display text-sm border ${
                      l.track === 'grammar' ? 'bg-primary/12 border-primary/30 text-primary' : 'bg-secondary/12 border-secondary/30 text-secondary'
                    }`}>
                      {LESSONS.filter((x) => x.track === l.track).indexOf(l) + 1}
                    </span>
                    <span className="flex items-center gap-1.5">
                      {best != null && (
                        <span className={`text-[10px] font-display rounded-full px-2 py-0.5 border ${
                          best >= 80 ? 'bg-secondary/12 border-secondary/35 text-secondary' : 'bg-primary/10 border-primary/30 text-primary'
                        }`}>
                          {best >= 80 ? 'أُتقن' : `${best}%`}
                        </span>
                      )}
                      <span className="text-[10px] font-display text-stone-900/40 bg-stone-900/[0.05] rounded-full px-2 py-0.5">{gradeLabel(l.grade)}</span>
                    </span>
                  </div>
                  <div className="font-display text-stone-900 text-[15px] leading-snug">{l.title}</div>
                  <div className="text-stone-900/45 text-[11.5px] mt-1.5 leading-relaxed flex-1">{l.brief}</div>
                  <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-stone-900/8">
                    <span className="text-[10.5px] text-stone-900/35">٣ أسئلة · قاعدة ومثال</span>
                    <ChevronLeft size={16} className="text-primary/50 group-hover:-translate-x-0.5 transition" />
                  </div>
                </button>
              )
            })}
          </div>
        )}

        <FooterCredit className="mt-10" />
      </div>
    </div>
  )
}

function GradeChip({ active, onClick, label, dim }) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 min-h-[40px] px-3.5 rounded-full font-display text-[12.5px] border transition ${
        active
          ? 'bg-primary text-white border-primary'
          : dim
            ? 'bg-white text-stone-900/30 border-stone-900/10'
            : 'bg-white text-stone-900/65 border-stone-900/15 hover:border-primary/45'
      }`}
    >
      {label}
    </button>
  )
}

// ───────────────────────── عرض الدرس ─────────────────────────
function LessonView({ lesson, best, onBack, onResult, onNext, hasNext }) {
  const t = trackInfo(lesson.track)
  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        <button onClick={onBack} className="flex items-center gap-1.5 text-primary font-display text-sm mb-4 min-h-[40px] hover:gap-2.5 transition-all">
          <ArrowRight size={16} /> كل الدروس
        </button>

        <header className="rise-in">
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <span className={`text-[11px] font-display rounded-full px-2.5 py-1 border ${
              lesson.track === 'grammar' ? 'bg-primary/12 border-primary/30 text-primary' : 'bg-secondary/12 border-secondary/30 text-secondary'
            }`}>{t.icon} {t.name}</span>
            <span className="text-[11px] font-display text-stone-900/45 bg-stone-900/[0.05] rounded-full px-2.5 py-1">{gradeLabel(lesson.grade)}</span>
            {best > 0 && (
              <span className="text-[11px] font-display text-secondary bg-secondary/10 border border-secondary/30 rounded-full px-2.5 py-1">أفضل نتيجة: {best}%</span>
            )}
          </div>
          <h1 className="font-display text-2xl md:text-3xl text-stone-900 leading-snug">{lesson.title}</h1>
          <p className="text-stone-900/45 text-sm mt-1.5 leading-relaxed">{lesson.brief}</p>
        </header>

        {/* القاعدة */}
        <section className="rise-in mt-6 bg-gradient-to-br from-primary/12 via-white to-white border border-primary/25 rounded-3xl p-5 md:p-6" style={{ animationDelay: '60ms' }}>
          <div className="flex items-center gap-2 text-primary text-xs font-display mb-3">
            <BookOpen size={14} /> القاعدة
          </div>
          <p className="font-poetry text-[19px] md:text-[21px] text-stone-900 leading-[2.1]">{lesson.rule}</p>
          {Array.isArray(lesson.points) && lesson.points.length > 0 && (
            <ul className="mt-4 space-y-2">
              {lesson.points.map((p, i) => (
                <li key={i} className="flex items-start gap-2 text-stone-900/75 text-[13.5px] leading-relaxed">
                  <span className="text-primary/70 mt-0.5 shrink-0" aria-hidden>✦</span>
                  <span className="font-poetry text-[16px] leading-[1.9]">{p}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* المثال مع فاهم */}
        <section className="rise-in mt-4 bg-[#fffaf0] border border-stone-900/10 rounded-3xl p-5 md:p-6" style={{ animationDelay: '120ms' }}>
          <div className="flex items-center gap-2 text-secondary text-xs font-display mb-3">
            <Sparkles size={14} /> مثال
          </div>
          <p className="font-poetry text-[21px] md:text-[23px] text-stone-900 leading-[2.1] text-center py-2 px-3 bg-white/60 rounded-2xl border border-primary/15">
            {lesson.example}
          </p>
          <p className="text-stone-900/65 text-[13.5px] leading-loose mt-3">{lesson.exampleNote}</p>
          <div className="mt-4">
            <Fahim message={lesson.fahim} />
          </div>
        </section>

        <QuickQuiz lesson={lesson} onResult={onResult} />

        <div className="flex flex-col sm:flex-row gap-3 mt-6">
          <button onClick={onBack} className="flex-1 border border-stone-900/15 text-stone-900/70 font-display rounded-xl py-3.5 hover:border-primary/45 transition min-h-[52px]">
            العودة إلى القائمة
          </button>
          {hasNext && (
            <button onClick={onNext} className="flex-1 bg-primary text-white font-display font-bold rounded-xl py-3.5 hover:brightness-110 transition min-h-[52px] flex items-center justify-center gap-2">
              الدرس التالي <ChevronLeft size={17} />
            </button>
          )}
        </div>

        <FooterCredit className="mt-10" />
      </div>
    </div>
  )
}

// ───────────────────────── الاختبار السريع ─────────────────────────
function QuickQuiz({ lesson, onResult }) {
  const [answers, setAnswers] = useState(() => Array(lesson.questions.length).fill(null))
  const qs = lesson.questions
  const answeredCount = answers.filter((a) => a !== null).length
  const correct = qs.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0)
  const done = answeredCount === qs.length
  const percent = done ? Math.round((correct / qs.length) * 100) : 0

  function pick(qi, ci) {
    if (answers[qi] !== null) return
    const next = answers.map((v, i) => (i === qi ? ci : v))
    setAnswers(next)
    if (next.every((v) => v !== null)) {
      const c = qs.reduce((n, q, i) => n + (next[i] === q.answer ? 1 : 0), 0)
      onResult(Math.round((c / qs.length) * 100))
    }
  }

  return (
    <section className="rise-in mt-4 bg-white border border-stone-900/10 rounded-3xl p-5 md:p-6" style={{ animationDelay: '180ms' }}>
      <div className="flex items-end justify-between flex-wrap gap-2 mb-4">
        <div>
          <div className="flex items-center gap-2 text-secondary text-xs font-display">
            <Target size={14} /> اختبار سريع
          </div>
          <div className="text-stone-900 font-display text-base mt-1">ثلاثة أسئلة على هذا الدرس</div>
        </div>
        <div className="flex gap-1.5">
          {qs.map((_, i) => (
            <span key={i} className={`h-1.5 w-7 rounded-full ${answers[i] !== null ? 'bg-secondary' : 'bg-stone-900/12'}`} />
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {qs.map((q, qi) => {
          const picked = answers[qi]
          const isRight = picked === q.answer
          return (
            <div key={qi} className={`rounded-2xl border p-4 ${picked === null ? 'border-stone-900/10 bg-stone-900/[0.02]' : isRight ? 'border-secondary/35 bg-secondary/[0.05]' : 'border-red-300/60 bg-red-50/50'}`}>
              <div className="flex items-start gap-2 mb-3">
                <span className="shrink-0 w-6 h-6 rounded-lg bg-white border border-stone-900/12 flex items-center justify-center text-[11px] font-display text-stone-900/60">{qi + 1}</span>
                <p className="font-poetry text-[17px] md:text-[18px] text-stone-900 leading-[1.95] flex-1">{q.q}</p>
              </div>

              <div className="space-y-2">
                {q.choices.map((c, ci) => {
                  let cls = 'bg-white border-stone-900/12 text-stone-900/80 hover:border-primary/45'
                  if (picked !== null) {
                    if (ci === q.answer) cls = 'bg-secondary/12 border-secondary/55 text-secondary'
                    else if (ci === picked) cls = 'bg-red-500/10 border-red-400/60 text-red-800'
                    else cls = 'bg-white border-stone-900/8 text-stone-900/30'
                  }
                  return (
                    <button
                      key={ci}
                      onClick={() => pick(qi, ci)}
                      disabled={picked !== null}
                      className={`w-full text-right rounded-xl border px-3.5 py-3 font-poetry text-[15.5px] leading-relaxed transition flex items-center gap-2.5 min-h-[48px] ${cls}`}
                    >
                      <span className="shrink-0 w-6 h-6 rounded-full border border-current/30 flex items-center justify-center text-[10px] font-display">
                        {['أ', 'ب', 'ج', 'د'][ci]}
                      </span>
                      <span className="flex-1">{c}</span>
                      {picked !== null && ci === q.answer && <CheckCircle2 size={16} className="shrink-0" />}
                      {picked !== null && ci === picked && ci !== q.answer && <XCircle size={16} className="shrink-0" />}
                    </button>
                  )
                })}
              </div>

              {picked !== null && (
                <div className="rise-in mt-3 space-y-2">
                  <div className={`text-xs font-display flex items-center gap-1.5 ${isRight ? 'text-secondary' : 'text-red-700'}`}>
                    {isRight ? <><CheckCircle2 size={13} /> إجابة صحيحة — أحسنتِ</> : <><XCircle size={13} /> إجابة غير صحيحة — وإليك التوجيه</>}
                  </div>
                  <p className="text-stone-900/75 text-[13.5px] leading-loose">{q.why}</p>
                  {q.rule && (
                    <p className="text-primary/90 text-[12.5px] leading-relaxed bg-primary/[0.07] border border-primary/20 rounded-xl px-3 py-2">
                      <span className="font-display">القاعدة: </span>{q.rule}
                    </p>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {done && (
        <div className="rise-in mt-5 rounded-2xl border border-primary/30 bg-gradient-to-l from-primary/15 to-white p-4">
          <Fahim
            mood={percent >= 67 ? 'happy' : 'think'}
            message={
              percent === 100
                ? 'ثلاثٌ من ثلاث! أتقنتِ هذا الدرس تمامًا، ويمكنك الانتقال إلى ما بعده بثقة.'
                : percent >= 67
                  ? 'أداءٌ جيِّد! راجعي السؤال الذي أخطأتِ فيه، ثمَّ انتقلي إلى الدرس التالي.'
                  : 'لا بأس؛ القاعدة تحتاج قراءةً ثانية بهدوء. أعيدي الاختبار بعد المراجعة وستتحسَّن نتيجتك.'
            }
          />
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 mt-4">
            <div className="flex items-center gap-2">
              <span className="text-2xl font-extrabold text-primary">{percent}%</span>
              <span className="text-stone-900/45 text-xs">{correct} / {qs.length} · {percent >= 80 ? 'أُتقن' : 'يحتاج مراجعة'}</span>
            </div>
            <button
              onClick={() => setAnswers(Array(qs.length).fill(null))}
              className="sm:mr-auto border border-stone-900/15 text-stone-900/70 font-display text-sm rounded-xl px-4 min-h-[44px] flex items-center justify-center gap-1.5 hover:border-primary/45 transition"
            >
              <RotateCcw size={15} /> أعيدي الاختبار
            </button>
          </div>
        </div>
      )}

      {!done && (
        <div className="mt-4 text-[11px] text-stone-900/35 flex items-center gap-1.5">
          <Feather size={12} /> تُحفظ أفضل نتيجة تلقائيًا بعد إجابة الأسئلة الثلاثة.
        </div>
      )}
    </section>
  )
}
