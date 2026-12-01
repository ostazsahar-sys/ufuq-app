import { useState } from 'react'
import { Sparkles, Loader2, AlertCircle, Lightbulb, BookOpenCheck } from 'lucide-react'
import { ai } from '../lib/ai'
import { LEVELS } from '../levels'

// "اشرح لي بأكثر من طريقة" — إعادة تقديم شرح النص الممسوح بمستوى يناسب قدرات الطالبة
const MODES = {
  explorer: {
    button: 'تبسيط الشرح',
    title: 'شرح مبسّط — مستوى المكتشف',
    brief:
      'بسّطي الشرح إلى أقصى حد: لغة سهلة قريبة من حياة الطالبة، جمل قصيرة، معنى كل بيت/فقرة بإيجاز، ومثال من الواقع يقرّب الفكرة. وضّحي الصور البلاغية الواضحة فقط، وتجنّبي المصطلحات المعقدة أو اشرحيها فورًا.',
  },
  critic: {
    button: 'شرح بمستوى الناقد',
    title: 'شرح تحليلي — مستوى الناقد',
    brief:
      'قدّمي شرحًا تحليليًا متوسط العمق: العلاقات بين الأبيات/الفقرات وتسلسل الأفكار، الصور المركبة وأثرها، والظواهر النحوية المؤثرة في المعنى، مع تعليل كل حكم.',
  },
  adeeb: {
    button: 'توسيع التحليل للنقاد',
    title: 'تحليل موسّع — مستوى الأديب',
    brief:
      'وسّعي التحليل لمستوى متقدم: قراءة نقدية للنص (الرؤية، العاطفة، الأسلوب، البناء الفني، الموسيقى)، تذوّق بلاغي دقيق للصور وأسرار اختيار الألفاظ، ربط النص بعصره وغرضه، ومقارنته بنص أو شاعر آخر معروف في الغرض نفسه.',
  },
}

export default function ExplainLevels({ extracted, kind, grade, original }) {
  const [active, setActive] = useState('original')
  const [cache, setCache] = useState({})
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')

  async function explain(id) {
    setErr('')
    setActive(id)
    if (cache[id] || busy) return
    setBusy(id)
    try {
      const mode = MODES[id]
      const level = LEVELS.find((l) => l.id === id)
      const { json } = await ai.run(
        [
          `أنت معلمة لغة عربية في تطبيق أُفُق (مدرسة الزوراء ح3)، والطالبة في ${grade}.`,
          `لم تفهم الطالبة الشرح الأولي للنص التالي، وتطلب شرحه بمستوى "${level?.name}" (${level?.tag}).`,
          `المطلوب: ${mode.brief}`,
          `نوع النص: ${kind === 'poetry' ? 'شعر' : 'نثر'}`,
          `النص:\n${extracted}`,
          `الشرح الأولي الذي لم يكن كافيًا:\n${original || '—'}`,
          'لا تكرري الشرح الأولي بصياغته، بل قدّميه بطريقة مختلفة فعلًا.',
          'أعيدي JSON فقط بهذا الشكل:',
          '{"explanation":"الشرح الجديد في فقرة أو فقرتين","points":["نقطة مفتاحية 1","نقطة 2","نقطة 3"],"tip":"نصيحة قصيرة للطالبة تساعدها على فهم هذا النوع من النصوص أو تذكّره"}',
        ].join('\n'),
        { json: true },
      )
      if (!json?.explanation) throw new Error('empty')
      setCache((c) => ({ ...c, [id]: json }))
    } catch {
      setErr('تعذّر إعداد الشرح الآن — تحققي من الاتصال وحاولي مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  const current = active === 'original' ? null : cache[active]

  return (
    <section className="rise-in bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5">
      <div className="flex items-center gap-2 text-secondary text-xs font-display mb-3">
        <Sparkles size={14} /> الشرح والمضمون — اشرح لي بأكثر من طريقة
      </div>

      {/* أزرار المستويات */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={() => { setActive('original'); setErr('') }}
          className={`text-xs md:text-sm font-display px-3.5 py-2 rounded-full border transition min-h-[40px] ${
            active === 'original' ? 'bg-stone-900/10 border-stone-900/30 text-stone-900' : 'border-stone-900/10 text-stone-900/50 hover:border-stone-900/25'
          }`}
        >
          الشرح الأولي
        </button>
        {LEVELS.map((l) => {
          const on = active === l.id
          return (
            <button
              key={l.id}
              onClick={() => explain(l.id)}
              disabled={!!busy && busy !== l.id}
              className={`text-xs md:text-sm font-display px-3.5 py-2 rounded-full border transition min-h-[40px] flex items-center gap-1.5 disabled:opacity-40 ${
                on ? 'bg-primary/20 border-primary/50 text-primary' : 'border-primary/20 text-primary/70 hover:border-primary/45 hover:bg-primary/5'
              }`}
            >
              {busy === l.id ? <Loader2 size={13} className="animate-spin" /> : <span>{l.icon}</span>}
              {MODES[l.id].button}
            </button>
          )
        })}
      </div>

      {err && (
        <div className="mb-3 flex items-start gap-2 text-red-700 text-sm bg-red-500/10 border border-red-500/25 rounded-xl p-3">
          <AlertCircle size={16} className="shrink-0 mt-0.5" /> {err}
        </div>
      )}

      {active === 'original' ? (
        <>
          <p className="text-stone-900/75 text-sm md:text-base leading-relaxed font-poetry">{original}</p>
          <p className="text-stone-900/35 text-xs mt-3">لم يتضح الشرح؟ اختاري طريقة أخرى من الأزرار أعلاه ليُعاد تقديمه بمستوى يناسبك.</p>
        </>
      ) : busy === active ? (
        <div className="flex items-center gap-2 text-stone-900/50 text-sm py-4">
          <Loader2 className="animate-spin text-primary/70" size={16} /> جارٍ إعداد {MODES[active].title}…
        </div>
      ) : current ? (
        <div key={active} className="rise-in">
          <div className="text-primary text-sm font-display mb-2">{MODES[active].title}</div>
          <p className="text-stone-900/80 text-sm md:text-base leading-relaxed font-poetry whitespace-pre-line">{current.explanation}</p>
          {current.points?.length > 0 && (
            <ul className="mt-4 space-y-2">
              {current.points.map((p, i) => (
                <li key={i} className="flex items-start gap-2 text-stone-900/70 text-sm leading-relaxed">
                  <BookOpenCheck size={15} className="text-secondary shrink-0 mt-1" />
                  <span className="font-poetry">{p}</span>
                </li>
              ))}
            </ul>
          )}
          {current.tip && (
            <div className="mt-4 flex items-start gap-2 bg-primary/[0.07] border border-primary/20 rounded-xl p-3 text-sm text-stone-900/75">
              <Lightbulb size={16} className="text-primary shrink-0 mt-0.5" />
              <span>{current.tip}</span>
            </div>
          )}
        </div>
      ) : null}
    </section>
  )
}
