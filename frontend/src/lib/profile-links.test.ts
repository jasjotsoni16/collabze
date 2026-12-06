import { describe, expect, it } from 'vitest'
import { displayUrl, normalizeGithubUrl, normalizeWebUrl } from './profile-links'

describe('normalizeGithubUrl', () => {
  it.each([
    ['riya-s', 'https://github.com/riya-s'],
    ['@riya-s', 'https://github.com/riya-s'],
    ['github.com/riya-s', 'https://github.com/riya-s'],
    ['https://www.github.com/riya-s/', 'https://github.com/riya-s'],
    ['  http://github.com/Riya  ', 'https://github.com/Riya'],
    ['', ''],
  ])('turns %j into %j', (input, expected) => {
    expect(normalizeGithubUrl(input)).toBe(expected)
  })

  it.each(['https://gitlab.com/riya', 'github.com/riya/repo', '-riya', 'riya--s', 'a'.repeat(40), 'ri ya'])(
    'rejects %j',
    (input) => {
      expect(normalizeGithubUrl(input)).toBeNull()
    },
  )
})

describe('normalizeWebUrl', () => {
  it.each([
    ['riya.dev', 'https://riya.dev'],
    ['http://riya.dev/work', 'http://riya.dev/work'],
    ['https://riya.dev', 'https://riya.dev'],
    ['', ''],
  ])('turns %j into %j', (input, expected) => {
    expect(normalizeWebUrl(input)).toBe(expected)
  })

  it.each(['javascript:alert(1)', 'localhost', 'ftp://riya.dev', 'riya dev', 'https://user:pw@riya.dev', 'mailto:a@b.co'])(
    'rejects %j',
    (input) => {
      expect(normalizeWebUrl(input)).toBeNull()
    },
  )
})

describe('displayUrl', () => {
  it('drops the scheme, www and a trailing slash', () => {
    expect(displayUrl('https://www.riya.dev/')).toBe('riya.dev')
  })
})
