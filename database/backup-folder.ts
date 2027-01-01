import { lstat, realpath } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, sep } from 'node:path'
import { BackupError } from './backup.ts'

export async function checkBackupFolder(folder: string, root: string) {
  const target = await realpath(folder)
  const path = relative(await realpath(root), target)
  if (!isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep))
    throw new BackupError('Folder backup harus di luar repo Rakitin.')

  // Worktree bisa punya file .git. Periksa juga target junction.
  for (const start of new Set([folder, target])) {
    for (let dir = start; ; dir = dirname(dir)) {
      const marker = await lstat(join(dir, '.git')).catch(error => {
        if (error.code !== 'ENOENT') throw error
      })
      if (marker) throw new BackupError('Folder backup harus di luar semua repo Git.')
      if (dir === dirname(dir)) break
    }
  }
  return target
}
