import { CircleCheck, MailCheck } from 'lucide-react'
import { type FormEvent, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { api } from '@/api/client'
import { ApiError, describeError, unwrap } from '@/api/errors'
import { AuthLayout } from '@/app/AuthLayout'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldError, Input, Label } from '@/components/ui/form'
import { Skeleton } from '@/components/ui/skeleton'
import { chooseOrganization, signIn, signOut, useSession } from '@/session/session'

/** Largo mínimo de la contraseña, el mismo de Identity. */
const PasswordMinLength = 12

/** El token del fragmento del enlace (`#token=…`), o null. */
function tokenFrom(hash: string): string | null {
  const value = new URLSearchParams(hash.replace(/^#/, '')).get('token')
  return value?.trim() || null
}

type Outcome = 'created' | 'invalid' | null

/**
 * Aceptar una invitación desde su enlace, con o sin sesión (design de add-members-screen, decisión 4). El token se lee
 * del fragmento al entrar, se guarda solo en el estado de la página y se quita de la dirección.
 */
export function AcceptInvitationPage() {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const session = useSession()
  const [token] = useState(() => tokenFrom(location.hash))
  const [outcome, setOutcome] = useState<Outcome>(null)
  const [hasAccount, setHasAccount] = useState(false)

  useEffect(() => {
    if (location.hash) {
      navigate({ pathname: location.pathname, search: location.search }, { replace: true })
    }
  }, [location.hash, location.pathname, location.search, navigate])

  const header = (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">{t('invitation.title')}</h1>
      <p className="text-sm text-muted-foreground">{t('invitation.description')}</p>
    </div>
  )

  if (!token || outcome === 'invalid') {
    return (
      <AuthLayout>
        {header}
        <Alert variant="destructive" className="mt-8">
          {t('invitation.invalid')}
        </Alert>
        <Button variant="outline" className="mt-5 w-full" onClick={() => navigate('/')}>
          {t('invitation.goHome')}
        </Button>
      </AuthLayout>
    )
  }

  if (outcome === 'created') {
    return (
      <AuthLayout>
        <div className="space-y-4">
          <CircleCheck className="size-10 text-success" aria-hidden="true" />
          <h1 className="text-2xl font-semibold tracking-tight">{t('invitation.createdTitle')}</h1>
          <p className="text-sm text-muted-foreground">{t('invitation.createdDescription')}</p>
          <Button size="lg" className="w-full" onClick={() => navigate('/')}>
            {t('invitation.goSignIn')}
          </Button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      {header}
      <div className="mt-8">
        {session.status === 'restoring' && (
          <div aria-busy="true" className="space-y-3">
            <span role="status" className="sr-only">
              {t('app.loading')}
            </span>
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        )}
        {session.status === 'offline' && <Alert variant="destructive">{t('errors.network')}</Alert>}
        {session.status === 'signedOut' &&
          (hasAccount ? (
            <SignInToAccept onNewAccount={() => setHasAccount(false)} />
          ) : (
            <NewAccountForm token={token} onCreated={() => setOutcome('created')} onInvalid={() => setOutcome('invalid')} onHasAccount={() => setHasAccount(true)} />
          ))}
        {(session.status === 'active' || session.status === 'choosingOrganization') && (
          <AcceptWithAccount
            token={token}
            email={session.user.email}
            onInvalid={() => setOutcome('invalid')}
            onAccepted={() => navigate('/', { replace: true })}
          />
        )}
      </div>
    </AuthLayout>
  )
}

function NewAccountForm({
  token,
  onCreated,
  onInvalid,
  onHasAccount,
}: {
  token: string
  onCreated: () => void
  onInvalid: () => void
  onHasAccount: () => void
}) {
  const { t } = useTranslation()
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [checked, setChecked] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)
  const tooShort = password.length < PasswordMinLength
  const different = password !== repeat

  async function submit(event: FormEvent) {
    event.preventDefault()
    setChecked(true)
    if (tooShort || different) return
    setSubmitting(true)
    setError(null)
    try {
      unwrap(await api.POST('/api/v1/invitations/accept', { body: { token, password } }))
      onCreated()
    } catch (e) {
      const failure = e instanceof ApiError ? e : new ApiError(500)
      if (failure.status === 401) {
        // El correo ya tiene cuenta: se acepta con esa cuenta, después de iniciar sesión.
        onHasAccount()
      } else if (failure.status === 400 && !failure.fieldError('password')) {
        onInvalid()
      } else {
        setError(failure)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="space-y-5" onSubmit={submit} noValidate aria-label={t('invitation.newAccount')}>
      {error && !error.fieldError('password') && <Alert variant="destructive">{describeError(error, t)}</Alert>}
      <p className="text-sm">{t('invitation.newAccountHint')}</p>
      <div className="space-y-2">
        <Label htmlFor="invitation-password">{t('invitation.password')}</Label>
        <Input
          id="invitation-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <FieldError
          id="invitation-password-error"
          message={(checked && tooShort ? t('invitation.passwordTooShort', { count: PasswordMinLength }) : undefined) ?? error?.fieldError('password')}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="invitation-repeat">{t('invitation.repeatPassword')}</Label>
        <Input id="invitation-repeat" type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
        <FieldError id="invitation-repeat-error" message={checked && !tooShort && different ? t('invitation.passwordsDiffer') : undefined} />
      </div>
      <Button type="submit" size="lg" className="w-full" loading={submitting}>
        {t('invitation.createAndAccept')}
      </Button>
      <button type="button" className="w-full text-center text-sm text-primary underline-offset-4 hover:underline" onClick={onHasAccount}>
        {t('invitation.haveAccount')}
      </button>
    </form>
  )
}

function SignInToAccept({ onNewAccount }: { onNewAccount: () => void }) {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!email.trim() || !password) {
      setMessage(t('signIn.required'))
      return
    }

    setSubmitting(true)
    setMessage(null)
    const error = await signIn(email.trim(), password)
    setSubmitting(false)
    if (error) {
      setMessage(error.status === 401 ? t('signIn.invalidCredentials') : describeError(error, t))
    }
  }

  return (
    <form className="space-y-5" onSubmit={submit} noValidate aria-label={t('invitation.signIn')}>
      <Alert variant="info">{t('invitation.existingAccount')}</Alert>
      {message && <Alert variant="destructive">{message}</Alert>}
      <div className="space-y-2">
        <Label htmlFor="invitation-email">{t('signIn.email')}</Label>
        <Input id="invitation-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="invitation-signin-password">{t('signIn.password')}</Label>
        <Input
          id="invitation-signin-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <Button type="submit" size="lg" className="w-full" loading={submitting}>
        {t('signIn.submit')}
      </Button>
      <button type="button" className="w-full text-center text-sm text-primary underline-offset-4 hover:underline" onClick={onNewAccount}>
        {t('invitation.noAccount')}
      </button>
    </form>
  )
}

function AcceptWithAccount({
  token,
  email,
  onInvalid,
  onAccepted,
}: {
  token: string
  email: string
  onInvalid: () => void
  onAccepted: () => void
}) {
  const { t } = useTranslation()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)

  async function accept() {
    setSubmitting(true)
    setError(null)
    try {
      const result = unwrap(await api.POST('/api/v1/invitations/accept', { body: { token, password: null } }))
      // Tokens nuevos con la organización a la que se entra: el servidor valida la membresía recién creada.
      const failure = await chooseOrganization(result.organizationId)
      if (failure) {
        setError(failure)
        return
      }
      onAccepted()
    } catch (e) {
      const failure = e instanceof ApiError ? e : new ApiError(500)
      // Un 400 con la contraseña es una invitación para un correo sin cuenta: se acepta sin sesión, creándola.
      if (failure.status === 400 && !failure.fieldError('password')) onInvalid()
      else setError(failure)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      <p className="flex items-start gap-2 text-sm">
        <MailCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        {t('invitation.signedInAs', { email })}
      </p>
      {error && (
        <Alert variant="destructive">
          {error.status === 401
            ? t('invitation.otherAccount')
            : error.fieldError('password')
              ? t('invitation.forNewAccount')
              : describeError(error, t)}
        </Alert>
      )}
      <Button size="lg" className="w-full" loading={submitting} onClick={() => void accept()}>
        {t('invitation.accept')}
      </Button>
      <Button variant="ghost" className="w-full" onClick={() => void signOut()}>
        {t('invitation.useOtherAccount')}
      </Button>
    </div>
  )
}
