import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, Lightbulb, Heart, PenLine, Send, CheckCircle2, RotateCcw } from 'lucide-react'
import { db } from '../lib/db'
import { ai } from '../lib/ai'
import { gradeLabel } from '../levels'
import { POETRY_ERAS, MOTTO, syncBadges } from '../badges'
import { raiseAlerts, THRESHOLD } from '../support'
import { HessaNotice } from './RemedyCards'

const SKILL_NAMES = { idea: 'تحديد الفكرة الرئيسة', emotion: 'استنتاج العاطفة المسيطرة', explain: 'شرح الأبيات' }

const QUESTIONS = [
  { key: 'idea', icon: Lightbulb, label: 'حدّدي الفكرة الرئيسة للقصيدة', hint: 'في جملة أو جملتين: ما الرسالة الكبرى التي أراد الشاعر إيصالها؟' },
  { key: 'emotion', icon: Heart, label: 'استنتجي العاطفة المسيطرة', hint: 'سمّي العاطفة (حزن، فخر، حنين، إعجاب…) واذكري ألفاظًا من النص تدل عليها.' },
  { key: 'explain', icon: PenLine, label: 'اشرحي الأبيات بأسلوبك', hint: 'أعيدي صياغة معنى الأبيات بلغتك أنتِ، من غير نسخ ألفاظها.' },
]
const MIN_CHARS = 15

