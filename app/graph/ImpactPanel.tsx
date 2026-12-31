import { useState } from 'react'
import { byFile, impactText, type Hit } from './impact'
import type { GraphData, GraphNode } from './types'

export default function ImpactPanel({
  data,
  seed,
  hits,
  back,
  select,
}: {
  data: GraphData
  seed: GraphNode
  hits: Hit[]
  back: () => void
  select: (id: string) => void
}) {
  const [copy, setCopy] = useState<'ready' | 'done' | 'manual'>('ready')
  const first = hits.filter((h) => h.depth === 1).length
  async function copyText() {
    try {
      await navigator.clipboard.writeText(impactText(data, seed, hits))
      setCopy('done')
    } catch {
      setCopy('manual')
    }
  }
  return (
    <div className="impact">
      <div className="row">
        <button onClick={back}>← Detail node</button>
        <button onClick={copyText} aria-live="polite">
          {copy === 'done' ? 'Tersalin ✓' : 'Salin dampak'}
        </button>
      </div>
      {copy === 'manual' && (
        <label>
          Salin manual
          <textarea
            autoFocus
            readOnly
            onFocus={(e) => e.target.select()}
            value={impactText(data, seed, hits)}
          />
        </label>
      )}
      {!hits.length ? (
        <p>Tidak ada node terdampak dalam 2 langkah.</p>
      ) : (
        <>
          <h3>{hits.length} node terdampak</h3>
          <p className="legend">
            <span className="step1">Langkah 1 · {first}</span>
            <span className="step2">Langkah 2 · {hits.length - first}</span>
          </p>
          {hits.some((h) => h.inferred) && <small>Garis putus-putus menandai perkiraan.</small>}
          {[false, true].map((test) => {
            const files = byFile(hits, test)
            return (
              files.length > 0 && (
                <section key={String(test)}>
                  <h3>
                    {test ? 'Test' : 'Kode dan dokumen'} <span>{files.length} file</span>
                  </h3>
                  {files.map(([file, items]) => (
                    <div key={file}>
                      <h4>{file === '-' ? 'Tanpa lokasi file' : file}</h4>
                      {items.map((hit) => (
                        <button key={hit.id} className="item" onClick={() => select(hit.id)}>
                          {hit.label} {hit.location && <span>{hit.location}</span>}
                          <small className={'step' + hit.depth}>
                            Langkah {hit.depth} · {hit.relation} → {hit.via}
                            {hit.inferred ? ' · perkiraan' : ''}
                          </small>
                        </button>
                      ))}
                    </div>
                  ))}
                </section>
              )
            )
          })}
        </>
      )}
    </div>
  )
}
