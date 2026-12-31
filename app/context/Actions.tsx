'use client'

import { useState } from 'react'
import s from './context.module.css'

export default function Actions({ text, file }: { text: string, file?: string }) {
  const [status, setStatus] = useState<'ready' | 'copied' | 'manual'>('ready')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('copied')
    } catch {
      setStatus('manual')
    }
  }
  return <div className={s.actions}>
    <button onClick={copy} aria-live="polite">
      {status === 'copied' ? 'Tersalin ✓' : file ? 'Salin paket' : 'Salin perintah'}
    </button>
    {file && <a download={file} href={'data:text/markdown;charset=utf-8,' + encodeURIComponent(text)}>
      Unduh .md ↓
    </a>}
    {status === 'manual' && <label>Salin manual dari kotak ini
      <textarea autoFocus readOnly value={text} onFocus={e => e.currentTarget.select()} />
    </label>}
  </div>
}
