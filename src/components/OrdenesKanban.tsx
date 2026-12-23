"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Factory,
  GripVertical,
  PackageCheck,
  Plus,
  RotateCcw,
  Scissors,
  X,
} from "lucide-react";
import type { InsumoItem, VarianteDisponible } from "@/lib/ordenes";
import type { TallerConCarga } from "@/lib/talleres";
import { devolverOrdenACorte } from "@/app/actions/ordenesActions";
import ModalPortal from "@/components/ModalPortal";
import AvanzarAConfeccionForm from "@/app/(dashboard)/ordenes/[id]/AvanzarAConfeccionForm";
import AsignarTallerModal from "@/app/(dashboard)/ordenes/[id]/AsignarTallerModal";
import EntregarClienteModal from "@/app/(dashboard)/ordenes/[id]/EntregarClienteModal";

export type OrdenKanbanColumnId =
  | "CORTE"
  | "POR_ASIGNAR"
  | "EN_TALLERES"
  | "ENTREGADO";

export interface OrdenKanbanItem {
  id: string;
  nombre: string;
  referenciaCodigo: string;
  prendaNombre: string | null;
  disenoArchivoUrl: string | null;
  clienteNombre: string;
  estado: string;
  cantidadTotal: number;
  fechaCreacionStr: string;
  fechaEntregadoStr: string | null;
  variantes: { cantidad: number | null; detalle: string }[];
  insumos: InsumoItem[];
  variantesDisponibles: VarianteDisponible[];
  insumosOverrides: Record<string, string>;
  asignadas: number;
  pendientesPorAsignar: number;
  buenas: number;
  reprocesos: number;
  mermas: number;
  entregadasAlCliente: number;
  disponiblesParaEntregar: number;
  lotesPendientes: number;
  tieneAsignaciones: boolean;
  talleresResumen: { nombre: string; cantidad: number; pendientes: number }[];
  estadoFechaUrgente: {
    label: string;
    badgeClass: string;
    dotClass: string;
    urgent: boolean;
  } | null;
}

type ModalActivo =
  | { tipo: "CORTE_A_CONFECCION"; orden: OrdenKanbanItem }
  | { tipo: "ASIGNAR_TALLER"; orden: OrdenKanbanItem }
  | { tipo: "ENTREGAR_CLIENTE"; orden: OrdenKanbanItem }
  | { tipo: "DEVOLVER_A_CORTE"; orden: OrdenKanbanItem }
  | null;

const COLUMNAS: {
  id: OrdenKanbanColumnId;
  titulo: string;
  shortLabel: string;
  subtitulo: string;
  dropLabel: string;
  icon: typeof Scissors;
  headerBg: string;
  badgeCls: string;
  dotCls: string;
  dropValidCls: string;
}[] = [
  {
    id: "CORTE",
    titulo: "En Corte",
    shortLabel: "Corte",
    subtitulo: "Pendientes de cortar",
    dropLabel: "Soltar para devolver a Corte",
    icon: Scissors,
    headerBg: "bg-orange-50/80 border-orange-200/70",
    badgeCls: "bg-orange-100 text-orange-800",
    dotCls: "bg-orange-500",
    dropValidCls: "border-orange-400 bg-orange-50/50 ring-2 ring-orange-200",
  },
  {
    id: "POR_ASIGNAR",
    titulo: "Por asignar taller",
    shortLabel: "Sin taller",
    subtitulo: "Cortadas sin taller",
    dropLabel: "Soltar para confirmar corte",
    icon: Clock,
    headerBg: "bg-amber-50/80 border-amber-200/70",
    badgeCls: "bg-amber-100 text-amber-800",
    dotCls: "bg-amber-500",
    dropValidCls: "border-amber-400 bg-amber-50/50 ring-2 ring-amber-200",
  },
  {
    id: "EN_TALLERES",
    titulo: "En Talleres",
    shortLabel: "Talleres",
    subtitulo: "En confección satélite",
    dropLabel: "Soltar para asignar taller",
    icon: Factory,
    headerBg: "bg-blue-50/80 border-blue-200/70",
    badgeCls: "bg-blue-100 text-blue-800",
    dotCls: "bg-blue-500",
    dropValidCls: "border-blue-400 bg-blue-50/50 ring-2 ring-blue-200",
  },
  {
    id: "ENTREGADO",
    titulo: "Entregadas",
    shortLabel: "Entregadas",
    subtitulo: "Cerradas este mes",
    dropLabel: "Soltar para entregar al cliente",
    icon: PackageCheck,
    headerBg: "bg-emerald-50/80 border-emerald-200/70",
    badgeCls: "bg-emerald-100 text-emerald-800",
    dotCls: "bg-emerald-500",
    dropValidCls: "border-emerald-400 bg-emerald-50/50 ring-2 ring-emerald-200",
  },
];

