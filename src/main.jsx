import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

const SHELL_WORDS = {
  en: { wrong: 'Something went wrong', reload: 'Reload', details: 'Details' },
  ar: { wrong: 'حدث خطأ ما', reload: 'إعادة التحميل', details: 'التفاصيل' },
}

const getLang = () => {
  const htmlLang = (document.documentElement.lang || '').toLowerCase()
  const dir = getComputedStyle(document.documentElement).direction
  if (htmlLang.startsWith('ar') || dir === 'rtl') return 'ar'
  return 'en'
}

;(() => {
  try {
    const style = getComputedStyle(document.documentElement)
    let raw = style.getPropertyValue('--color-bg').trim()
    if (!raw) raw = style.getPropertyValue('--color-primary').trim()
    if (raw) {
      const rgb = raw.split(/\s+/).map(Number)
      if (rgb.length === 3 && rgb.every((n) => !Number.isNaN(n))) {
        const hex = '#' + rgb.map((n) => n.toString(16).padStart(2, '0')).join('')
        const meta = document.querySelector('meta[name="theme-color"]')
        if (meta) meta.setAttribute('content', hex)
      }
    }
  } catch { /* ignore */ }
})()

;(() => {
  const vv = window.visualViewport
  const root = document.getElementById('root')
  if (!vv || !root) return

  const doc = document.documentElement
  const sync = () => {
    const kbH = Math.max(0, Math.round(window.innerHeight - vv.height))
    doc.style.setProperty('--keyboard-height', kbH + 'px')
    doc.style.setProperty('--visual-height', vv.height + 'px')

    if (vv.offsetTop === 0 && vv.height >= window.innerHeight - 1) {
      root.style.height = ''
    } else {
      root.style.height = vv.height + 'px'
    }
  }

  vv.addEventListener('resize', sync)
  vv.addEventListener('scroll', sync)
  sync()
})()

try { sessionStorage.removeItem('_pr') } catch { /* ignore */ }

window.addEventListener('beforeinstallprompt', (e) => e.preventDefault())

class ErrorBoundary extends React.Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      const lang = getLang()
      const words = SHELL_WORDS[lang] || SHELL_WORDS.en
      return (
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          style={{
            minHeight: '100dvh',
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            fontFamily: "system-ui, -apple-system, 'Noto Sans Arabic', sans-serif",
            background: '#fafafa',
            color: '#18181b',
          }}
        >
          <h2 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 700 }}>
            {words.wrong}
          </h2>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              marginTop: 16,
              padding: '10px 24px',
              fontSize: 14,
              fontWeight: 600,
              borderRadius: 10,
              border: 'none',
              background: '#18181b',
              color: '#fff',
              cursor: 'pointer',
            }}
          >
            {words.reload}
          </button>
          <details style={{ marginTop: 24, maxWidth: 480, width: '100%', fontSize: 12, color: '#71717a' }}>
            <summary style={{ cursor: 'pointer' }}>{words.details}</summary>
            <pre
              dir="ltr"
              style={{
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                textAlign: 'left',
                fontSize: 12,
                color: '#52525b',
                background: '#f4f4f5',
                padding: 12,
                borderRadius: 8,
                border: '1px solid #e4e4e7',
                marginTop: 8,
              }}
            >
              {this.state.error.message}
            </pre>
          </details>
        </div>
      )
    }
    return this.props.children
  }
}

function dismissSplash() {
  const el = document.getElementById('app-splash')
  if (!el) return
  const hide = () => {
    el.classList.add('hide')
    setTimeout(() => el.remove(), 450)
  }
  requestAnimationFrame(() => requestAnimationFrame(hide))
}

const rootElement = document.getElementById('root')
ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)
dismissSplash()
