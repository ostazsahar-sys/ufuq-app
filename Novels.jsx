import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen, ChevronLeft, ArrowRight, CheckCircle2, XCircle,
  Sprout, Loader2, RotateCcw, Bookmark, ScrollText, Sparkles, GraduationCap,
} from 'lucide-react'
import { db } from '../lib/db'
import { gradeLabel } from '../levels'
import { NOVELS, novelById } from '../novelsContent'
import SceneArt from '../components/SceneArt'
import Fahim from '../components/Fahim'
import FooterCredit from '../components/FooterCredit'

const GRADE_FILTERS = [9, 10, 11, 12]

const KIND_STYLE = {
  'فهم': 'bg-sky-500/12 border-sky-500/35 text-sky-700',
  'تحليل': 'bg-primary/12 border-primary/35 text-primary',
  'مفردات': 'bg-secondary/12 border-secondary/35 text-secondary',
  'سرد': 'bg-violet-500/12 border-violet-500/35 text-violet-700',
}

const keyOf = (novelId, chapterId) => `${novelId}__${chapterId}`

export default function Novels({ profile }) {
  const studentGrade = Number(profile?.grade) || 0
  const [grade, setGrade] = useState(GRADE_FILTERS.includes(studentGrade) ? studentGrade : 0)
  const [openNovel, setOpenNovel] = useState(null)
  const [openChapter, setOpenChapter] = useState(null)
  const [progress, setProgress] = useState({})
  const [loading, setLoading] = useState(true)
  const scroller = useRef(null)

  useEffect(() => {
    let alive = true
    db.select('novel_progress', {}, { limit: 200 })
      .then((rows) => {
        if (!alive) return
        const map = {}
        for (const r of rows || []) {
          if (r?.novelId && r?.chapterId) {
            map[keyOf(r.novelId, r.chapterId)] = { best: Number(r.best) || 0, last: Number(r.last) || 0 }
          }
        }
        setProgress(map)
      })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  useEffect(() => { if (scroller.current) scroller.current.scrollTop = 0 }, [openNovel, openChapter])

  const list = useMemo(
    () => NOVELS.filter((n) => !grade || n.grade === grade).slice().sort((a, b) => a.grade - b.grade),
    [grade],
  )

  async function saveChapter(novel, chapter, percent, correct, total) {
    const k = keyOf(novel.id, chapter.id)
    const prev = progress[k]?.best || 0
    const best = Math.max(prev, percent)
    setProgress((p) => ({ ...p, [k]: { best, last: percent } }))
    try {
      await db.upsert(
        'novel_progress',
        {
          novelId: novel.id,
          chapterId: chapter.id,
          chapterTitle: chapter.title,
          novelTitle: novel.title,
          grade: novel.grade,
          best,
          last: percent,
          correct,
          total,
          date: new Date().toISOString(),
        },
        k,
      )
    } catch {
      // الحفظ يتعذّر أحيانًا — النتيجة تظهر على أي حال
    }
  }

  const novel = openNovel ? novelById(openNovel) : null
  const chapter = novel && openChapter ? (novel.chapters || []).find((c) => c.id === openChapter) : null

  // ───────────── قارئ الفصل ─────────────
  if (novel && chapter) {
    const cIdx = novel.chapters.findIndex((c) => c.id === chapter.id)
    const nextCh = novel.chapters[cIdx + 1]
    return (
      <ChapterReader
        key={`${novel.id}-${chapter.id}`}
        novel={novel}
        chapter={chapter}
        index={cIdx}
        best={progress[keyOf(novel.id, chapter.id)]?.best || 0}
        onBack={() => { setOpenChapter(null) }}
        onNext={nextCh ? () => setOpenChapter(nextCh.id) : null}
        onResult={(pct, correct, total) => saveChapter(novel, chapter, pct, correct, total)}
      />
    )
  }

  // ───────────── فصول الرواية ─────────────
  if (novel) {
    const doneCount = (novel.chapters || []).filter((c) => progress[keyOf(novel.id, c.id)]?.best != null).length
    return (
      <div ref={scroller} className="h-full overflow-y-auto">
        <div className="max-w-3xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
          <button onClick={() => setOpenNovel(null)} className="flex items-center gap-1.5 text-primary font-display text-sm mb-4 min-h-[40px] hover:gap-2.5 transition-all">
            <ArrowRight size={16} /> كل الروايات
          </button>

          <div className={`rise-in relative rounded-3xl overflow-hidden border border-stone-900/20 bg-gradient-to-br ${novel.tint}`}>
            <div className="absolute inset-0 opacity-45">
              <SceneArt kind={novel.art} className="w-full h-full" />
            </div>
            <div className="relative p-5 md:p-7">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-[10px] font-display bg-white/15 text-white rounded-full px-2.5 py-1 border border-white/25">{gradeLabel(novel.grade)}</span>
                <span className="text-[10px] font-display bg-white/15 text-white rounded-full px-2.5 py-1 border border-white/25">{novel.origin}</span>
              </div>
              <h1 className={`font-display text-2xl md:text-3xl ${novel.accent}`}>{novel.title}</h1>
              <div className="text-white/80 text-sm mt-1">{novel.author}</div>
              <p className="text-white/70 text-[13px] mt-3 leading-relaxed max-w-lg">{novel.theme}</p>
              <div className="flex items-center gap-2 mt-4">
                <div className="flex-1 h-2 rounded-full bg-white/20 overflow-hidden">
                  <div className="h-full bg-white/85 rounded-full transition-all" style={{ width: `${(doneCount / (novel.chapters.length || 1)) * 100}%` }} />
                </div>
                <span className="text-[11px] font-display text-white/80">{doneCount} / {novel.chapters.length}</span>
              </div>
            </div>
          </div>

          <div className="mt-3 text-[11px] text-stone-900/40 leading-relaxed flex items-start gap-1.5">
            <ScrollText size={12} className="mt-0.5 shrink-0" />
            نصوصُ الفصولِ هنا إعادةُ صياغةٍ تدريبيةٍ مشكّلةٍ للقراءة والتحليل، لا نقلٌ حرفيٌّ عن النسخةِ الأصلية.
          </div>

          <h2 className="font-display text-stone-900 text-base mt-6 mb-3 flex items-center gap-2">
            <Bookmark size={15} className="text-primary" /> فصول الرواية
          </h2>
          <div className="space-y-2.5">
            {(novel.chapters || []).map((c, i) => {
              const p = progress[keyOf(novel.id, c.id)]
              return (
                <button
                  key={c.id}
                  onClick={() => setOpenChapter(c.id)}
                  className="rise-in w-full text-right bg-white border border-stone-900/10 rounded-2xl p-3.5 flex items-center gap-3 hover:border-primary/45 hover:-translate-y-0.5 transition group"
                  style={{ animationDelay: `${i * 60}ms` }}
                >
                  <div className="shrink-0 w-20 h-14 rounded-xl overflow-hidden border border-stone-900/10">
                    <SceneArt kind={c.art || novel.art} className="w-full h-full" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-display text-stone-900/35">الفصل {i + 1}</div>
                    <div className="font-display text-stone-900 text-[15px] leading-snug truncate">{c.title}</div>
                    <div className="text-[11px] text-stone-900/40 mt-0.5">
                      {c.scenes.length} مشاهد مصوّرة · {c.questions.length} أسئلة
                    </div>
                  </div>
                  <div className="shrink-0 flex flex-col items-end gap-1.5">
                    {p?.best != null ? (
                      <span className={`text-[10px] font-display rounded-full px-2 py-0.5 border ${
                        p.best >= 70 ? 'bg-secondary/12 border-secondary/35 text-secondary' : 'bg-primary/10 border-primary/30 text-primary'
                      }`}>
                        {p.best >= 70 ? 'مكتمل' : `${p.best}%`}
                      </span>
                    ) : (
                      <span className="text-[10px] font-display rounded-full px-2 py-0.5 bg-stone-900/[0.05] text-stone-900/40">لم تُقرأ</span>
                    )}
                    <ChevronLeft size={15} className="text-primary/45 group-hover:-translate-x-0.5 transition" />
                  </div>
                </button>
              )
            })}
          </div>

          <FooterCredit className="mt-10" />
        </div>
      </div>
    )
  }

  // ───────────── قائمة الروايات ─────────────
  return (
    <div ref={scroller} className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        <header className="rise-in">
          <div className="flex items-center gap-2 text-secondary/80 text-xs font-display mb-2">
            <Sprout size={14} /> قراءة مصوّرة للصفوف 9 – 12
          </div>
          <h1 className="font-display text-2xl md:text-3xl text-stone-900 leading-snug">مَشَاتِلُ الرِّوَايَة</h1>
          <p className="text-stone-900/50 text-sm md:text-base mt-2 max-w-2xl leading-relaxed">
            لكل صفٍّ رواية. تختارين الفصل، فتظهر في مشاهدَ ملوّنةٍ مشكّلةٍ مع تعليق «فاهم»، ثمَّ أسئلةٌ متنوّعةٌ بتغذيةٍ راجعةٍ فورية، ويُحفظ تقدُّمك في كل فصل.
          </p>
        </header>

        <div className="rise-in mt-5 -mx-4 px-4 overflow-x-auto" style={{ animationDelay: '60ms' }}>
          <div className="flex gap-2 w-max pb-1">
            <button
              onClick={() => setGrade(0)}
              className={`shrink-0 min-h-[40px] px-4 rounded-full font-display text-[12.5px] border transition ${
                grade === 0 ? 'bg-secondary text-white border-secondary' : 'bg-white text-stone-900/65 border-stone-900/15 hover:border-secondary/45'
              }`}
            >
              كل الصفوف
            </button>
            {GRADE_FILTERS.map((g) => (
              <button
                key={g}
                onClick={() => setGrade(g)}
                className={`shrink-0 min-h-[40px] px-4 rounded-full font-display text-[12.5px] border transition ${
                  grade === g ? 'bg-secondary text-white border-secondary' : 'bg-white text-stone-900/65 border-stone-900/15 hover:border-secondary/45'
                }`}
              >
                {gradeLabel(g).replace('الصف ', '')}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 text-stone-900/40 py-14 text-sm">
            <Loader2 className="animate-spin" size={16} /> جارٍ تحميل تقدُّمك…
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {list.map((n, i) => {
              const doneCount = (n.chapters || []).filter((c) => progress[keyOf(n.id, c.id)]?.best != null).length
              const total = n.chapters.length || 1
              return (
                <button
                  key={n.id}
                  onClick={() => setOpenNovel(n.id)}
                  className="rise-in text-right bg-white border border-stone-900/10 rounded-3xl overflow-hidden hover:border-secondary/50 hover:-translate-y-0.5 transition group flex flex-col"
                  style={{ animationDelay: `${i * 70}ms` }}
                >
                  <div className={`relative h-32 md:h-36 bg-gradient-to-br ${n.tint}`}>
                    <div className="absolute inset-0 opacity-55 group-hover:opacity-70 transition">
                      <SceneArt kind={n.art} className="w-full h-full" />
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                    <div className="absolute bottom-3 right-4 left-4">
                      <div className={`font-display text-lg md:text-xl ${n.accent} drop-shadow`}>{n.title}</div>
                      <div className="text-white/75 text-[11px] mt-0.5">{n.author}</div>
                    </div>
                    <span className="absolute top-3 right-3 text-[10px] font-display bg-black/30 backdrop-blur text-white rounded-full px-2.5 py-1 border border-white/25">
                      {gradeLabel(n.grade)}
                    </span>
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <div className="text-[11px] font-display text-secondary/80 flex items-center gap-1.5">
                      <Sparkles size={12} /> {n.theme}
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-stone-900/10 overflow-hidden">
                        <div className="h-full bg-secondary rounded-full transition-all" style={{ width: `${(doneCount / total) * 100}%` }} />
                      </div>
                      <span className="text-[10.5px] text-stone-900/45 font-display">{doneCount} / {n.chapters.length} فصول</span>
                    </div>
                    <div className="flex items-center justify-between mt-3">
                      <span className="text-[11px] text-stone-900/40 flex items-center gap-1">
                        <GraduationCap size={13} /> {n.chapters.reduce((s, c) => s + c.questions.length, 0)} سؤالًا
                      </span>
                      <span className="text-[11px] font-display text-secondary flex items-center gap-1 group-hover:gap-2 transition-all">
                        {doneCount ? 'أكملي القراءة' : 'ابدئي'} <ChevronLeft size={14} />
                      </span>
                    </div>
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

// ───────────────────────── قارئ الفصل ─────────────────────────
function ChapterReader({ novel, chapter, index, best, onBack, onNext, onResult }) {
  const [answers, setAnswers] = useState(() => Array(chapter.questions.length).fill(null))
  const qs = chapter.questions
  const correct = qs.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0)
  const done = answers.every((a) => a !== null)
  const percent = done ? Math.round((correct / qs.length) * 100) : 0

  function pick(qi, ci) {
    if (answers[qi] !== null) return
    const next = answers.map((v, i) => (i === qi ? ci : v))
    setAnswers(next)
    if (next.every((v) => v !== null)) {
      const c = qs.reduce((n, q, i) => n + (next[i] === q.answer ? 1 : 0), 0)
      onResult(Math.round((c / qs.length) * 100), c, qs.length)
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        <button onClick={onBack} className="flex items-center gap-1.5 text-secondary font-display text-sm mb-4 min-h-[40px] hover:gap-2.5 transition-all">
          <ArrowRight size={16} /> فصول {novel.title}
        </button>

        <header className="rise-in">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-[10px] font-display bg-secondary/12 border border-secondary/30 text-secondary rounded-full px-2.5 py-1">الفصل {index + 1}</span>
            <span className="text-[10px] font-display bg-stone-900/[0.05] text-stone-900/45 rounded-full px-2.5 py-1">{gradeLabel(novel.grade)}</span>
            {best > 0 && <span className="text-[10px] font-display bg-primary/10 border border-primary/30 text-primary rounded-full px-2.5 py-1">أفضل نتيجة: {best}%</span>}
          </div>
          <h1 className="font-display text-2xl md:text-3xl text-stone-900">{chapter.title}</h1>
          <div className="text-stone-900/45 text-xs mt-1">{novel.title} · {novel.author}</div>
        </header>

        {/* المشاهد */}
        <div className="mt-5 space-y-4">
          {chapter.scenes.map((s, i) => (
            <article key={i} className="rise-in bg-white border border-stone-900/10 rounded-3xl overflow-hidden" style={{ animationDelay: `${i * 80}ms` }}>
              <div className={`h-32 md:h-40 bg-gradient-to-br ${novel.tint}`}>
                <SceneArt kind={s.art || chapter.art || novel.art} className="w-full h-full" />
              </div>
              <div className="p-4 md:p-5">
                <div className="flex items-center gap-1.5 text-[10px] font-display text-stone-900/35 mb-2">
                  <BookOpen size={11} /> المشهد {i + 1}
                </div>
                <p className="font-poetry text-[18px] md:text-[19.5px] text-stone-900 leading-[2.15]">{s.text}</p>
                {s.fahim && (
                  <div className="mt-4">
                    <Fahim message={s.fahim} />
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>

        {/* أسئلة الفصل */}
        <section className="rise-in mt-6 bg-white border border-stone-900/10 rounded-3xl p-5 md:p-6" style={{ animationDelay: '160ms' }}>
          <div className="flex items-end justify-between flex-wrap gap-2 mb-4">
            <div>
              <div className="flex items-center gap-2 text-primary text-xs font-display">
                <ScrollText size={14} /> أسئلة الفصل
              </div>
              <div className="text-stone-900 font-display text-base mt-1">فهم · تحليل · مفردات · سرد</div>
            </div>
            <div className="flex gap-1.5">
              {qs.map((_, i) => (
                <span key={i} className={`h-1.5 w-6 rounded-full ${answers[i] !== null ? 'bg-primary' : 'bg-stone-900/12'}`} />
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
                    <div className="flex-1 min-w-0">
                      <span className={`inline-block text-[10px] font-display rounded-full px-2 py-0.5 border mb-1.5 ${KIND_STYLE[q.kind] || KIND_STYLE['فهم']}`}>{q.kind}</span>
                      <p className="font-poetry text-[17px] md:text-[18px] text-stone-900 leading-[1.95]">{q.q}</p>
                    </div>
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
                    <div className="rise-in mt-3">
                      <div className={`text-xs font-display flex items-center gap-1.5 mb-1.5 ${isRight ? 'text-secondary' : 'text-red-700'}`}>
                        {isRight ? <><CheckCircle2 size={13} /> إجابة صحيحة</> : <><XCircle size={13} /> الإجابة الصحيحة موضّحة أعلاه</>}
                      </div>
                      <p className="text-stone-900/75 text-[13.5px] leading-loose">{q.why}</p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {done && (
            <div className="rise-in mt-5 rounded-2xl border border-secondary/30 bg-gradient-to-l from-secondary/15 to-white p-4">
              <Fahim
                mood={percent >= 70 ? 'happy' : 'think'}
                message={
                  percent >= 90
                    ? 'قراءةٌ واعيةٌ وتحليلٌ دقيق! أنتِ جاهزةٌ لفصلٍ جديد.'
                    : percent >= 70
                      ? 'أحسنتِ! أتممتَ الفصلَ بنتيجةٍ جيّدة، ويمكنك الانتقال.'
                      : 'اقرئي المشاهد مرَّةً أخرى بهدوء، ثمَّ أعيدي الأسئلة؛ الفهمُ يتحسَّن بالعودة إلى النص.'
                }
              />
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 mt-4">
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-extrabold text-secondary">{percent}%</span>
                  <span className="text-stone-900/45 text-xs">{correct} / {qs.length} · {percent >= 70 ? 'مكتمل' : 'يحتاج إعادة'}</span>
                </div>
                <div className="sm:mr-auto flex flex-wrap gap-2">
                  <button
                    onClick={() => setAnswers(Array(qs.length).fill(null))}
                    className="border border-stone-900/15 text-stone-900/70 font-display text-sm rounded-xl px-4 min-h-[44px] flex items-center justify-center gap-1.5 hover:border-primary/45 transition"
                  >
                    <RotateCcw size={15} /> أعيدي الأسئلة
                  </button>
                  {onNext && (
                    <button onClick={onNext} className="bg-secondary text-white font-display font-bold text-sm rounded-xl px-5 min-h-[44px] flex items-center justify-center gap-1.5 hover:brightness-110 transition">
                      الفصل التالي <ChevronLeft size={15} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        <FooterCredit className="mt-10" />
      </div>
    </div>
  )
}
