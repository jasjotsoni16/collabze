import { describe, expect, it } from 'vitest'
import { notification } from '@/test/fixtures'
import { describeNotification, notificationSentence } from './describe'

describe('describeNotification', () => {
  it('words each type and links to the right place', () => {
    expect(notificationSentence(notification())).toBe('Arjun Rao applied to be Backend developer on Lecture Lens')
    expect(describeNotification(notification()).href).toBe('/ideas/idea-1')

    const accepted = notification({ type: 'APPLICATION_ACCEPTED', payload: { ideaId: 'idea-1', ideaTitle: 'Lecture Lens', roleTitle: 'Designer', teamId: 'team-1' } })
    expect(notificationSentence(accepted)).toBe('Arjun Rao accepted you as Designer on Lecture Lens')
    expect(describeNotification(accepted).href).toBe('/app/teams/team-1')

    const joined = notification({ type: 'MEMBER_JOINED', payload: { teamId: 'team-1', teamName: 'Lecture Lens', roleTitle: 'Designer' } })
    expect(notificationSentence(joined)).toBe('Arjun Rao joined Lecture Lens as Designer')

    const removed = notification({ type: 'REMOVED_FROM_TEAM', payload: { ideaId: 'idea-1', teamId: 'team-1', teamName: 'Lecture Lens' } })
    // A removed member can no longer open the team, so the link goes to the public idea page.
    expect(describeNotification(removed).href).toBe('/ideas/idea-1')

    const assigned = notification({
      type: 'TASK_ASSIGNED',
      payload: { teamId: 'team-1', teamName: 'Lecture Lens', taskId: 'task-1', number: '12', title: 'Set up CI' },
    })
    expect(notificationSentence(assigned)).toBe('Arjun Rao assigned you #12 Set up CI in Lecture Lens')
    expect(describeNotification(assigned).href).toBe('/app/teams/team-1/tasks')
  })

  it('copes with a deleted account and missing titles', () => {
    expect(notificationSentence(notification({ type: 'IDEA_CLOSED', actor: null, payload: {} }))).toBe(
      'Someone closed an idea',
    )
  })
})
