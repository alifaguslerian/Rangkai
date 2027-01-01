'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import s from './Home.module.css'

type Action = 'login' | 'logout' | 'collect' | 'retry' | 'backup'

export default function Account({ initial, owner, retry, graphLogin = false }: {
  initial: string, owner: boolean, retry: boolean, graphLogin?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const attempted = useRef(false)
  const router = useRouter()
  const [busy, setBusy] = useState<Action | null>(null)
  const [notice, setNotice] = useState('')

  async function act(action: Action, password?: string) {
    if (busy) return
    setBusy(action)
    setNotice('')
    try {
      const response = await fetch('/api/owner/' + action, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }), cache: 'no-store',
      })
      if (response.ok && action === 'backup') {
        const link = document.createElement('a')
        link.href = URL.createObjectURL(await response.blob())
        link.download = 'rakitin-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json.gz'
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 30000)
        setNotice('Backup diunduh.')
        return
      }
      const result = await response.json()
      if (!response.ok) {
        setNotice(result.message || 'Permintaan gagal.')
        if (response.status === 401 && owner) location.reload()
        return
      }
      if (action === 'login' || action === 'logout') {
        location.reload()
        return
      }
      setNotice(result.message)
      router.refresh()
    } catch {
      setNotice('Koneksi terputus. Coba lagi.')
    } finally {
      setBusy(null)
    }
  }

  useEffect(() => {
    if (owner && retry && !attempted.current) {
      attempted.current = true
      void act('retry')
    }
  }, [owner, retry])

  const label = graphLogin ? 'Masuk untuk buka graph' : owner ? 'Menu pemilik' : 'Masuk sebagai pemilik'
  const status = busy ? (busy === 'collect' || busy === 'retry' ? 'Menarik data…' : 'Memproses…') : notice
  return <>
    <button className={graphLogin ? undefined : s.avatar} aria-label={label} title={label} aria-haspopup="dialog"
      onClick={() => { setNotice(''); dialog.current?.showModal() }}>{graphLogin ? label + ' ↗' : initial}</button>
    {owner && status && <span className={s.accountStatus} role="status">{status}</span>}
    <dialog ref={dialog} aria-label={label} className={s.dialog}
      onClose={() => { dialog.current?.querySelector('form')?.reset(); setNotice('') }}
      onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
      <section>
        <button type="button" className={s.close} aria-label="Tutup" onClick={() => dialog.current?.close()}>×</button>
        <h2>{label}</h2>
        {owner ? <div className={s.menu}>
          <button disabled={!!busy} onClick={() => act('collect')}>Tarik sekarang</button>
          <button disabled={!!busy} onClick={() => act('backup')}>Backup statistik</button>
          <button disabled={!!busy} onClick={() => act('logout')}>Keluar</button>
        </div> : <form onSubmit={event => {
          event.preventDefault()
          const form = event.currentTarget
          void act('login', String(new FormData(form).get('password')))
          form.reset()
        }}>
          <label>Kata sandi<input required name="password" type="password" autoComplete="current-password" /></label>
          <button disabled={!!busy} type="submit">Masuk</button>
        </form>}
        {status && <p role="status">{status}</p>}
      </section>
    </dialog>
  </>
}
