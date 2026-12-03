import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import { useAuth } from '@/context/AuthProvider'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/utils'

function normalizeUsername(value: string): string {
  return value.trim().toLowerCase()
}

function isValidUsername(value: string): boolean {
  return /^[a-z0-9._-]{3,24}$/.test(value)
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { status, signIn } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<{ username?: string; password?: string }>({})

  const fromState = location.state as { from?: string; message?: string } | null
  const inactiveMessage = fromState?.message

  useEffect(() => {
    if (status === 'ready') {
      navigate('/', { replace: true })
    }
  }, [status, navigate])

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const nextFieldError: { username?: string; password?: string } = {}
    const normalized = normalizeUsername(username)
    if (!normalized) nextFieldError.username = 'Username wajib diisi.'
    else if (!isValidUsername(normalized)) nextFieldError.username = 'Username 3-24 karakter: huruf kecil, angka, titik, garis bawah, atau strip.'
    if (!password) nextFieldError.password = 'Password wajib diisi.'
    setFieldError(nextFieldError)
    if (Object.keys(nextFieldError).length > 0) return

    setLoading(true)
    try {
      await signIn(normalized, password)
      const target = fromState?.from && fromState.from !== '/login' ? fromState.from : '/'
      navigate(target, { replace: true })
    } catch (e) {
      const message = e instanceof Error ? e.message : ''
      if (message.includes('Terlalu banyak')) setError(message)
      else setError('Username atau password salah.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-dvh bg-canvas flex flex-col px-4 py-8 sm:py-12">
      <div className="w-full max-w-md mx-auto flex flex-1 flex-col justify-center">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-teal text-white text-xl font-bold shadow-card">
            TK
          </div>
          <h1 className="text-2xl font-bold text-ink tracking-tight">Tirta Kamulyan</h1>
          <p className="mt-1 text-sm text-muted">Kas & Tiket Pemancingan</p>
        </div>

        <div className="bg-surface rounded-card border border-line shadow-card p-5 sm:p-6">
          {inactiveMessage && (
            <div className="mb-4 rounded-control bg-danger/10 text-danger text-sm px-3 py-2.5" role="status">
              {inactiveMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Username"
              name="username"
              autoComplete="username"
              inputMode="text"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              error={fieldError.username}
              disabled={loading}
              required
              maxLength={24}
            />

            <Input
              label="Password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldError.password}
              disabled={loading}
              required
              maxLength={72}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className={cn(
                    'inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-canvas transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal',
                  )}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  disabled={loading}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
                </button>
              }
            />

            {error && (
              <p className="text-sm text-danger" role="status" aria-live="polite">
                {error}
              </p>
            )}

            <Button type="submit" fullWidth size="lg" loading={loading} leftIcon={<LogIn className="h-4 w-4" />}>
              Masuk
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-muted">
            Lupa password? Hubungi admin.
          </p>
        </div>

        <p className="mt-8 text-center text-xs text-muted">v1.0.0</p>
      </div>
    </div>
  )
}
