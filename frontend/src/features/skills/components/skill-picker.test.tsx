import { describe, expect, it } from 'vitest'
import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MAX_SKILLS, type Skill, type SkillChoice } from '../types'
import { SkillPicker } from './skill-picker'

const skills: Skill[] = [
  { id: 'ts', name: 'TypeScript', slug: 'typescript', category: 'LANGUAGE' },
  { id: 'react', name: 'React', slug: 'react', category: 'FRONTEND' },
  { id: 'rn', name: 'React Native', slug: 'react-native', category: 'MOBILE' },
  { id: 'figma', name: 'Figma', slug: 'figma', category: 'DESIGN' },
]

function Harness({ initial = [], list = skills }: { initial?: SkillChoice[]; list?: Skill[] }) {
  const [value, setValue] = useState<SkillChoice[]>(initial)
  return (
    <>
      <SkillPicker skills={list} value={value} onChange={setValue} />
      <output data-testid="value">{JSON.stringify(value)}</output>
    </>
  )
}

const current = () => JSON.parse(screen.getByTestId('value').textContent ?? '[]') as SkillChoice[]

describe('SkillPicker', () => {
  it('adds a skill at the default level, changes the level and removes it', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('button', { name: 'React' }))
    expect(current()).toEqual([{ skillId: 'react', level: 'INTERMEDIATE' }])
    expect(screen.getByRole('button', { name: 'React' })).toHaveAttribute('aria-pressed', 'true')

    const levels = screen.getByRole('group', { name: 'How well do you know React?' })
    await user.click(within(levels).getByRole('radio', { name: /Strong/ }))
    expect(current()).toEqual([{ skillId: 'react', level: 'ADVANCED' }])

    await user.click(screen.getByRole('button', { name: 'Remove React' }))
    expect(current()).toEqual([])
  })

  it('filters by search text and by category', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.type(screen.getByRole('searchbox', { name: 'Search skills' }), 'react')
    expect(screen.getByRole('button', { name: 'React' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'React Native' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Figma' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mobile' }))
    expect(screen.queryByRole('button', { name: 'React' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'React Native' })).toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox', { name: 'Search skills' }))
    await user.type(screen.getByRole('searchbox', { name: 'Search skills' }), 'cobol')
    expect(screen.getByText(/No skill matches “cobol”/)).toBeInTheDocument()
  })

  it(`stops at ${MAX_SKILLS} skills`, () => {
    const many: Skill[] = Array.from({ length: MAX_SKILLS + 1 }, (_, i) => ({
      id: `s${i}`,
      name: `Skill ${i}`,
      slug: `skill-${i}`,
      category: 'OTHER',
    }))
    const chosen = many.slice(0, MAX_SKILLS).map((skill) => ({ skillId: skill.id, level: 'BEGINNER' as const }))
    render(<Harness list={many} initial={chosen} />)

    expect(screen.getByRole('button', { name: `Skill ${MAX_SKILLS}` })).toBeDisabled()
    expect(screen.getByText(`${MAX_SKILLS}/${MAX_SKILLS}`)).toBeInTheDocument()
  })
})
