import LoginForm from './LoginForm'
import BrandMark from '@/components/BrandMark'
import { CheckCircle2, Factory, PackageCheck, Scissors, Sparkles } from 'lucide-react'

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
    <div className="min-h-screen bg-[#F8FAFC] lg:grid lg:grid-cols-12">
      {/* Panel de marca — solo escritorio */}
      <aside className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative overflow-hidden bg-slate-950 text-white p-10 xl:p-14 flex-col justify-between">
        {/* Glows y textura sutil de puntos */}
        <div
          className="pointer-events-none absolute -top-32 -left-24 w-[460px] h-[460px] rounded-full bg-blue-600/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-36 -right-20 w-[440px] h-[440px] rounded-full bg-indigo-600/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage: 'radial-gradient(rgba(148,163,184,0.6) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
          aria-hidden="true"
        />

        {/* Cabecera de marca */}
        <div className="relative z-10 flex items-center gap-3">
          <BrandMark size="md" />
          <div className="flex items-center gap-2.5">
            <span className="font-extrabold text-lg tracking-tight text-white">
              Confección
            </span>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/10 text-blue-200 border border-white/10">
              Gestión Textil
            </span>
          </div>
        </div>

        {/* Contenido editorial central */}
        <div className="relative z-10 max-w-lg space-y-8 my-auto py-8">
          <div className="space-y-4">
            <h2 className="text-3xl xl:text-[40px] font-extrabold tracking-tight leading-[1.12] text-white">
              Control total de tu producción, de corte a entrega.
            </h2>
            <p className="text-sm xl:text-base text-slate-300/90 leading-relaxed max-w-md">
              Coordina lotes entre talleres, calcula insumos por color y lleva tus
              cuentas al día desde un solo lugar.
            </p>
          </div>

          {/* Vista previa glassmorphic del flujo */}
          <div className="rounded-2xl bg-white/[0.05] backdrop-blur-md border border-white/10 p-5 space-y-4 shadow-2xl shadow-black/25">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
              <span className="uppercase tracking-wider">Flujo de producción</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                En tiempo real
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-white/[0.05] border border-white/10 p-3 space-y-2">
                <div className="w-7 h-7 rounded-lg bg-orange-500/20 text-orange-300 flex items-center justify-center">
                  <Scissors className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white leading-tight">Corte</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Reales por color</p>
                </div>
              </div>

              <div className="rounded-xl bg-white/[0.07] border border-blue-400/30 p-3 space-y-2">
                <div className="w-7 h-7 rounded-lg bg-blue-500/25 text-blue-300 flex items-center justify-center">
                  <Factory className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white leading-tight">En Talleres</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Múltiples lotes</p>
                </div>
              </div>

              <div className="rounded-xl bg-white/[0.05] border border-white/10 p-3 space-y-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                  <PackageCheck className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white leading-tight">Entregado</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Cierre y cobro</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-200 bg-white/[0.06] border border-white/10 px-2.5 py-1 rounded-full">
                <Sparkles className="w-3 h-3 text-blue-300" />
                Insumos por color
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-200 bg-white/[0.06] border border-white/10 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                Liquidación y Finanzas
              </span>
            </div>
          </div>
        </div>

        {/* Pie discreto */}
        <div className="relative z-10 text-xs text-slate-400/90">
          Plataforma operativa para talleres y marcas de confección
        </div>
      </aside>

      {/* Panel de formulario */}
      <main className="min-h-screen lg:col-span-6 xl:col-span-5 flex flex-col items-center justify-center p-5 sm:p-8 bg-[#F8FAFC] bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.07),_transparent_55%)] lg:bg-none lg:bg-[#F8FAFC]">
        <LoginForm initialMode={initialMode} authError={params.authError} />
      </main>
    </div>
  )
}
