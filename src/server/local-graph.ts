import { execFile } from 'node:child_process'
import { readFile, realpath } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import { promisify } from 'node:util'

type Status = 'connected' | 'available' | 'unavailable'
const run = promisify(execFile)
const busy = new Set<string>()

function enabled() {
  return process.env.NODE_ENV === 'development' && !process.env.VERCEL
}

export function isLocalGraphHost(host: string | null) {
  return enabled() && !!host && /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/i.test(host)
}

// The CLI reads its own settings from Rakitin's .env. Don't forward the
// dashboard environment or Git overrides into a different checkout.
function childEnv() {
  return { NODE_ENV: process.env.NODE_ENV, ...Object.fromEntries(Object.entries(process.env).filter(([name]) =>
    /^(path|pathext|systemroot|windir|comspec|userprofile|home|localappdata|appdata|temp|tmp|tmpdir|lang|lc_all)$/i.test(name))) }
}

async function target(fullName: string) {
  if (!enabled() || !/^[\w-]+\/[\w.-]+$/.test(fullName)) return
  const base = process.cwd()
  const config = JSON.parse(await readFile(join(base, '.rakitin-projects.json'), 'utf8'))
  const entries = Object.entries(config).filter(([name]) => name.toLowerCase() === fullName.toLowerCase())
  const path = entries[0]?.[1]
  if (entries.length !== 1 || typeof path !== 'string' || !isAbsolute(path)) return
  const cwd = await realpath(path)
  const git = async (...args: string[]) => (await run('git', ['-C', cwd, ...args], {
    env: childEnv(), windowsHide: true, timeout: 5000,
  })).stdout.trim()
  if (await realpath(await git('rev-parse', '--show-toplevel')) !== cwd) return
  const remote = await git('remote', 'get-url', 'origin')
  const match = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([\w-]+\/[\w.-]+?)(?:\.git)?\/?$/i.exec(remote)
  if (match?.[1].toLowerCase() !== fullName.toLowerCase()) return
  const dir = await git('rev-parse', '--path-format=absolute', '--git-path', 'hooks')
  const script = join(base, 'graph-sync', 'rakitin.py')
  const python = join(base, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
  const hooks = await Promise.all(['post-commit', 'post-merge', 'post-rewrite'].map(async hook => {
    const text = await readFile(join(dir, hook), 'utf8').catch(() => '')
    return text.startsWith('#!/bin/sh\n# Rakitin graph-sync v1\n') &&
      text.includes(script.replaceAll('\\', '/'))
  }))
  return { cwd, python, script, connected: hooks.every(Boolean) }
}

export async function localGraphStatus(fullName: string): Promise<Status> {
  const project = await target(fullName).catch(() => null)
  return project ? project.connected ? 'connected' : 'available' : 'unavailable'
}

export async function runLocalGraph(fullName: string, action: 'connect' | 'sync') {
  const key = fullName.toLowerCase()
  if (busy.has(key)) return { status: 409, message: 'Sinkronisasi project ini masih berjalan.' }
  busy.add(key)
  try {
    const project = await target(fullName).catch(() => null)
    if (!project) return { status: 409, message: 'Periksa folder lokal dan origin Git project ini.' }
    if (action === 'sync' && !project.connected)
      return { status: 409, message: 'Hubungkan Graphify dulu.' }
    await run(project.python, [project.script, action], {
      cwd: project.cwd, env: childEnv(), windowsHide: true, timeout: 20 * 60_000,
    })
    return { status: 200, message: action === 'connect' ? 'Graphify terhubung.' : 'Graph diperbarui.' }
  } catch {
    return { status: 502, message: 'Sinkronisasi gagal. Cek server Rakitin, Graphify dan hook Git di laptop.' }
  } finally {
    busy.delete(key)
  }
}
