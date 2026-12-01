import { useEffect, useState } from 'react'
import { X, BookOpen, Loader2 } from 'lucide-react'
import { ai } from '../lib/ai'

/**
 * بطاقة البحث التفاعلي في الكلمة: المعنى، الجذر، الإعراب، والموقع من المعجم.
 * تُستدعى عند النقر على أي كلمة داخل القصيدة أو النص.
 */
// ذاكرة مؤقتة للكلمات المبحوثة — إعادة فتح الكلمة نفسها فورية وبلا استهلاك إضافي
const CACHE = new Map()

export default function WordSheet({ word, context, onClose }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    setData(null)
    const prompt = [
      'أنت معجم عربي ومحلل نحوي دقيق. حلّلي الكلمة التالية كما ترد في سياقها.',
      `الكلمة: «${word}»`,
      context ? `السياق: «${context}»` : '',
      'أجب بالعربية فقط وبنص واضح مرتب في أربعة أسطر، كل سطر يبدأ بعنوانه:',
      'المعنى: (المعنى الدقيق بحسب السياق)',
      'الجذر: (الجذر الثلاثي أو المزيد)',
      'الإعراب: (الإعراب في هذا السياق)',
      'المعجم: (موقعها من المعجم وبابها، وهل هي فصيحة/مولدة/عامية)',
    ].filter(Boolean).join('\n')

    const key = `${word}|${context || ''}`
    if (CACHE.has(key)) {
      setData(CACHE.get(key))
      setLoading(false)
      return () => { alive = false }
    }
    ai.run(prompt)
      .then((res) => { const t = res.text || ''; if (t) CACHE.set(key, t); if (alive) setData(t) })
      .catch(() => { if (alive) setError('تعذّر تحليل الكلمة الآن، حاولي مرة أخرى.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [word, context])

  const lines = (data || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  return (
    <div
      className="fixed inset-0 bg-black/60 z-40 flex items-end justify-center backdrop-blur-sm"
      style={{ height: 'var(--visual-height, 100dvh)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-t-3xl border-t border-primary/30 p-5 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] overflow-y-auto rise-in"
        style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 3rem)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-3">
          <div>
            <div className="text-primary/60 text-xs font-display mb-1">البحث التفاعلي في النص</div>
            <h3 className="font-poetry text-3xl text-primary leading-tight">{word}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-stone-900/5 text-stone-900/60 hover:bg-stone-900/10 min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label="إغلاق"
          >
            <X size={20} />
          </button>
        </div>

        {context && (
          <div className="text-xs text-stone-900/40 mb-4 font-poetry leading-relaxed border-r-2 border-primary/30 pr-3">
            {context}
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-2 text-primary/70 py-6 justify-center">
            <Loader2 className="animate-spin" size={18} />
            <span className="text-sm">جارٍ تحليل الكلمة…</span>
          </div>
        )}

        {error && <div className="text-sm text-red-700 py-4 text-center">{error}</div>}

        {!loading && !error && (
          <div className="space-y-2">
            {lines.map((line, i) => {
              const title = ['المعنى', 'الجذر', 'الإعراب', 'المعجم'].find((t) => line.startsWith(t))
              const body = title ? line.slice(title.length).replace(/^[:،]\s*/, '') : line
              return (
                <div key={i} className="bg-stone-900/[0.04] rounded-xl p-3 border border-stone-900/5">
                  {title && (
                    <div className="flex items-center gap-1.5 text-primary text-xs font-display mb-1">
                      <BookOpen size={13} />
                      {title}
                    </div>
                  )}
                  <div className="text-stone-900/85 text-sm leading-relaxed font-poetry">{body || line}</div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
