import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError, FieldHint, Input, Label } from '@/components/ui/form'
import { defaultWeights, MaxWeight, MinWeight } from './model'

/** Peso que se edita en un formulario (D-49): el del tipo mientras el usuario no lo cambie. */
export interface WeightState {
  value: string
  setValue: (value: string) => void
  /** Lo que se envía a la API: vacío es "sin peso" (el del tipo al crear, el actual al editar). */
  weight: number | null
}

/**
 * Estado del peso de un formulario. Con un peso guardado (edición) se respeta ese valor; sin él (alta), sigue al tipo
 * elegido hasta que el usuario lo edite.
 */
export function useWeight(type: string, saved?: number): WeightState {
  const [edited, setEdited] = useState<string | null>(saved === undefined ? null : String(saved))
  const value = edited ?? String(defaultWeights[type as keyof typeof defaultWeights] ?? '')
  const trimmed = value.trim()
  return { value, setValue: setEdited, weight: trimmed === '' ? null : Number(trimmed) }
}

/** Campo "Peso en el árbol": entre hermanos aparece primero el de menor peso. */
export function WeightField({ id, state, error }: { id: string; state: WeightState; error?: string }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{t('spaces.weight')}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={MinWeight}
        max={MaxWeight}
        step={1}
        className="w-28"
        value={state.value}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        onChange={(e) => state.setValue(e.target.value)}
      />
      <FieldHint id={`${id}-hint`}>{t('spaces.weightHint')}</FieldHint>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  )
}
