import { useState } from 'react'
import { X, Loader2, Feather } from 'lucide-react'
import { db } from '../lib/db'

// محاور مساعدة لكتابة النقد — تُدرج عنوانًا في موضع الكتابة
const AXES = [
  { label: 'الفكرة العامة', starter: 'الفكرة العامة: ' },
  { label: 'العاطفة', starter: 'العاطفة المسيطرة: ' },
  { label: 'الصور الفنية', starter: 'الصور الفنية وأثرها: ' },
  { label: 'الأسلوب واللغة', starter: 'الأسلوب واللغة: ' },
  { label: 'الموسيقى', starter: 'الموسيقى والإيقاع: ' },
  { label: 'رأيي الشخصي', starter: 'رأيي في النص: ' },
]

/**
 * محرّر النقد الأدبي — ينشئ نقدًا جديدًا أو يعدّل نقدًا محفوظًا في «مكتبتي».
 * source: { title, author, slug?, excerpt? } النص المنقود (اختياري)
 * existing: سجل نقد سابق للتعديل
 */
export default function CritiqueEditor({ source, existing, onClose, onSaved }) {
  const [title, setTitle] = useState(existing?.title || (source?.title ? `قراءة نقدية في «${source.title}»` : ''))
  const [textTitle, setTextTitle] = useState(existing?.textTitle || source?.title || '')
  const [body, setBody] = useState(existing?.body || '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  function addAxis(starter) {
    setBody((b) => (b.trim() ? `${b.replace(/\s+$/, '')}\n\n${starter}` : starter))
  }

  async function save() {
    if (!body.trim() || busy) { if (!body.trim()) setErr('اكتبي نقدك أولًا.'); return }
    setBusy(true)
    setErr('')
    const now = new Date().toISOString()
    try {
      if (existing?.id) {
        await db.update('my_shelf', existing.id, { title: title.trim() || 'نقد بلا عنوان', textTitle: textTitle.trim(), body: body.trim(), updatedAt: now })
      } else {
        await db.insert('my_shelf', {
          type: 'critique',
          title: title.trim() || 'نقد بلا عنوان',
          textTitle: textTitle.trim(),
          textAuthor: source?.author || '',
          slug: source?.slug || '',
          excerpt: source?.excerpt || '',
          body: body.trim(),
          savedAt: now,
          updatedAt: now,
        })
      }
      onSaved?.()
      onClose()
    } catch {
      setErr('تعذّر الحفظ الآن — تحققي من الاتصال وحاولي مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  const words = body.trim() ? body.trim().split(/\s+/).length : 0

  return (
    <div
      className="fixed inset-0 z-30 bg-stone-900/40 flex items-end md:items-center justify-center md:p-6"
      style={{ height: 'var(--visual-height, 100dvh)' }}
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="w-full md:max-w-2xl bg-white rounded-t-3xl md:rounded-3xl border border-primary/20 shadow-2xl overflow-y-auto pb-[env(safe-area-inset-bottom,0px)]"
        style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 2rem)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white/95 backdrop-blur flex items-center justify-between px-5 py-4 border-b border-stone-900/8 z-10">
          <div className="flex items-center gap-2 text-primary font-display">
            <Feather size={18} /> {existing ? 'تعديل النقد' : 'كتابة نقد أدبي'}
          </div>
          <button onClick={onClose} aria-label="إغلاق" className="w-10 h-10 rounded-full flex items-center justify-center text-stone-900/50 hover:bg-stone-900/5">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {source?.excerpt && (
            <div className="bg-[#fffcf4] border border-primary/15 rounded-2xl p-3 font-poetry text-stone-900/70 text-sm leading-loose line-clamp-3">
              {source.excerpt}
            </div>
          )}

          <label className="block">
            <span className="text-xs font-display text-stone-900/55">عنوان النقد</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: جماليات الوصف في معلقة امرئ القيس"
              className="mt-1 w-full rounded-xl border border-stone-900/12 bg-white px-3 py-3 text-sm focus:outline-none focus:border-primary"
            />
          </label>

          {!source?.slug && (
            <label className="block">
              <span className="text-xs font-display text-stone-900/55">النص المنقود</span>
              <input
                value={textTitle}
                onChange={(e) => setTextTitle(e.target.value)}
                placeholder="اسم القصيدة أو النص"
                className="mt-1 w-full rounded-xl border border-stone-900/12 bg-white px-3 py-3 text-sm focus:outline-none focus:border-primary"
              />
            </label>
          )}

          <div>
            <div className="text-xs font-display text-stone-900/55 mb-2">محاور تساعدك — اضغطي لإضافة المحور</div>
            <div className="flex flex-wrap gap-2">
              {AXES.map((a) => (
                <button
                  key={a.label}
                  onClick={() => addAxis(a.starter)}
                  className="text-xs font-display px-3 py-2 rounded-full border border-secondary/30 text-secondary bg-secondary/[0.06] hover:border-secondary/60 transition min-h-[36px]"
                >
                  + {a.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-display text-stone-900/55">نقدك</span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={9}
              placeholder="اكتبي قراءتك النقدية للنص: ما الذي أعجبك؟ وكيف خدمت الصور والأسلوب المعنى؟"
              className="mt-1 w-full rounded-2xl border border-stone-900/12 bg-[#fffcf4] px-4 py-3 font-poetry text-base leading-loose focus:outline-none focus:border-primary resize-y"
            />
            <span className="text-[11px] text-stone-900/35">{words} كلمة</span>
          </label>

          {err && <div className="text-xs text-red-700">{err}</div>}

          <button
            onClick={save}
            disabled={busy}
            className="w-full bg-primary text-[#1a1408] font-display font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition disabled:opacity-50 min-h-[52px]"
          >
            {busy ? <><Loader2 className="animate-spin" size={18} /> جارٍ الحفظ…</> : 'احفظي في مكتبتي'}
          </button>
        </div>
      </div>
    </div>
  )
}
