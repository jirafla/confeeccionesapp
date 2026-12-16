import Link from "next/link";
import { Crown } from "lucide-react";

export default function QuotaStripFree({
  label,
  usado,
  limite,
}: {
  label: string;
  usado: number;
  limite: number;
}) {
  const pct = limite > 0 ? Math.min(100, Math.round((usado / limite) * 100)) : 100;
  const alcanzado = usado >= limite;

  return (
    <div
      className={`rounded-2xl px-4 py-3 border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
        alcanzado
          ? "bg-amber-50/80 border-amber-200/80"
          : "bg-white border-slate-200/80 shadow-xs"
      }`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
            alcanzado
              ? "bg-amber-200/80 text-amber-900"
              : "bg-slate-100 text-slate-700"
          }`}
        >
          <Crown className="w-3 h-3" />
          Plan Free
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700 truncate">
              {label}
            </span>
            <span
              className={`font-black shrink-0 ${
                alcanzado ? "text-amber-800" : "text-slate-900"
              }`}
            >
              {usado} / {limite}
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden mt-1.5">
            <div
              className={`h-full rounded-full transition-all ${
                alcanzado ? "bg-amber-500" : "bg-blue-600"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      <Link
        href="/configuracion?tab=plan"
        className="text-xs font-bold text-indigo-700 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-xl transition-colors shrink-0 text-center"
      >
        {alcanzado ? "Desbloquear con Premium" : "Subir a Premium"}
      </Link>
    </div>
  );
}
