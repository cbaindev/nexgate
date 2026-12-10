import * as DialogPrimitive from '@radix-ui/react-dialog'
import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/form'
import { deletionCounts, type Space, type SpaceDeletionPreview } from './model'

/**
 * Advertencia del borrado con contenido (cascade-space-deletion, D-52): qué se pierde según la vista previa del servidor,
 * y el botón se habilita recién cuando se escribe el nombre del espacio. Como la confirmación simple, el foco empieza en
 * "Cancelar" y un rechazo del servidor queda en el diálogo.
 */
export function SpaceDeletionDialog({
  space,
  preview,
  pending,
  error,
  onCancel,
  onConfirm,
}: {
  space: Space
  preview: SpaceDeletionPreview
  pending: boolean
  error: string | null
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation()
  const cancel = useRef<HTMLButtonElement>(null)
  const [typed, setTyped] = useState('')
  const inputId = useId()
  const matches = typed.trim() === space.name
  const items = deletionCounts.filter((key) => preview[key] > 0)
  return (
    <DialogPrimitive.Root open onOpenChange={(value) => !value && onCancel()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-[2px] data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in dark:bg-black/60" />
        <DialogPrimitive.Content
          role="alertdialog"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            cancel.current?.focus()
          }}
          className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-card p-6 text-card-foreground shadow-lg outline-none data-[state=closed]:animate-exit data-[state=open]:animate-enter"
        >
          <DialogPrimitive.Title className="text-lg font-semibold tracking-tight">
            {t('spaces.deletion.title', { name: space.name })}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-2 text-sm text-muted-foreground">{t('spaces.deletion.description')}</DialogPrimitive.Description>
          <ul aria-label={t('spaces.deletion.listLabel')} className="mt-3 list-disc space-y-1 pl-5 text-sm">
            {items.map((key) => (
              <li key={key}>{t(`spaces.deletion.counts.${key}`, { count: preview[key] })}</li>
            ))}
          </ul>
          <Alert variant="destructive" className="mt-4">
            {t('spaces.deletion.kept')}
          </Alert>
          <form
            className="mt-4 space-y-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (matches && !pending) onConfirm()
            }}
          >
            <Label htmlFor={inputId}>{t('spaces.deletion.typeName', { name: space.name })}</Label>
            <Input id={inputId} value={typed} autoComplete="off" spellCheck={false} onChange={(event) => setTyped(event.target.value)} />
            {error && (
              <Alert variant="destructive" className="mt-2">
                {error}
              </Alert>
            )}
            <div className="flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end">
              <Button ref={cancel} type="button" variant="outline" onClick={onCancel}>
                {t('spaces.cancel')}
              </Button>
              <Button type="submit" variant="destructive" loading={pending} disabled={!matches}>
                {t('spaces.deletion.confirm')}
              </Button>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
