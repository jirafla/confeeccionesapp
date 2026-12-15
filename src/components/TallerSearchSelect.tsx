"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Factory, Search, Star, X } from "lucide-react";

export type TallerSelectItem = {
  id: string;
  nombre: string;
  destacado?: boolean;
  capacidad?: string | null;
  lotesActivos?: number;
  prendasActivas?: number;
  disabled?: boolean;
};

function normalizarTexto(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function getCapLabel(cap?: string | null) {
  if (cap === "ALTA") return "Alta";
  if (cap === "MEDIA") return "Media";
  if (cap === "BAJA") return "Baja";
  return null;
}

export default function TallerSearchSelect({
  name,
  label = "Seleccionar Taller",
  talleres,
  value,
  onChange,
  placeholder = "Buscar y seleccionar taller...",
  required = true,
  showWorkloadSummary = true,
}: {
  name: string;
  label?: string;
  talleres: TallerSelectItem[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  required?: boolean;
  showWorkloadSummary?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const [search, setSearch] = useState("");

  const seleccionado = talleres.find((t) => t.id === value);
  const queryNorm = normalizarTexto(search.trim());
  const filtrados = queryNorm
    ? talleres.filter((t) => normalizarTexto(t.nombre).includes(queryNorm))
    : talleres;

  const toggleOpen = () => {
    if (open) {
      setOpen(false);
      return;
    }

    setSearch("");
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setDropUp(spaceBelow < 280 && spaceAbove > spaceBelow);
    }
    setOpen(true);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [open]);

  const handleSelect = (item: TallerSelectItem) => {
    if (item.disabled) return;
    onChange(item.id);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <input type="hidden" name={name} value={value} />
      {label && (
        <label className="block text-sm font-semibold text-slate-700 mb-1">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}

      <button
        type="button"
        onClick={toggleOpen}
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border py-2.5 px-3 text-left text-sm transition-all cursor-pointer ${
          open
            ? "border-blue-500 bg-white ring-2 ring-blue-100"
            : "border-slate-200 bg-slate-50 hover:bg-white"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {seleccionado ? (
            <>
              <Factory
                className={`w-4 h-4 shrink-0 ${
                  seleccionado.destacado ? "text-amber-500" : "text-blue-600"
                }`}
              />
              <span className="font-semibold text-slate-900 truncate">
                {seleccionado.nombre}
              </span>
              {seleccionado.destacado && (
                <Star className="w-3.5 h-3.5 text-amber-500 fill-current shrink-0" />
              )}
              {getCapLabel(seleccionado.capacidad) && (
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600 text-[10px] font-bold shrink-0">
                  {getCapLabel(seleccionado.capacidad)}
                </span>
              )}
            </>
          ) : (
            <>
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="text-slate-400 truncate">{placeholder}</span>
            </>
          )}
        </div>

        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-blue-600" : ""
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute z-[130] w-full bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden animate-in fade-in duration-150 ${
            dropUp ? "bottom-full mb-2" : "top-full mt-2"
          }`}
        >
          {/* Buscador interno */}
          <div className="p-2 border-b border-slate-100 bg-slate-50/70">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const firstEnabled = filtrados.find((t) => !t.disabled);
                    if (firstEnabled) handleSelect(firstEnabled);
                  }
                }}
                placeholder={`Buscar entre ${talleres.length} talleres...`}
                className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    inputRef.current?.focus();
                  }}
                  aria-label="Limpiar búsqueda de taller"
                  className="absolute right-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Lista filtrada */}
          <ul className="max-h-60 overflow-y-auto divide-y divide-slate-100/80 py-1">
            {filtrados.length === 0 ? (
              <li className="py-6 px-4 text-center text-xs text-slate-400">
                No se encontraron talleres con &ldquo;{search}&rdquo;.
              </li>
            ) : (
              filtrados.map((t) => {
                const isSelected = t.id === value;
                const capText = getCapLabel(t.capacidad);
                const tieneCarga =
                  t.lotesActivos !== undefined && t.lotesActivos > 0;
                const muestraCarga = t.lotesActivos !== undefined;

                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      disabled={t.disabled}
                      onClick={() => handleSelect(t)}
                      className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                        t.disabled
                          ? "opacity-45 cursor-not-allowed bg-slate-50"
                          : isSelected
                          ? "bg-blue-50/80 text-blue-900 cursor-pointer"
                          : "hover:bg-slate-50 text-slate-800 cursor-pointer"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {t.destacado && (
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-current shrink-0" />
                          )}
                          <span className="text-sm font-semibold truncate">
                            {t.nombre}
                          </span>
                          {capText && (
                            <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">
                              Cap. {capText}
                            </span>
                          )}
                        </div>
                        {muestraCarga && (
                          <p
                            className={`text-[11px] mt-0.5 ${
                              tieneCarga ? "text-blue-600 font-medium" : "text-emerald-600"
                            }`}
                          >
                            {tieneCarga
                              ? `${t.lotesActivos} ${
                                  t.lotesActivos === 1 ? "lote" : "lotes"
                                } activos (${t.prendasActivas || 0} uds)`
                              : "Disponible (sin lotes activos)"}
                          </p>
                        )}
                      </div>

                      {isSelected && (
                        <Check className="w-4 h-4 text-blue-600 shrink-0" />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}

      {showWorkloadSummary && seleccionado && seleccionado.lotesActivos !== undefined && (
        <div className="mt-1.5 flex items-center gap-2 text-[11px]">
          {seleccionado.lotesActivos > 0 ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold bg-blue-50 text-blue-700">
              Carga actual: {seleccionado.lotesActivos}{" "}
              {seleccionado.lotesActivos === 1 ? "lote" : "lotes"} (
              {seleccionado.prendasActivas || 0} uds)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold bg-emerald-50 text-emerald-700">
              Taller disponible (sin lotes activos)
            </span>
          )}
        </div>
      )}
    </div>
  );
}
