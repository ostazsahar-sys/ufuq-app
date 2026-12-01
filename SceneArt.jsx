import { useId } from 'react'

/**
 * رسوم المشاهد الملوّنة — SVG خفيف بلا صور خارجية.
 * الأنواع: stars | desert | sea | fish | hills | house | school | falcon | sky | rose
 */
export default function SceneArt({ kind = 'desert', className = '' }) {
  const raw = useId()
  const uid = raw.replace(/[^a-zA-Z0-9]/g, '')
  const g = (name) => `${name}-${uid}`

  return (
    <svg
      viewBox="0 0 400 160"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      role="img"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={g('night')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1e1b4b" />
          <stop offset="60%" stopColor="#312e81" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id={g('dawn')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor="#fb923c" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id={g('sand')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e7c489" />
          <stop offset="100%" stopColor="#b98b4e" />
        </linearGradient>
        <linearGradient id={g('seaSky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a5f3fc" />
          <stop offset="60%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <linearGradient id={g('deep')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0891b2" />
          <stop offset="100%" stopColor="#082f49" />
        </linearGradient>
        <linearGradient id={g('green')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d9f99d" />
          <stop offset="100%" stopColor="#84cc16" />
        </linearGradient>
        <linearGradient id={g('hill')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4d7c0f" />
          <stop offset="100%" stopColor="#14532d" />
        </linearGradient>
        <linearGradient id={g('rose')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fecdd3" />
          <stop offset="100%" stopColor="#be123c" />
        </linearGradient>
        <radialGradient id={g('sun')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="100%" stopColor="#f59e0b" />
        </radialGradient>
      </defs>

      {kind === 'stars' && (
        <>
          <rect width="400" height="160" fill={`url(#${g('night')})`} />
          {[[24, 22], [62, 46], [96, 18], [140, 38], [180, 16], [214, 44], [252, 24], [292, 40], [330, 18], [368, 46], [120, 62], [340, 68]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.2 : 1.4} fill="#fef3c7" opacity={0.55 + (i % 4) * 0.1} />
          ))}
          <circle cx="312" cy="104" r="40" fill={`url(#${g('rose')})`} opacity="0.9" />
          <ellipse cx="312" cy="104" rx="58" ry="9" fill="#fbcfe8" opacity="0.45" transform="rotate(-16 312 104)" />
          <path d="M0 152 Q80 116 160 142 T400 128 L400 160 L0 160 Z" fill="#1e1b4b" opacity="0.85" />
          <path d="M0 160 Q100 136 200 152 T400 146 L400 160 Z" fill="#0b1020" />
        </>
      )}

      {kind === 'desert' && (
        <>
          <rect width="400" height="160" fill={`url(#${g('dawn')})`} />
          <circle cx="86" cy="52" r="26" fill={`url(#${g('sun')})`} />
          <circle cx="86" cy="52" r="44" fill="#fde68a" opacity="0.22" />
          <path d="M0 118 Q70 86 150 112 T300 104 T400 116 L400 160 L0 160 Z" fill={`url(#${g('sand')})`} />
          <path d="M0 138 Q90 118 190 134 T400 132 L400 160 L0 160 Z" fill="#a97840" />
          <path d="M300 118 q6 -22 12 0 z" fill="#7c5a2a" />
          <path d="M316 120 q5 -16 10 0 z" fill="#7c5a2a" />
          <path d="M40 124 q5 -14 10 0 z" fill="#8a6532" />
        </>
      )}

      {kind === 'sea' && (
        <>
          <rect width="400" height="160" fill={`url(#${g('seaSky')})`} />
          <circle cx="330" cy="42" r="20" fill="#fef3c7" opacity="0.9" />
          <path d="M0 96 Q50 84 100 96 T200 96 T300 96 T400 96 L400 160 L0 160 Z" fill="#0369a1" />
          <path d="M0 112 Q50 100 100 112 T200 112 T300 112 T400 112" stroke="#bae6fd" strokeWidth="2.5" fill="none" opacity="0.5" />
          <path d="M0 132 Q50 122 100 132 T200 132 T300 132 T400 132" stroke="#e0f2fe" strokeWidth="2" fill="none" opacity="0.35" />
          {/* القارب */}
          <path d="M150 104 L214 104 L202 118 L162 118 Z" fill="#7c2d12" />
          <path d="M182 104 L182 62 L166 104 Z" fill="#fefce8" />
          <path d="M184 104 L184 70 L204 104 Z" fill="#fde68a" opacity="0.92" />
          <path d="M120 120 q10 -8 20 0" stroke="#e0f2fe" strokeWidth="2" fill="none" opacity="0.6" />
        </>
      )}

      {kind === 'fish' && (
        <>
          <rect width="400" height="160" fill={`url(#${g('deep')})`} />
          {[[40, 30, 4], [70, 70, 3], [120, 24, 5], [330, 40, 4], [360, 96, 3], [270, 22, 3]].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#cffafe" opacity="0.35" />
          ))}
          {/* سمكة كبيرة */}
          <ellipse cx="230" cy="92" rx="74" ry="34" fill="#0e7490" />
          <ellipse cx="230" cy="92" rx="74" ry="34" fill="none" stroke="#67e8f9" strokeWidth="1.5" opacity="0.6" />
          <path d="M156 92 L112 66 L120 92 L112 120 Z" fill="#155e75" />
          <circle cx="188" cy="82" r="6" fill="#ecfeff" />
          <circle cx="188" cy="82" r="3" fill="#0f172a" />
          <path d="M210 118 q26 12 44 -4" stroke="#a5f3fc" strokeWidth="2" fill="none" opacity="0.7" />
          <path d="M300 72 q20 -10 28 4 q-16 6 -28 -4 z" fill="#155e75" />
          {/* سمكة صغيرة */}
          <ellipse cx="86" cy="126" rx="20" ry="9" fill="#22d3ee" />
          <path d="M68 126 L56 118 L58 126 L56 134 Z" fill="#0e7490" />
          <circle cx="96" cy="124" r="2" fill="#082f49" />
          {/* أعشاب */}
          <path d="M24 160 q10 -40 4 -60 q12 22 8 60 z" fill="#166534" opacity="0.8" />
          <path d="M370 160 q-8 -34 -2 -52 q-12 20 -8 52 z" fill="#166534" opacity="0.7" />
        </>
      )}

      {kind === 'hills' && (
        <>
          <rect width="400" height="160" fill={`url(#${g('green')})`} />
          <circle cx="70" cy="40" r="18" fill="#fef9c3" />
          <path d="M0 110 Q80 60 160 104 T320 96 T400 108 L400 160 L0 160 Z" fill="#65a30d" />
          <path d="M0 132 Q100 96 210 126 T400 122 L400 160 L0 160 Z" fill={`url(#${g('hill')})`} />
          {/* أشجار */}
          {[[64, 118], [110, 126], [320, 120], [356, 128]].map(([x, y], i) => (
            <g key={i}>
              <path d={`M${x} ${y} l-16 0 l16 -34 l16 34 z`} fill="#166534" />
              <path d={`M${x} ${y - 12} l-12 0 l12 -28 l12 28 z`} fill="#15803d" />
              <rect x={x - 2.5} y={y} width="5" height="12" fill="#78350f" />
            </g>
          ))}
        </>
      )}

      {kind === 'house' && (
        <>
          <rect width="400" height="160" fill={`url(#${g('green')})`} />
          <path d="M0 108 Q90 74 190 104 T400 100 L400 160 L0 160 Z" fill="#65a30d" />
          <path d="M0 134 Q120 110 240 132 T400 128 L400 160 L0 160 Z" fill="#4d7c0f" />
          {/* البيت */}
          <g>
            <rect x="168" y="84" width="86" height="54" fill="#fefce8" stroke="#a16207" strokeWidth="1.5" />
            <path d="M158 86 L211 50 L264 86 Z" fill="#166534" />
            <rect x="200" y="108" width="22" height="30" fill="#92400e" />
            <rect x="176" y="96" width="16" height="14" fill="#bae6fd" stroke="#a16207" />
            <rect x="230" y="96" width="16" height="14" fill="#bae6fd" stroke="#a16207" />
            <rect x="236" y="56" width="9" height="20" fill="#7f1d1d" />
          </g>
          <path d="M40 140 q9 -22 18 0 z" fill="#15803d" />
          <path d="M340 138 q10 -24 20 0 z" fill="#15803d" />
        </>
      )}

      {kind === 'school' && (
        <>
          <rect width="400" height="160" fill={`url(#${g('green')})`} />
          <path d="M0 118 Q110 92 220 116 T400 112 L400 160 L0 160 Z" fill="#65a30d" />
          {/* كتاب مفتوح */}
          <g transform="translate(200 112)">
            <path d="M-92 0 Q-46 -18 0 -2 L0 34 Q-46 18 -92 34 Z" fill="#fefce8" stroke="#a16207" strokeWidth="2" />
            <path d="M92 0 Q46 -18 0 -2 L0 34 Q46 18 92 34 Z" fill="#fff7ed" stroke="#a16207" strokeWidth="2" />
            <path d="M0 -2 L0 34" stroke="#a16207" strokeWidth="2" />
            {[4, 11, 18].map((dy, i) => (
              <g key={i}>
                <path d={`M-78 ${dy} Q-44 ${dy - 8} -14 ${dy + 2}`} stroke="#d6d3d1" strokeWidth="2" fill="none" />
                <path d={`M14 ${dy + 2} Q44 ${dy - 8} 78 ${dy}`} stroke="#d6d3d1" strokeWidth="2" fill="none" />
              </g>
            ))}
          </g>
          <circle cx="330" cy="40" r="18" fill="#fef9c3" />
        </>
      )}

      {kind === 'falcon' && (
        <>
          <rect width="400" height="160" fill={`url(#${g('dawn')})`} />
          <circle cx="318" cy="46" r="22" fill={`url(#${g('sun')})`} opacity="0.9" />
          {/* صقر محلّق */}
          <g fill="#1c1917">
            <path d="M196 54 q22 -18 46 -10 q-16 4 -24 14 q14 -4 26 2 q-18 6 -30 6 q-10 6 -20 4 q4 -8 2 -16 z" />
            <circle cx="230" cy="50" r="2.4" fill="#fbbf24" />
            <path d="M196 54 q-16 -6 -26 -2 q10 8 22 10 z" />
          </g>
          <path d="M0 120 Q80 92 170 114 T320 108 T400 118 L400 160 L0 160 Z" fill={`url(#${g('sand')})`} />
          <path d="M0 140 Q110 122 230 138 T400 134 L400 160 L0 160 Z" fill="#a97840" />
          <path d="M62 126 q6 -20 12 0 z" fill="#7c5a2a" />
        </>
      )}

      {kind === 'sky' && (
        <>
          <rect width="400" height="160" fill={`url(#${g('seaSky')})`} />
          <g fill="#f8fafc" opacity="0.85">
            <ellipse cx="90" cy="44" rx="34" ry="16" />
            <ellipse cx="112" cy="38" rx="24" ry="14" />
            <ellipse cx="300" cy="60" rx="30" ry="13" />
            <ellipse cx="322" cy="55" rx="20" ry="11" />
          </g>
          {/* طائر بعيد */}
          <path d="M250 42 q10 -9 20 0 q10 -9 20 0" stroke="#0f172a" strokeWidth="2.4" fill="none" opacity="0.7" />
          <path d="M0 118 Q90 96 190 116 T400 112 L400 160 L0 160 Z" fill="#fde68a" opacity="0.65" />
          <path d="M0 138 Q120 122 240 136 T400 132 L400 160 L0 160 Z" fill={`url(#${g('sand')})`} />
        </>
      )}

      {kind === 'rose' && (
        <>
          <rect width="400" height="160" fill="#fdf2f8" />
          <circle cx="200" cy="88" r="66" fill="#fce7f3" />
          <path d="M132 106 a68 68 0 0 1 136 0 z" fill="#fbcfe8" opacity="0.6" />
          {/* الوردة */}
          <g transform="translate(200 84)">
            <path d="M0 20 L0 62" stroke="#15803d" strokeWidth="4" />
            <path d="M0 44 q-22 -10 -26 -24 q18 2 26 18 z" fill="#16a34a" />
            <path d="M0 52 q22 -8 26 -22 q-18 2 -26 16 z" fill="#22c55e" />
            <circle cx="0" cy="0" r="24" fill={`url(#${g('rose')})`} />
            <circle cx="-8" cy="-6" r="11" fill="#fb7185" />
            <circle cx="8" cy="-4" r="10" fill="#f43f5e" />
            <circle cx="0" cy="6" r="9" fill="#e11d48" />
            <circle cx="-2" cy="-1" r="5" fill="#fda4af" />
          </g>
          {/* القبة الزجاجية */}
          <path d="M130 118 a70 70 0 0 1 140 0" fill="none" stroke="#bae6fd" strokeWidth="3" opacity="0.9" />
          <ellipse cx="200" cy="118" rx="70" ry="7" fill="#bae6fd" opacity="0.35" />
        </>
      )}
    </svg>
  )
}
