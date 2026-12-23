"use client";

import { useEffect, useState, useTransition } from "react";
import {
  Columns3,
  Layers,
  List,
  PackageCheck,
  Scissors,
  Search,
  Shirt,
  X,
} from "lucide-react";
import { useRouter, usePathname } from "next/navigation";

const ESTADOS_TABS = [
  { id: "", label: "Todas", icon: Layers, activeIconCls: "text-slate-800" },
  { id: "CORTE", label: "Corte", icon: Scissors, activeIconCls: "text-orange-500" },
  { id: "CONFECCION", label: "Confección", icon: Shirt, activeIconCls: "text-blue-600" },
  { id: "ENTREGADO", label: "Entregado", icon: PackageCheck, activeIconCls: "text-emerald-600" },
];

export default function OrdenesFiltros({
  q,
  clienteId,
  estadoFiltro,
  clientes,
  vista = "lista",
}: {
  q: string;
  clienteId: string;
  estadoFiltro: string;
  clientes: { id: string; nombre: string }[];
  vista?: "lista" | "tablero";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [prevQ, setPrevQ] = useState(q);
  const [lastPushed, setLastPushed] = useState<string | null>(null);
  const [searchText, setSearchText] = useState(q);

  if (q !== prevQ) {
    setPrevQ(q);
    if (q !== lastPushed) {
      setSearchText(q);
    }
  }

  const navegar = (cambios: Record<string, string>) => {
    const params = new URLSearchParams();
    const valores: Record<string, string> = {
      q: searchText,
      cliente: clienteId,
      estado: estadoFiltro,
      vista: vista === "tablero" ? "tablero" : "",
      ...cambios,
    };
    if ("q" in cambios) {
      setLastPushed(valores.q.trim());
    }
    if (valores.vista === "tablero") {
      valores.estado = "";
    }
    Object.entries(valores).forEach(([k, v]) => v.trim() && params.set(k, v.trim()));
    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  };

  useEffect(() => {
    if (searchText.trim() === q) return;
    const timeout = setTimeout(() => {
      navegar({ q: searchText });
    }, 300);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  const hayFiltros = Boolean(q || clienteId || (vista === "lista" && estadoFiltro));

  return (
    <div className="space-y-2.5">
      {/* Selector de vista (Lista / Tablero) + píldoras de etapa */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 bg-slate-200/70 p-1 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => navegar({ vista: "" })}
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              vista === "lista"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <List className={`w-3.5 h-3.5 ${vista === "lista" ? "text-blue-600" : "text-slate-400"}`} />
            <span>Lista</span>
          </button>
          <button
            type="button"
            onClick={() => navegar({ vista: "tablero", estado: "" })}
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              vista === "tablero"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Columns3 className={`w-3.5 h-3.5 ${vista === "tablero" ? "text-blue-600" : "text-slate-400"}`} />
            <span>Tablero</span>
          </button>
        </div>

        {vista === "lista" ? (
          <div className="flex flex-wrap items-center gap-2 flex-1 sm:justify-end">
            <div className="inline-flex items-center gap-1 overflow-x-auto bg-slate-200/70 p-1 rounded-xl max-w-full no-scrollbar">
              {ESTADOS_TABS.map((tab) => {
                const isActive = estadoFiltro === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => navegar({ estado: tab.id })}
                    className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                      isActive
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 ${
                        isActive ? tab.activeIconCls : "text-slate-400"
                      }`}
                    />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {hayFiltros && (
              <button
                type="button"
                onClick={() => {
                  setLastPushed("");
                  setSearchText("");
                  startTransition(() => {
                    router.push(pathname);
                  });
                }}
                className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors shrink-0 cursor-pointer"
                title="Limpiar filtros"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Limpiar</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-xs font-medium text-slate-500">
              Arrastra una orden entre columnas o usa los botones rápidos
            </span>
            {hayFiltros && (
              <button
                type="button"
                onClick={() => {
                  setLastPushed("");
                  setSearchText("");
                  startTransition(() => {
                    router.push(`${pathname}?vista=tablero`);
                  });
                }}
                className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-0 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors shrink-0 cursor-pointer"
                title="Limpiar filtros"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Limpiar</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Buscador y Selector de Cliente */}
      <div className="bg-white p-2 rounded-2xl shadow-sm border border-slate-200/70 flex flex-col sm:flex-row sm:items-center gap-2">
        <form
          className="relative flex items-center flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            navegar({ q: searchText });
          }}
        >
          <Search
            className={`w-4 h-4 absolute left-3 pointer-events-none ${
              isPending ? "text-blue-500 animate-pulse" : "text-slate-400"
            }`}
          />
          <input
            type="text"
            name="q"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Buscar orden, referencia o cliente..."
            className="w-full bg-transparent border-none focus:ring-0 text-sm outline-none py-2 pl-9 pr-8"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => {
                setSearchText("");
                navegar({ q: "" });
              }}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        <div className="flex gap-2 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
          <select
            value={clienteId}
            onChange={(e) => navegar({ cliente: e.target.value })}
            className="w-full sm:w-52 min-w-0 min-h-[40px] text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700 focus:ring-2 focus:ring-blue-100 focus:border-blue-400 py-2 pl-3 pr-8 outline-none truncate"
          >
            <option value="">Todos los clientes</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
