'use client'

import { useState } from 'react'
import { login, signup, requestPasswordReset, resendConfirmationEmail } from './actions'
import { toast } from 'sonner'
import {
  Eye,
  EyeOff,
  MailCheck,
  AlertCircle,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react'
import BrandMark from '@/components/BrandMark'

type AuthMode = 'login' | 'signup' | 'forgot' | 'confirm-sent' | 'reset-sent'

export default function LoginForm({
  initialMode = 'login',
  authError,
}: {
  initialMode?: 'login' | 'signup' | 'forgot'
  authError?: string
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [empresaAction, setEmpresaAction] = useState<'create' | 'join'>('create')
  const [isLoading, setIsLoading] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [targetEmail, setTargetEmail] = useState('')
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null)

  const authErrorText =
    authError === 'enlace_expirado' || authError === 'enlace_invalido'
      ? 'El enlace de confirmación o recuperación expiró o ya fue utilizado. Puedes solicitar uno nuevo.'
      : authError === 'config'
      ? 'Faltan variables de entorno de autenticación en el servidor.'
      : null

  const handleResend = async (email: string) => {
    if (!email) return
    setIsResending(true)
    const res = await resendConfirmationEmail(email)
    setIsResending(false)
    if (res?.error) {
      toast.error(res.error)
    } else {
      toast.success('Correo de confirmación reenviado. Revisa tu bandeja de entrada.')
    }
  }

  if (mode === 'confirm-sent' || mode === 'reset-sent') {
    const isConfirm = mode === 'confirm-sent'
    return (
      <div className="w-full max-w-md bg-white p-7 sm:p-8 rounded-2xl border border-slate-200/80 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.12)] text-center space-y-5">
        <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
          <MailCheck className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-slate-900">
            {isConfirm ? 'Revisa tu correo' : 'Enlace enviado'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isConfirm ? (
              <>
                Enviamos un enlace de confirmación a{' '}
                <strong className="text-slate-900">{targetEmail}</strong>. Ábrelo para activar tu
                cuenta e ingresar al panel.
              </>
            ) : (
              <>
                Si existe una cuenta asociada a{' '}
                <strong className="text-slate-900">{targetEmail}</strong>, recibirás un correo con
                el enlace para crear una nueva contraseña.
              </>
            )}
          </p>
        </div>

        <p className="text-xs text-slate-400 bg-slate-50 border border-slate-100 rounded-xl px-4 py-3">
          ¿No lo ves? Revisa tu carpeta de <strong>Spam</strong> o <strong>Correo no deseado</strong>.
        </p>

        <div className="space-y-2.5 pt-1">
          {isConfirm && targetEmail && (
            <button
              type="button"
              disabled={isResending}
              onClick={() => handleResend(targetEmail)}
              className="w-full inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm py-2.5 px-4 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isResending ? 'animate-spin' : ''}`} />
              {isResending ? 'Reenviando...' : 'Reenviar correo de confirmación'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setUnconfirmedEmail(null)
              setMode('login')
            }}
            className="w-full bg-blue-600 text-white font-bold text-sm py-2.5 px-4 rounded-xl hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Volver a Iniciar Sesión
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-md bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.12)]">
      <div className="flex lg:hidden flex-col items-center gap-2 mb-5">
        <BrandMark size="lg" />
        <span className="text-xs font-extrabold tracking-tight text-slate-700">
          Confección
        </span>
      </div>

      <h1 className="text-2xl font-extrabold tracking-tight text-center text-slate-900 mb-1.5">
        {mode === 'login'
          ? 'Iniciar Sesión'
          : mode === 'signup'
          ? 'Crear Cuenta'
          : 'Recuperar Contraseña'}
      </h1>
      <p className="text-sm text-slate-500 text-center mb-6">
        {mode === 'forgot'
          ? 'Ingresa tu correo y te enviaremos un enlace para restablecerla'
          : 'Accede al panel de control de tu empresa'}
      </p>

      {authErrorText && (
        <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{authErrorText}</span>
        </div>
      )}

      {unconfirmedEmail && mode === 'login' && (
        <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
          <p className="font-medium">
            El correo <strong>{unconfirmedEmail}</strong> aún no ha sido confirmado.
          </p>
          <button
            type="button"
            disabled={isResending}
            onClick={() => handleResend(unconfirmedEmail)}
            className="inline-flex items-center gap-1.5 font-bold text-amber-800 hover:text-amber-950 underline cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} />
            {isResending ? 'Reenviando...' : 'Reenviar correo de confirmación'}
          </button>
        </div>
      )}

      <form
        action={async (formData) => {
          setIsLoading(true)
          try {
            if (mode === 'forgot') {
              const res = await requestPasswordReset(formData)
              setIsLoading(false)
              if (res?.error) {
                toast.error(res.error)
              } else if (res?.success) {
                setTargetEmail(res.email || '')
                setMode('reset-sent')
              }
              return
            }

            if (mode === 'login') {
              const result = await login(formData)
              if (result?.error) {
                if ('emailNotConfirmed' in result && result.emailNotConfirmed && result.email) {
                  setUnconfirmedEmail(result.email)
                }
                toast.error(result.error)
                setIsLoading(false)
              } else if (result?.success) {
                toast.success('Iniciando sesión...')
                const nextPath =
                  'redirectTo' in result && typeof result.redirectTo === 'string'
                    ? result.redirectTo
                    : '/'
                window.location.href = nextPath
              }
              return
            }

            const result = await signup(formData)
            if (result?.error) {
              toast.error(result.error)
              setIsLoading(false)
            } else if (result?.success) {
              if (result.needsEmailConfirmation) {
                setTargetEmail(result.email || '')
                setIsLoading(false)
                setMode('confirm-sent')
              } else {
                toast.success('Cuenta creada. Redirigiendo...')
                window.location.href = '/'
              }
            }
          } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : 'Error de conexión con el servidor')
            setIsLoading(false)
          }
        }}
        className="space-y-4"
      >
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">
            Correo Electrónico
          </label>
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            className="w-full border border-slate-200 bg-slate-50 focus:bg-white rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
            placeholder="usuario@empresa.com"
          />
        </div>

        {mode !== 'forgot' && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-semibold text-slate-700">Contraseña</label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    setUnconfirmedEmail(null)
                    setMode('forgot')
                  }}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                className="w-full border border-slate-200 bg-slate-50 focus:bg-white rounded-xl pl-4 pr-10 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        {mode === 'signup' && (
          <div className="space-y-3 border-t border-slate-100 pt-4 mt-2">
            <p className="text-sm font-semibold text-slate-700">Opciones de Empresa</p>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
                <input
                  type="radio"
                  name="empresaAction"
                  value="create"
                  checked={empresaAction === 'create'}
                  onChange={() => setEmpresaAction('create')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                Crear nueva empresa
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
                <input
                  type="radio"
                  name="empresaAction"
                  value="join"
                  checked={empresaAction === 'join'}
                  onChange={() => setEmpresaAction('join')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                Unirme con ID
              </label>
            </div>

            {empresaAction === 'create' ? (
              <input
                type="text"
                name="nuevaEmpresaNombre"
                required
                className="w-full border border-slate-200 bg-slate-50 focus:bg-white rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                placeholder="Nombre de tu Empresa (Ej: Confecciones Sunset)"
              />
            ) : (
              <input
                type="text"
                name="empresaId"
                required
                className="w-full border border-slate-200 bg-slate-50 focus:bg-white rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                placeholder="ID de Empresa"
              />
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="w-full bg-blue-600 text-white font-bold text-sm py-2.5 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 shadow-sm cursor-pointer"
        >
          {isLoading
            ? 'Procesando...'
            : mode === 'login'
            ? 'Entrar'
            : mode === 'signup'
            ? 'Crear Cuenta'
            : 'Enviar enlace de recuperación'}
        </button>
      </form>

      <div className="mt-6 text-center space-y-2">
        {mode === 'forgot' ? (
          <button
            type="button"
            onClick={() => setMode('login')}
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a Iniciar Sesión
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setUnconfirmedEmail(null)
              setMode(mode === 'login' ? 'signup' : 'login')
            }}
            className="text-sm text-blue-600 hover:underline font-medium cursor-pointer"
          >
            {mode === 'login'
              ? '¿No tienes cuenta? Regístrate'
              : '¿Ya tienes cuenta? Inicia sesión'}
          </button>
        )}
      </div>
    </div>
  )
}
