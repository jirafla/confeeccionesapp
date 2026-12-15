"use client";

import { useState } from "react";
import { Plus, ReceiptText, X } from "lucide-react";
import { toast } from "sonner";
import ModalPortal from "@/components/ModalPortal";
import DatePickerField from "@/components/DatePickerField";
import { crearGastoOperativo } from "@/app/actions/finanzasActions";
import { CATEGORIAS_GASTO, CategoriaGastoId } from "@/lib/finanzas";

export default function NuevoGastoModal({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [concepto, setConcepto] = useState("");
  const [categoria, setCategoria] = useState<CategoriaGastoId>("ARRIENDO");
  const [monto, setMonto] = useState("");
  const [nota, setNota] = useState("");
  const [fecha, setFecha] = useState(() => new Date().toISOString().split("T")[0]);

  const abrirModal = () => {
    setConcepto("");
    setCategoria("ARRIENDO");
    setMonto("");
    setNota("");
    setFecha(new Date().toISOString().split("T")[0]);
    setIsOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        title="Registrar gasto operativo"
        aria-label="Registrar gasto operativo"
        className={
          compact
            ? "inline-flex items-center justify-center gap-2 bg-blue-600 text-white p-2.5 sm:px-4 sm:py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm cursor-pointer shrink-0"
            : "inline-flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm cursor-pointer shrink-0"
        }
      >
        <Plus className="w-5 h-5 sm:w-4 sm:h-4" />
        <span className={compact ? "hidden sm:inline" : ""}>Registrar Gasto</span>
      </button>

      {isOpen && (
        <ModalPortal onClose={() => !isPending && setIsOpen(false)}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => !isPending && setIsOpen(false)}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full max-w-lg max-h-[92vh] overflow-hidden flex flex-col animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 p-4 sm:px-6 border-b border-slate-100 shrink-0">
                <div className="min-w-0">
                  <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                    <ReceiptText className="w-5 h-5 text-blue-600 shrink-0" />
                    <span>Registrar Gasto Operativo</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Arriendo, nómina, compras de telas/insumos, transporte o servicios.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setIsOpen(false)}
                  className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                action={async (formData) => {
                  setIsPending(true);
                  const res = await crearGastoOperativo(formData);
                  setIsPending(false);
                  if (res?.error) {
                    toast.error(res.error);
                  } else {
                    toast.success("Gasto operativo registrado.");
                    setIsOpen(false);
                  }
                }}
                className="p-5 sm:p-6 overflow-y-auto space-y-4"
              >
                <input type="hidden" name="categoria" value={categoria} />

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Concepto / Descripción <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="concepto"
                    required
                    value={concepto}
                    onChange={(e) => setConcepto(e.target.value)}
                    placeholder="Ej. Arriendo bodega diciembre, Rollo de tela..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm font-semibold text-slate-900 py-2.5 px-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Categoría
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {CATEGORIAS_GASTO.map((cat) => {
                      const active = categoria === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setCategoria(cat.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border text-left transition-all cursor-pointer truncate ${
                            active
                              ? "border-blue-600 bg-blue-50/90 text-blue-800 ring-2 ring-blue-100"
                              : "border-slate-200 bg-slate-50/60 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Monto ($) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="monto"
                      required
                      min="1"
                      step="1"
                      value={monto}
                      onChange={(e) => setMonto(e.target.value)}
                      placeholder="Ej. 850000"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm font-bold text-slate-900 py-2 px-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                  <DatePickerField
                    name="fecha"
                    label="Fecha del gasto"
                    value={fecha}
                    onChange={setFecha}
                    required={true}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nota / Factura (opcional)
                  </label>
                  <input
                    type="text"
                    name="nota"
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                    placeholder="Ej. Transferencia Bancolombia, recibo #402"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 py-2 px-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setIsOpen(false)}
                    className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {isPending ? "Guardando..." : "Guardar Gasto"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
