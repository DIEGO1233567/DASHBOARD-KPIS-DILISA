import React, { useState, useEffect } from 'react';
import {
  SocRecord,
  formatCurrency,
  getNumberColor,
  getPeriodFullTitle,
} from '../data/imssData';
import {
  BitacoraEntry,
  getStoredBitacora,
  addBitacoraEntry,
  removeBitacoraEntry,
} from '../data/bitacoraStorage';
import {
  X,
  ClipboardPenLine,
  User,
  Calendar,
  FileCheck2,
  Trash2,
  Send,
  Building2,
  FileText,
  Clock,
  Sparkles,
} from 'lucide-react';

interface BitacoraModalProps {
  soc: SocRecord | null;
  onClose: () => void;
  selectedPeriod?: string;
  onJustificationUpdated?: () => void;
}

export const BitacoraModal: React.FC<BitacoraModalProps> = ({
  soc,
  onClose,
  selectedPeriod = 'b4',
  onJustificationUpdated,
}) => {
  const [entries, setEntries] = useState<BitacoraEntry[]>([]);
  const [contralorNombre, setContralorNombre] = useState<string>('');
  const [folioSoporte, setFolioSoporte] = useState<string>('');
  const [explicacion, setExplicacion] = useState<string>('');
  const [isSuccessMessageVisible, setIsSuccessMessageVisible] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    if (soc) {
      setContralorNombre(soc.responsable || '');
      loadEntries();
    }
  }, [soc]);

  const loadEntries = () => {
    if (!soc) return;
    const all = getStoredBitacora();
    const socEntries = all.filter((e) => e.soc === soc.soc);
    setEntries(socEntries);
  };

  if (!soc) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!explicacion.trim()) {
      setErrorMsg('Por favor ingrese la explicación de la diferencia.');
      return;
    }

    addBitacoraEntry({
      soc: soc.soc,
      period: selectedPeriod,
      contralor: contralorNombre.trim() || soc.responsable,
      explicacion: explicacion.trim(),
      folioSoporte: folioSoporte.trim() || undefined,
    });

    setExplicacion('');
    setFolioSoporte('');
    setIsSuccessMessageVisible(true);
    setTimeout(() => setIsSuccessMessageVisible(false), 3500);

    loadEntries();
    if (onJustificationUpdated) {
      onJustificationUpdated();
    }
  };

  const handleDelete = (id: string) => {
    removeBitacoraEntry(id);
    loadEntries();
    if (onJustificationUpdated) {
      onJustificationUpdated();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header con estilo Liverpool Magenta */}
        <div className="px-6 py-5 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex items-center justify-between shrink-0 border-b border-[#661144]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-white shrink-0 shadow-inner">
              <ClipboardPenLine className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs bg-white/20 text-white font-bold px-2 py-0.5 rounded-md">
                  SOC {soc.soc}
                </span>
                <h3 className="font-serif-title font-bold text-white text-base sm:text-lg">
                  Bitácora de Justificación de Diferencias
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-white/85 flex flex-wrap items-center gap-2 mt-1">
                <span className="font-semibold text-white">
                  {soc.nombreSociedad || `Sociedad ${soc.soc}`}
                </span>
                <span className="opacity-60">·</span>
                <span className="flex items-center gap-1 text-white/90">
                  <User className="w-3.5 h-3.5 text-white/70" />
                  {soc.responsable}
                </span>
                <span className="opacity-60">·</span>
                <span className="flex items-center gap-1 text-white/90">
                  <Calendar className="w-3.5 h-3.5 text-white/70" />
                  {getPeriodFullTitle(selectedPeriod)}
                </span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0 ml-2"
            title="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo del Modal con scroll */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Ficha Resumen de Diferencia a Justificar */}
          <div className="bg-[#FAF6F8] rounded-2xl p-4 sm:p-5 border border-[#8A185B]/15">
            <div className="flex items-center justify-between pb-3 border-b border-[#8A185B]/10 mb-3">
              <span className="text-xs font-serif-title uppercase font-bold tracking-wider text-[#8A185B] flex items-center gap-1.5">
                <Building2 className="w-4 h-4" />
                Resumen de Cifras a Conciliar
              </span>
              {soc.estatus && (
                <span className="text-[11px] font-sans px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 font-medium">
                  {soc.estatus}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                <span className="text-slate-500 block text-[11px] font-serif-title">Declaración (ECC)</span>
                <span className="font-mono font-bold text-slate-900 text-sm">
                  {formatCurrency(soc.totalPago)}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                <span className="text-slate-500 block text-[11px] font-serif-title">Contabilidad (SAP)</span>
                <span className={`font-mono font-bold text-sm ${getNumberColor(soc.totalContabilidad)}`}>
                  {formatCurrency(soc.totalContabilidad)}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                <span className="text-slate-500 block text-[11px] font-serif-title">Diferencia Real</span>
                <span className={`font-mono font-bold text-sm ${getNumberColor(soc.diferenciasReal)}`}>
                  {formatCurrency(soc.diferenciasReal)}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                <span className="text-slate-500 block text-[11px] font-serif-title">Umbral Máximo</span>
                <span className="font-mono font-bold text-slate-900 text-sm">
                  {formatCurrency(soc.umbralMaximo)}
                </span>
              </div>
            </div>
          </div>

          {/* Formulario de Registro en Bitácora */}
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-serif-title font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#8A185B]" />
                Registrar Justificación en Bitácora
              </h4>
              <span className="text-[11px] text-slate-500">
                {entries.length} registro(s) existente(s)
              </span>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium">
                {errorMsg}
              </div>
            )}

            {isSuccessMessageVisible && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-medium flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>¡Justificación registrada en la bitácora con éxito!</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contralor que Justifica
                </label>
                <input
                  type="text"
                  value={contralorNombre}
                  onChange={(e) => setContralorNombre(e.target.value)}
                  placeholder="Nombre del contralor responsable"
                  className="w-full text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8A185B]/30 focus:border-[#8A185B]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Folio / Referencia de Soporte (Opcional)
                </label>
                <input
                  type="text"
                  value={folioSoporte}
                  onChange={(e) => setFolioSoporte(e.target.value)}
                  placeholder="Ej. EXP-140-SUA-2026, Minuta Cierre RH-09, etc."
                  className="w-full text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8A185B]/30 focus:border-[#8A185B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Explicación Detallada de la Diferencia <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                value={explicacion}
                onChange={(e) => setExplicacion(e.target.value)}
                placeholder="Describa la causa de la diferencia, el análisis realizado con las cédulas del SUA/SAP y las medidas o estatus de regularización..."
                className="w-full text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8A185B]/30 focus:border-[#8A185B] resize-none"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="bg-[#8A185B] hover:bg-[#7D1A56] text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Guardar Justificación en Bitácora</span>
              </button>
            </div>
          </form>

          {/* Historial de Justificaciones Registradas */}
          <div className="space-y-3">
            <h4 className="font-serif-title font-bold text-slate-900 text-sm flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#8A185B]" />
              Historial de la Bitácora para SOC {soc.soc}
            </h4>

            {entries.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-6 text-center text-slate-500 text-xs sm:text-sm">
                <p className="font-medium">Aún no hay justificaciones registradas en la bitácora para esta sociedad.</p>
                <p className="text-xs text-slate-400 mt-1">
                  Utilice el formulario superior para documentar la explicación del contralor.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs hover:border-[#8A185B]/30 transition-all space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {entry.categoria && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#8A185B]/10 text-[#8A185B] border border-[#8A185B]/20">
                            {entry.categoria}
                          </span>
                        )}
                        {entry.folioSoporte && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-slate-100 text-slate-600 border border-slate-200">
                            {entry.folioSoporte}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {entry.fecha}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDelete(entry.id)}
                          className="text-slate-400 hover:text-red-600 transition-colors p-1 cursor-pointer"
                          title="Eliminar registro de bitácora"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-800 leading-relaxed font-sans bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                      {entry.explicacion}
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                      <span className="flex items-center gap-1.5 font-medium text-slate-700">
                        <User className="w-3.5 h-3.5 text-[#8A185B]" />
                        <span>Justificado por: {entry.contralor}</span>
                      </span>
                      <span className="text-slate-400">
                        Bimestre: {entry.period.toUpperCase()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer del Modal */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <span className="text-xs text-slate-500">
            Los cambios quedan guardados automáticamente en la bitácora institucional.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 px-4 py-2 rounded-xl transition-all cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
