import LoginForm from './LoginForm'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; authError?: string; verified?: string }>
}) {
  const params = await searchParams
  const initialMode =
    params.mode === 'forgot'
      ? 'forgot'
      : params.mode === 'signup'
      ? 'signup'
      : 'login'

  return (
    <div className="min-h-screen bg-slate-50 bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.08),_transparent_55%)] flex flex-col items-center justify-center p-4">
      <LoginForm initialMode={initialMode} authError={params.authError} />
    </div>
  )
}
