export type FamilyRole = 'parent' | 'family-member'

interface RoleSelectorProps {
  role: FamilyRole
  onChange: (role: FamilyRole) => void
  disabled: boolean
}

const roles: Array<{ value: FamilyRole; label: string }> = [
  { value: 'parent', label: 'Parent' },
  { value: 'family-member', label: 'Family member' },
]

export function RoleSelector({ role, onChange, disabled }: RoleSelectorProps) {
  return (
    <fieldset className="role-selector" disabled={disabled}>
      <legend>I'm signing up as</legend>
      <div className="role-options">
        {roles.map((option) => (
          <label
            className={`role-choice${role === option.value ? ' selected' : ''}`}
            key={option.value}
          >
            <input
              type="radio"
              name="familyRole"
              value={option.value}
              checked={role === option.value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
