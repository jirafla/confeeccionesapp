'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'
import { prisma } from '@/lib/prisma'
import { getSiteUrl } from '@/lib/site-url'
import { translateAuthError } from '@/lib/auth-errors'
import { verificarLimiteCreacion } from '@/lib/plan-guard'
import { isSuperAdminEmail } from '@/lib/superadmin-email'

function checkConfig() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const dbUrl = process.env.DATABASE_URL

  if (!supabaseUrl || !supabaseKey) {
    return 'Faltan variables NEXT_PUBLIC_SUPABASE_URL y/o NEXT_PUBLIC_SUPABASE_ANON_KEY en Vercel. Configúralas en Project Settings > Environment Variables.'
  }
  if (!dbUrl) {
    return 'Falta la variable DATABASE_URL en Vercel. Configúrala en Project Settings > Environment Variables.'
  }
  return null
}

function createStatelessSupabase() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        flowType: 'implicit',
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  )
}

export async function login(formData: FormData) {
  try {
    const configError = checkConfig()
    if (configError) return { error: configError }

    const email = ((formData.get('email') as string) || '').trim().toLowerCase()
    const password = (formData.get('password') as string) || ''

    if (!email || !password) {
      return { error: 'Faltan campos por completar' }
    }

    const supabase = await createClient()

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      if (error.message.toLowerCase().includes('email not confirmed')) {
        return {
          error: translateAuthError(error.message),
          emailNotConfirmed: true,
          email,
        }
      }
      return { error: translateAuthError(error.message) }
    }

    if (data.user) {
      const userEmail = (data.user.email || email).trim().toLowerCase()

      if (isSuperAdminEmail(userEmail)) {
        revalidatePath('/', 'layout')
        return { success: true, redirectTo: '/backoffice' }
      }

      try {
        const dbUser = await prisma.usuario.findUnique({ where: { id: data.user.id } })

        if (!dbUser) {
          const dbByEmail = await prisma.usuario.findUnique({ where: { email: userEmail } })
          if (dbByEmail) {
            await prisma.usuario.update({
              where: { email: userEmail },
              data: { id: data.user.id },
            })
          } else {
            const metaEmpresaId =
              typeof data.user.user_metadata?.empresaId === 'string'
                ? data.user.user_metadata.empresaId.trim()
                : ''
            const empresa = metaEmpresaId
              ? (await prisma.empresa.findUnique({ where: { id: metaEmpresaId } })) ||
                (await prisma.empresa.findFirst())
              : await prisma.empresa.findFirst()

            if (empresa) {
              await prisma.usuario.create({
                data: {
                  id: data.user.id,
                  email: userEmail,
                  empresaId: empresa.id,
                  rol: metaEmpresaId ? 'OPERADOR' : 'ADMIN',
                },
              })
            }
          }
        }
      } catch (dbErr) {
        console.error('Error sincronizando usuario en DB:', dbErr)
      }
    }

    revalidatePath('/', 'layout')
    return { success: true, redirectTo: '/' }
  } catch (err: unknown) {
    console.error('Error imprevisto en login:', err)
    const msg = err instanceof Error ? err.message : undefined
    return { error: translateAuthError(msg) || 'Error del servidor al iniciar sesión.' }
  }
}