function getColumnaOrden(orden: OrdenKanbanItem): OrdenKanbanColumnId {
  if (orden.estado === "CORTE") return "CORTE";
  if (orden.estado === "ENTREGADO") return "ENTREGADO";
  return orden.tieneAsignaciones || orden.asignadas > 0
    ? "EN_TALLERES"
    : "POR_ASIGNAR";
}

function esDropValido(
  origen: OrdenKanbanColumnId,
  destino: OrdenKanbanColumnId,
  orden: OrdenKanbanItem
): boolean {
  if (origen === destino) return false;
  if (origen === "CORTE" && destino === "POR_ASIGNAR") return true;
  if (origen === "POR_ASIGNAR" && destino === "EN_TALLERES") return true;
  if (
    origen === "POR_ASIGNAR" &&
    destino === "CORTE" &&
    !orden.tieneAsignaciones &&
    orden.entregadasAlCliente === 0
  ) {
    return true;
  }
  if (origen === "EN_TALLERES" && destino === "ENTREGADO") {
    return orden.disponiblesParaEntregar > 0 || orden.entregadasAlCliente > 0;
  }
  return false;
}

export default function OrdenesKanban({
  ordenes,
  talleres,
  mostrarPrecios,
  totalEntregadasHistorico,
  nombreMesActual,
}: {
  ordenes: OrdenKanbanItem[];
  talleres: TallerConCarga[];
  mostrarPrecios: boolean;
  totalEntregadasHistorico: number;
  nombreMesActual: string;
}) {
  const router = useRouter();
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<OrdenKanbanColumnId | null>(null);
  const [mobileCol, setMobileCol] = useState<OrdenKanbanColumnId>("CORTE");
  const [modalActivo, setModalActivo] = useState<ModalActivo>(null);
  const [devolviendo, setDevolviendo] = useState(false);

  const grupos: Record<OrdenKanbanColumnId, OrdenKanbanItem[]> = {
    CORTE: [],
    POR_ASIGNAR: [],
    EN_TALLERES: [],
    ENTREGADO: [],
  };

  for (const o of ordenes) {
    grupos[getColumnaOrden(o)].push(o);
  }

  const draggingOrden = draggingId
    ? ordenes.find((o) => o.id === draggingId) || null
    : null;

  const solicitarTransicion = (
    orden: OrdenKanbanItem,
    destino: OrdenKanbanColumnId
  ) => {
    const origen = getColumnaOrden(orden);
    if (origen === destino) return;

    if (origen === "CORTE") {
      if (destino === "POR_ASIGNAR") {
        setModalActivo({ tipo: "CORTE_A_CONFECCION", orden });
      } else {
        toast.info(
          "Primero confirma el corte soltando la orden en 'Por asignar taller'."
        );
      }
      return;
    }

    if (origen === "POR_ASIGNAR") {
      if (destino === "EN_TALLERES") {
        if (talleres.length === 0) {
          toast.error("Registra al menos un taller antes de asignar un lote.");
          return;
        }
        setModalActivo({ tipo: "ASIGNAR_TALLER", orden });
      } else if (destino === "CORTE") {
        setModalActivo({ tipo: "DEVOLVER_A_CORTE", orden });
      } else {
        toast.info(
          "Primero debes asignar talleres y recibir prendas antes de entregar al cliente."
        );
      }
      return;
    }

    if (origen === "EN_TALLERES") {
      if (destino === "ENTREGADO") {
        if (orden.buenas === 0 && orden.entregadasAlCliente === 0) {
          toast.error(
            `Aún no has recibido prendas buenas de los talleres para ${orden.nombre}.`,
            {
              action: {
                label: "Abrir orden",
                onClick: () => router.push(`/ordenes/${orden.id}`),
              },
            }
          );
          return;
        }
        setModalActivo({ tipo: "ENTREGAR_CLIENTE", orden });
      } else {
        toast.info(
          "Esta orden ya tiene lotes asignados en talleres y no puede devolverse."
        );
      }
      return;
    }

    toast.info("Las órdenes entregadas no pueden moverse a una etapa anterior.");
  };

  const confirmarDevolucionCorte = async () => {
    if (!modalActivo || modalActivo.tipo !== "DEVOLVER_A_CORTE") return;
    setDevolviendo(true);
    const res = await devolverOrdenACorte(modalActivo.orden.id);
    setDevolviendo(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success(`Orden ${modalActivo.orden.nombre} devuelta a Corte.`);
      setModalActivo(null);
      router.refresh();
    }
  };

  const entregadasMesCount = grupos.ENTREGADO.length;
  const hayMasEntregadasHistorico = totalEntregadasHistorico > entregadasMesCount;

  const renderCard = (orden: OrdenKanbanItem, colId: OrdenKanbanColumnId) => {
    const isDraggable = colId !== "ENTREGADO";
    const isBeingDragged = draggingId === orden.id;
    const detailHref =
      colId === "ENTREGADO"
        ? `/ordenes/${orden.id}/resumen`
        : `/ordenes/${orden.id}`;
    const pctAsignado =
      orden.cantidadTotal > 0
        ? Math.min(100, Math.round((orden.asignadas / orden.cantidadTotal) * 100))
        : 0;
    const pctRecibido =
      orden.cantidadTotal > 0
        ? Math.min(100, Math.round((orden.buenas / orden.cantidadTotal) * 100))
        : 0;
    const puedeEntregar =
      orden.disponiblesParaEntregar > 0 || orden.entregadasAlCliente > 0;

    return (
      <article
        key={orden.id}
        draggable={isDraggable}
        onDragStart={(e) => {
          if (!isDraggable) return;
          setDraggingId(orden.id);
          e.dataTransfer.setData("text/plain", orden.id);
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragEnd={() => {
          setDraggingId(null);
          setDragOverCol(null);
        }}
        className={`bg-white rounded-2xl border p-3.5 shadow-2xs transition-all space-y-3 ${
          isDraggable ? "cursor-grab active:cursor-grabbing" : ""
        } ${
          isBeingDragged
            ? "opacity-45 scale-[0.98] border-blue-400 shadow-md"
            : "border-slate-200/80 hover:border-blue-300 hover:shadow-sm"
        }`}
      >
        {/* Top row */}
        <div className="flex items-start gap-2.5">
          {isDraggable && (
            <GripVertical
              className="w-4 h-4 text-slate-300 mt-1 shrink-0 hidden md:block"
              aria-hidden="true"
            />
          )}

          <Link
            href={detailHref}
            draggable={false}
            className="w-11 h-11 rounded-xl overflow-hidden bg-slate-100 border border-slate-100 shrink-0 flex items-center justify-center"
          >
            {orden.disenoArchivoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={orden.disenoArchivoUrl}
                alt={orden.nombre}
                className="w-full h-full object-cover"
                draggable={false}
              />
            ) : (
              <span className="text-[10px] font-bold uppercase text-slate-400 px-1 truncate">
                {orden.referenciaCodigo.slice(0, 4)}
              </span>
            )}
          </Link>

          <div className="flex-1 min-w-0">
            <Link
              href={detailHref}
              draggable={false}
              className="font-extrabold text-sm text-slate-900 hover:text-blue-600 transition-colors block truncate leading-tight"
              title={orden.nombre}
            >
              {orden.nombre}
            </Link>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {orden.clienteNombre}
            </p>
            <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-slate-400">
              <span className="text-slate-700 font-bold tabular">
                {orden.cantidadTotal} uds
              </span>
              <span>·</span>
              <span>
                {colId === "ENTREGADO" && orden.fechaEntregadoStr
                  ? orden.fechaEntregadoStr
                  : orden.fechaCreacionStr}
              </span>
            </div>
          </div>
        </div>

        {/* Colores / variantes */}
        {orden.variantes.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {orden.variantes.slice(0, 3).map((v, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100/90 text-[10px] font-semibold text-slate-700 max-w-[120px] truncate"
              >
                {v.cantidad !== null && (
                  <span className="font-bold text-slate-900">{v.cantidad}x</span>
                )}
                <span className="truncate">{v.detalle}</span>
              </span>
            ))}
            {orden.variantes.length > 3 && (
              <span className="text-[10px] font-bold text-slate-400 px-1 py-0.5">
                +{orden.variantes.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Estado interno de talleres (Columna 3) */}
        {colId === "EN_TALLERES" && (
          <div className="space-y-2 pt-1 border-t border-slate-100">
            <div className="flex flex-wrap gap-1">
              {orden.talleresResumen.slice(0, 3).map((t, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-bold max-w-full truncate"
                  title={`${t.nombre}: ${t.cantidad} uds`}
                >
                  <Factory className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">{t.nombre}</span>
                  <span className="text-blue-500">({t.cantidad})</span>
                </span>
              ))}
              {orden.talleresResumen.length > 3 && (
                <span className="text-[10px] font-bold text-slate-400 px-1">
                  +{orden.talleresResumen.length - 3}
                </span>
              )}
            </div>

            {orden.estadoFechaUrgente?.urgent && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${orden.estadoFechaUrgente.badgeClass}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${orden.estadoFechaUrgente.dotClass}`}
                />
                {orden.estadoFechaUrgente.label}
              </span>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 tabular">
                <span>
                  Asig: <strong className="text-slate-700">{orden.asignadas}</strong>/
                  {orden.cantidadTotal}
                </span>
                <div className="flex items-center gap-1.5">
                  <span>
                    Recib: <strong className="text-emerald-700">{orden.buenas}</strong>
                  </span>
                  <span className="text-slate-400">{pctRecibido}%</span>
                </div>
              </div>
              <div className="relative w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-blue-200 rounded-full transition-all"
                  style={{ width: `${pctAsignado}%` }}
                />
                <div
                  className={`absolute inset-y-0 left-0 rounded-full transition-all ${
                    pctRecibido >= 100 ? "bg-emerald-500" : "bg-blue-600"
                  }`}
                  style={{ width: `${pctRecibido}%` }}
                />
              </div>
            </div>

            {orden.pendientesPorAsignar > 0 && (
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200/70 rounded-lg px-2 py-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="truncate">
                  Faltan {orden.pendientesPorAsignar} uds por asignar
                </span>
              </div>
            )}

            {orden.disponiblesParaEntregar > 0 && (
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/70 rounded-lg px-2 py-1">
                <PackageCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">
                  {orden.disponiblesParaEntregar} listas para entregar
                </span>
              </div>
            )}
          </div>
        )}

        {/* Acciones rápidas 1-toque */}
        {colId === "CORTE" && (
          <button
            type="button"
            onClick={() => solicitarTransicion(orden, "POR_ASIGNAR")}
            className="w-full min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-800 text-xs font-bold transition-colors cursor-pointer"
          >
            <span>Confirmar corte</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}

        {colId === "POR_ASIGNAR" && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => solicitarTransicion(orden, "EN_TALLERES")}
              className="flex-1 min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Factory className="w-3.5 h-3.5" />
              <span>Asignar taller</span>
            </button>
            <button
              type="button"
              onClick={() => solicitarTransicion(orden, "CORTE")}
              title="Devolver a Corte"
              aria-label="Devolver a Corte"
              className="min-h-[34px] w-9 inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {colId === "EN_TALLERES" && (orden.pendientesPorAsignar > 0 || puedeEntregar) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {orden.pendientesPorAsignar > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (talleres.length === 0) {
                    toast.error("Registra al menos un taller antes de asignar un lote.");
                    return;
                  }
                  setModalActivo({ tipo: "ASIGNAR_TALLER", orden });
                }}
                className="flex-1 min-h-[34px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Asignar taller</span>
              </button>
            )}
            {puedeEntregar && (
              <button
                type="button"
                onClick={() => solicitarTransicion(orden, "ENTREGADO")}
                className="flex-1 min-h-[34px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                <PackageCheck className="w-3.5 h-3.5" />
                <span>Entregar</span>
              </button>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-4">
      {/* Selector de columna en móvil */}
      <div className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-1">
        {COLUMNAS.map((col) => {
          const active = mobileCol === col.id;
          const count = grupos[col.id].length;
          return (
            <button
              key={col.id}
              type="button"
              onClick={() => setMobileCol(col.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                active
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  active ? "bg-white" : col.dotCls
                }`}
              />
              <span>{col.shortLabel}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Columnas Kanban */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
        {COLUMNAS.map((col) => {
          const Icon = col.icon;
          const items = grupos[col.id];
          const isOver = dragOverCol === col.id;
          const origenDrag = draggingOrden ? getColumnaOrden(draggingOrden) : null;
          const dropPermitido =
            draggingOrden && origenDrag
              ? esDropValido(origenDrag, col.id, draggingOrden)
              : false;

          return (
            <section
              key={col.id}
              onDragOver={(e) => {
                if (!draggingOrden) return;
                e.preventDefault();
                if (dragOverCol !== col.id) setDragOverCol(col.id);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDragOverCol((prev) => (prev === col.id ? null : prev));
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                const droppedId =
                  e.dataTransfer.getData("text/plain") || draggingId;
                setDragOverCol(null);
                setDraggingId(null);
                if (!droppedId) return;
                const orden = ordenes.find((o) => o.id === droppedId);
                if (!orden) return;
                solicitarTransicion(orden, col.id);
              }}
              className={`${
                mobileCol === col.id ? "flex" : "hidden md:flex"
              } flex-col rounded-2xl border overflow-hidden transition-all min-h-[240px] xl:max-h-[calc(100vh-250px)] ${
                isOver && draggingOrden && origenDrag !== col.id
                  ? dropPermitido
                    ? col.dropValidCls
                    : "border-rose-300 bg-rose-50/40 ring-2 ring-rose-100"
                  : "bg-slate-100/75 border-slate-200/80"
              }`}
            >
              {/* Cabecera de columna */}
              <div
                className={`px-3.5 py-3 border-b flex items-center justify-between gap-2 shrink-0 ${col.headerBg}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className="w-4 h-4 text-slate-700 shrink-0" />
                  <div className="min-w-0">
                    <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wide truncate">
                      {col.titulo}
                    </h2>
                    <p className="text-[10px] font-medium text-slate-500 truncate">
                      {col.id === "ENTREGADO"
                        ? `Entregadas en ${nombreMesActual}`
                        : col.subtitulo}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold tabular shrink-0 ${col.badgeCls}`}
                >
                  {items.length}
                </span>
              </div>

              {/* Cuerpo */}
              <div className="p-2.5 space-y-2.5 flex-1 overflow-y-auto">
                {draggingOrden && origenDrag !== col.id && dropPermitido && (
                  <div
                    className={`rounded-xl border border-dashed px-3 py-2 text-center text-[11px] font-bold transition-all ${
                      isOver
                        ? "border-blue-500 bg-white text-blue-700 shadow-xs"
                        : "border-slate-300 bg-white/60 text-slate-500"
                    }`}
                  >
                    {col.dropLabel}
                  </div>
                )}

                {isOver && draggingOrden && origenDrag !== col.id && !dropPermitido && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-center text-[11px] font-bold text-rose-700">
                    No se puede mover aquí directamente
                  </div>
                )}

                {items.map((o) => renderCard(o, col.id))}

                {items.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-300/80 bg-white/50 px-3 py-8 text-center">
                    <p className="text-xs font-medium text-slate-400">
                      {isOver && dropPermitido
                        ? col.dropLabel
                        : "Sin órdenes en esta etapa"}
                    </p>
                  </div>
                )}

                {col.id === "ENTREGADO" && hayMasEntregadasHistorico && (
                  <Link
                    href="/ordenes?estado=ENTREGADO"
                    className="block text-center text-[11px] font-bold text-emerald-700 hover:text-emerald-800 bg-white/80 hover:bg-white border border-emerald-200/70 rounded-xl px-3 py-2 transition-colors"
                  >
                    Ver historial completo ({totalEntregadasHistorico}) →
                  </Link>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* MODALES GUIADOS */}
      {modalActivo?.tipo === "CORTE_A_CONFECCION" && (
        <ModalPortal onClose={() => setModalActivo(null)}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => setModalActivo(null)}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 bg-white flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <div className="min-w-0">
                  <h3 className="font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2 truncate">
                    <Scissors className="w-5 h-5 text-orange-500 shrink-0" />
                    <span className="truncate">
                      Confirmar Corte · {modalActivo.orden.nombre}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    {modalActivo.orden.clienteNombre} · {modalActivo.orden.cantidadTotal}{" "}
                    prendas pedidas
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalActivo(null)}
                  aria-label="Cerrar"
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5 sm:p-6">
                <AvanzarAConfeccionForm
                  ordenId={modalActivo.orden.id}
                  cantidadTotal={modalActivo.orden.cantidadTotal}
                  variantes={modalActivo.orden.variantes}
                  mostrarPrecios={mostrarPrecios}
                  inModal={true}
                  onSuccess={() => {
                    toast.success(
                      `Orden ${modalActivo.orden.nombre} movida a 'Por asignar taller'.`
                    );
                    setModalActivo(null);
                  }}
                />
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {modalActivo?.tipo === "ASIGNAR_TALLER" && (
        <AsignarTallerModal
          key={`asignar-${modalActivo.orden.id}-${modalActivo.orden.pendientesPorAsignar}`}
          ordenId={modalActivo.orden.id}
          talleres={talleres}
          pendientes={modalActivo.orden.pendientesPorAsignar}
          isFirst={!modalActivo.orden.tieneAsignaciones}
          mostrarPrecios={mostrarPrecios}
          insumos={modalActivo.orden.insumos}
          variantesOrden={modalActivo.orden.variantes}
          variantesDisponibles={modalActivo.orden.variantesDisponibles}
          insumosOverrides={modalActivo.orden.insumosOverrides}
          defaultOpen={true}
          hideTrigger={true}
          onCloseModal={() => setModalActivo(null)}
        />
      )}

      {modalActivo?.tipo === "ENTREGAR_CLIENTE" && (
        <EntregarClienteModal
          key={`entregar-${modalActivo.orden.id}-${modalActivo.orden.disponiblesParaEntregar}`}
          ordenId={modalActivo.orden.id}
          nombre={modalActivo.orden.nombre}
          cliente={modalActivo.orden.clienteNombre}
          buenas={modalActivo.orden.buenas}
          reprocesos={modalActivo.orden.reprocesos}
          mermas={modalActivo.orden.mermas}
          cantidadTotal={modalActivo.orden.cantidadTotal}
          entregadasAlCliente={modalActivo.orden.entregadasAlCliente}
          disponiblesParaEntregar={modalActivo.orden.disponiblesParaEntregar}
          lotesPendientes={modalActivo.orden.lotesPendientes}
          sinAsignar={modalActivo.orden.pendientesPorAsignar}
          defaultOpen={true}
          hideTrigger={true}
          onCloseModal={() => setModalActivo(null)}
        />
      )}

      {modalActivo?.tipo === "DEVOLVER_A_CORTE" && (
        <ModalPortal onClose={() => !devolviendo && setModalActivo(null)}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => !devolviendo && setModalActivo(null)}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full sm:max-w-md p-6 space-y-4 animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    ¿Devolver {modalActivo.orden.nombre} a Corte?
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                    Como aún no tiene lotes asignados a talleres ni entregas, puedes
                    devolverla a <strong>En Corte</strong> para corregir datos.
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={devolviendo}
                  onClick={() => setModalActivo(null)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={devolviendo}
                  onClick={confirmarDevolucionCorte}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {devolviendo ? "Devolviendo..." : "Sí, devolver a Corte"}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
