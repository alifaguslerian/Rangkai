import { expect, test } from 'vitest'
import { detectStack } from '../../src/features/project/stack.ts'

test('stack monorepo menyertakan file asal, rentang versi, dan satu entri tiap alat', () => {
  const stack = detectStack({
    'web/package.json': JSON.stringify({
      dependencies: { next: '^16.0.0', pg: '^8.0', react: 'git+https://example.org/react' },
      devDependencies: { typescript: '~5.7' },
      scripts: { vite: 'vite' },
    }),
    'web/tsconfig.json': '{}',
  }, ['TypeScript', 'Python'])
  expect(stack).toEqual([
    { name: 'Next.js', category: 'Frontend', version: '^16.0.0', file: 'web/package.json' },
    { name: 'PostgreSQL', category: 'Database', version: null, file: 'web/package.json' },
    { name: 'React', category: 'Frontend', version: null, file: 'web/package.json' },
    { name: 'TypeScript', category: 'Alat', version: '~5.7', file: 'web/package.json' },
  ])
})

test('Python mengenali daftar PEP 621, Poetry dan requirements tanpa mengutip komentar', () => {
  const stack = detectStack({
    'pyproject.toml': `[project]
description = "flask"
dependencies = [
 "FastAPI[standard]>=0.115",
 # "starlette"
]
[tool.poetry.group.dev.dependencies]
pytest = "^8.2"`,
    'requirements-prod.txt': '# flask\nDjango==5.0; python_version >= "3.10"',
  }, ['Python'])
  expect(stack.map(item => [item.name, item.version])).toEqual([
    ['Python', null], ['FastAPI', '>=0.115'], ['pytest', '^8.2'], ['Django', '==5.0'],
  ])
})

test.each([
  ['composer.json', '{"require":{"laravel/framework":"^12.0","react":"*"}}', ['Laravel']],
  ['pubspec.yaml', 'dependencies:\n  flutter:\n    sdk: flutter', ['Flutter']],
  ['Cargo.toml', '[dependencies]\naxum = "0.7"', ['Axum']],
  ['go.mod', 'require (\n github.com/gin-gonic/gin v1.10.0\n)\nexclude (\n gorm.io/gorm v1.2\n)', ['Gin']],
  ['Gemfile', 'gem "rails"', ['Rails']],
  ['pom.xml', '<!-- <groupId>org.springframework.boot</groupId> -->', ['Maven']],
  ['build.gradle.kts', 'implementation("org.springframework.boot:spring-boot-starter-web")', ['Gradle', 'Spring Boot']],
  ['Web.csproj', '<Project Sdk="Microsoft.NET.Sdk.Web"/>', ['ASP.NET Core']],
] as const)('bukti stack dari %s', (file, contents, expected) => {
  expect(detectStack({ [file]: contents }, []).map(item => item.name)).toEqual(expected)
})

test('bahasa GitHub saja, README dan JSON rusak tidak jadi bukti', () => {
  expect(detectStack({ 'README.md': 'Django', 'package.json': '{' }, ['Python', 'JavaScript'])).toEqual([])
})