export async function signup(formData: FormData) {
  try {
    const configError = checkConfig()
    if (configError) return { error: configError }

    const email = ((formData.get('email') as string) || '').trim().toLowerCase()
    const password = (formData.get('password') as string) || ''
    const empresaAction = (formData.get('empresaAction') as string) || 'create'
    const rawEmpresaId = ((formData.get('empresaId') as string) || '').trim()
    const rawNuevaEmpresa = ((formData.get('nuevaEmpresaNombre') as string) || '').trim()

    const empresaId = empresaAction === 'join' ? rawEmpresaId : ''
    const nuevaEmpresaNombre = empresaAction === 'create' ? rawNuevaEmpresa : ''

    if (!email || !email.includes('@') || !password) {
      return { error: 'Ingresa un correo válido y una contraseña.' }
    }

    if (password.length < 6) {
      return { error: 'La contraseña debe tener al menos 6 caracteres.' }
    }

    if (empresaAction === 'create' && !nuevaEmpresaNombre) {
      return { error: 'Ingresa el nombre de tu empresa.' }
    }

    if (empresaAction === 'join' && !empresaId) {
      return { error: 'Ingresa el ID de invitación de la empresa.' }
    }

    const existingUser = await prisma.usuario.findUnique({ where: { email } })
    if (existingUser) {
      return {
        error:
          'Ya existe una cuenta registrada con este correo. Intenta iniciar sesión o restablecer tu contraseña.',
      }
    }

    let empresa = null
    if (empresaId) {
      empresa = await prisma.empresa.findUnique({ where: { id: empresaId } })
      if (!empresa) return { error: 'El ID de Invitación no existe' }

      const limiteCheck = await verificarLimiteCreacion(empresa, 'USUARIO')
      if (!limiteCheck.permitido) {
        return {
          error:
            'Esta empresa está en Plan Free (máximo 1 usuario) y no puede agregar colaboradores. El administrador debe activar Plan Premium.',
        }
      }
    }

    const siteUrl = await getSiteUrl()
    const supabase = await createClient()

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${siteUrl}/auth/callback?next=/`,
        data: {
          ...(empresaId ? { empresaId } : {}),
          ...(nuevaEmpresaNombre ? { nuevaEmpresaNombre } : {}),
        },
      },
    })

    if (error) return { error: translateAuthError(error.message) }

    if (!data.user) {
      return { error: 'No se pudo crear el usuario en Supabase Auth.' }
    }

    if (data.user.identities && data.user.identities.length === 0) {
      return {
        error:
          'Ya existe una cuenta registrada con este correo. Intenta iniciar sesión o restablecer tu contraseña.',
      }
    }

    const authUser = data.user

    await prisma.$transaction(async (tx) => {
      let targetEmpresaId = empresa?.id || ''

      if (!targetEmpresaId && nuevaEmpresaNombre) {
        const createdEmpresa = await tx.empresa.create({
          data: { nombre: nuevaEmpresaNombre },
        })
        targetEmpresaId = createdEmpresa.id
      }

      if (targetEmpresaId) {
        await tx.usuario.upsert({
          where: { email },
          create: {
            id: authUser.id,
            email,
            empresaId: targetEmpresaId,
            rol: empresaId ? 'OPERADOR' : 'ADMIN',
          },
          update: {
            id: authUser.id,
            empresaId: targetEmpresaId,
          },
        })
      }
    })

    revalidatePath('/', 'layout')
    return {
      success: true,
      needsEmailConfirmation: !data.session,
      email,
    }
  } catch (err: unknown) {
    console.error('Error imprevisto en signup:', err)
    const msg = err instanceof Error ? err.message : undefined
    return { error: translateAuthError(msg) || 'Error del servidor al registrarse.' }
  }
}

export async function requestPasswordReset(formData: FormData) {
  try {
    const configError = checkConfig()
    if (configError) return { error: configError }

    const email = ((formData.get('email') as string) || '').trim().toLowerCase()
    if (!email || !email.includes('@')) {
      return { error: 'Ingresa un correo electrónico válido.' }
    }

    const siteUrl = await getSiteUrl()
    const supabase = createStatelessSupabase()

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl}/auth/actualizar-password`,
    })

    if (error) {
      return { error: translateAuthError(error.message) }
    }

    return { success: true, email }
  } catch (err: unknown) {
    console.error('Error en requestPasswordReset:', err)
    const msg = err instanceof Error ? err.message : undefined
    return { error: translateAuthError(msg) }
  }
}

export async function resendConfirmationEmail(emailInput: string) {
  try {
    const configError = checkConfig()
    if (configError) return { error: configError }

    const email = (emailInput || '').trim().toLowerCase()
    if (!email || !email.includes('@')) {
      return { error: 'Ingresa un correo electrónico válido.' }
    }

    const siteUrl = await getSiteUrl()
    const supabase = await createClient()

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: `${siteUrl}/auth/callback?next=/`,
      },
    })

    if (error) {
      return { error: translateAuthError(error.message) }
    }

    return { success: true }
  } catch (err: unknown) {
    console.error('Error en resendConfirmationEmail:', err)
    const msg = err instanceof Error ? err.message : undefined
    return { error: translateAuthError(msg) }
  }
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