/** أسئلة الفهم والتحليل — تُقيّمها المرشدة «حصة» وتختم الجواز الرقمي */
export default function PoemAnalysis({ text, profile }) {
  const slug = text.slug
  const [answers, setAnswers] = useState({ idea: '', emotion: '', explain: '' })
  const [saved, setSaved] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [celebrate, setCelebrate] = useState(null) // { era, badge }
  const [alerts, setAlerts] = useState([])

  useEffect(() => {
    let alive = true
    db.get('poem_analysis', slug).then((r) => {
      if (!alive || !r) return
      setSaved(r)
      if (r.answers) setAnswers(r.answers)
    }).catch(() => {})
    return () => { alive = false }
  }, [slug])

  const ready = QUESTIONS.every((q) => answers[q.key].trim().length >= MIN_CHARS)
  const eraInfo = POETRY_ERAS.find((e) => e.key === text.era)

  async function submit() {
    if (!ready || busy) return
    setBusy(true)
    setErr('')
    try {
      const { json } = await ai.run(
        [
          'أنتِ «حصة»، مرشدة ذكية ودودة لمعلمة لغة عربية، تقيّمين تحليل طالبة في المرحلة الثانوية لقصيدة.',
          `القصيدة: «${text.title}» — ${text.author} (${text.era})`,
          (text.body || []).join('\n').replace(/\.\.\./g, ' ۩ '),
          `صف الطالبة: ${gradeLabel(profile?.grade)}`,
          `1) الفكرة الرئيسة كما كتبتها: ${answers.idea}`,
          `2) العاطفة المسيطرة كما استنتجتها: ${answers.emotion}`,
          `3) شرحها للأبيات بأسلوبها: ${answers.explain}`,
          'قيّمي كل إجابة من 10 بإنصاف وتشجيع، واذكري ما أحسنت فيه وما ينقصها باختصار، وأعطي إجابة نموذجية قصيرة لكل سؤال.',
          'تُعدّ الطالبة مجتازة إذا كان المجموع 18 من 30 فأكثر ولم تقل أي إجابة عن 4.',
          'أعيدي JSON فقط: {"items":[{"key":"idea","score":0,"feedback":"...","model":"..."},{"key":"emotion","score":0,"feedback":"...","model":"..."},{"key":"explain","score":0,"feedback":"...","model":"..."}],"overall":"تعليق ختامي مشجع من حصة"}',
        ].join('\n'),
        { json: true },
      )
      const items = Array.isArray(json?.items) ? json.items : null
      if (!items?.length) throw new Error('bad')
      const scores = QUESTIONS.map((q) => Math.max(0, Math.min(10, Number(items.find((i) => i.key === q.key)?.score) || 0)))
      const score = scores.reduce((s, n) => s + n, 0)
      const passed = score >= 18 && scores.every((n) => n >= 4)
      const row = {
        slug, title: text.title, author: text.author, era: text.era,
        answers, items, overall: json.overall || '', score, passed: passed || !!saved?.passed,
        date: saved?.passed ? saved.date : new Date().toISOString(),
      }
      await db.upsert('poem_analysis', row, slug)
      const weak = QUESTIONS.map((q, i) => ({ q, s: scores[i] })).filter((x) => x.s * 10 < THRESHOLD)
        .map((x) => ({ skill: SKILL_NAMES[x.q.key], area: 'النص الشعري', baseSkill: x.q.key === 'idea' ? 'فهم' : 'تذوق', percent: x.s * 10, correct: x.s, total: 10, sample: x.q.label }))
      raiseAlerts(profile, weak, `تحليل «${text.title}»`).then(setAlerts).catch(() => {})
      const firstStamp = passed && !saved?.passed && eraInfo
      setSaved(row)
      if (passed) {
        const { newly } = await syncBadges().catch(() => ({ newly: [] }))
        const badge = newly.find((b) => b.id === 'mawsoua')
        if (firstStamp || badge) setCelebrate({ era: firstStamp ? eraInfo : null, badge })
      }
    } catch {
      setErr('تعذّر تقييم التحليل الآن — حاولي مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  const itemFor = (k) => saved?.items?.find((i) => i.key === k)

  return (
    <section className="rise-in mt-6 bg-white border border-secondary/30 rounded-3xl p-5 md:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-stone-900 text-lg">أسئلة الفهم والتحليل</h2>
          <p className="text-stone-900/50 text-xs md:text-sm mt-1 leading-relaxed">
            أجيبي بأسلوبك، وستقيّم المرشدة الذكية «حصة» تحليلك.
            {eraInfo ? ` الاجتياز يختم «${eraInfo.short}» في جوازك الرقمي.` : ''}
          </p>
        </div>
        {saved?.passed && (
          <span className="shrink-0 text-[11px] font-display text-secondary bg-secondary/10 border border-secondary/30 rounded-full px-2.5 py-1 flex items-center gap-1"><CheckCircle2 size={12} /> مجتازة</span>
        )}
      </div>

      <div className="mt-4 space-y-4">
        {QUESTIONS.map((q, i) => {
          const it = itemFor(q.key)
          return (
            <div key={q.key}>
              <label className="flex items-center gap-2 font-display text-sm text-stone-900">
                <span className="w-7 h-7 rounded-full bg-secondary/10 text-secondary flex items-center justify-center shrink-0"><q.icon size={14} /></span>
                {i + 1}. {q.label}
              </label>
              <textarea
                value={answers[q.key]}
                onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: e.target.value }))}
                placeholder={q.hint}
                rows={q.key === 'explain' ? 5 : 3}
                className="select-text mt-2 w-full bg-[#fffcf4] border border-stone-900/10 rounded-2xl px-4 py-3 text-sm md:text-base font-poetry leading-relaxed focus:outline-none focus:border-secondary/50 resize-y"
              />
              {it && (
                <div className="mt-2 rounded-2xl bg-secondary/[0.06] border border-secondary/20 p-3 text-sm leading-relaxed">
                  <div className="flex items-center justify-between font-display text-secondary text-xs mb-1">
                    <span>ملاحظة حصة</span><span>{it.score} / 10</span>
                  </div>
                  <div className="text-stone-900/75">{it.feedback}</div>
                  {it.model && <div className="text-stone-900/55 text-xs mt-2"><b className="text-primary font-display">نموذج: </b>{it.model}</div>}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {saved?.overall && (
        <div className="mt-4 rounded-2xl bg-gradient-to-l from-primary/10 to-transparent border border-primary/25 p-4 text-sm">
          <div className="font-display text-primary mb-1">حصة: المجموع {saved.score} / 30</div>
          <div className="text-stone-900/75 leading-relaxed">{saved.overall}</div>
        </div>
      )}

      <HessaNotice alerts={alerts} />

      {err && <div className="text-xs text-red-700 mt-3">{err}</div>}
      {!ready && <div className="text-[11px] text-stone-900/40 mt-3">اكتبي إجابة كاملة لكل سؤال (جملة على الأقل) لتفعيل الإرسال.</div>}
      <button
        onClick={submit}
        disabled={!ready || busy}
        className="mt-3 w-full bg-secondary text-white font-display font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition disabled:opacity-40 min-h-[52px]"
      >
        {busy ? <><Loader2 className="animate-spin" size={18} /> حصة تقرأ تحليلك…</> : saved ? <><RotateCcw size={17} /> أعيدي إرسال التحليل المعدّل</> : <><Send size={17} /> أرسلي تحليلك إلى حصة</>}
      </button>

      {celebrate && createPortal(
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-6" onClick={() => setCelebrate(null)}>
          <div className="w-full max-w-sm bg-gradient-to-br from-[#0f3d36] to-[#0b2b26] text-white rounded-3xl p-6 text-center border-2 border-amber-300/60" onClick={(e) => e.stopPropagation()}>
            {celebrate.badge ? (
              <>
                <img src={celebrate.badge.img} alt="" className="w-32 h-32 mx-auto object-contain badge-reveal drop-shadow-[0_0_24px_rgba(251,191,36,0.6)]" />
                <div className="font-display text-xl mt-3 text-amber-200">{celebrate.badge.name}</div>
                <p className="text-white/75 text-sm mt-2 leading-relaxed">
                  تهانينا! اكتملت أختام العصور الخمسة في جوازك الرقمي، ومنحتكِ المرشدة «حصة» لقب سفيرة الحروف العابرة للعصور.
                </p>
              </>
            ) : (
              <>
                <div className="w-24 h-24 mx-auto rounded-full bg-amber-300/20 border-4 border-amber-300 flex items-center justify-center text-5xl stamp-in">{celebrate.era.icon}</div>
                <div className="font-display text-lg mt-4 text-amber-200">خُتم «{celebrate.era.short}» في جوازك!</div>
                <p className="text-white/70 text-sm mt-2">حصة: أحسنتِ تحليل «{text.title}». تابعي رحلتك إلى بقية العصور.</p>
              </>
            )}
            <div className="font-poetry text-amber-100/80 text-sm mt-4">﴿ {MOTTO} ﴾</div>
            <button onClick={() => setCelebrate(null)} className="mt-5 w-full bg-amber-300 text-[#1a1408] font-display font-bold rounded-xl py-3 min-h-[48px]">رائع!</button>
          </div>
        </div>,
        document.getElementById('app-shell') || document.body,
      )}
    </section>
  )
}
