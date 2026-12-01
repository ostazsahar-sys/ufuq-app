import { useState, useMemo, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { CheckCircle2, XCircle, Lightbulb, ChevronLeft, Award, RotateCcw, Home, BarChart3, BookMarked, Loader2, Medal, ScrollText, ChevronDown, KeyRound } from 'lucide-react'
import { db } from '../lib/db'
import { ai } from '../lib/ai'
import { LEVELS } from '../levels'
import { syncBadges } from '../badges'
import { logActivity } from '../activity'
import FooterCredit from '../components/FooterCredit'
import Fahim from '../components/Fahim'
import { weakSkills, raiseAlerts } from '../support'
import { HessaNotice } from '../components/RemedyCards'

const TIPS = {
  فهم: ['اقرئي السؤال مرتين، وابحثي عن الكلمة المفتاحية فيه قبل النظر في الخيارات.', 'ارجعي إلى سياق البيت أو الفقرة؛ المعنى يتحدد بالسياق لا بالكلمة وحدها.'],
  إعراب: ['حددي أولًا نوع الجملة: اسمية أم فعلية؟ ثم ابحثي عن العامل.', 'انتبهي لعلامة الإعراب في آخر الكلمة، ولا تنسي العلامات الفرعية كالواو والياء والألف.'],
  نحو: ['حددي أولًا نوع الجملة: اسمية أم فعلية؟ ثم ابحثي عن العامل.'],
  بلاغة: ['في التشبيه ابحثي عن الأركان، فإن حُذف المشبه أو المشبه به فهي استعارة.', 'اسألي نفسك: هل المعنى حقيقي أم مجازي؟ هذا نصف الطريق إلى الجواب.'],
  تذوق: ['اربطي الصورة بالشعور الذي تثيره، وعلّلي: لماذا اختار الكاتب هذه الكلمة؟', 'في النقد لا تكتفي بالحكم، بل استشهدي بكلمة من النص تدعم رأيك.'],
}
const PRAISE = ['أحسنتِ! إجابة في الصميم 🌟', 'رائع! فهمكِ دقيق وواضح.', 'ممتاز! هكذا تفكر الأديبات.', 'بارك الله فيكِ، إجابة صحيحة!']
const ENCOURAGE = ['لا بأس! الخطأ خطوة في طريق الفهم. اقرئي التوضيح وبطاقة القاعدة بتمعّن.', 'قريبة جدًا! راجعي القاعدة تحت، وستتقنينها في المرة القادمة.', 'لا تقلقي، حتى كبار الأدباء راجعوا أنفسهم. ركّزي على سبب الإجابة الصحيحة.']
const pickOne = (arr, seed) => arr[Math.abs(seed) % arr.length]
function tipFor(q, i) {
  const pool = TIPS[q?.skill] || TIPS['فهم']
  if (q?.type === 'open') return 'سؤال مقالي: ابدئي بفكرة واضحة، ثم علّليها بشاهد من النص، واختمي برأيك.'
  return pickOne(pool, i)
}

const SKILL_COLOR = {
  فهم: 'text-sky-700 bg-sky-500/10 border-sky-500/30',
  إعراب: 'text-secondary bg-secondary/10 border-secondary/30',
  بلاغة: 'text-primary bg-primary/10 border-primary/30',
  تذوق: 'text-pink-300 bg-pink-500/10 border-pink-500/30',
}

export default function Quiz({ profile }) {
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state || {}
  const questions = useMemo(() => (Array.isArray(state.questions) ? state.questions.filter(Boolean) : []), [state.questions])

  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState(null)       // الاختيار المحدد للسؤال الحالي
  const [openText, setOpenText] = useState('')     // إجابة السؤال المقالي
  const [openRevealed, setOpenRevealed] = useState(false)
  const [selfGrade, setSelfGrade] = useState(null) // تقييم الطالبة لإجابتها المقالية
  const [showHint, setShowHint] = useState(false)
  const [answers, setAnswers] = useState([])       // [{skill, correct}]
  const [done, setDone] = useState(false)
  const savedRef = useRef(false)
  const [fahim, setFahim] = useState(null)         // {mood, msg} — ردّ فاهم على الإجابة
  const [streak, setStreak] = useState(0)
  const [aiHints, setAiHints] = useState({})       // تلميحات فاهم الذكية لكل سؤال
  const [hintBusy, setHintBusy] = useState(false)
  const [newBadges, setNewBadges] = useState([])
  const [alerts, setAlerts] = useState([])
  const [passageOpen, setPassageOpen] = useState(true)
  const passage = state.passage && Array.isArray(state.passage.lines) && state.passage.lines.length ? state.passage : null

  const q = questions[idx]
  const level = LEVELS.find((l) => l.id === state.levelId)
  const answered = picked !== null || (q?.type === 'open' && selfGrade !== null)

  if (!questions.length) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4 px-6">
        <div className="font-poetry text-5xl text-primary/30">۞</div>
        <div className="text-stone-900/50 text-sm text-center">لا يوجد اختبار نشط — ابدئي من نص في المكتبة أو من الماسح الضوئي.</div>
        <button onClick={() => navigate('/')} className="text-primary text-sm font-display flex items-center gap-1">
          <Home size={15} /> العودة للرئيسية
        </button>
      </div>
    )
  }

  function recordAnswer(correct, skill, extra = {}) {
    setAnswers((prev) => [...prev, { skill: skill || 'فهم', correct: !!correct, ...extra }])
    const s = correct ? streak + 1 : 0
    setStreak(s)
    if (correct) {
      let msg = pickOne(PRAISE, idx + s)
      if (s === 3) msg = 'ثلاث إجابات صحيحة متتالية! أنتِ في أفضل حالاتكِ 🔥'
      else if (s >= 5) msg = `${s} إجابات صحيحة متتالية! هذا أداء أديبة متمكنة 👑`
      setFahim({ mood: 'happy', msg })
    } else {
      setFahim({ mood: 'think', msg: pickOne(ENCOURAGE, idx) })
    }
  }

  const noHints = state.levelId === 'critic'

  async function askFahim() {
    if (hintBusy) return
    if (q.hint) { setShowHint(true); return }
    if (aiHints[idx]) return
    setHintBusy(true)
    try {
      const { text } = await ai.run(
        [
          'أنت «فاهم»، مساعد ودود يساعد طالبة ثانوية في اختبار لغة عربية.',
          'أعطِ تلميحًا قصيرًا (جملة أو جملتان) يوجّه تفكيرها دون أن تكشف الإجابة الصحيحة أو رقم الخيار أبدًا.',
          'خاطبها بصيغة المؤنث وبأسلوب مشجع.',
          `المهارة: ${q.skill || 'فهم'}`,
          `السؤال: ${q.question}`,
          q.type === 'mcq' ? `الخيارات: ${(q.choices || []).join(' | ')}` : 'سؤال مقالي مفتوح — وجّهها إلى نقاط تبدأ بها.',
          'أعد نص التلميح فقط.',
        ].join('\n'),
      )
      setAiHints((p) => ({ ...p, [idx]: (text || '').trim() || 'فكّري في سياق النص، وستصلين!' }))
    } catch {
      setAiHints((p) => ({ ...p, [idx]: 'تعذّر عليّ التفكير الآن 😅 حاولي الضغط مرة أخرى بعد قليل.' }))
      setTimeout(() => setAiHints((p) => { const n = { ...p }; delete n[idx]; return n }), 2500)
    } finally {
      setHintBusy(false)
    }
  }

  function pick(i) {
    if (picked !== null || q.type !== 'mcq') return
    setPicked(i)
    recordAnswer(i === q.answer, q.skill, { picked: i })
  }

  function gradeOpen(good) {
    if (selfGrade !== null) return
    setSelfGrade(good)
    recordAnswer(good, q.skill || 'تذوق', { text: openText })
  }

  async function finish() {
    if (savedRef.current) { setDone(true); return }
    savedRef.current = true
    const correct = answers.filter((a) => a.correct).length
    const percent = Math.round((correct / questions.length) * 100)
    const perSkill = {}
    for (const a of answers) {
      perSkill[a.skill] = perSkill[a.skill] || { correct: 0, total: 0 }
      perSkill[a.skill].total += 1
      if (a.correct) perSkill[a.skill].correct += 1
    }
    try {
      await db.insert('attempts', {
        title: state.title || 'اختبار',
        levelId: state.levelId || (state.mock ? 'mock' : 'scan'),
        track: state.track || (state.mock ? 'mixed' : 'scan'),
        textSlug: state.textSlug || null,
        era: state.era || null,
        genre: state.genre || null,
        percent,
        correct,
        total: questions.length,
        date: new Date().toISOString(),
      })
      const skillRows = Object.entries(perSkill).map(([skill, v]) => ({
        skill, correct: v.correct, total: v.total, date: new Date().toISOString(),
      }))
      if (skillRows.length) await db.insertMany('skill_scores', skillRows)
    } catch {
      // حفظ النتيجة تعذّر — نعرض النتيجة على أي حال
    }
    setDone(true)
    try {
      const weak = weakSkills(questions, answers, state.track || '')
      if (weak.length) setAlerts(await raiseAlerts(profile, weak, state.title || 'تدريب'))
    } catch { /* ignore */ }
    logActivity('quiz', profile, { title: state.title || 'اختبار', percent, track: state.track || (state.mock ? 'mixed' : 'scan') })
    try {
      const { newly } = await syncBadges()
      if (newly.length) setNewBadges(newly)
    } catch { /* ignore */ }
  }

  function next() {
    if (idx + 1 >= questions.length) { finish(); return }
    setIdx(idx + 1)
    setPicked(null)
    setOpenText('')
    setOpenRevealed(false)
    setSelfGrade(null)
    setShowHint(false)
    setFahim(null)
  }

  // ── شاشة النتيجة ──
  if (done) {
    const correct = answers.filter((a) => a.correct).length
    const percent = Math.round((correct / questions.length) * 100)
    const msg = percent >= 85 ? 'أداء أديبةٍ متمكنة — أحسنتِ!' : percent >= 60 ? 'جيد جدًا — خطوة أخرى نحو الإتقان.' : 'بداية طيبة — أعيدي المحاولة مع الشروحات وستتقدمين.'
    const fahimEnd = newBadges.length
      ? `مبارك! لقد نلتِ ${newBadges.map((b) => b.name).join(' و')} 🎉 أنا فخور بكِ جدًا!`
      : percent >= 85 ? 'مذهل! أشعر أنني أمام شاعرة المستقبل 🌟' : percent >= 60 ? 'عمل جميل! راجعي الأسئلة التي أخطأتِ فيها وستصلين للقمة.' : 'لا تستسلمي! أعيدي قراءة الشرح ثم جرّبي مرة أخرى، وأنا معكِ.'
    return (
      <div className="h-full overflow-y-auto">
        <div className="max-w-2xl mx-auto w-full px-4 md:px-8 py-10 text-center">
          <div className="rise-in text-right mb-8">
            <Fahim size="lg" mood={newBadges.length || percent >= 60 ? 'happy' : 'think'} message={fahimEnd} />
          </div>
          {newBadges.length > 0 && (
            <div className="mb-8 rounded-3xl border border-primary/40 bg-gradient-to-b from-primary/15 to-transparent p-5">
              <div className="flex items-center justify-center gap-2 text-primary font-display mb-4"><Medal size={18} /> وسام جديد!</div>
              <div className="flex flex-wrap justify-center gap-6">
                {newBadges.map((b, i) => (
                  <div key={b.id} className="flex flex-col items-center">
                    <img src={b.img} alt={b.name} className="badge-reveal w-28 h-28 object-contain drop-shadow-[0_8px_20px_rgba(214,172,74,0.35)]" style={{ animationDelay: `${i * 250}ms` }} />
                    <div className={`font-display mt-2 ${b.text}`}>{b.name}</div>
                    <div className="text-stone-900/50 text-xs">{b.title}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="rise-in inline-flex w-28 h-28 rounded-full border-4 border-primary/40 bg-primary/10 items-center justify-center mb-5">
            <div>
              <div className="text-3xl font-extrabold text-primary">{percent}%</div>
              <div className="text-[10px] text-stone-900/50">{correct} / {questions.length}</div>
            </div>
          </div>
          <div className="rise-in flex items-center justify-center gap-2 text-secondary font-display text-lg" style={{ animationDelay: '80ms' }}>
            <Award size={20} /> {msg}
          </div>
          <div className="rise-in text-stone-900/50 text-sm mt-2" style={{ animationDelay: '140ms' }}>{state.title}</div>

          <HessaNotice alerts={alerts} />

          {state.examSection && <AnswerKey questions={questions} answers={answers} />}

          {/* تفصيل المهارات */}
          <div className="rise-in grid grid-cols-2 md:grid-cols-4 gap-2 mt-8" style={{ animationDelay: '200ms' }}>
            {Object.entries(
              answers.reduce((acc, a) => {
                acc[a.skill] = acc[a.skill] || { correct: 0, total: 0 }
                acc[a.skill].total += 1
                if (a.correct) acc[a.skill].correct += 1
                return acc
              }, {}),
            ).map(([skill, v]) => (
              <div key={skill} className={`rounded-2xl border p-3 ${SKILL_COLOR[skill] || SKILL_COLOR['فهم']}`}>
                <div className="text-lg font-extrabold">{Math.round((v.correct / v.total) * 100)}%</div>
                <div className="text-[11px] mt-0.5 opacity-80">{skill}</div>
              </div>
            ))}
          </div>

          <div className="rise-in flex flex-col sm:flex-row gap-3 mt-10" style={{ animationDelay: '280ms' }}>
            <button onClick={() => navigate('/progress')} className="flex-1 bg-primary text-[#1a1408] font-display font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 hover:brightness-110 transition min-h-[52px]">
              <BarChart3 size={18} /> تقرير أدائي
            </button>
            <button
              onClick={() => { savedRef.current = false; setIdx(0); setAnswers([]); setPicked(null); setOpenText(''); setOpenRevealed(false); setSelfGrade(null); setShowHint(false); setFahim(null); setStreak(0); setNewBadges([]); setAlerts([]); setDone(false) }}
              className="flex-1 border border-stone-900/15 text-stone-900/75 font-display rounded-xl py-3.5 flex items-center justify-center gap-2 hover:border-primary/50 transition min-h-[52px]"
            >
              <RotateCcw size={17} /> إعادة الاختبار
            </button>
            <button onClick={() => navigate('/')} className="flex-1 border border-stone-900/15 text-stone-900/75 font-display rounded-xl py-3.5 flex items-center justify-center gap-2 hover:border-primary/50 transition min-h-[52px]">
              <Home size={17} /> الرئيسية
            </button>
          </div>
          <FooterCredit className="mt-10" />
        </div>
      </div>
    )
  }

  // ── شاشة السؤال ──
  const isCorrectMcq = q.type === 'mcq' && picked !== null && picked === q.answer
  const isWrongMcq = q.type === 'mcq' && picked !== null && picked !== q.answer

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        {/* الرأس */}
        <div className="flex items-center justify-between mb-5">
          <div className="min-w-0">
            <div className="font-display text-stone-900 text-sm md:text-base truncate">{state.title}</div>
            <div className="text-stone-900/40 text-xs mt-0.5">
              {state.subtitle ? state.subtitle : level ? `مستوى ${level.name} (${level.tag})` : state.mock ? 'اختبار محاكاة شامل' : state.track === 'lab' ? 'تدريب مختبر النحو والبلاغة' : 'اختبار النص الممسوح'}
              {profile?.grade ? ` · ${'صف ' + profile.grade}` : ''}
            </div>
          </div>
          <div className="shrink-0 text-primary font-display text-sm bg-primary/10 border border-primary/25 rounded-full px-3 py-1.5">
            {idx + 1} / {questions.length}
          </div>
        </div>

        {/* شريط التقدم */}
        <div className="flex gap-1.5 mb-6">
          {questions.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                i < idx ? 'bg-secondary/60' : i === idx ? 'bg-primary' : 'bg-stone-900/10'
              }`}
            />
          ))}
        </div>

        {passage && (
          <div className="mb-6 bg-[#fffaf0] border border-amber-900/12 rounded-2xl overflow-hidden">
            <button onClick={() => setPassageOpen((v) => !v)} className="w-full flex items-center gap-2 px-4 py-3 text-right min-h-[48px]">
              <ScrollText size={16} className="text-primary shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="font-display text-stone-900 text-sm">{passage.title}</span>
                {passage.byline && <span className="text-stone-900/45 text-xs"> — {passage.byline}</span>}
              </span>
              <ChevronDown size={17} className={`text-stone-900/40 transition ${passageOpen ? 'rotate-180' : ''}`} />
            </button>
            {passageOpen && (
              <div className="px-4 pb-4 max-h-[46vh] overflow-y-auto border-t border-amber-900/8 pt-3">
                {passage.kind === 'poem' ? (
                  <div className="space-y-3">
                    {passage.lines.map((l, i) => {
                      const [a, b] = String(l).split('...').map((s) => s.trim())
                      return (
                        <div key={i} className="flex gap-2 items-start">
                          <span className="shrink-0 text-[10px] text-stone-900/30 mt-2 w-4">{i + 1}</span>
                          <div className="flex-1 font-poetry text-stone-900 text-base md:text-lg leading-loose grid grid-cols-1 sm:grid-cols-2 sm:gap-6">
                            <span>{a}</span>
                            {b && <span className="sm:text-left pr-6 sm:pr-0">{b}</span>}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {passage.lines.map((p, i) => (
                      <p key={i} className="text-stone-900/85 text-[15px] leading-loose"><span className="text-primary font-display text-xs ml-1">({i + 1})</span>{p}</p>
                    ))}
                  </div>
                )}
                {passage.note && <div className="text-[11px] text-stone-900/40 mt-3">{passage.note}</div>}
              </div>
            )}
          </div>
        )}

        <div className="rise-in" key={idx}>
          {/* المهارة */}
          {q.skill && (
            <span className={`inline-block text-[11px] font-display px-2.5 py-1 rounded-full border mb-3 ${SKILL_COLOR[q.skill] || SKILL_COLOR['فهم']}`}>
              مهارة: {q.label || q.skill}
            </span>
          )}

          <h2 className="font-poetry text-xl md:text-2xl text-stone-900 leading-relaxed mb-5">{q.question}</h2>

          {/* فاهم — نصيحة قبل الحل، وتفاعل بعد الإجابة */}
          <div className="mb-5">
            {fahim ? (
              <Fahim mood={fahim.mood} message={fahim.msg} />
            ) : (
              <Fahim
                mood={showHint || aiHints[idx] ? 'think' : 'idle'}
                message={showHint && q.hint ? `تلميح: ${q.hint}` : aiHints[idx] ? `تلميح: ${aiHints[idx]}` : tipFor(q, idx)}
              >
                {!answered && !noHints && !(showHint && q.hint) && !aiHints[idx] && !openRevealed && (
                  <button
                    onClick={askFahim}
                    disabled={hintBusy}
                    className="mt-2 flex items-center gap-1.5 text-[#7a5a14] text-xs font-display bg-primary/25 hover:bg-primary/40 rounded-full px-3 py-1.5 transition min-h-[32px] disabled:opacity-60"
                  >
                    {hintBusy ? <><Loader2 size={13} className="animate-spin" /> فاهم يفكّر…</> : <><Lightbulb size={13} /> أحتاج تلميحًا يا فاهم</>}
                  </button>
                )}
                {!answered && noHints && (
                  <div className="mt-1.5 text-[11px] text-[#6b5a35]">مستوى الناقد بلا تلميحات — ثقي بتحليلك!</div>
                )}
              </Fahim>
            )}
          </div>

          {/* خيارات */}
          {q.type === 'mcq' && (
            <div className="space-y-2.5">
              {(q.choices || []).map((c, i) => {
                let cls = 'bg-stone-900/[0.04] border-stone-900/10 text-stone-900/85 hover:border-primary/40'
                if (picked !== null) {
                  if (i === q.answer) cls = 'bg-secondary/15 border-secondary text-secondary'
                  else if (i === picked) cls = 'bg-red-500/12 border-red-400/60 text-red-800'
                  else cls = 'bg-stone-900/[0.02] border-stone-900/5 text-stone-900/35'
                }
                return (
                  <button
                    key={i}
                    onClick={() => pick(i)}
                    disabled={picked !== null}
                    className={`w-full text-right rounded-xl border px-4 py-3.5 font-poetry text-base leading-relaxed transition flex items-center gap-3 min-h-[52px] ${cls}`}
                  >
                    <span className="shrink-0 w-7 h-7 rounded-full border border-current/30 flex items-center justify-center text-xs font-display">
                      {['أ', 'ب', 'ج', 'د'][i]}
                    </span>
                    <span className="flex-1">{c}</span>
                    {picked !== null && i === q.answer && <CheckCircle2 size={18} className="shrink-0" />}
                    {picked !== null && i === picked && i !== q.answer && <XCircle size={18} className="shrink-0" />}
                  </button>
                )
              })}
            </div>
          )}

          {/* سؤال مقالي */}
          {q.type === 'open' && (
            <div>
              <textarea
                value={openText}
                onChange={(e) => setOpenText(e.target.value)}
                disabled={openRevealed}
                rows={5}
                placeholder="اكتبي إجابتك التحليلية هنا — قيسي تذوقك ونقدك…"
                className="w-full bg-stone-900/[0.04] border border-stone-900/12 rounded-2xl p-4 text-stone-900/90 font-poetry text-base leading-relaxed placeholder:text-stone-900/25 focus:border-primary/50 focus:outline-none resize-none"
              />
              {!openRevealed && (
                <button
                  onClick={() => setOpenRevealed(true)}
                  disabled={!openText.trim()}
                  className="mt-3 w-full bg-primary/15 border border-primary/40 text-primary font-display rounded-xl py-3 flex items-center justify-center gap-2 hover:bg-primary/25 transition disabled:opacity-40 min-h-[48px]"
                >
                  <BookMarked size={16} /> اعرضي الإجابة النموذجية وقارني
                </button>
              )}
              {openRevealed && (
                <div className="mt-3 bg-secondary/[0.07] border border-secondary/25 rounded-2xl p-4 rise-in">
                  <div className="text-secondary text-xs font-display mb-2 flex items-center gap-1.5">
                    <BookMarked size={13} /> الإجابة النموذجية
                  </div>
                  <p className="text-stone-900/80 text-sm md:text-base font-poetry leading-relaxed">{q.modelAnswer}</p>
                  {selfGrade === null && (
                    <div className="mt-4">
                      <div className="text-stone-900/50 text-xs mb-2">قيّمي إجابتك بمقارنتها بالنموذجية:</div>
                      <div className="flex gap-2">
                        <button onClick={() => gradeOpen(true)} className="flex-1 bg-secondary/15 border border-secondary/40 text-secondary font-display rounded-xl py-2.5 text-sm hover:bg-secondary/25 transition min-h-[44px]">
                          إجابتي وافية ✓
                        </button>
                        <button onClick={() => gradeOpen(false)} className="flex-1 bg-stone-900/[0.04] border border-stone-900/15 text-stone-900/60 font-display rounded-xl py-2.5 text-sm hover:border-stone-900/30 transition min-h-[44px]">
                          تحتاج مراجعة
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* التغذية الراجعة */}
          {answered && (
            <div className="mt-5 space-y-3 rise-in">
              {q.type === 'mcq' && (
                <div className={`rounded-2xl border p-4 ${isCorrectMcq ? 'bg-secondary/10 border-secondary/35' : 'bg-red-500/8 border-red-400/30'}`}>
                  <div className={`flex items-center gap-2 font-display text-sm mb-1.5 ${isCorrectMcq ? 'text-secondary' : 'text-red-700'}`}>
                    {isCorrectMcq ? <><CheckCircle2 size={16} /> إجابة صحيحة — أحسنتِ!</> : <><XCircle size={16} /> إجابة خاطئة — إليك التوضيح</>}
                  </div>
                  {q.explanation && <p className="text-stone-900/75 text-sm leading-relaxed font-poetry">{q.explanation}</p>}
                </div>
              )}
              {q.rule && (
                <div className="rounded-2xl border border-primary/30 bg-primary/[0.08] p-4">
                  <div className="text-primary text-xs font-display mb-1.5 flex items-center gap-1.5">
                    <BookMarked size={13} /> {q.type === 'open' && state.examSection ? 'معايير التصحيح' : `بطاقة القاعدة ${q.skill === 'إعراب' || q.skill === 'نحو' ? 'النحوية' : 'البلاغية'}`}
                  </div>
                  <p className="text-stone-900/80 text-sm leading-relaxed font-poetry">{q.rule}</p>
                </div>
              )}
              <button
                onClick={next}
                className="w-full bg-primary text-[#1a1408] font-display font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition min-h-[52px]"
              >
                {idx + 1 >= questions.length ? 'أنهي الاختبار وعرض النتيجة' : 'السؤال التالي'} <ChevronLeft size={17} />
              </button>
            </div>
          )}
        </div>

        <FooterCredit className="mt-10" />
      </div>
    </div>
  )
}

// مفتاح الإجابات والتعليلات — يظهر بعد إنهاء تدريبات الاختبارات الشاملة
function AnswerKey({ questions, answers }) {
  const L = ['أ', 'ب', 'ج', 'د', 'هـ']
  return (
    <section className="rise-in mt-8 text-right bg-white border border-stone-900/10 rounded-2xl p-4 md:p-5" style={{ animationDelay: '180ms' }}>
      <div className="font-display text-stone-900 text-base flex items-center gap-2"><KeyRound size={17} className="text-primary" /> مفتاح الإجابات والتعليلات</div>
      <div className="mt-4 space-y-3">
        {questions.map((q, i) => {
          const a = answers[i] || {}
          const ok = !!a.correct
          return (
            <div key={i} className={`rounded-xl border p-3.5 ${ok ? 'border-secondary/30 bg-secondary/[0.05]' : 'border-red-300/50 bg-red-50/60'}`}>
              <div className="flex items-start gap-2">
                {ok ? <CheckCircle2 size={16} className="text-secondary shrink-0 mt-1" /> : <XCircle size={16} className="text-red-600 shrink-0 mt-1" />}
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-display text-stone-900/45">{i + 1}. {q.label || q.skill || ''}</div>
                  <div className="font-poetry text-stone-900 text-[15px] leading-relaxed">{q.question}</div>
                  {q.type === 'mcq' ? (
                    <div className="text-sm mt-2 space-y-1">
                      {!ok && a.picked != null && <div className="text-red-700">إجابتك: {L[a.picked]}) {q.choices?.[a.picked]}</div>}
                      <div className="text-secondary font-display">الإجابة الصحيحة: {L[q.answer]}) {q.choices?.[q.answer]}</div>
                    </div>
                  ) : (
                    <div className="text-sm mt-2 space-y-1.5">
                      {a.text && <div className="text-stone-900/60"><span className="font-display">إجابتك: </span>{a.text}</div>}
                      <div className="text-stone-900/80"><span className="font-display text-secondary">النموذج الإرشادي: </span>{q.modelAnswer}</div>
                    </div>
                  )}
                  {q.explanation && <p className="text-stone-900/65 text-sm leading-relaxed mt-2"><span className="font-display">التعليل: </span>{q.explanation}</p>}
                  {q.rule && <p className="text-primary/90 text-sm leading-relaxed mt-1"><span className="font-display">{q.type === 'open' ? 'معايير التصحيح: ' : 'القاعدة: '}</span>{q.rule}</p>}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
