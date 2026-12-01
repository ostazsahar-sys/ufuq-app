import { useState } from 'react'
import { createPortal } from 'react-dom'
import { X, Loader2, Save } from 'lucide-react'
import { db } from '../lib/db'

const MIN_VERSES = 6

/** محرّر القصيدة — للمعلمة فقط: إكمال الأبيات (6 على الأقل) وتحديد المناسبة أو الغرض */
export default function PoemEditor({ text, onClose, onSaved }) {
  const [occasion, setOccasion] = useState(text.occasion || '')
  const [raw, setRaw] = useState((text.body || []).map((l) => l.replace(/\s*\.\.\.\s*/, ' ... ')).join('\n'))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const verses = raw.split('\n').map((l) => l.trim()).filter(Boolean)
    .map((l) => l.replace(/\s*(\.\.\.|…|۩|\*)\s*/, ' ... '))
  const missingHalf = verses.filter((v) => !v.includes('...')).length

  async function save() {
    if (verses.length < MIN_VERSES || missingHalf) return
    setBusy(true)
    setErr('')
    try {
      const patch = { body: verses, occasion: occasion.trim() }
      await db.updateShared('texts', text.id, patch)
      onSaved(patch)
      onClose()
    } catch (e) {
      setErr(e?.say || 'تعذّر الحفظ — حاولي مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center" style={{ height: 'var(--visual-height, 100dvh)' }}>
      <div className="w-full md:max-w-2xl bg-white rounded-t-3xl md:rounded-3xl p-5 md:p-6 overflow-y-auto" style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 2rem)' }}>
        <div className="flex items-center justify-between">
          <div className="font-display text-stone-900">تحرير القصيدة — للمعلمة</div>
          <button onClick={onClose} aria-label="إغلاق" className="w-10 h-10 rounded-full hover:bg-stone-900/5 flex items-center justify-center text-stone-900/50"><X size={18} /></button>
        </div>
        <label className="block mt-4 text-xs font-display text-stone-900/60">المناسبة أو الغرض الشعري</label>
        <input value={occasion} onChange={(e) => setOccasion(e.target.value)} placeholder="مثال: الحكمة، رثاء الأندلس، وصف الطبيعة" className="select-text mt-1.5 w-full border border-stone-900/12 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-primary/50" />
        <label className="block mt-4 text-xs font-display text-stone-900/60">الأبيات بالتشكيل — كل بيت في سطر، وافصلي بين الشطرين بثلاث نقاط ...</label>
        <textarea value={raw} onChange={(e) => setRaw(e.target.value)} rows={12} dir="rtl" className="select-text mt-1.5 w-full border border-stone-900/12 rounded-2xl px-3 py-3 font-poetry text-base leading-loose focus:outline-none focus:border-primary/50" />
        <div className={`text-xs mt-2 ${verses.length >= MIN_VERSES && !missingHalf ? 'text-secondary' : 'text-amber-700'}`}>
          {verses.length} أبيات{verses.length < MIN_VERSES ? ` — يلزم ${MIN_VERSES} أبيات على الأقل` : ''}
          {missingHalf ? ` — ${missingHalf} بيت بلا فاصل بين الشطرين` : ''}
        </div>
        {err && <div className="text-xs text-red-700 mt-2">{err}</div>}
        <button onClick={save} disabled={busy || verses.length < MIN_VERSES || !!missingHalf} className="mt-4 w-full bg-primary text-white font-display font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 disabled:opacity-40 min-h-[52px]">
          {busy ? <Loader2 className="animate-spin" size={18} /> : <Save size={17} />} حفظ القصيدة
        </button>
      </div>
    </div>,
    document.getElementById('app-shell') || document.body,
  )
}
