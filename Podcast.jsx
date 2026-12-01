import { useEffect, useRef, useState } from 'react'
import { X, Loader2, Play, Pause, Headphones, RotateCcw, SkipForward } from 'lucide-react'
import { ai } from '../lib/ai'
import { db } from '../lib/db'
import { audio } from '../lib/audio'
import { FAHIM } from '../badges'

const VOICES = { fahim: 'hamida', student: 'ghizlane' }
const NAMES = { fahim: 'فاهم', student: 'ريم' }

/**
 * بودكاست النصوص: حلقة حوارية قصيرة (2-3 دقائق) بين «فاهم» والطالبة المتميزة «ريم».
 * cacheId: لنصوص المكتبة تُحفظ الحلقة وأصواتها في حساب الطالبة فلا تُعاد تكلفتها.
 */
export default function Podcast({ title, author, text, kind, grade, cacheId, initial, onReady, onClose }) {
  const [ep, setEp] = useState(null) // { title, lines: [{speaker, text}], urls: {} }
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [idx, setIdx] = useState(-1)
  const [state, setState] = useState('idle') // idle | loading | playing | paused | done
  const voiceRef = useRef(null)
  const ambRef = useRef(null)
  const urlsRef = useRef({})
  const runRef = useRef(0)
  const epRef = useRef(null)
  const lineRefs = useRef([])

  useEffect(() => {
    let alive = true
    ;(async () => {
      if (initial?.lines?.length) {
        const copy = { ...initial, urls: { ...(initial.urls || {}) } }
        setEp(copy); epRef.current = copy
        Object.entries(copy.urls).forEach(([k, u]) => { urlsRef.current[k] = Promise.resolve(u) })
      } else if (cacheId) {
        try {
          const row = await db.get('podcasts', cacheId)
          if (row?.lines?.length && alive) {
            setEp(row); epRef.current = row
            Object.entries(row.urls || {}).forEach(([k, u]) => { urlsRef.current[k] = Promise.resolve(u) })
          }
        } catch {}
      }
      if (alive) setLoading(false)
    })()
    return () => { alive = false; stopAll() }
  }, [cacheId])

  useEffect(() => {
    if (idx >= 0) lineRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [idx])

  function stopAll() {
    runRef.current += 1
    try { voiceRef.current?.pause() } catch {}
    try { ambRef.current?.pause() } catch {}
  }

  async function createEpisode() {
    if (busy) return
    setBusy(true)
    setErr('')
    try {
      const { json } = await ai.run(
        [
          'اكتبي نص حلقة بودكاست تعليمية قصيرة بالعربية الفصحى المبسطة (مدتها 2-3 دقائق عند الإلقاء، نحو 320-420 كلمة).',
          'الحوار بين شخصيتين: «فاهم» (مساعد ذكي حكيم مرح، بومة) و«ريم» (طالبة متميزة فضولية في المرحلة الثانوية).',
          `جمهور الحلقة: طالبات ${grade || 'المرحلة الثانوية'}.`,
          `النص المشروح: «${title || 'نص'}» ${author ? `— ${author}` : ''} (${kind === 'poetry' ? 'شعر' : kind === 'info' ? 'نص معلوماتي' : 'نثر'}):`,
          text,
          'غطّي بأسلوب ممتع: تمهيد جذاب، الفكرة العامة، شرح أهم المعاني، صورة بلاغية أو ظاهرة لغوية بارزة، ربطًا بالحياة، وخاتمة بسؤال تأملي أو نصيحة للاختبار.',
          'اجعلي 10 إلى 14 مداخلة متناوبة، كل مداخلة 1-3 جمل قصيرة مناسبة للإلقاء الصوتي، بلا رموز ولا تنسيق.',
          'أعيدي JSON فقط: {"title":"عنوان جذاب للحلقة","lines":[{"speaker":"fahim","text":"..."},{"speaker":"student","text":"..."}]}',
        ].join('\n'),
        { json: true },
      )
      const lines = (json?.lines || []).filter((l) => l?.text && (l.speaker === 'fahim' || l.speaker === 'student'))
      if (lines.length < 4) throw new Error('bad')
      const next = { title: json.title || `حلقة: ${title}`, lines, urls: {} }
      urlsRef.current = {}
      setEp(next); epRef.current = next
      setIdx(-1); setState('idle')
      onReady?.(next)
      if (cacheId) { try { await db.upsert('podcasts', next, cacheId) } catch {} }
    } catch {
      setErr('تعذّر إعداد الحلقة الآن — حاولي مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  function getUrl(i) {
    const e = epRef.current
    if (!e || i >= e.lines.length) return null
    if (!urlsRef.current[i]) {
      urlsRef.current[i] = audio.speak(e.lines[i].text, { voice: VOICES[e.lines[i].speaker] }).then(({ url }) => {
        const cur = epRef.current
        if (cur === e) {
          cur.urls = { ...(cur.urls || {}), [i]: url }
          onReady?.({ ...cur })
          if (cacheId) db.upsert('podcasts', { urls: cur.urls }, cacheId).catch(() => {})
        }
        return url
      })
      urlsRef.current[i].catch(() => { delete urlsRef.current[i] })
    }
    return urlsRef.current[i]
  }

  async function playFrom(i, run) {
    const e = epRef.current
    if (run !== runRef.current || !e) return
    if (i >= e.lines.length) {
      setState('done'); setIdx(-1)
      try { ambRef.current?.pause() } catch {}
      return
    }
    setIdx(i)
    setState('loading')
    getUrl(i + 1)
    getUrl(i + 2)
    try {
      const url = await getUrl(i)
      if (run !== runRef.current) return
      const el = voiceRef.current
      el.src = url
      el.onended = () => setTimeout(() => playFrom(i + 1, run), 350)
      await el.play()
      setState('playing')
    } catch {
      if (run !== runRef.current) return
      setErr('تعذّر تحضير صوت هذه المداخلة — ننتقل للتالية.')
      setTimeout(() => playFrom(i + 1, run), 1200)
    }
  }

  function start(from = 0) {
    stopAll()
    const run = runRef.current
    setErr('')
    // تُنشأ عناصر الصوت داخل الضغطة ليسمح بها iOS
    if (!voiceRef.current) voiceRef.current = new Audio()
    if (!ambRef.current) {
      const amb = new Audio()
      amb.loop = true
      amb.volume = 0.1
      ambRef.current = amb
      audio.ambient.get('piano-calm').then((u) => { amb.src = u; if (run === runRef.current) amb.play().catch(() => {}) }).catch(() => {})
    } else {
      ambRef.current.play().catch(() => {})
    }
    playFrom(from, run)
  }

  function togglePause() {
    const el = voiceRef.current
    if (!el) return
    if (state === 'playing') { el.pause(); ambRef.current?.pause(); setState('paused') }
    else if (state === 'paused') { el.play().catch(() => {}); ambRef.current?.play().catch(() => {}); setState('playing') }
  }

  function close() { stopAll(); onClose() }

  const active = state === 'playing' || state === 'paused' || state === 'loading'

  return (
    <div className="fixed inset-0 z-30 bg-black/40 flex items-end md:items-center justify-center" dir="rtl" onClick={close}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-2xl bg-gradient-to-b from-[#123d31] to-[#0b241d] text-white rounded-t-3xl md:rounded-3xl flex flex-col max-h-[92%] md:max-h-[85%] overflow-hidden shadow-2xl"
      >
        <div className="px-5 pt-5 pb-4 flex items-start gap-3 border-b border-white/10">
          <div className="w-12 h-12 shrink-0 rounded-2xl bg-amber-300/15 border border-amber-300/30 flex items-center justify-center text-amber-300"><Headphones size={22} /></div>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-display text-amber-200/70">بودكاست أُفُق — فاهم وريم</div>
            <div className="font-display text-lg leading-snug">{ep?.title || title}</div>
          </div>
          <button onClick={close} aria-label="إغلاق" className="w-11 h-11 shrink-0 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition"><X size={19} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-amber-200/70"><Loader2 className="animate-spin" size={18} /> جارٍ التحميل…</div>
          ) : !ep ? (
            <div className="text-center py-8">
              <img src={FAHIM.happy} alt="فاهم" className="w-24 h-24 mx-auto object-contain fahim-float" onError={(e) => { e.currentTarget.style.display = 'none' }} />
              <h3 className="font-display text-lg mt-3">حلقة صوتية عن «{title}»</h3>
              <p className="text-white/60 text-sm mt-2 leading-relaxed max-w-sm mx-auto">حوار ممتع بين فاهم والطالبة ريم يشرح النص في دقيقتين إلى ثلاث — استمعي إليه في الطريق أو وقت الراحة.</p>
              {err && <div className="text-amber-200 text-xs mt-3">{err}</div>}
              <button onClick={createEpisode} disabled={busy} className="mt-5 min-h-[52px] px-6 rounded-2xl bg-amber-300 text-stone-900 font-display font-bold inline-flex items-center gap-2 hover:brightness-110 transition disabled:opacity-50">
                {busy ? <><Loader2 className="animate-spin" size={18} /> جارٍ كتابة الحلقة…</> : <><Headphones size={18} /> أعدّي الحلقة</>}
              </button>
            </div>
          ) : (
            ep.lines.map((l, i) => {
              const me = l.speaker === 'fahim'
              const on = idx === i
              return (
                <div key={i} ref={(el) => { lineRefs.current[i] = el }} className={`flex gap-2.5 ${me ? '' : 'flex-row-reverse'}`}>
                  <div className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-xs font-display ${me ? 'bg-amber-300/20 text-amber-200' : 'bg-rose-300/20 text-rose-200'}`}>
                    {me ? '🦉' : 'ر'}
                  </div>
                  <button
                    onClick={() => start(i)}
                    className={`text-right max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed transition border ${
                      on ? 'bg-white text-stone-900 border-white shadow-lg' : me ? 'bg-white/8 border-white/10 hover:bg-white/12' : 'bg-rose-200/10 border-rose-200/15 hover:bg-rose-200/15'
                    }`}
                  >
                    <div className={`text-[10px] font-display mb-0.5 ${on ? 'text-primary' : 'text-white/45'}`}>{NAMES[l.speaker]}</div>
                    {l.text}
                  </button>
                </div>
              )
            })
          )}
        </div>

        {ep && (
          <div className="px-5 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] border-t border-white/10 bg-black/20">
            {err && <div className="text-amber-200 text-xs mb-2 text-center">{err}</div>}
            <div className="flex items-center gap-3">
              {active ? (
                <button onClick={togglePause} disabled={state === 'loading'} className="w-14 h-14 rounded-full bg-amber-300 text-stone-900 flex items-center justify-center hover:brightness-110 transition disabled:opacity-60">
                  {state === 'loading' ? <Loader2 className="animate-spin" size={22} /> : state === 'playing' ? <Pause size={22} /> : <Play size={22} />}
                </button>
              ) : (
                <button onClick={() => start(0)} className="w-14 h-14 rounded-full bg-amber-300 text-stone-900 flex items-center justify-center hover:brightness-110 transition">
                  {state === 'done' ? <RotateCcw size={22} /> : <Play size={22} />}
                </button>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-end gap-0.5 h-6">
                  {Array.from({ length: 28 }).map((_, i) => (
                    <span key={i} className={`flex-1 rounded-full bg-amber-300/70 ${state === 'playing' ? 'voice-bar' : ''}`} style={{ height: `${30 + ((i * 37) % 70)}%`, animationDelay: `${(i % 7) * 0.12}s`, opacity: idx >= 0 && i / 28 <= (idx + 1) / ep.lines.length ? 1 : 0.3 }} />
                  ))}
                </div>
                <div className="text-[11px] text-white/50 mt-1">
                  {state === 'done' ? 'انتهت الحلقة — أحسنتِ الإصغاء!' : idx >= 0 ? `المداخلة ${idx + 1} من ${ep.lines.length}` : `${ep.lines.length} مداخلة — اضغطي أي مداخلة للاستماع منها`}
                </div>
              </div>
              {active && (
                <button onClick={() => start(Math.min(idx + 1, ep.lines.length))} aria-label="التالي" className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition"><SkipForward size={18} /></button>
              )}
            </div>
            <button onClick={createEpisode} disabled={busy} className="mt-3 w-full text-[11px] text-white/45 hover:text-amber-200 transition min-h-[36px]">
              {busy ? 'جارٍ إعداد حلقة جديدة…' : 'أعدّي حلقة جديدة بصياغة مختلفة'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
