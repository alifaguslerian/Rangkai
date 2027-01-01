export type StackItem = {
  name: string
  version: string | null
  category: 'Frontend' | 'Backend' | 'Database' | 'Alat'
  file: string
}

// Nama paket hanya berlaku di ekosistemnya. Abaikan paket yang belum bisa
// diklasifikasikan, termasuk nama mirip dari registry lain.
type Catalog = Partial<Record<StackItem['category'], Record<string, string>>>
// Versi driver bukan versi layanan yang terpasang.
const services = new Set(['PostgreSQL', 'MySQL', 'MongoDB', 'SQLite', 'Redis', 'Neon', 'Firestore', 'Firebase', 'Supabase'])
const js: Catalog = {
  Frontend: {
    next: 'Next.js', react: 'React', vue: 'Vue', nuxt: 'Nuxt', svelte: 'Svelte',
    '@sveltejs/kit': 'SvelteKit', '@angular/core': 'Angular', astro: 'Astro',
    tailwindcss: 'Tailwind CSS', bootstrap: 'Bootstrap', 'react-native': 'React Native',
    expo: 'Expo', motion: 'Motion', gsap: 'GSAP', sigma: 'Sigma.js', three: 'Three.js',
  },
  Backend: {
    express: 'Express', fastify: 'Fastify', '@nestjs/core': 'NestJS', hono: 'Hono',
    'socket.io': 'Socket.IO', koa: 'Koa', firebase: 'Firebase', '@supabase/supabase-js': 'Supabase',
  },
  Database: {
    pg: 'PostgreSQL', postgres: 'PostgreSQL', mysql2: 'MySQL', mysql: 'MySQL',
    mongodb: 'MongoDB', mongoose: 'Mongoose', redis: 'Redis', ioredis: 'Redis',
    sqlite3: 'SQLite', 'better-sqlite3': 'SQLite', '@prisma/client': 'Prisma',
    'drizzle-orm': 'Drizzle ORM', '@neondatabase/serverless': 'Neon',
  },
  Alat: {
    typescript: 'TypeScript', vite: 'Vite', eslint: 'ESLint', vitest: 'Vitest',
    jest: 'Jest', '@playwright/test': 'Playwright', webpack: 'Webpack', prettier: 'Prettier',
  },
}
const py: Catalog = {
  Backend: { fastapi: 'FastAPI', flask: 'Flask', django: 'Django', uvicorn: 'Uvicorn', starlette: 'Starlette' },
  Database: { sqlalchemy: 'SQLAlchemy', psycopg: 'PostgreSQL', psycopg2: 'PostgreSQL',
    'psycopg2-binary': 'PostgreSQL', asyncpg: 'PostgreSQL', pymongo: 'MongoDB', redis: 'Redis' },
  Alat: { pytest: 'pytest', ruff: 'Ruff', pandas: 'pandas', numpy: 'NumPy', torch: 'PyTorch' },
}

function json(text: string) {
  try { return JSON.parse(text) } catch { return null }
}

