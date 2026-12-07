import { useTranslation } from 'react-i18next'
import { FieldError, Label, Select } from '@/components/ui/form'
import { roles, type ScopeDirectory, scopeTypes, type ScopeType } from './model'

export interface RoleScopeValue {
  role: string
  scopeType: ScopeType
  siteId: string
  spaceId: string
}

export const emptyRoleScope: RoleScopeValue = { role: '', scopeType: 'organization', siteId: '', spaceId: '' }

/** Si el rol y el alcance están completos: la propiedad para propiedad y espacio, y el espacio para espacio. */
export function roleScopeComplete(value: RoleScopeValue) {
  return !!value.role && (value.scopeType === 'organization' || !!value.siteId) && (value.scopeType !== 'space' || !!value.spaceId)
}

/** Cuerpo de la API para el rol y el alcance. */
export function roleScopeBody(value: RoleScopeValue) {
  return {
    role: value.role,
    scopeType: value.scopeType,
    siteId: value.scopeType === 'site' ? value.siteId : null,
    spaceId: value.scopeType === 'space' ? value.spaceId : null,
  }
}

/**
 * Rol y alcance, compartidos por invitar y asignar (design de add-members-screen, decisión 5): rol; alcance; propiedad;
 * y, para un espacio, los de esa propiedad por su camino.
 */
export function RoleScopeFields({
  idPrefix,
  value,
  onChange,
  directory,
  checked,
  serverError,
}: {
  idPrefix: string
  value: RoleScopeValue
  onChange: (value: RoleScopeValue) => void
  directory: ScopeDirectory
  checked: boolean
  serverError: (field: string) => string | undefined
}) {
  const { t } = useTranslation()
  const required = (missing: boolean) => (checked && missing ? t('members.required') : undefined)
  const tree = value.siteId ? directory.trees.get(value.siteId) : undefined
  const spaces = tree ? tree.ordered() : []

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-role`}>{t('members.role')}</Label>
        <Select id={`${idPrefix}-role`} value={value.role} onChange={(e) => onChange({ ...value, role: e.target.value })}>
          <option value="" disabled>
            {t('members.chooseRole')}
          </option>
          {roles.map((role) => (
            <option key={role} value={role}>
              {t(`members.roles.${role}`)}
            </option>
          ))}
        </Select>
        <FieldError id={`${idPrefix}-role-error`} message={required(!value.role) ?? serverError('role')} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-scope`}>{t('members.scopeType')}</Label>
        <Select
          id={`${idPrefix}-scope`}
          value={value.scopeType}
          onChange={(e) => onChange({ ...value, scopeType: e.target.value as ScopeType, spaceId: '' })}
        >
          {scopeTypes.map((type) => (
            <option key={type} value={type}>
              {t(`members.scopeTypes.${type}`)}
            </option>
          ))}
        </Select>
        <FieldError id={`${idPrefix}-scope-error`} message={serverError('scopeType')} />
      </div>
      {value.scopeType !== 'organization' && (
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-site`}>{t('members.site')}</Label>
          <Select id={`${idPrefix}-site`} value={value.siteId} onChange={(e) => onChange({ ...value, siteId: e.target.value, spaceId: '' })}>
            <option value="" disabled>
              {t('members.chooseSite')}
            </option>
            {directory.sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </Select>
          <FieldError id={`${idPrefix}-site-error`} message={required(!value.siteId) ?? serverError('siteId')} />
        </div>
      )}
      {value.scopeType === 'space' && (
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-space`}>{t('members.space')}</Label>
          <Select
            id={`${idPrefix}-space`}
            value={value.spaceId}
            disabled={!value.siteId}
            onChange={(e) => onChange({ ...value, spaceId: e.target.value })}
          >
            <option value="" disabled>
              {t('members.chooseSpace')}
            </option>
            {spaces.map((space) => (
              <option key={space.id} value={space.id}>
                {tree!.path(space.id)}
              </option>
            ))}
          </Select>
          <FieldError id={`${idPrefix}-space-error`} message={required(!value.spaceId) ?? serverError('spaceId')} />
        </div>
      )}
    </>
  )
}
