import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import Readme from '../../src/features/project/Readme'

test('README hanya merender Markdown aman dan menautkan file relatif ke commit', () => {
  const base = 'https://github.com/demo/project/blob/abc/docs/README.md'
  const text = [
    '# Judul', '[file](../file.md)', '[link](javascript:alert%281%29)',
    '<script>alert(1)</script>', '![gambar](https://example.org/p.png)',
    '| Nama |\n| --- |\n| **isi** |',
  ].join('\n\n')
  const html = renderToStaticMarkup(<Readme base={base} text={text}/>)
  expect(html).toContain('<h3>Judul</h3>')
  expect(html).toContain('href="https://github.com/demo/project/blob/abc/file.md"')
  expect(html).toContain('<td><strong>isi</strong></td>')
  expect(html).not.toMatch(/javascript:|<script|<img/)
})
