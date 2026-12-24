// Simulated roles for the prototype. These are not accounts and there is no server; they gate what each workspace may change.
export type Role = 'family' | 'clinician';
export type Persona = string;
/** Family personas come from the household's own members. The care team members are fictional. */
export const PERSONAS: Record<Role, Persona[]> = { family: ['Family'], clinician: ['Nurse Bea', 'Therapist Miguel'] };

export type Action =
  | 'move-furniture' | 'propose-structural' | 'change-assumptions' | 'assign-caregiver' | 'respond-instruction'
  | 'flag-item' | 'ask-question' | 'add-note' | 'mark-reviewed' | 'request-clarification' | 'run-routes' | 'view-summary' | 'reset-demo';

const MATRIX: Record<Role, readonly Action[]> = {
  family: ['move-furniture', 'propose-structural', 'change-assumptions', 'assign-caregiver', 'respond-instruction', 'flag-item', 'ask-question', 'run-routes', 'view-summary', 'reset-demo'],
  clinician: ['change-assumptions', 'add-note', 'mark-reviewed', 'request-clarification', 'run-routes', 'view-summary', 'reset-demo'],
};
export const can = (role: Role, action: Action): boolean => MATRIX[role].includes(action);
export const whyNot = (role: Role, action: Action): string | null =>
  can(role, action) ? null : role === 'clinician'
    ? 'The care team reviews and comments. The family makes changes to the home and the care plan.'
    : 'Review notes and sign-off belong to the care team. Switch roles to see that workspace.';
