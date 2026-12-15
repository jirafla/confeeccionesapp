"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";

const MESES_LARGO = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const DIAS_SEMANA = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

function parseYmd(ymd: string): Date | null {
  if (!ymd) return null;
  const parts = ymd.split("-");
  if (parts.length !== 3) return null;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  const date = new Date(y, m - 1, d);
  if (isNaN(date.getTime())) return null;
  return date;
}

function toYmd(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

function addDaysYmd(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toYmd(d);
}

function formatDisplayDate(ymd: string): string {
  const parsed = parseYmd(ymd);
  if (!parsed) return "";
  return parsed.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function DatePickerField({
  name,
  label,
  value,
  onChange,
  required = false,
  placeholder = "Seleccionar fecha...",
  showQuickPicks = false,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  showQuickPicks?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);

  const initialBase = parseYmd(value) || new Date();
  const [viewYear, setViewYear] = useState(initialBase.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialBase.getMonth());

  const todayYmd = toYmd(new Date());
  const displayValue = formatDisplayDate(value);

  const toggleOpen = () => {
    if (open) {
      setOpen(false);
      return;
    }

    const base = parseYmd(value) || new Date();
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());

    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setDropUp(spaceBelow < 330 && spaceAbove > spaceBelow);
    }
    setOpen(true);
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

  const irMesAnterior = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const irMesSiguiente = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const firstWeekday = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const seleccionarDia = (day: number) => {
    const selected = new Date(viewYear, viewMonth, day);
    onChange(toYmd(selected));
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <input type="hidden" name={name} value={value} />
      <label className="block text-sm font-semibold text-slate-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>

      <div
        className={`flex items-center w-full rounded-xl border transition-all ${
          open
            ? "border-blue-500 bg-white ring-2 ring-blue-100"
            : "border-slate-200 bg-slate-50 hover:bg-white"
        }`}
      >
        <button
          type="button"
          onClick={toggleOpen}
          className="flex-1 min-w-0 flex items-center justify-between gap-2 py-2.5 pl-3 pr-2 text-left text-sm cursor-pointer"
        >
          <span
            className={`truncate ${
              displayValue ? "font-medium text-slate-900" : "text-slate-400"
            }`}
          >
            {displayValue || placeholder}
          </span>
        </button>

        <div className="flex items-center pr-1.5 gap-0.5 shrink-0">
          {!required && value && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              aria-label="Limpiar fecha"
              title="Quitar fecha"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleOpen}
            aria-label={`Abrir calendario para ${label}`}
            title="Seleccionar en calendario"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              open
                ? "bg-blue-50 text-blue-600"
                : "text-slate-500 hover:text-blue-600 hover:bg-blue-50"
            }`}
          >
            <CalendarIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {open && (
        <div
          className={`absolute z-[130] w-72 bg-white rounded-2xl border border-slate-200 shadow-xl p-3.5 animate-in fade-in duration-150 ${
            dropUp ? "bottom-full mb-2" : "top-full mt-2"
          } left-0 sm:left-auto sm:right-0`}
        >
          {/* Cabecera mes y año */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={irMesAnterior}
              aria-label="Mes anterior"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold text-slate-900">
              {MESES_LARGO[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={irMesSiguiente}
              aria-label="Mes siguiente"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Días de la semana */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {DIAS_SEMANA.map((dia) => (
              <div
                key={dia}
                className="text-center text-[10px] font-bold text-slate-400 uppercase py-1"
              >
                {dia}
              </div>
            ))}
          </div>

          {/* Grilla de días */}
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const ymd = toYmd(new Date(viewYear, viewMonth, day));
              const isSelected = value === ymd;
              const isToday = todayYmd === ymd;

              return (
                <button
                  key={ymd}
                  type="button"
                  onClick={() => seleccionarDia(day)}
                  className={`h-8 w-full rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center ${
                    isSelected
                      ? "bg-blue-600 text-white shadow-xs font-bold"
                      : isToday
                      ? "bg-blue-50 text-blue-700 ring-1 ring-blue-300 font-bold hover:bg-blue-100"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Atajos rápidos */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onChange(todayYmd);
                  setOpen(false);
                }}
                className="px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors cursor-pointer"
              >
                Hoy
              </button>
              {showQuickPicks && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(addDaysYmd(3));
                      setOpen(false);
                    }}
                    className="px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    +3 días
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(addDaysYmd(7));
                      setOpen(false);
                    }}
                    className="px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    +7 días
                  </button>
                </>
              )}
            </div>

            {!required && value && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className="px-2 py-1 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
