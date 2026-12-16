"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { createTallerAction } from "@/app/actions/tallerActions";
import TallerAtributosFields from "@/components/TallerAtributosFields";

export default function NuevoTallerForm() {
  const [isPending, setIsPending] = useState(false);

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <Link
          href="/talleres"
          title="Volver a talleres"
          aria-label="Volver a talleres"
          className="p-1.5 -ml-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="hidden sm:inline text-sm font-medium">Volver</span>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Registrar Taller
        </h1>
      </div>

      <form
        action={async (formData) => {
          setIsPending(true);
          const res = await createTallerAction(formData);
          setIsPending(false);
          if (res?.error) {
            toast.error(res.error);
          }
        }}
        className="bg-white p-5 sm:p-8 rounded-2xl shadow-sm border border-slate-200/80 space-y-5"
      >
        <div>
          <label
            htmlFor="nombre"
            className="block text-sm font-semibold text-slate-700 mb-1.5"
          >
            Nombre del Taller <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="nombre"
            id="nombre"
            required
            placeholder="Ej. Confecciones La Estrella"
            className="block w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
          />
        </div>

        <div>
          <label
            htmlFor="telefono"
            className="block text-sm font-semibold text-slate-700 mb-1.5"
          >
            Teléfono
          </label>
          <input
            type="text"
            name="telefono"
            id="telefono"
            placeholder="Ej. 300 123 4567"
            className="block w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
          />
        </div>

        <div>
          <label
            htmlFor="direccion"
            className="block text-sm font-semibold text-slate-700 mb-1.5"
          >
            Dirección
          </label>
          <textarea
            name="direccion"
            id="direccion"
            rows={2}
            placeholder="Dirección completa del taller"
            className="block w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all resize-none"
          />
        </div>

        <TallerAtributosFields />

        <div className="pt-5 mt-5 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
          <Link
            href="/talleres"
            className="w-full sm:w-auto text-center px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={isPending}
            className="w-full sm:w-auto bg-blue-600 text-white px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all shadow-sm disabled:opacity-50 cursor-pointer"
          >
            {isPending ? "Guardando..." : "Guardar Taller"}
          </button>
        </div>
      </form>
    </div>
  );
}
