import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Check, Copy, Mail, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { invitationLink, type IssuedInvitation, type ScopeDirectory, scopeLabel } from './model'

const expiresFormat = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZoneName: 'short',
})

/**
 * El enlace de una invitación, que la API devuelve una sola vez mientras no haya correos (design de add-members-screen,
 * decisión 3). Vive solo en el estado de quien lo abre y se descarta al cerrar, como el código de reclamo.
 */
export function InvitationLinkDialog({
  invitation,
  directory,
  onClose,
}: {
  invitation: IssuedInvitation | null
  directory: ScopeDirectory
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const link = invitation ? invitationLink(invitation.token) : ''

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // Sin permiso para el portapapeles: el enlace sigue a la vista para copiarlo a mano.
    }
  }

  return (
    <DialogPrimitive.Root
      open={invitation !== null}
      onOpenChange={(open) => {
        if (!open) {
          setCopied(false)
          onClose()
        }
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-[2px] data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in dark:bg-black/60" />
        <DialogPrimitive.Content className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border bg-card p-6 text-card-foreground shadow-lg outline-none data-[state=closed]:animate-exit data-[state=open]:animate-enter">
          {invitation && (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <Mail className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <DialogPrimitive.Title className="text-lg font-semibold tracking-tight">{t('members.link.title')}</DialogPrimitive.Title>
                  <DialogPrimitive.Description className="text-sm text-muted-foreground">
                    {t('members.link.description', {
                      email: invitation.email,
                      role: t(`members.roles.${invitation.role}`, { defaultValue: invitation.role }),
                      scope: scopeLabel(invitation, directory, t),
                    })}
                  </DialogPrimitive.Description>
                </div>
              </div>
              <div className="space-y-3 rounded-lg bg-muted/50 p-4">
                <p className="font-mono text-sm break-all select-all" aria-label={t('members.link.label')}>
                  {link}
                </p>
                <p className="text-sm text-muted-foreground">{t('members.link.expires', { at: expiresFormat.format(new Date(invitation.expiresAt)) })}</p>
                <Button variant="outline" onClick={() => void copy()}>
                  {copied ? <Check /> : <Copy />}
                  {copied ? t('members.link.copied') : t('members.link.copy')}
                </Button>
                <span role="status" className="sr-only">
                  {copied ? t('members.link.copied') : ''}
                </span>
              </div>
              <p className="flex items-start gap-2 text-sm text-warning">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {t('members.link.once')}
              </p>
              <div className="flex justify-end">
                <DialogPrimitive.Close asChild>
                  <Button>{t('members.link.done')}</Button>
                </DialogPrimitive.Close>
              </div>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
