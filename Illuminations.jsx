import { useEffect, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { X, Loader2, Sparkles, PenLine } from 'lucide-react'
import { db } from '../lib/db'
import { ai } from '../lib/ai'

/**
 * «إضاءات بلاغية ونحوية» — إضاءة لكل بيتين.
 * تُولَّد مرة واحدة لكل قصيدة عند أول طلب، وتُحفظ لتظهر فورًا لكل الطالبات بعد ذلك.
 */
export function useIlluminations(text) {
  const n = text?.body?.length || 0
  const cacheId = text ? `${text.slug}-${n}` : null
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!cacheId) return
    let alive = true
    setData(null)
    db.getShared('poem_insights', cacheId).then((r) => { if (alive && r?.insights) setData(r) }).catch(() => {})
    return () => { alive = false }
  }, [cacheId])

  const ensure = useCallback(async () => {
    if (data || busy || !text) return data
    setBusy(true)
    setErr('')
    try {
      const pairs = []
      for (let i = 0; i < n; i += 2) pairs.push(text.body.slice(i, i + 2))
      const { json } = await ai.run(
        [
          'أنتِ معلمة لغة عربية خبيرة بالبلاغة والنحو للمرحلة الثانوية.',
          `القصيدة: «${text.title}» — ${text.author} (${text.era})`,
          'الأبيات مقسّمة إلى مجموعات (كل مجموعة بيتان):',
          ...pairs.map((p, i) => `المجموعة ${i}:\n${p.join('\n').replace(/\.\.\./g, ' ۩ ')}`),
          'لكل مجموعة اكتبي «إضاءة» واحدة دقيقة: إما صورة بيانية (تشبيه تمثيلي، تشبيه بليغ، استعارة مكنية، استعارة تصريحية، كناية) أو قاعدة نحوية (اسم مشتق كاسم الفاعل والمفعول والصفة المشبهة، إعراب شاهد، النسب، أسلوب). نوّعي بين البلاغة والنحو.',
          'اذكري موضع الشاهد بالضبط كما في البيت، والشرح، والأثر الفني أو القاعدة المختصرة.',
          'وحددي غرض القصيدة أو مناسبتها في كلمتين أو ثلاث (مثل: الحكمة، الرثاء، وصف الطبيعة، الفخر).',
          'أعيدي JSON فقط: {"purpose":"...","insights":[{"group":0,"kind":"بلاغة|نحو","type":"استعارة مكنية","quote":"الشاهد من البيت","explanation":"الشرح","note":"الأثر الفني أو القاعدة"}]}',
        ].join('\n'),
        { json: true },
      )
      if (!Array.isArray(json?.insights) || !json.insights.length) throw new Error('bad')
      const row = { slug: text.slug, verses: n, purpose: json.purpose || '', insights: json.insights }
      setData(row)
      try { await db.upsertShared('poem_insights', row, cacheId) } catch { /* تُعرض الإضاءات حتى لو تعذّر الحفظ */ }
      return row
    } catch {
      setErr('تعذّر تحضير الإضاءات الآن — حاولي مرة أخرى.')
      return null
    } finally {
      setBusy(false)
    }
  }, [data, busy, text, n, cacheId])

  return { data, busy, err, ensure }
}

export function IlluminationSheet({ group, verses, state, onClose }) {
  const { data, busy, err, ensure } = state
  useEffect(() => { ensure() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const item = data?.insights?.find((x) => Number(x.group) === group) || data?.insights?.[group]
  const isNahw = item?.kind === 'نحو'

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center" onClick={onClose}>
      <div
        className="w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-3xl p-5 md:p-6 overflow-y-auto pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)]"
        style={{ maxHeight: 'calc(100dvh - 3rem)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="font-display text-stone-900 flex items-center gap-2"><Sparkles size={16} className="text-primary" /> إضاءات بلاغية ونحوية</div>
          <button onClick={onClose} aria-label="إغلاق" className="w-10 h-10 rounded-full hover:bg-stone-900/5 flex items-center justify-center text-stone-900/50"><X size={18} /></button>
        </div>
        <div className="mt-3 rounded-2xl bg-[#fffcf4] border border-primary/15 p-3 font-poetry text-center text-stone-900/80 leading-loose text-sm md:text-base">
          {verses.map((v, i) => <div key={i}>{v.replace(/\.\.\./g, ' ۩ ')}</div>)}
        </div>
        {busy && !item ? (
          <div className="flex items-center justify-center gap-2 text-primary/70 py-10 text-sm"><Loader2 className="animate-spin" size={18} /> جارٍ استخراج الإضاءة…</div>
        ) : item ? (
          <div className="mt-4 bubble-pop">
            <span className={`inline-flex items-center gap-1 text-xs font-display rounded-full px-3 py-1 border ${isNahw ? 'bg-secondary/10 border-secondary/30 text-secondary' : 'bg-primary/10 border-primary/30 text-primary'}`}>
              {isNahw ? <PenLine size={12} /> : <Sparkles size={12} />} {item.kind} — {item.type}
            </span>
            {item.quote && <div className="mt-3 font-poetry text-lg md:text-xl text-stone-900">«{item.quote}»</div>}
            <p className="mt-2 text-stone-900/75 text-sm md:text-base leading-relaxed">{item.explanation}</p>
            {item.note && (
              <div className={`mt-3 rounded-2xl p-3 text-sm leading-relaxed ${isNahw ? 'bg-secondary/[0.07] text-stone-900/75' : 'bg-primary/[0.07] text-stone-900/75'}`}>
                <b className="font-display">{isNahw ? 'القاعدة: ' : 'الأثر الفني: '}</b>{item.note}
              </div>
            )}
          </div>
        ) : (
          <div className="py-8 text-center">
            <p className="text-stone-900/50 text-sm">{err || 'لا توجد إضاءة لهذين البيتين.'}</p>
            {err && <button onClick={ensure} className="mt-3 text-primary font-display text-sm min-h-[44px]">إعادة المحاولة</button>}
          </div>
        )}
      </div>
    </div>,
    document.getElementById('app-shell') || document.body,
  )
}
