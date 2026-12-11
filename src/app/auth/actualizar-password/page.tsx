import { Scissors } from "lucide-react";
import ActualizarPasswordForm from "./ActualizarPasswordForm";

export default function ActualizarPasswordPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white p-6 sm:p-8 rounded-2xl shadow-xl border border-slate-100">
        <div className="flex justify-center mb-5">
          <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-md">
            <Scissors className="w-6 h-6" />
          </div>
        </div>

        <div className="text-center mb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-1">
            Seguridad de Cuenta
          </p>
          <h1 className="text-2xl font-black text-slate-900">Restablecer Contraseña</h1>
          <p className="text-sm text-slate-500 mt-1">
            Elige una nueva contraseña segura para acceder al sistema
          </p>
        </div>

        <ActualizarPasswordForm />
      </div>
    </div>
  );
}
