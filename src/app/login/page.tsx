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
    <div className="min-h-screen bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex flex-col items-center justify-center p-4">
      <LoginForm initialMode={initialMode} authError={params.authError} />
    </div>
  )
}
