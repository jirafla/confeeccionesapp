"use client";

import { useState } from "react";
import { Building2, Users, KeyRound } from "lucide-react";

type TabId = "empresa" | "equipo" | "seguridad";

export default function ConfiguracionTabs({
  empresaContent,
  equipoContent,
  seguridadContent,
  totalUsuarios,
  totalInvitaciones,
  initialTab = "empresa",
}: {
  empresaContent: React.ReactNode;
  equipoContent: React.ReactNode;
  seguridadContent: React.ReactNode;
  totalUsuarios: number;
  totalInvitaciones: number;
  initialTab?: TabId;
}) {
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);

  return (
    <div className="space-y-5">
      <div className="inline-flex items-center gap-1 bg-slate-200/60 p-1 rounded-xl max-w-full overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab("empresa")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "empresa"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Building2
            className={`w-4 h-4 ${
              activeTab === "empresa" ? "text-blue-600" : "text-slate-400"
            }`}
          />
          <span>Empresa</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("equipo")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "equipo"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Users
            className={`w-4 h-4 ${
              activeTab === "equipo" ? "text-blue-600" : "text-slate-400"
            }`}
          />
          <span>Equipo</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
              activeTab === "equipo"
                ? "bg-blue-50 text-blue-700"
                : "bg-slate-200/80 text-slate-600"
            }`}
          >
            {totalUsuarios}
          </span>
          {totalInvitaciones > 0 && (
            <span
              className="w-2 h-2 rounded-full bg-amber-500"
              title={`${totalInvitaciones} invitación(es) pendiente(s)`}
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("seguridad")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "seguridad"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <KeyRound
            className={`w-4 h-4 ${
              activeTab === "seguridad" ? "text-blue-600" : "text-slate-400"
            }`}
          />
          <span>Seguridad</span>
        </button>
      </div>

      <div>
        {activeTab === "empresa" && empresaContent}
        {activeTab === "equipo" && equipoContent}
        {activeTab === "seguridad" && seguridadContent}
      </div>
    </div>
  );
}
