import s from './demo.module.css'

export const metadata = { title: 'Demo · Rakitin' }

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return <div className={s.demo}>
    <div className={s.banner}>
      <a href="/demo">Demo Rakitin</a>　·　Semua data fiktif
    </div>
    {children}
  </div>
}
