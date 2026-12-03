import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, KeyRound } from 'lucide-react'
import { useAuth } from '@/context/AuthProvider'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/utils'

export function ChangePasswordPage() {
  const navigate = useNavigate()
  const auth = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<{ password?: string; confirm?: string }>({})

  useEffect(() => {
    if (auth.status === 'ready' && auth.user && !auth.user.profile.must_change_password) {
      navigate('/', { replace: true })
    }
  }, [auth.status, auth.user, navigate])

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const next: { password?: string; confirm?: string } = {}
    if (!password) next.password = 'Password baru wajib diisi.'
    else if (password.length < 8) next.password = 'Password minimal 8 karakter.'
    else if (password.length > 72) next.password = 'Password maksimal 72 karakter.'
    if (!confirm) next.confirm = 'Konfirmasi password wajib diisi.'
    else if (confirm !== password) next.confirm = 'Konfirmasi password tidak sama.'
    setFieldError(next)
    if (Object.keys(next).length > 0) return

    setLoading(true)
    try {
      await auth.changePassword(password)
      await auth.refresh()
      navigate('/', { replace: true })
    } catch {
      setError('Gagal memperbarui password. Coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-dvh bg-canvas flex flex-col px-4 py-8 sm:py-12">
      <div className="w-full max-w-md mx-auto flex flex-1 flex-col justify-center">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-soft text-teal">
            <KeyRound className="h-8 w-8" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-ink tracking-tight">Ganti Password</h1>
          <p className="mt-1 text-sm text-muted">Buat password baru untuk melanjutkan.</p>
        </div>

        <div className="bg-surface rounded-card border border-line shadow-card p-5 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Password baru"
              name="new-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldError.password}
              hint="Minimal 8 karakter, maksimal 72 karakter."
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
                  aria-label={showPassword ? 'Sembunyikan password baru' : 'Tampilkan password baru'}
                  disabled={loading}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
                </button>
              }
            />

            <Input
              label="Konfirmasi password"
              name="confirm-password"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              error={fieldError.confirm}
              disabled={loading}
              required
              maxLength={72}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className={cn(
                    'inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-canvas transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal',
                  )}
                  aria-label={showConfirm ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'}
                  disabled={loading}
                >
                  {showConfirm ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
                </button>
              }
            />

            {error && (
              <p className="text-sm text-danger" role="status" aria-live="polite">
                {error}
              </p>
            )}

            <Button type="submit" fullWidth size="lg" loading={loading}>
              Simpan password
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
