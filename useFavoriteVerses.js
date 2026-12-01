import { useMemo, useState, useCallback } from 'react'
import { db } from '../lib/db'
import { useLive } from '../lib/useLive'

// معرّف ثابت لكل بيت حتى لا يتكرر حفظه
function hash(s) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h).toString(36)
}
export function verseId(line) {
  return `verse-${hash(line.replace(/\s+/g, ' ').trim())}`
}

/** الأبيات المفضلة للطالبة — مع حفظ/إزالة بضغطة */
export function useFavoriteVerses() {
  const { data, loading } = useLive('my_shelf', { filters: { type: 'verse' }, limit: 500 })
  const [pending, setPending] = useState({})
  const saved = useMemo(() => new Set(data.map((r) => r.id)), [data])

  const isSaved = useCallback((line) => {
    const id = verseId(line)
    return id in pending ? pending[id] : saved.has(id)
  }, [saved, pending])

  const toggle = useCallback(async (line, meta = {}) => {
    const id = verseId(line)
    const next = !(id in pending ? pending[id] : saved.has(id))
    setPending((p) => ({ ...p, [id]: next }))
    try {
      if (next) {
        await db.upsert('my_shelf', {
          type: 'verse',
          line: line.trim(),
          textTitle: meta.title || '',
          author: meta.author || '',
          era: meta.era || '',
          slug: meta.slug || '',
          savedAt: new Date().toISOString(),
        }, id)
      } else {
        await db.delete('my_shelf', id)
      }
    } catch {
      // فشل الحفظ: نعود إلى الحالة الفعلية المخزنة
      setPending((p) => { const n = { ...p }; delete n[id]; return n })
    }
  }, [saved, pending])

  return { verses: data, loading, isSaved, toggle }
}
