import BrandMark from "@/components/BrandMark";
import ActualizarPasswordForm from "./ActualizarPasswordForm";

export default function ActualizarPasswordPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.07),_transparent_55%)] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.1)]">
        <div className="flex flex-col items-center gap-2 mb-5">
          <BrandMark size="lg" />
          <span className="text-xs font-extrabold tracking-tight text-slate-700">
            Confección
          </span>
        </div>

        <div className="text-center mb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-1">
            Seguridad de Cuenta
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Restablecer Contraseña
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Elige una nueva contraseña segura para acceder al sistema
          </p>
        </div>

        <ActualizarPasswordForm />
      </div>
    </div>
  );
}
