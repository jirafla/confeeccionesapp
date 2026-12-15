"use client";

import { useState } from "react";
import { FileDown, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import ModalPortal from "@/components/ModalPortal";

export type LiquidacionLoteRow = {
  id: string;
  ordenNombre: string;
  prendaNombre: string | null;
  clienteNombre: string;
  fechaEnvio: string;
  estadoLote: string;
  cantidadAsignada: number;
  mermas: number;
  unidadesPagables: number;
  precioUnitario: number;
  descuentoReproceso: number;
  totalNeto: number;
  totalAbonado: number;
  saldoPendiente: number;
};

const fmtDinero = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

export default function DescargarLiquidacionTallerPdfButton({
  empresaNombre,
  empresaNit,
  tallerNombre,
  tallerTelefono,
  tallerDireccion,
  lotes,
  compact = false,
}: {
  empresaNombre: string;
  empresaNit?: string | null;
  tallerNombre: string;
  tallerTelefono?: string | null;
  tallerDireccion?: string | null;
  lotes: LiquidacionLoteRow[];
  compact?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [soloPendientes, setSoloPendientes] = useState(true);
  const [generando, setGenerando] = useState(false);

  const lotesFiltrados = soloPendientes
    ? lotes.filter((l) => l.saldoPendiente > 0.01)
    : lotes;

  const sumaNeto = lotesFiltrados.reduce((s, l) => s + l.totalNeto, 0);
  const sumaAbonado = lotesFiltrados.reduce((s, l) => s + l.totalAbonado, 0);
  const sumaSaldo = lotesFiltrados.reduce((s, l) => s + l.saldoPendiente, 0);

  const handleDescargar = async () => {
    if (lotesFiltrados.length === 0) {
      toast.error("No hay lotes para incluir con ese filtro.");
      return;
    }

    try {
      setGenerando(true);
      const { jsPDF } = await import("jspdf");

      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const pageW = doc.internal.pageSize.getWidth(); // 210
      const pageH = doc.internal.pageSize.getHeight(); // 297
      const margin = 14;
      const contentW = pageW - margin * 2; // 182
      let y = margin;

      const checkPageBreak = (neededHeight: number) => {
        if (y + neededHeight > pageH - 18) {
          doc.addPage();
          y = margin;
        }
      };

      // Cabecera
      doc.setFillColor(37, 99, 235);
      doc.rect(margin, y, 4, 15, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.setTextColor(15, 23, 42);
      doc.text("LIQUIDACIÓN DE PAGOS A TALLER", margin + 8, y + 6);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      const empresaMeta = empresaNit
        ? `${empresaNombre} · NIT ${empresaNit}`
        : empresaNombre;
      doc.text(empresaMeta, margin + 8, y + 12);

      const fechaHoy = new Date().toLocaleDateString("es-CO", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      doc.setFontSize(8.5);
      doc.text(`Emitido: ${fechaHoy}`, pageW - margin, y + 6, { align: "right" });
      doc.text(
        soloPendientes ? "Filtro: Solo saldos pendientes" : "Filtro: Historial completo",
        pageW - margin,
        y + 11,
        { align: "right" }
      );

      y += 21;

      // Bloque datos del taller
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, y, contentW, 20, 2.5, 2.5, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(`Taller: ${tallerNombre}`, margin + 4, y + 7);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(
        `Teléfono: ${tallerTelefono || "No registrado"}   |   Dirección: ${tallerDireccion || "No registrada"}`,
        margin + 4,
        y + 14
      );

      y += 26;

      // Tabla de lotes
      const cols = [
        { header: "Orden / Prenda", width: 42, align: "left" as const },
        { header: "Envío", width: 19, align: "left" as const },
        { header: "Uds", width: 17, align: "center" as const },
        { header: "Precio U.", width: 21, align: "right" as const },
        { header: "Desc.", width: 18, align: "right" as const },
        { header: "Total Neto", width: 22, align: "right" as const },
        { header: "Abonado", width: 21, align: "right" as const },
        { header: "Saldo", width: 22, align: "right" as const },
      ];

      const drawTableHeader = () => {
        doc.setFillColor(241, 245, 249);
        doc.rect(margin, y, contentW, 8, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(71, 85, 105);

        let x = margin;
        for (const col of cols) {
          const textX =
            col.align === "right"
              ? x + col.width - 2
              : col.align === "center"
              ? x + col.width / 2
              : x + 2;
          doc.text(col.header, textX, y + 5.3, { align: col.align });
          x += col.width;
        }
        y += 8;
      };

      drawTableHeader();

      for (let i = 0; i < lotesFiltrados.length; i++) {
        const row = lotesFiltrados[i];
        const rowH = row.mermas > 0 || row.prendaNombre ? 11 : 8;
        if (y + rowH > pageH - 22) {
          doc.addPage();
          y = margin;
          drawTableHeader();
        }

        if (i % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(margin, y, contentW, rowH, "F");
        }
        doc.setDrawColor(241, 245, 249);
        doc.line(margin, y + rowH, margin + contentW, y + rowH);

        let x = margin;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        const titleTrunc =
          row.ordenNombre.length > 22
            ? `${row.ordenNombre.slice(0, 20)}..`
            : row.ordenNombre;
        doc.text(titleTrunc, x + 2, y + 4.5);

        if (row.prendaNombre) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7);
          doc.setTextColor(100, 116, 139);
          const sub =
            row.prendaNombre.length > 26
              ? `${row.prendaNombre.slice(0, 24)}..`
              : row.prendaNombre;
          doc.text(sub, x + 2, y + 8.5);
        }
        x += cols[0].width;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(71, 85, 105);
        const fEnvio = new Date(row.fechaEnvio).toLocaleDateString("es-CO", {
          day: "2-digit",
          month: "2-digit",
          year: "2-digit",
        });
        doc.text(fEnvio, x + 2, y + 5.2);
        x += cols[1].width;

        doc.setFont("helvetica", "bold");
        doc.setTextColor(15, 23, 42);
        doc.text(`${row.unidadesPagables}`, x + cols[2].width / 2, y + 4.8, {
          align: "center",
        });
        if (row.mermas > 0) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(6.5);
          doc.setTextColor(225, 29, 72);
          doc.text(`-${row.mermas} merma`, x + cols[2].width / 2, y + 8.6, {
            align: "center",
          });
        }
        x += cols[2].width;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(51, 65, 85);
        doc.text(fmtDinero(row.precioUnitario), x + cols[3].width - 2, y + 5.2, {
          align: "right",
        });
        x += cols[3].width;

        doc.text(
          row.descuentoReproceso > 0 ? `-${fmtDinero(row.descuentoReproceso)}` : "$0",
          x + cols[4].width - 2,
          y + 5.2,
          { align: "right" }
        );
        x += cols[4].width;

        doc.setFont("helvetica", "bold");
        doc.setTextColor(15, 23, 42);
        doc.text(fmtDinero(row.totalNeto), x + cols[5].width - 2, y + 5.2, {
          align: "right",
        });
        x += cols[5].width;

        doc.setFont("helvetica", "normal");
        doc.setTextColor(5, 150, 105);
        doc.text(fmtDinero(row.totalAbonado), x + cols[6].width - 2, y + 5.2, {
          align: "right",
        });
        x += cols[6].width;

        doc.setFont("helvetica", "bold");
        doc.setTextColor(row.saldoPendiente > 0 ? 180 : 100, row.saldoPendiente > 0 ? 83 : 116, row.saldoPendiente > 0 ? 9 : 139);
        doc.text(fmtDinero(row.saldoPendiente), x + cols[7].width - 2, y + 5.2, {
          align: "right",
        });

        y += rowH;
      }

      y += 6;
      checkPageBreak(42);

      // Totales finales
      const boxW = 86;
      const boxX = pageW - margin - boxW;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(boxX, y, boxW, 24, 2.5, 2.5, "FD");

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text("Total Neto Lotes:", boxX + 4, y + 6);
      doc.text("Total Abonado:", boxX + 4, y + 12);

      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text(fmtDinero(sumaNeto), boxX + boxW - 4, y + 6, { align: "right" });
      doc.setTextColor(5, 150, 105);
      doc.text(fmtDinero(sumaAbonado), boxX + boxW - 4, y + 12, { align: "right" });

      doc.setDrawColor(203, 213, 225);
      doc.line(boxX + 4, y + 15, boxX + boxW - 4, y + 15);

      doc.setFontSize(10);
      doc.setTextColor(37, 99, 235);
      doc.text("SALDO A PAGAR:", boxX + 4, y + 20.8);
      doc.text(fmtDinero(sumaSaldo), boxX + boxW - 4, y + 20.8, { align: "right" });

      y += 38;
      checkPageBreak(18);

      // Firmas
      doc.setDrawColor(148, 163, 184);
      doc.line(margin + 6, y, margin + 76, y);
      doc.line(pageW - margin - 76, y, pageW - margin - 6, y);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`Autoriza (${empresaNombre})`, margin + 41, y + 5, { align: "center" });
      doc.text(`Recibe conforme (${tallerNombre})`, pageW - margin - 41, y + 5, {
        align: "center",
      });

      const slugTaller = tallerNombre.replace(/[^a-zA-Z0-9_-]+/g, "_");
      doc.save(`Liquidacion_${slugTaller}_${new Date().toISOString().split("T")[0]}.pdf`);
      toast.success("Liquidación PDF descargada.");
      setIsOpen(false);
    } catch (error) {
      console.error("Error generando liquidación PDF:", error);
      toast.error("No se pudo generar el PDF.");
    } finally {
      setGenerando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={
          compact
            ? "inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors shadow-xs cursor-pointer shrink-0"
            : "w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors shadow-sm cursor-pointer"
        }
      >
        <FileDown className="w-4 h-4" />
        Liquidación PDF
      </button>

      {isOpen && (
        <ModalPortal onClose={() => !generando && setIsOpen(false)}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => !generando && setIsOpen(false)}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full max-w-md p-6 animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Liquidación PDF
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {tallerNombre}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={generando}
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2.5">
                <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={soloPendientes}
                    onChange={(e) => setSoloPendientes(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Solo lotes con saldo pendiente
                    </p>
                    <p className="text-xs text-slate-500">
                      Excluye lotes que ya fueron pagados al 100%.
                    </p>
                  </div>
                </label>

                <div className="grid grid-cols-2 gap-3 bg-blue-50/60 border border-blue-100 rounded-xl p-3.5 text-sm">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-blue-700">
                      Lotes incluidos
                    </p>
                    <p className="font-black text-slate-900 text-lg">
                      {lotesFiltrados.length}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-bold uppercase text-blue-700">
                      Saldo Total
                    </p>
                    <p className="font-black text-blue-700 text-lg">
                      {fmtDinero(sumaSaldo)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={generando}
                  onClick={() => setIsOpen(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={generando || lotesFiltrados.length === 0}
                  onClick={handleDescargar}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {generando ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileDown className="w-4 h-4" />
                  )}
                  {generando ? "Generando..." : "Descargar PDF"}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
