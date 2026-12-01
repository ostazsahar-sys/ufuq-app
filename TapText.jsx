// نص تفاعلي: كل كلمة قابلة للنقر لعرض (معناها، جذرها، إعرابها، موقعها من المعجم)
export default function TapText({ text, onWord, className = '' }) {
  const words = String(text || '').split(/(\s+)/)
  return (
    <span className={className}>
      {words.map((w, i) => {
        if (!w.trim()) return <span key={i}>{w}</span>
        const clean = w.replace(/[،؛.!؟?ـ]/g, '').replace(/[\u064B-\u0652]/g, '')
        return (
          <span
            key={i}
            className="tap-word"
            onClick={(e) => { e.stopPropagation(); if (clean) onWord(clean, w) }}
          >
            {w}
          </span>
        )
      })}
    </span>
  )
}
