/** Lifecycle stage the owner reports for their idea. */
export type IdeaStage = 'IDEA' | 'PROTOTYPE' | 'BUILDING'

export const ideaStageLabel: Record<IdeaStage, string> = {
  IDEA: 'Idea',
  PROTOTYPE: 'Prototype',
  BUILDING: 'Building',
}

/** A role the owner needs filled, with the skills it requires. */
export interface RoleNeed {
  id: string
  title: string
  skills: string[]
  slots: number
  filled: number
}

/** What the owner expects from every member, shown up front to prevent ghosting. */
export interface Commitment {
  hoursPerWeek: number
  durationWeeks: number
  /** Preferred timezone window, e.g. "UTC+5 – UTC+9". */
  timezoneRange: string
}

/** Public summary of an idea: everything anyone can see. Full details are members-only. */
export interface IdeaSummary {
  id: string
  title: string
  summary: string
  stage: IdeaStage
  owner: {
    displayName: string
    username: string
    strengths: string[]
  }
  roles: RoleNeed[]
  commitment: Commitment
  createdAt: string
}
