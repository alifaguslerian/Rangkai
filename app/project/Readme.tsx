import { Fragment, type ReactNode } from 'react'
import { marked, type Token } from 'marked'

// Render only supported tokens as React elements. Never insert raw HTML.
function linkTo(href: string, base: string) {
  try {
    const url = new URL(href, base)
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href
  } catch {}
  return undefined
}

export default function Readme({ text, base }: { text: string, base: string }) {
  function nodes(tokens: Token[], depth = 0): ReactNode {
    if (depth > 24) return null
    return tokens.map((t,i) => <Fragment key={i}>{render(t,depth)}</Fragment>)
  }
  function render(t: Token, depth: number): ReactNode {
    const child = (list: Token[]) => nodes(list,depth + 1)
    const content = () => ('tokens' in t && t.tokens) ? child(t.tokens) : 'text' in t ? t.text : null
    switch (t.type) {
      case 'heading': {
        const Title = t.depth === 1 ? 'h3' : t.depth === 2 ? 'h4' : 'h5'
        return <Title>{content()}</Title>
      }
      case 'paragraph': return <p>{content()}</p>
      case 'code': return <pre><code>{t.text}</code></pre>
      case 'codespan': return <code>{t.text}</code>
      case 'blockquote': return <blockquote>{content()}</blockquote>
      case 'em': return <em>{content()}</em>
      case 'strong': return <strong>{content()}</strong>
      case 'del': return <del>{content()}</del>
      case 'text': case 'escape': return content()
      case 'br': return <br/>
      case 'hr': return <hr/>
      case 'list': {
        const List = t.ordered ? 'ol' : 'ul'
        return <List>{t.items.map((item: {tokens:Token[]},i:number) => <li key={i}>{child(item.tokens)}</li>)}</List>
      }
      case 'link': case 'image': {
        const label = t.type === 'image' ? (t.text || 'Gambar') : content()
        const href = linkTo(t.href,base)
        return href ? <a href={href} rel="noreferrer">{label}</a> : label
      }
      case 'table': {
        const cells = (row: {tokens:Token[]}[], Cell: 'th'|'td') =>
          row.map((c,i) => <Cell key={i}>{child(c.tokens)}</Cell>)
        return <div style={{overflowX:'auto'}}><table><thead><tr>{cells(t.header,'th')}</tr></thead>
          <tbody>{t.rows.map((r: {tokens:Token[]}[], i:number) => <tr key={i}>{cells(r,'td')}</tr>)}</tbody></table></div>
      }
      default: return null
    }
  }
  return nodes(marked.lexer(text))
}
