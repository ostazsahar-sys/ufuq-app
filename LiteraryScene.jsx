import { useEffect, useMemo, useRef, useState } from 'react'
import { X, Play, Square, Loader2, Info, Volume2 } from 'lucide-react'
import { db } from '../lib/db'
import { audio } from '../lib/audio'

const verseSpeech = (line) => line.split('...').map((s) => s.trim()).filter(Boolean).join('، … ') + '.'

/**
 * المشهد الأدبي الغامر: خلفية تفاعلية لبيئة الشاعر + إلقاء درامي بيتًا بيتًا مع خلفية صوتية.
 */
export default function LiteraryScene({ scene, title, author, verses = [], cacheSlug, onClose }) {
  const lines = useMemo(() => verses.filter((l) => l && l.trim()).slice(0, 8), [verses])
  const [phase, setPhase] = useState('ready') // ready | intro | verses | done
  const [active, setActive] = useState(-1)
  const [waiting, setWaiting] = useState(false)
  const [fact, setFact] = useState(null)
  const [pan, setPan] = useState(0) // -1..1
  const [imgOk, setImgOk] = useState(true)
  const [err, setErr] = useState('')
  const voiceRef = useRef(null)
  const ambRef = useRef(null)
  const urlsRef = useRef({})
  const runRef = useRef(0)
  const drag = useRef(null)

  const particles = useMemo(
    () => Array.from({ length: 22 }, (_, i) => ({
      left: Math.random() * 100,
      top: 20 + Math.random() * 80,
      size: scene.particle === 'lantern' ? 3 + Math.random() * 5 : 1.5 + Math.random() * 2.5,
      delay: -Math.random() * 12,
      dur: 8 + Math.random() * 10,
      key: i,
    })),
    [scene.particle],
  )

  useEffect(() => () => stopAll(), [])

  function stopAll() {
    runRef.current += 1
    try { voiceRef.current?.pause() } catch {}
    try { ambRef.current?.pause() } catch {}
    voiceRef.current = null
    ambRef.current = null
  }

  function getUrl(i) {
    if (!urlsRef.current[i]) {
      urlsRef.current[i] = (async () => {
        const id = cacheSlug ? `${cacheSlug}-v${i}` : null
        if (id) {
          try { const row = await db.get('reader_audio', id); if (row?.url) return row.url } catch {}
        }
        const { url } = await audio.speak(verseSpeech(lines[i]), { voice: 'hamida' })
        if (id) { try { await db.upsert('reader_audio', { url, slug: cacheSlug }, id) } catch {} }
        return url
      })()
      urlsRef.current[i].catch(() => { delete urlsRef.current[i] })
    }
    return urlsRef.current[i]
  }

  async function playVerse(i, run) {
    if (run !== runRef.current) return
    if (i >= lines.length) {
      setPhase('done'); setActive(-1)
      if (ambRef.current) ambRef.current.volume = 0.12
      return
    }
    setActive(i)
    setWaiting(true)
    getUrl(i + 1 < lines.length ? i + 1 : i) // تحضير البيت التالي مسبقًا
    try {
      const url = await getUrl(i)
      if (run !== runRef.current || !voiceRef.current) return
      setWaiting(false)
      const el = voiceRef.current
      el.src = url
      el.onended = () => setTimeout(() => playVerse(i + 1, run), 700)
      await el.play()
    } catch {
      if (run !== runRef.current) return
      setWaiting(false)
      setErr('تعذّر تحضير الإلقاء لهذا البيت — يمكنك المتابعة بالقراءة.')
      setTimeout(() => playVerse(i + 1, run), 1500)
    }
  }

  function start() {
    stopAll()
    const run = runRef.current
    setErr('')
    // تُنشأ عناصر الصوت داخل الضغطة ليسمح بها iOS
    const amb = new Audio(scene.ambient)
    amb.loop = true
    amb.volume = 0.28
    ambRef.current = amb
    amb.play().catch(() => {})
    const voice = new Audio(scene.intro)
    voiceRef.current = voice
    setPhase('intro')
    setActive(-1)
    getUrl(0)
    voice.onended = () => { setPhase('verses'); playVerse(0, run) }
    voice.play().catch(() => { setPhase('verses'); playVerse(0, run) })
  }

  function stop() {
    stopAll()
    setPhase('ready')
    setActive(-1)
    setWaiting(false)
  }

  function close() { stopAll(); onClose() }

  // تحريك المشهد: بالمؤشر على الحاسوب وبالسحب على الهاتف
  function onPointerMove(e) {
    if (e.pointerType === 'mouse' && !drag.current) {
      const r = e.currentTarget.getBoundingClientRect()
      setPan(((e.clientX - r.left) / r.width) * 2 - 1)
    } else if (drag.current) {
      const dx = e.clientX - drag.current.x
      setPan(Math.max(-1, Math.min(1, drag.current.pan - dx / 180)))
    }
  }

  const playing = phase === 'intro' || phase === 'verses'

  return (
    <div className="fixed inset-0 z-30 bg-black text-white overflow-hidden select-none" dir="rtl">
      {/* الخلفية */}
      <div
        className="absolute inset-0 touch-pan-y"
        onPointerMove={onPointerMove}
        onPointerDown={(e) => { if (e.pointerType !== 'mouse') drag.current = { x: e.clientX, pan } }}
        onPointerUp={() => { drag.current = null }}
        onPointerCancel={() => { drag.current = null }}
      >
        {imgOk ? (
          <img
            src={scene.image}
            alt={scene.title}
            onError={() => setImgOk(false)}
            className="absolute top-0 h-full max-w-none w-[200%] md:w-[125%] object-cover scene-breathe transition-transform duration-700 ease-out"
            style={{ left: '50%', transform: `translateX(calc(-50% + ${pan * -18}%)) scale(1.06)` }}
            draggable={false}
          />
        ) : (
          <div className={`absolute inset-0 bg-gradient-to-b ${scene.particle === 'lantern' ? 'from-emerald-900 to-black' : 'from-amber-700 to-black'}`} />
        )}
        {/* الجسيمات */}
        <div className="absolute inset-0 pointer-events-none">
          {particles.map((p) => (
            <span
              key={p.key}
              className={scene.particle === 'lantern' ? 'scene-lantern' : 'scene-dust'}
              style={{ left: `${p.left}%`, top: `${p.top}%`, width: p.size, height: p.size, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s` }}
            />
          ))}
        </div>
        <div className={`absolute inset-0 bg-gradient-to-t ${scene.tint} to-transparent pointer-events-none`} />
        <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_160px_rgba(0,0,0,0.85)]" />
      </div>

      {/* الرأس */}
      <div className="absolute top-0 inset-x-0 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] px-4 md:px-8 flex items-start justify-between gap-3">
        <div className="rise-in">
          <div className="text-[11px] font-display text-amber-200/80">{scene.subtitle}</div>
          <div className="font-display text-xl md:text-3xl drop-shadow-lg">{scene.title}</div>
        </div>
        <button onClick={close} aria-label="إغلاق المشهد" className="shrink-0 w-11 h-11 rounded-full bg-black/40 backdrop-blur border border-white/20 flex items-center justify-center hover:bg-black/60 transition">
          <X size={20} />
        </button>
      </div>

      {/* بطاقات البيئة */}
      <div className="absolute top-[calc(env(safe-area-inset-top,0px)+5.5rem)] inset-x-0 px-4 md:px-8">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {scene.facts.map((f, i) => (
            <button
              key={i}
              onClick={() => setFact(fact === i ? null : i)}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-display backdrop-blur border transition min-h-[40px] ${fact === i ? 'bg-amber-300 text-stone-900 border-amber-200' : 'bg-black/35 border-white/20 hover:bg-black/55'}`}
            >
              <span className="ml-1">{f.icon}</span>{f.title}
            </button>
          ))}
        </div>
        {fact !== null && (
          <div className="bubble-pop mt-2 max-w-md bg-black/60 backdrop-blur border border-amber-200/30 rounded-2xl p-3.5 text-sm leading-relaxed">
            <div className="flex items-center gap-1.5 text-amber-200 text-xs font-display mb-1"><Info size={13} /> {scene.facts[fact].title}</div>
            {scene.facts[fact].text}
          </div>
        )}
      </div>

      {/* الأبيات والتحكم */}
      <div className="absolute bottom-0 inset-x-0 px-4 md:px-8 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)]">
        <div className="max-w-3xl mx-auto">
          <div className="min-h-[9rem] flex flex-col items-center justify-end text-center mb-5">
            {phase === 'ready' && (
              <div className="rise-in">
                <div className="font-poetry text-2xl md:text-3xl text-amber-100 drop-shadow-lg">«{title}»</div>
                {author && <div className="text-amber-200/80 text-sm font-display mt-1">{author}</div>}
                <p className="text-white/70 text-xs md:text-sm mt-3 max-w-md mx-auto leading-relaxed">{scene.introText}</p>
                <p className="text-white/45 text-[11px] mt-2">اسحبي المشهد يمينًا ويسارًا لتتجولي فيه، واضغطي البطاقات لتعرفي البيئة.</p>
              </div>
            )}
            {phase === 'intro' && (
              <p key="intro" className="bubble-pop font-poetry text-lg md:text-2xl text-amber-50/90 leading-loose max-w-xl drop-shadow-lg">{scene.introText}</p>
            )}
            {phase === 'verses' && active >= 0 && (
              <div key={active} className="verse-glow font-poetry text-2xl md:text-4xl leading-loose text-amber-50">
                {lines[active].split('...').map((h, j) => (
                  <div key={j}>{h.trim()}</div>
                ))}
                <div className="mt-2 text-[11px] font-display text-amber-200/70 flex items-center justify-center gap-1.5">
                  {waiting ? <><Loader2 size={12} className="animate-spin" /> يستعدّ الشاعر للبيت {active + 1}…</> : <><Volume2 size={12} /> البيت {active + 1} من {lines.length}</>}
                </div>
              </div>
            )}
            {phase === 'done' && (
              <div className="bubble-pop">
                <div className="font-display text-amber-100 text-lg">انتهى الإنشاد ✨</div>
                <p className="text-white/65 text-xs mt-1 max-w-sm leading-relaxed">كيف شعرتِ وأنتِ بين الجمع؟ تأملي كيف صنعت البيئة صور الشاعر ومعانيه.</p>
              </div>
            )}
          </div>

          {err && <div className="text-center text-amber-200 text-xs mb-3">{err}</div>}

          <div className="flex gap-3 justify-center">
            {playing ? (
              <button onClick={stop} className="min-h-[52px] px-6 rounded-2xl bg-white/15 backdrop-blur border border-white/25 font-display flex items-center gap-2 hover:bg-white/25 transition">
                <Square size={16} /> إيقاف الإنشاد
              </button>
            ) : (
              <button onClick={start} className="min-h-[52px] px-7 rounded-2xl bg-amber-300 text-stone-900 font-display font-bold flex items-center gap-2 hover:brightness-110 active:scale-[0.98] transition shadow-[0_0_30px_rgba(252,211,77,0.35)]">
                <Play size={18} /> {phase === 'done' ? 'أعيدي المعايشة' : 'ابدئي المعايشة والإلقاء الدرامي'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