export function detectStack(manifests: Record<string, string>, languages: string[]): StackItem[] {
  const items = new Map<string, StackItem>()
  // Utamakan sumber dari root, lalu manifest terdekat dengan root.
  const paths = Object.keys(manifests).sort((a,b) =>
    a.split('/').length - b.split('/').length || a.localeCompare(b))
  for (const file of paths) {
    const base = file.split('/').at(-1)!
    const text = manifests[file]
    function add(category: StackItem['category'], name: string, spec?: unknown) {
      // Jangan pernah tampilkan URL paket, path lokal, atau kredensial registry.
      const version = typeof spec === 'string' && /^[v~^=<>!\d.*|, +x-]{1,48}$/i.test(spec)
        && /\d/.test(spec) ? spec.trim() : null
      const existing = items.get(name)
      if (!existing || (!existing.version && version)) items.set(name, { name, version, category, file })
    }
    function language(name: string) {
      if (languages.includes(name)) add('Alat', name)
    }
    function dependency(catalog: Catalog, key: string, spec?: unknown) {
      for (const category of Object.keys(catalog) as StackItem['category'][]) {
        const name = catalog[category]?.[key]
        if (typeof name === 'string') add(category, name, services.has(name) ? null : spec)
      }
    }

    if (base === 'package.json' || base === 'composer.json') {
      const config = json(text)
      if (!config) continue
      const npm = base === 'package.json'
      const catalog: Catalog = npm ? js : { Backend: {
        'laravel/framework': 'Laravel', 'symfony/framework-bundle': 'Symfony', 'slim/slim': 'Slim',
      }, Database: { 'doctrine/orm': 'Doctrine ORM' }, Alat: { 'phpunit/phpunit': 'PHPUnit', php: 'PHP' } }
      language(npm ? 'JavaScript' : 'PHP')
      if (npm && config.engines?.node) add('Alat', 'Node.js', config.engines.node)
      for (const field of npm ? ['dependencies', 'devDependencies'] : ['require', 'require-dev']) {
        for (const [key, spec] of Object.entries(config[field] ?? {})) {
          if (typeof spec === 'string') dependency(catalog, key, spec)
        }
      }
    } else if (base === 'tsconfig.json') {
      language('TypeScript')
    } else if (/^requirements.*\.txt$/.test(base) || base === 'pyproject.toml') {
      language('Python')
      function requirement(line: string) {
        const match = /^\s*([\w.-]+)(?:\[[^\]]*\])?\s*([^;#]*)/.exec(line)
        if (match) dependency(py, match[1].toLowerCase().replace(/[_.]+/g, '-'), match[2])
      }
      if (base !== 'pyproject.toml') text.split(/\r?\n/).forEach(requirement)
      else {
        let section = '', inList = false
        for (const raw of text.split(/\r?\n/)) {
          const line = raw.split('#')[0].trim()
          if (!inList && line.startsWith('[')) { section = line; continue }
          if (/^\[tool\.poetry(?:\.group\.[\w-]+)?\.dependencies\]$/.test(section)) {
            const pair = /^["']?([\w.-]+)["']?\s*=\s*["']([^"']+)/.exec(line)
            if (pair) dependency(py, pair[1].toLowerCase(), pair[2])
          }
          if (!inList && ((section === '[project]' && /^dependencies\s*=\s*\[/.test(line)) ||
            (['[project.optional-dependencies]', '[dependency-groups]'].includes(section) && line.includes('['))))
            inList = true
          if (inList) {
            for (const match of line.matchAll(/["']([^"']+)["']/g)) requirement(match[1])
            if (line.endsWith(']')) inList = false
          }
        }
      }
    } else if (base === 'pubspec.yaml' || base === 'Cargo.toml') {
      const dart = base === 'pubspec.yaml'
      language(dart ? 'Dart' : 'Rust')
      const catalog: Catalog = dart ? { Frontend: { flutter: 'Flutter', flutter_riverpod: 'Riverpod' },
        Database: { sqflite: 'SQLite', cloud_firestore: 'Firestore' } } :
        { Backend: { axum: 'Axum', 'actix-web': 'Actix Web', rocket: 'Rocket' },
          Database: { sqlx: 'SQLx', diesel: 'Diesel', rusqlite: 'SQLite' }, Alat: { tokio: 'Tokio' } }
      let section = false
      for (const line of text.split(/\r?\n/)) {
        if (dart && /^\S/.test(line) && !line.startsWith('#')) section = /^(dev_)?dependencies:/.test(line)
        if (!dart && line.startsWith('[')) section = /^\[(?:workspace\.|dev-)?dependencies\]/.test(line)
        if (!section) continue
        const pair = (dart ? /^\s+([\w-]+):\s*["']?([^#'"]*)/ :
          /^([\w-]+)\s*=\s*(?:\{\s*version\s*=\s*)?["']([^"']+)/).exec(line)
        if (pair) dependency(catalog, pair[1], pair[2])
      }
    } else if (base === 'go.mod') {
      language('Go')
      let block = false
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.split('//')[0].trim()
        if (/^require\s*\($/.test(line)) { block = true; continue }
        if (line === ')') { block = false; continue }
        if (!block && !/^require\s+/.test(line)) continue
        const [,key,version] = /^(?:require\s+)?([\w./-]+)\s+(v[\w.-]+)/.exec(line) ?? []
        if (!key) continue
        dependency({ Backend: { 'github.com/gin-gonic/gin': 'Gin', 'github.com/gofiber/fiber/v2': 'Fiber' },
          Database: { 'gorm.io/gorm': 'GORM', 'github.com/jackc/pgx/v5': 'PostgreSQL' } }, key, version)
      }
    } else if (base === 'Gemfile') {
      language('Ruby')
      for (const [,key] of text.matchAll(/^\s*gem\s+["']([\w-]+)["']/gm))
        dependency({ Backend: { rails: 'Rails', sinatra: 'Sinatra' }, Database: { pg: 'PostgreSQL', sqlite3: 'SQLite' } }, key)
    } else if (/^(pom\.xml|build\.gradle(?:\.kts)?)$/.test(base)) {
      language('Java')
      language('Kotlin')
      add('Alat', base === 'pom.xml' ? 'Maven' : 'Gradle')
      if (/(?:<groupId>\s*|["'])org\.springframework\.boot(?:\s*<|:|["'])/.test(text.replace(/<!--[\s\S]*?-->|^\s*\/\/.*$/gm, '')))
        add('Backend', 'Spring Boot')
    } else if (/\.[cf]sproj$/.test(base)) {
      language(base.endsWith('.csproj') ? 'C#' : 'F#')
      const xml = text.replace(/<!--[\s\S]*?-->/g, '')
      if (/<Project\s+Sdk="Microsoft\.NET\.Sdk\.Web"/.test(xml)) add('Backend', 'ASP.NET Core')
      if (/<PackageReference\s+Include="Microsoft\.EntityFrameworkCore[."]/.test(xml)) add('Database', 'Entity Framework Core')
    }
  }
  return [...items.values()]
}
