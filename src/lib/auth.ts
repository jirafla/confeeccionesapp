import { cache } from 'react'
import { createClient } from '@/utils/supabase/server'
import { prisma } from './prisma'
import { redirect } from 'next/navigation'
import { isSuperAdminEmail } from './superadmin-email'

const getAuthData = cache(async () => {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return { status: 'UNAUTHENTICATED' as const, supabase }
  }

  if (isSuperAdminEmail(user.email)) {
    return { status: 'SUPERADMIN' as const, supabase }
  }

  const dbUser = await prisma.usuario.findUnique({
    where: { id: user.id },
    include: { empresa: true },
  })

  if (!dbUser) {
    return { status: 'MISSING_DB_USER' as const, supabase }
  }

  return { status: 'OK' as const, user: dbUser, empresa: dbUser.empresa }
})

export async function requireAuth() {
  const auth = await getAuthData()

  if (auth.status === 'UNAUTHENTICATED') {
    redirect('/login')
  }

  if (auth.status === 'SUPERADMIN') {
    redirect('/backoffice')
  }

  if (auth.status === 'MISSING_DB_USER') {
    // Edge case: user exists in Auth but not in DB
    await auth.supabase.auth.signOut()
    redirect('/login')
  }

  return { user: auth.user, empresa: auth.empresa }
}
