import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Loader2, Sprout, ChevronLeft, CheckCircle2, XCircle, RotateCcw, Home, Lightbulb, Target, Stamp } from 'lucide-react'
import { db } from '../lib/db'
import { ai } from '../lib/ai'
import { gradeLabel } from '../levels'
import { ALERTS, REMEDY_PASS, STATUS } from '../support'
import { syncBadges } from '../badges'
import FooterCredit from '../components/FooterCredit'

const L = ['أ', 'ب', 'ج', 'د']
const validMcq = (q) => q && q.question && Array.isArray(q.choices) && q.choices.length === 4 && Number.isInteger(Number(q.answer)) && Number(q.answer) >= 0 && Number(q.answer) < 4

export default function Remedy({ profile }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [alert, setAlert] = useState(undefined)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [stage, setStage] = useState('learn') // learn | practice | result
  const [picks, setPicks] = useState({})
  const [qi, setQi] = useState(0)

  useEffect(() => {
    let alive = true
    db.getShared(ALERTS, id).then((r) => { if (alive) setAlert(r || null) }).catch(() => { if (alive) setAlert(null) })
    return () => { alive = false }
  }, [id])

  async function generate(questionsOnly = false) {
    if (busy || !alert) return
    setBusy(true); setErr('')
    try {
      const prompt = [
        'أنتِ «حصة»، مرشدة ذكية لطيفة لمادة اللغة العربية، تعدّين بطاقة علاجية لطالبة تعثرت في مهارة محددة.',
        `صف الطالبة: ${gradeLabel(profile?.grade)}.`,
        `المهارة المفقودة: «${alert.skill}» — المجال: ${alert.area}.`,
        alert.sample ? `مثال على سؤال أخطأت فيه: ${alert.sample}` : '',
        questionsOnly ? '' : 'اكتبي شرحًا تبسيطيًا مكثفًا جدًا: 3 إلى 5 خطوات قصيرة مرقّمة (عنوان قصير + جملة أو جملتان لكل خطوة) تقود الطالبة لإتقان المهارة وحدها، ثم مثالًا محلولًا واحدًا يُفكَّك إلى أجزاء (label/value) يوضح الخطوات بصريًا، ثم «فخ شائع» واحد تحذرها منه.',
        'ثم 5 أسئلة اختيار من متعدد قصيرة ومتدرجة تقيس هذه المهارة وحدها، بأمثلة فصيحة جديدة، وخيارات متقاربة، وإجابة صحيحة واحدة موزعة المواضع، وتعليل قصير لكل سؤال.',
        'خاطبي الطالبة بصيغة المؤنث وبأسلوب مشجع.',
        questionsOnly
          ? 'أعيدي JSON فقط: {"questions":[{"question":"","choices":["","","",""],"answer":0,"explanation":""}]}'
          : 'أعيدي JSON فقط: {"intro":"","steps":[{"title":"","text":""}],"example":{"text":"","parts":[{"label":"","value":""}]},"trap":"","questions":[{"question":"","choices":["","","",""],"answer":0,"explanation":""}]}',
      ].filter(Boolean).join('\n')
      const { json } = await ai.run(prompt, { json: true })
      const questions = (json?.questions || []).filter(validMcq).slice(0, 5).map((q) => ({ ...q, answer: Number(q.answer) }))
      if (questions.length < 3) throw new Error('bad')
      const plan = questionsOnly
        ? { ...alert.plan, questions }
        : {
          intro: json.intro || '', trap: json.trap || '',
          steps: (json.steps || []).filter((s) => s?.title || s?.text).slice(0, 5),
          example: json.example && json.example.text ? json.example : null,
          questions,
        }
      const patch = { plan, status: 'in_progress' }
      await db.updateShared(ALERTS, id, patch).catch(() => {})
      setAlert((a) => ({ ...a, ...patch }))
      setPicks({}); setQi(0)
      setStage(questionsOnly ? 'practice' : 'learn')
    } catch (e) {
      setErr(e?.say || 'تعذّر تجهيز البطاقة الآن — حاولي مرة أخرى بعد قليل.')
    } finally { setBusy(false) }
  }

  const plan = alert?.plan
  const qs = plan?.questions || []
  const correct = qs.filter((q, i) => picks[i] === q.answer).length
  const percent = qs.length ? Math.round((correct / qs.length) * 100) : 0
  const passed = percent >= REMEDY_PASS

  async function finishPractice() {
    setStage('result')
    const now = new Date().toISOString()
    const patch = {
      remedyAttempts: (alert.remedyAttempts || 0) + 1,
      remedyBest: Math.max(alert.remedyBest || 0, percent),
      lastRemedyAt: now,
      ...(passed ? { status: 'resolved', resolvedAt: now } : {}),
    }
    setAlert((a) => ({ ...a, ...patch }))
    try {
      await db.updateShared(ALERTS, id, patch)
      await db.insert('skill_scores', { skill: alert.baseSkill || 'فهم', correct, total: qs.length, date: now })
      if (passed) await syncBadges().catch(() => {})
    } catch { /* تبقى النتيجة ظاهرة */ }
  }

  if (alert === undefined) {
    return <div className="h-full flex items-center justify-center"><Loader2 className="animate-spin text-primary" /></div>
  }
  if (!alert) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="text-4xl">🌸</div>
        <div className="text-stone-900/60 text-sm">لم أجد هذه البطاقة العلاجية.</div>
        <button onClick={() => navigate('/')} className="text-primary font-display text-sm min-h-[44px]">العودة للرئيسية</button>
      </div>
    )
  }

  const resolved = alert.status === 'resolved'
  const q = qs[qi]

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        {/* ترويسة البطاقة */}
        <header className="rise-in relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 to-teal-900 text-white p-5 md:p-6">
          <div className="absolute -left-6 -top-6 text-[120px] opacity-10 select-none">🌱</div>
          <div className="relative">
            <div className="text-emerald-100/80 text-xs font-display flex items-center gap-1.5"><Sprout size={14} /> بطاقة علاجية تفاعلية · من المرشدة حصة</div>
            <h1 className="font-display text-xl md:text-2xl mt-1.5">{alert.skill}</h1>
            <div className="text-white/65 text-xs md:text-sm mt-1">{alert.area} · نتيجتك في «{alert.source}»: {alert.percent}% — الإتقان المطلوب {REMEDY_PASS}%</div>
            <div className="flex items-center gap-2 mt-4 text-[11px] font-display">
              {[{ k: 'learn', l: '١ الشرح' }, { k: 'practice', l: '٢ التمارين' }, { k: 'result', l: '٣ الاختبار المصغر' }].map((s) => (
                <span key={s.k} className={`rounded-full px-3 py-1 border ${stage === s.k ? 'bg-white text-emerald-800 border-white' : 'border-white/30 text-white/70'}`}>{s.l}</span>
              ))}
              <span className={`mr-auto border rounded-full px-2.5 py-1 ${STATUS[alert.status]?.cls}`}>{STATUS[alert.status]?.label}</span>
            </div>
          </div>
        </header>

        {!plan ? (
          <section className="rise-in mt-5 bg-white border border-emerald-200 rounded-3xl p-6 text-center">
            <div className="text-4xl">🌸</div>
            <p className="text-stone-900/70 text-sm leading-relaxed mt-3 max-w-md mx-auto">
              كل أديبة تعثرت يومًا قبل أن تتقن! سأجهّز لكِ شرحًا مبسطًا جدًا وتمارين قصيرة لمهارة «{alert.skill}» وحدها.
            </p>
            <button onClick={() => generate(false)} disabled={busy} className="mt-5 bg-emerald-700 text-white font-display rounded-xl px-6 py-3.5 inline-flex items-center gap-2 hover:bg-emerald-800 transition disabled:opacity-60 min-h-[52px]">
              {busy ? <><Loader2 size={17} className="animate-spin" /> حصة تجهّز بطاقتك…</> : <><Sprout size={17} /> جهّزي بطاقتي العلاجية</>}
            </button>
          </section>
        ) : stage === 'learn' ? (
          <>
            {plan.intro && <p className="rise-in mt-5 text-stone-900/75 leading-relaxed bg-emerald-50 border border-emerald-200 rounded-2xl p-4">🌸 {plan.intro}</p>}
            <ol className="mt-4 space-y-3">
              {(plan.steps || []).map((s, i) => (
                <li key={i} className="rise-in flex gap-3 bg-white border border-stone-900/10 rounded-2xl p-4" style={{ animationDelay: `${i * 80}ms` }}>
                  <span className="shrink-0 w-9 h-9 rounded-full bg-emerald-700 text-white font-display flex items-center justify-center">{i + 1}</span>
                  <div className="min-w-0">
                    <div className="font-display text-stone-900">{s.title}</div>
                    <p className="text-stone-900/70 text-sm leading-relaxed mt-1">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            {plan.example && (
              <section className="rise-in mt-4 bg-[#fffaf0] border border-amber-900/12 rounded-2xl p-4">
                <div className="text-primary text-xs font-display flex items-center gap-1.5"><Lightbulb size={14} /> مثال محلول</div>
                <div className="font-poetry text-lg md:text-xl text-stone-900 leading-loose mt-2">{plan.example.text}</div>
                <div className="flex flex-wrap gap-2 mt-3">
                  {(plan.example.parts || []).map((p, i) => (
                    <div key={i} className="bg-white border border-emerald-200 rounded-xl px-3 py-2">
                      <div className="text-[10px] text-emerald-700 font-display">{p.label}</div>
                      <div className="font-poetry text-stone-900">{p.value}</div>
                    </div>
                  ))}
                </div>
              </section>
            )}
            {plan.trap && <div className="rise-in mt-4 bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-900/80 leading-relaxed">⚠️ <b className="font-display">فخ شائع:</b> {plan.trap}</div>}
            <button onClick={() => { setStage('practice'); setQi(0); setPicks({}) }} className="mt-6 w-full bg-emerald-700 text-white font-display rounded-xl py-3.5 flex items-center justify-center gap-2 hover:bg-emerald-800 transition min-h-[52px]">
              <Target size={17} /> {resolved ? 'تدرّبي مرة أخرى' : 'انتقلي إلى التمارين التعزيزية'} <ChevronLeft size={16} />
            </button>
          </>
        ) : stage === 'practice' && q ? (
          <section className="rise-in mt-5" key={qi}>
            <div className="flex gap-1.5 mb-4">
              {qs.map((_, i) => <div key={i} className={`h-1.5 flex-1 rounded-full ${i < qi ? 'bg-emerald-500/60' : i === qi ? 'bg-emerald-700' : 'bg-stone-900/10'}`} />)}
            </div>
            <div className="text-xs text-stone-900/45 font-display">تمرين {qi + 1} من {qs.length}</div>
            <h2 className="font-poetry text-xl md:text-2xl text-stone-900 leading-relaxed mt-2 mb-4">{q.question}</h2>
            <div className="space-y-2.5">
              {q.choices.map((c, i) => {
                const p = picks[qi]
                let cls = 'bg-white border-stone-900/10 hover:border-emerald-400'
                if (p !== undefined) {
                  if (i === q.answer) cls = 'bg-emerald-50 border-emerald-500 text-emerald-800'
                  else if (i === p) cls = 'bg-red-50 border-red-300 text-red-800'
                  else cls = 'bg-white border-stone-900/5 text-stone-900/35'
                }
                return (
                  <button key={i} disabled={p !== undefined} onClick={() => setPicks((s) => ({ ...s, [qi]: i }))} className={`w-full text-right rounded-xl border px-4 py-3.5 font-poetry text-base flex items-center gap-3 transition min-h-[52px] ${cls}`}>
                    <span className="shrink-0 w-7 h-7 rounded-full border border-current/30 flex items-center justify-center text-xs font-display">{L[i]}</span>
                    <span className="flex-1">{c}</span>
                    {p !== undefined && i === q.answer && <CheckCircle2 size={18} />}
                    {p !== undefined && i === p && i !== q.answer && <XCircle size={18} />}
                  </button>
                )
              })}
            </div>
            {picks[qi] !== undefined && (
              <div className="rise-in mt-4">
                {q.explanation && <p className={`rounded-2xl border p-4 text-sm leading-relaxed ${picks[qi] === q.answer ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>{picks[qi] === q.answer ? '🌟 ' : '🌱 '}{q.explanation}</p>}
                <button onClick={() => (qi + 1 >= qs.length ? finishPractice() : setQi(qi + 1))} className="mt-3 w-full bg-emerald-700 text-white font-display rounded-xl py-3.5 flex items-center justify-center gap-2 hover:bg-emerald-800 min-h-[52px]">
                  {qi + 1 >= qs.length ? 'اعرضي نتيجة الاختبار المصغر' : 'التمرين التالي'} <ChevronLeft size={16} />
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className="rise-in mt-6 text-center">
            <div className={`inline-flex w-28 h-28 rounded-full border-4 items-center justify-center ${passed ? 'border-emerald-500 bg-emerald-50 stamp-in' : 'border-amber-300 bg-amber-50'}`}>
              <div>
                <div className={`text-3xl font-extrabold ${passed ? 'text-emerald-700' : 'text-amber-700'}`}>{percent}%</div>
                <div className="text-[10px] text-stone-900/50">{correct} / {qs.length}</div>
              </div>
            </div>
            {passed ? (
              <>
                <div className="font-display text-emerald-800 text-lg mt-4 flex items-center justify-center gap-2"><Stamp size={19} /> أتقنتِ المهارة — أُلغي الإنذار!</div>
                <p className="text-stone-900/60 text-sm mt-2 max-w-md mx-auto leading-relaxed">🌸 حصة: كنتُ واثقة بكِ! خُتمت مهارة «{alert.skill}» في جواز معرفتك، وستراها معلمتك محلولة في سجلها.</p>
              </>
            ) : (
              <>
                <div className="font-display text-amber-800 text-lg mt-4">اقتربتِ كثيرًا!</div>
                <p className="text-stone-900/60 text-sm mt-2 max-w-md mx-auto leading-relaxed">🌸 حصة: تحتاجين {REMEDY_PASS}% لاجتياز هذه المحطة. راجعي الخطوات مرة أخرى، ثم جرّبي أسئلة جديدة — كل محاولة تقرّبك.</p>
              </>
            )}
            {err && <p className="text-red-700 text-sm mt-3">{err}</p>}
            <div className="flex flex-col sm:flex-row gap-3 mt-6">
              {!passed && (
                <>
                  <button onClick={() => setStage('learn')} className="flex-1 border border-emerald-300 text-emerald-800 font-display rounded-xl py-3.5 flex items-center justify-center gap-2 hover:bg-emerald-50 min-h-[52px]">
                    <Lightbulb size={16} /> راجعي الشرح
                  </button>
                  <button onClick={() => generate(true)} disabled={busy} className="flex-1 bg-emerald-700 text-white font-display rounded-xl py-3.5 flex items-center justify-center gap-2 hover:bg-emerald-800 disabled:opacity-60 min-h-[52px]">
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <RotateCcw size={16} />} أسئلة جديدة وإعادة الاختبار
                  </button>
                </>
              )}
              <button onClick={() => navigate(passed ? '/progress' : '/')} className="flex-1 border border-stone-900/15 text-stone-900/70 font-display rounded-xl py-3.5 flex items-center justify-center gap-2 hover:border-primary/50 min-h-[52px]">
                <Home size={16} /> {passed ? 'جواز معرفتي' : 'الرئيسية'}
              </button>
            </div>
          </section>
        )}
        {err && stage !== 'result' && <p className="text-red-700 text-sm mt-3 text-center">{err}</p>}
        <FooterCredit className="mt-10" />
      </div>
    </div>
  )
}
