'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import s from './detail.module.css'

export type GraphStatus = 'connected' | 'available' | 'unavailable' | 'remote'

export default function GraphControls({ name, status, updated }: {
  name: string, status: GraphStatus, updated: string | null
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const connected = status === 'connected'
  const action = connected ? 'sync' : 'connect'

  async function run() {
    if (busy) return
    if (!connected && !window.confirm('Kirim snapshot commit terbaru dan pasang hook Git untuk ' + name +
      '? Snapshot memuat peta kode, dependensi dan ringkasan dokumen project.')) return
    setBusy(true)
    try {
      const response = await fetch('/api/owner/graph/' + encodeURIComponent(name), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }),
      })
      const result = await response.json()
      setMessage(result.message)
      if (response.ok) router.refresh()
    } catch {
      setMessage('Koneksi terputus. Muat ulang untuk memeriksa hasilnya.')
    } finally {
      setBusy(false)
    }
  }

  return <div className={s.sync}>
    <span>{connected && 'Terhubung · '}{updated ? 'Graph terakhir disimpan ' + updated : 'Belum ada snapshot'}</span>
    {status === 'remote' ? <span>Sinkronisasi manual tersedia di laptop.</span> :
      status === 'unavailable' ? <span>Daftarkan folder repo di .rakitin-projects.json lalu muat ulang.</span> :
      <button disabled={busy} onClick={run}>{connected ? 'Perbarui graph' : 'Hubungkan Graphify'}</button>}
    <span role="status">{busy ? 'Menyusun dan mengirim graph…' : message}</span>
  </div>
}
