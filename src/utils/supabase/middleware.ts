import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isSuperAdminEmail } from '@/lib/superadmin-email'

export async function updateSession(request: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

    // Si faltan las variables de entorno en Vercel, no romper con 500
    if (!supabaseUrl || !supabaseKey) {
      console.warn('Faltan variables NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY')
      if (request.nextUrl.pathname.startsWith('/login') || request.nextUrl.pathname.startsWith('/auth')) {
        return NextResponse.next({ request })
      }
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }

    // Interceptar llegadas con parámetros de verificación/recuperación en / o /login
    const isRootOrLogin =
      request.nextUrl.pathname === '/' || request.nextUrl.pathname === '/login'
    const hasAuthTokens =
      request.nextUrl.searchParams.has('code') || request.nextUrl.searchParams.has('token_hash')

    if (isRootOrLogin && hasAuthTokens) {
      const url = request.nextUrl.clone()
      url.pathname = '/auth/callback'
      return NextResponse.redirect(url)
    }

    if (
      request.nextUrl.pathname === '/' &&
      (request.nextUrl.searchParams.has('error') || request.nextUrl.searchParams.has('error_code'))
    ) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.search = '?authError=enlace_expirado'
      return NextResponse.redirect(url)
    }

    let supabaseResponse = NextResponse.next({
      request,
    })

    const supabase = createServerClient(
      supabaseUrl,
      supabaseKey,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
            supabaseResponse = NextResponse.next({
              request,
            })
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            )
          },
        },
      }
    )

    let user = null
    try {
      const { data } = await supabase.auth.getUser()
      user = data.user
    } catch (e) {
      console.warn('Error verificando usuario en middleware:', e)
    }

    // Proteger todas las rutas excepto /login, /auth e /invitacion
    const isPublicRoute =
      request.nextUrl.pathname.startsWith('/login') ||
      request.nextUrl.pathname.startsWith('/auth') ||
      request.nextUrl.pathname.startsWith('/invitacion')

    if (!user && !isPublicRoute) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }

    if (user) {
      const superAdmin = isSuperAdminEmail(user.email)
      const pathname = request.nextUrl.pathname

      if (pathname.startsWith('/login')) {
        const url = request.nextUrl.clone()
        url.pathname = superAdmin ? '/backoffice' : '/'
        return NextResponse.redirect(url)
      }

      if (superAdmin) {
        const allowedForSuperAdmin =
          pathname.startsWith('/backoffice') ||
          pathname.startsWith('/auth') ||
          pathname.startsWith('/api')
        if (!allowedForSuperAdmin) {
          const url = request.nextUrl.clone()
          url.pathname = '/backoffice'
          return NextResponse.redirect(url)
        }
      } else if (pathname.startsWith('/backoffice')) {
        const url = request.nextUrl.clone()
        url.pathname = '/'
        return NextResponse.redirect(url)
      }
    }

    return supabaseResponse
  } catch (err) {
    console.error('Error imprevisto en middleware updateSession:', err)
    // Evitar 500 MIDDLEWARE_INVOCATION_FAILED ante cualquier eventualidad
    if (request.nextUrl.pathname.startsWith('/login')) {
      return NextResponse.next({ request })
    }
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }
}
