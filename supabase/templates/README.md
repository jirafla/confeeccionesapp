# Configuración de Correos y URLs en Supabase

Para que los correos de **Confirmación de Registro** y **Restablecimiento de Contraseña** lleguen con diseño profesional y apunten siempre a **producción** (y nunca a `localhost`), aplica estos 3 pasos en el Panel de Supabase y Vercel:

---

## 1. Cambiar la URL del Sitio en Supabase (Elimina `localhost`)

1. Entra a tu proyecto en [Supabase Dashboard](https://supabase.com/dashboard).
2. En el menú izquierdo ve a **Authentication** → **URL Configuration**.
3. Configura los campos así:
   - **Site URL**:
     ```
     https://confeeccionesapp.vercel.app
     ```
   - **Redirect URLs** (añade ambas haciendo clic en *Add URL*):
     ```
     https://confeeccionesapp.vercel.app/**
     http://localhost:3000/**
     ```
4. Haz clic en **Save**.

---

## 2. Cargar las Plantillas HTML de Correo en Supabase

1. En Supabase Dashboard ve a **Authentication** → **Email Templates**.
2. Selecciona **Confirm signup**:
   - **Subject**: `Confirma tu cuenta en Confección`
   - **Message Body (Source)**: Copia y pega todo el contenido de [`confirm-signup.html`](./confirm-signup.html).
   - Guarda los cambios.
3. Selecciona **Reset password**:
   - **Subject**: `Restablece tu contraseña en Confección`
   - **Message Body (Source)**: Copia y pega todo el contenido de [`reset-password.html`](./reset-password.html).
   - Guarda los cambios.

> **Importante:** Las plantillas usan `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=...`, lo que permite que el usuario pueda abrir el enlace desde cualquier dispositivo o correo sin fallar por PKCE y llegue directamente a la aplicación con sesión iniciada.

---

## 3. Variable de Entorno Recomendada en Vercel

En **Vercel Dashboard → Project Settings → Environment Variables**, agrega (para *Production*):

- Nombre: `NEXT_PUBLIC_SITE_URL`
- Valor: `https://confeeccionesapp.vercel.app`

*(Nota: si no la agregas manualmente, la aplicación también detecta el host de producción desde las cabeceras HTTP de Vercel y `VERCEL_PROJECT_PRODUCTION_URL`.)*
