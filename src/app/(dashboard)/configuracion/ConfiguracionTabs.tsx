"use client";

import { useState } from "react";
import { Building2, Users, Crown, KeyRound } from "lucide-react";

type TabId = "empresa" | "equipo" | "plan" | "seguridad";

export default function ConfiguracionTabs({
  empresaContent,
  equipoContent,
  planContent,
  seguridadContent,
  totalUsuarios,
  totalInvitaciones,
  esPlanPremium,
  initialTab = "empresa",
}: {
  empresaContent: React.ReactNode;
  equipoContent: React.ReactNode;
  planContent: React.ReactNode;
  seguridadContent: React.ReactNode;
  totalUsuarios: number;
  totalInvitaciones: number;
  esPlanPremium: boolean;
  initialTab?: TabId;
}) {
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:inline-flex sm:w-auto items-center gap-1 bg-slate-200/60 p-1 rounded-xl">
        <button
          type="button"
          onClick={() => setActiveTab("empresa")}
          className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[40px] px-2.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap min-w-0 ${
            activeTab === "empresa"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Building2
            className={`w-4 h-4 shrink-0 ${
              activeTab === "empresa" ? "text-blue-600" : "text-slate-400"
            }`}
          />
          <span className="truncate">Empresa</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("equipo")}
          className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[40px] px-2.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap min-w-0 ${
            activeTab === "equipo"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Users
            className={`w-4 h-4 shrink-0 ${
              activeTab === "equipo" ? "text-blue-600" : "text-slate-400"
            }`}
          />
          <span className="truncate">Equipo</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
              activeTab === "equipo"
                ? "bg-blue-50 text-blue-700"
                : "bg-slate-200/80 text-slate-600"
            }`}
          >
            {totalUsuarios}
          </span>
          {totalInvitaciones > 0 && (
            <span
              className="w-2 h-2 rounded-full bg-amber-500 shrink-0"
              title={`${totalInvitaciones} invitación(es) pendiente(s)`}
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("plan")}
          className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[40px] px-2.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap min-w-0 ${
            activeTab === "plan"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Crown
            className={`w-4 h-4 shrink-0 ${
              activeTab === "plan"
                ? "text-indigo-600"
                : esPlanPremium
                ? "text-amber-500"
                : "text-slate-400"
            }`}
          />
          <span className="truncate">Plan</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${
              esPlanPremium
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {esPlanPremium ? "Pro" : "Free"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("seguridad")}
          className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[40px] px-2.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap min-w-0 ${
            activeTab === "seguridad"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <KeyRound
            className={`w-4 h-4 shrink-0 ${
              activeTab === "seguridad" ? "text-blue-600" : "text-slate-400"
            }`}
          />
          <span className="truncate">Seguridad</span>
        </button>
      </div>

      <div>
        {activeTab === "empresa" && empresaContent}
        {activeTab === "equipo" && equipoContent}
        {activeTab === "plan" && planContent}
        {activeTab === "seguridad" && seguridadContent}
      </div>
    </div>
  );
}
