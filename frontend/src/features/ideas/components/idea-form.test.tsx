import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/api/problem'
import { skills } from '@/test/fixtures'
import { newIdeaValues, type IdeaValues } from '../schemas'
import { IdeaForm } from './idea-form'

function renderForm(onSubmit: (values: IdeaValues) => Promise<unknown>, defaults = newIdeaValues(['sk-react'], 5)) {
  render(
    <IdeaForm
      skills={skills}
      defaultValues={defaults}
      submitLabel="Post idea"
      onSubmit={onSubmit}
      onCancel={() => {}}
      describeError={(error) => (error.code === 'too_many_ideas' ? 'Close one first.' : null)}
    />,
  )
}

describe('IdeaForm', () => {
  it('builds the request from the form, including skills picked in the searchable list', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    renderForm(onSubmit)

    await user.type(screen.getByLabelText('Title', { selector: '#title' }), 'Study planner')
    await user.type(screen.getByLabelText('Pitch'), 'Turns a syllabus into weekly study sessions.')
    await user.click(screen.getByLabelText(/Prototype/))
    await user.type(screen.getByLabelText('Your role'), 'Frontend developer')
    await user.type(screen.getByLabelText('Title', { selector: '#roles\\.0\\.title' }), 'Backend developer')

    const roleSkills = screen.getByRole('group', { name: 'Skills for role 1' })
    await user.click(within(roleSkills).getByRole('button', { name: /^Add skill/ }))
    await user.type(await screen.findByRole('combobox', { name: 'Search skills' }), 'spring')
    await user.click(screen.getByRole('option', { name: /Spring Boot/ }))
    await user.keyboard('{Escape}')

    await user.click(screen.getByLabelText('Anyone, from any time zone'))
    await user.selectOptions(screen.getByLabelText('From'), '3')
    await user.selectOptions(screen.getByLabelText('To'), '7')
    await user.click(screen.getByRole('button', { name: 'Post idea' }))

    expect(onSubmit).toHaveBeenCalledOnce()
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      title: 'Study planner',
      stage: 'PROTOTYPE',
      ownerSkillIds: ['sk-react'],
      roles: [{ id: null, title: 'Backend developer', slots: 1, skillIds: ['sk-spring'] }],
      anyTimezone: false,
      timezoneFrom: 3,
      timezoneTo: 7,
    })
  })

  it('checks the form before sending', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    renderForm(onSubmit, newIdeaValues([], 0))

    await user.click(screen.getByRole('button', { name: 'Post idea' }))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('Pick at least one skill you bring.')).toBeInTheDocument()
    expect(screen.getByText('Pick at least one skill for this role.')).toBeInTheDocument()
    expect(screen.getByLabelText('Title', { selector: '#title' })).toHaveAttribute('aria-invalid', 'true')
  })

  it('puts server errors next to their fields, and other failures in a banner', async () => {
    const user = userEvent.setup()
    const defaults: IdeaValues = {
      ...newIdeaValues(['sk-react'], 0),
      title: 'Study planner',
      summary: 'Turns a syllabus into weekly study sessions.',
      ownerRole: 'Frontend developer',
      roles: [{ id: null, title: 'Backend developer', description: '', slots: 1, filled: 0, skillIds: ['sk-spring'] }],
    }
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiError({
          title: 'Invalid request',
          status: 400,
          errors: [{ field: 'roles[0].skillIds', message: 'Pick skills from the list.' }],
        }),
      )
      .mockRejectedValueOnce(new ApiError({ title: 'Too many', status: 409, code: 'too_many_ideas' }))
    renderForm(onSubmit, defaults)

    await user.click(screen.getByRole('button', { name: 'Post idea' }))
    expect(await screen.findByText('Pick skills from the list.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Post idea' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Close one first.')
  })

  it('keeps at least one role and at most six', async () => {
    const user = userEvent.setup()
    renderForm(vi.fn())

    expect(screen.getByRole('button', { name: 'Remove role 1' })).toBeDisabled()
    for (let i = 0; i < 5; i++) await user.click(screen.getByRole('button', { name: 'Add a role' }))
    expect(screen.getByRole('button', { name: '6 roles at most' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remove role 6' })).toBeEnabled()
  })
})
