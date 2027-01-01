import { EventEmitter } from 'node:events'
import pg from 'pg'
import { expect, test, vi } from 'vitest'
import { collect } from '../../src/server/collector/collect.ts'
import { runCollection } from '../../src/server/collector/schedule.ts'

vi.mock('../../src/server/collector/collect.ts', () => ({ collect: vi.fn() }))

test('koneksi pengunci putus menghentikan penulis dan menggagalkan penarikan', async () => {
  const client = () => Object.assign(new EventEmitter(), {
    connect: vi.fn(async () => {}),
    query: vi.fn(async () => ({ rows: [{ acquired: true }] })),
    end: vi.fn(async () => {}),
  })
  const guard = client()
  const writer = client()
  try {
    vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test')
    vi.stubEnv('GITHUB_TOKEN', 'test')
    vi.spyOn(pg, 'Client')
      .mockImplementationOnce(function () { return guard as unknown as pg.Client })
      .mockImplementationOnce(function () { return writer as unknown as pg.Client })
    vi.mocked(collect).mockImplementationOnce(async () => {
      guard.emit('error', new Error('disconnected'))
      expect(writer.end).toHaveBeenCalledOnce()
      return { repos: 1, failed: 0 }
    })
    await expect(runCollection('cron')).rejects.toThrow('pengunci')
    expect(writer.end).toHaveBeenCalledOnce()
  } finally {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  }
})
