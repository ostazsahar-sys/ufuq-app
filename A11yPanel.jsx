// ♿ أفق للجميع — أدوات الوصول الشامل (تفضيلات خاصة بهذا الجهاز)
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { X, Volume2, Square } from 'lucide-react'

const BRAILLE = {
  '1': 'ا', '12': 'ب', '2345': 'ت', '1456': 'ث', '245': 'ج', '156': 'ح',
  '1346': 'خ', '145': 'د', '2346': 'ذ', '1235': 'ر', '1356': 'ز', '234': 'س',
  '146': 'ش', '12346': 'ص', '1246': 'ض', '23456': 'ط', '123456': 'ظ', '12356': 'ع',
  '126': 'غ', '124': 'ف', '12345': 'ق', '13': 'ك', '123': 'ل', '134': 'م',
  '1345': 'ن', '125': 'ه', '2456': 'و', '24': 'ي', '16': 'ة', '2': 'َ', '136': 'ُ', '15': 'ِ', '6': 'ّ',
}
const DOT_ORDER = [1, 4, 2, 5, 3, 6]
const PREF = 'ufuq_a11y'

function speak(t) {
  if (!t || !('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(t)
  u.lang = 'ar-SA'
  u.rate = 0.9
  window.speechSynthesis.speak(u)
}

export default function A11yPanel() {
  const [open, setOpen] = useState(false)
  const [scale, setScale] = useState(1)
  const [hc, setHc] = useState(false)
  const [dots, setDots] = useState([])
  const [out, setOut] = useState('')
  const [aac, setAac] = useState('')

  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREF) || '{}')
      if (p.scale) setScale(p.scale)
      if (p.hc) setHc(true)
    } catch { /* تفضيلات تالفة */ }
  }, [])

  useEffect(() => {
    document.documentElement.style.fontSize = `${scale * 100}%`
    document.documentElement.classList.toggle('ufuq-hc', hc)
    try { localStorage.setItem(PREF, JSON.stringify({ scale, hc })) } catch { /* ignore */ }
  }, [scale, hc])

  const zoom = (f) => setScale((s) => Math.min(1.5, Math.max(0.85, +(s * f).toFixed(2))))
  const toggleDot = (d) => setDots((ds) => (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d]))
  const commit = () => {
    const ch = BRAILLE[[...dots].sort().join('')]
    if (ch) { setOut((o) => o + ch); speak(ch) }
    setDots([])
  }
  const readPage = () => {
    const el = document.querySelector('main') || document.getElementById('root')
    speak((el?.innerText || '').replace(/\s+/g, ' ').slice(0, 1500))
  }

  const shell = document.getElementById('app-shell') || document.body
  const btn = 'rounded-xl border border-primary/40 bg-white text-primary font-display text-sm px-3 py-2.5 min-h-[44px] hover:bg-primary/10 transition'

  return createPortal(
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="أفق للجميع — أدوات الوصول الشامل"
        className="fixed z-40 left-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:bottom-6 rounded-full bg-primary text-[#1a1408] font-display font-bold shadow-lg border-2 border-white px-4 py-2.5 min-h-[44px] hover:brightness-110"
      >
        ♿ أفق للجميع
      </button>

      {open && (
        <aside
          dir="rtl"
          role="dialog"
          aria-label="أدوات الوصول الشامل"
          className="fixed z-40 left-4 bottom-[calc(9rem+env(safe-area-inset-bottom,0px))] md:bottom-20 w-[320px] max-w-[92vw] overflow-y-auto rounded-3xl bg-white border-2 border-primary/40 shadow-2xl p-4"
          style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 11rem)' }}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="font-display text-lg text-stone-900">♿ أفق للجميع</div>
            <button onClick={() => setOpen(false)} aria-label="إغلاق" className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-stone-900/5"><X size={18} /></button>
          </div>

          <div className="rounded-2xl bg-stone-900/[0.03] p-3">
            <div className="font-display text-sm text-stone-900 mb-2">الرؤية والقراءة</div>
            <div className="grid grid-cols-2 gap-2">
              <button className={btn} onClick={() => zoom(1.1)}>تكبير +A</button>
              <button className={btn} onClick={() => zoom(0.9)}>تصغير -A</button>
              <button className={`${btn} ${hc ? '!bg-stone-900 !text-yellow-300' : ''}`} onClick={() => setHc((v) => !v)}>تباين عالٍ</button>
              <button className={btn} onClick={() => setScale(1)}>حجم أصلي</button>
              <button className={`${btn} flex items-center justify-center gap-1`} onClick={readPage}><Volume2 size={15} /> قراءة الصفحة</button>
              <button className={`${btn} flex items-center justify-center gap-1`} onClick={() => window.speechSynthesis?.cancel()}><Square size={13} /> إيقاف</button>
            </div>
            <div className="text-[10px] text-stone-900/40 mt-2">الحجم الحالي {Math.round(scale * 100)}% — التشكيل يبقى كما هو.</div>
          </div>

          <div className="rounded-2xl bg-stone-900/[0.03] p-3 mt-3">
            <div className="font-display text-sm text-stone-900 mb-2">لوحة برايل (6 نقاط)</div>
            <div className="grid grid-cols-2 gap-2 w-fit mx-auto" dir="ltr">
              {DOT_ORDER.map((d) => (
                <button
                  key={d}
                  onClick={() => toggleDot(String(d))}
                  aria-pressed={dots.includes(String(d))}
                  className={`w-12 h-12 rounded-full border-2 border-primary font-bold ${dots.includes(String(d)) ? 'bg-primary text-[#1a1408]' : 'bg-white text-primary'}`}
                >{d}</button>
              ))}
            </div>
            <div className="flex gap-2 mt-3">
              <button className={`${btn} flex-1 !bg-primary !text-[#1a1408]`} onClick={commit}>تأكيد ✓</button>
              <button className={btn} onClick={() => setOut((o) => o + ' ')}>مسافة</button>
              <button className={btn} onClick={() => setOut((o) => o.slice(0, -1))}>حذف</button>
            </div>
            <div className="flex gap-2 mt-2">
              <input readOnly value={out} placeholder="نص برايل…" className="flex-1 min-w-0 rounded-xl border border-stone-900/15 px-3 py-2 text-base font-poetry" />
              <button className={btn} onClick={() => speak(out)} aria-label="نطق النص"><Volume2 size={16} /></button>
            </div>
          </div>

          <div className="rounded-2xl bg-stone-900/[0.03] p-3 mt-3">
            <div className="font-display text-sm text-stone-900 mb-2">المتحدث الذكي (صعوبة النطق)</div>
            <input value={aac} onChange={(e) => setAac(e.target.value)} placeholder="اكتبي العبارة لنطقها…" className="w-full rounded-xl border border-stone-900/15 px-3 py-2.5 text-base" />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {['أريد أن أشارك', 'لم أفهم، أعيدي من فضلكِ', 'أحتاج مساعدة', 'شكراً معلمتي'].map((p) => (
                <button key={p} onClick={() => speak(p)} className="text-[11px] rounded-full bg-white border border-stone-900/10 px-2.5 py-1.5 hover:border-primary">{p}</button>
              ))}
            </div>
            <button className={`${btn} w-full mt-2 !bg-primary !text-[#1a1408]`} onClick={() => speak(aac)}>انطق الآن 🎙️</button>
          </div>
        </aside>
      )}
    </>,
    shell,
  )
}
