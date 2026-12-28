import { randomBytes, scryptSync } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY)
    throw new Error('Gunakan terminal interaktif.')
  // Jangan tampilkan input atau memasukkan kata sandi ke argumen shell.
  const output = new Writable({ write(_data, _enc, done) { done() } })
  const prompt = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 })
  prompt.on('SIGINT', () => process.exit(1))
  let password: string
  try {
    process.stdout.write('Kata sandi baru (12–256 karakter, input tersembunyi) ')
    password = await prompt.question('')
    process.stdout.write('\nUlangi kata sandi ')
    if (password !== await prompt.question('') || password.trim().length < 12 || password.length > 256) {
      console.error('\nInput tidak cocok atau panjang kata sandi tidak valid.')
      process.exitCode = 1
      return
    }
  } finally {
    prompt.close()
  }
  const salt = randomBytes(16)
  const key = scryptSync(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
  const line = 'OWNER_PASSWORD_HASH=scrypt-v1:' + salt.toString('hex') + ':' + key.toString('hex')
  const path = new URL('../.env', import.meta.url)
  const previous = await readFile(path, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return ''
    throw error
  })
  const pattern = /^[ \t]*(?:export[ \t]+)?OWNER_PASSWORD_HASH[ \t]*=.*$/gm
  const updated = previous.match(pattern) ? previous.replace(pattern, line) : previous + '\n' + line + '\n'
  await writeFile(path, updated, { mode: 0o600 })
  console.log('\nHash disimpan di .env lokal. Mulai ulang server untuk mengaktifkannya.')
}

main().catch(() => {
  console.error('Gagal mengatur kata sandi. Periksa terminal dan akses ke .env.')
  process.exitCode = 1
})
