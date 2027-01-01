'use client'

import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { Day, Project } from '../features/home/types'
import css from './Chart.module.css'

const DAY = 86_400_000
const number = new Intl.NumberFormat('id-ID')
const date = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const fullDate = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

function bounds(days: Day[], range: number) {
  const end = Date.parse(days.at(-1)?.date ?? '')
  const first = Date.parse(days[0]?.date ?? '')
  return { start: range ? Math.max(first, end - (range - 1) * DAY) : first, end }
}

export function chartIsWeekly(days: Day[], range: number) {
  const { start, end } = bounds(days, range)
  return end - start >= 180 * DAY
}

export function chartBuckets(days: Day[], range: number) {
  const { start, end } = bounds(days, range)
  const weekly = chartIsWeekly(days, range)
  const records = new Map(days.map(row => [Date.parse(row.date), row]))
  const result = []
  for (let from = start; from <= end;) {
    // Minggu kalender Senin–Minggu. Kedua ujung dibatasi rentang pilihan.
    const to = weekly ? Math.min(end, from + (7 - new Date(from).getUTCDay()) % 7 * DAY) : from
    const values = [0, 0, 0, 0, 0, 0]
    const available = Array<number>(6).fill(0)
    let samples = 0
    for (let t = from; t <= to; t += DAY) {
      const row = records.get(t)
      if (!row) continue
      samples++
      row.values.forEach((value, i) => {
        if (row.missingGroups?.includes(i)) return
        const group = Math.min(i, 5)
        values[group] += value
        available[group]++
      })
    }
    const missing = (to - from) / DAY + 1 - samples
    const total = samples ? values.reduce((a, b) => a + b, 0) : null
    result.push({ from, to, total, values, missing, available })
    from = to + DAY
  }
  return result
}

type Props = { days: Day[], projects: Pick<Project, "name" | "color">[], range: number, metric?: "view" | "clone" }

export default function Chart({ days, projects, range, metric }: Props) {
  const buckets = useMemo(() => chartBuckets(days, range), [days, range])
  const [hover, setHover] = useState<number | null>(null)
  const [focus, setFocus] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)
  const [tipX, setTipX] = useState(0)
  const n = buckets.length
  if (!n) return <div className={css.empty}>Belum ada data {metric ?? 'view'}.</div>

  const peaks = buckets.filter(b => b.total).sort((a, b) => b.total! - a.total!).slice(0, 2)
  const max = peaks[0]?.total || 1
  const groups = projects.slice(0, 5).map(({ name, color }) => ({ name, color }))
  if (projects.length > 5) groups.push({ name: 'Lainnya', color: '#AA9486' })
  const active = hover === null ? undefined : buckets[hover]
  const weekly = chartIsWeekly(days, range)
  const cursor = Math.min(focus, n - 1)

  function show(button: HTMLButtonElement, index: number) {
    const parent = scroller.current!.getBoundingClientRect()
    const rect = button.getBoundingClientRect()
    setTipX(Math.min(parent.width - 110, Math.max(110, rect.left + rect.width / 2 - parent.left)))
    setHover(index)
  }

  function move(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    if (e.key === 'Escape') { setHover(null); return }
    const target = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: n - 1 }[e.key]
    if (target === undefined) return
    e.preventDefault()
    const next = scroller.current!.querySelectorAll('button')[Math.min(n - 1, Math.max(0, target))]
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    next.focus({ preventScroll: true })
  }

  function period(b: typeof buckets[number]) {
    return b.from === b.to ? fullDate.format(b.from) : date.format(b.from) + ' – ' + fullDate.format(b.to)
  }

  return <div className={css.wrap} onMouseLeave={() => setHover(null)}>
    <div className={css.scroll} ref={scroller} onScroll={() => setHover(null)}>
      <div className={css.plot} key={range} role="group" aria-label={(metric === 'clone' ? 'Clone' : 'View') + (weekly ? ' per minggu' : ' per hari')}
        style={{ minWidth: Math.min(n * 15, 640) }}>
        {buckets.map((b, i) => {
          const label = b.total === null ? 'Tidak ada data' :
            b.total + ' ' + (metric ?? 'view') + '. ' + groups.map((group, j) => group.name + ' ' +
              (b.available[j] ? b.values[j] : 'tidak ada data')).join(', ')
          const tick = new Date(b.to)
          const firstOfMonth = tick.getUTCDate() <= (weekly ? (b.to - b.from) / DAY + 1 : 1)
          const short = !weekly && n <= 45
          const mark = short ? i % Math.ceil(n / 5) === 0 :
            firstOfMonth && (!weekly || tick.getUTCMonth() % Math.ceil(n / 30) === 0)
          const aligned = short ? b.from : Date.UTC(tick.getUTCFullYear(), tick.getUTCMonth(), 1)
          return <button key={b.from} type="button" className={css.column}
            aria-label={period(b) + '. ' + label + (b.missing && b.total !== null ? '. Data sebagian' : '')}
            tabIndex={i === cursor ? 0 : -1}
            onMouseEnter={e => show(e.currentTarget, i)}
            onClick={e => show(e.currentTarget, i)}
            onFocus={e => { setFocus(i); show(e.currentTarget, i) }}
            onBlur={() => setHover(null)} onKeyDown={e => move(e, i)}>
            {b.total === 0 && <span className={css.zero} />}
            {!!b.total && <span className={css.stem} style={{
              height: b.total / max * 100 + '%', animationDelay: (i / n * 160) + 'ms',
            }}>
              {groups.map((group, j) => b.values[j] > 0 && <span key={j} className={css.segment}
                style={{ flex: b.values[j], color: group.color }} />)}
              {(metric && n <= 14 || peaks.includes(b)) && <span className={css.peak}>{number.format(b.total)}</span>}
            </span>}
            {mark && <span className={css.tick} style={{
              transform: i < n * .035 ? 'translateX(-10%)' : i > n * .965 ? 'translateX(-90%)' : 'translateX(-50%)',
            }}>{date.format(aligned)}</span>}
          </button>
        })}
      </div>
    </div>
    {active && <div className={css.tooltip} style={{ left: tipX }} aria-hidden="true">
      <strong>{period(active)}</strong>
      {active.total === null ? 'Tidak ada data' : <>
        {groups.map((group, j) => <div key={j}>
          <i style={{ backgroundColor: group.color }} /><span>{group.name}</span>
          <b>{active.available[j] ? number.format(active.values[j]) : '—'}</b>
        </div>)}
        <div className={css.sum}>Total {metric ?? 'view'} <b>{number.format(active.total)}</b></div>
        {!!active.missing && <small>{active.missing} hari tanpa data</small>}
      </>}
    </div>}
  </div>
}
