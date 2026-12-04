import { useState } from 'react'
import { FAHIM } from './badges.js'

/**
 * «فاهم» — المساعد الذكي: بومة كرتونية تتحدث بفقاعة كلام وتتفاعل مع إجابات الطالبة.
 * mood: idle | happy | think
 */
export default function Fahim({ mood = 'idle', message, children, size = 'md' }) {
  const [imgOk, setImgOk] = useState(true)
  const src = FAHIM[mood] || FAHIM.idle
  const dim = size === 'lg' ? 'w-24 h-24 md:w-28 md:h-28' : 'w-16 h-16 md:w-20 md:h-20'
  const anim = mood === 'happy' ? 'fahim-hop' : mood === 'think' ? 'fahim-tilt' : 'fahim-float'

  return (
    <div className="flex items-end gap-2.5">
      <div className={`shrink-0 ${dim} relative`}>
        {imgOk ? (
          <img
            key={mood}
            src={src}
            alt="فاهم"
            onError={() => setImgOk(false)}
            className={`w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)] ${anim}`}
          />
        ) : (
          <div className={`w-full h-full rounded-full bg-secondary/20 border border-secondary/40 flex items-center justify-center text-3xl ${anim}`}>🦉</div>
        )}
      </div>
      <div className="flex-1 min-w-0 mb-2">
        <div className="text-[10px] font-display text-secondary/80 mb-1">فاهم — مساعدك الذكي</div>
        <div key={message} className="bubble-pop relative bg-[#f5ecd6] text-[#1d1a12] border border-primary/25 rounded-2xl rounded-br-sm px-3.5 py-2.5 text-sm leading-relaxed shadow-md">
          {message}
          {children}
        </div>
      </div>
    </div>
  )
}
