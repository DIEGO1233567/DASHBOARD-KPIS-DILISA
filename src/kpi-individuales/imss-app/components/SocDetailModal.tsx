import React from 'react';
import { SocRecord, formatCurrency, getNumberColor, getPeriodFullTitle, getKpiBadgeColor, formatKpi } from '../data/imssData';
import { X, CheckCircle2, AlertTriangle, ShieldCheck, User } from 'lucide-react';

interface SocDetailModalProps {
  soc: SocRecord | null;
  onClose: () => void;
  selectedPeriod?: string;
}

export const SocDetailModal: React.FC<SocDetailModalProps> = ({ soc, onClose, selectedPeriod = 'b4' }) => {
  if (!soc) return null;

  const isWithinUmbral = Math.abs(soc.diferenciasReal) <= soc.umbralMaximo;
  const pctVariance = soc.totalPago > 0 ? (Math.abs(soc.diferenciasReal) / soc.totalPago) * 100 : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header in Liverpool Magenta Style */}
        <div className="px-6 py-5 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex items-center justify-between border-b border-[#661144]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-white font-bold font-mono text-sm sm:text-base">
              SOC {soc.soc}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-serif-title font-bold text-white text-base sm:text-lg">
                  {soc.nombreSociedad || `Sociedad ${soc.soc}`}
                </h3>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${getKpiBadgeColor(soc.kpi)}`}>
                  KPI {formatKpi(soc.kpi)}
                </span>
                {soc.estatus && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/20 text-white border border-white/30 backdrop-blur-xs">
                    {soc.estatus}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-white/80 flex items-center gap-1.5 mt-0.5">
                <User className="w-3.5 h-3.5 text-white/70" />
                <span>Contralor: </span>
                <span className="font-semibold text-white">{soc.responsable}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 sm:p-7 space-y-6">
          {/* Main Status Banner */}
          <div
            className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
              isWithinUmbral
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                : 'bg-red-50/80 border-red-200 text-red-950'
            }`}
          >
            {isWithinUmbral ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            )}
            <div className="text-xs sm:text-sm">
              <span className="font-bold text-sm sm:text-base block">
                {isWithinUmbral
                  ? 'Dentro del Umbral de Tolerancia Bimestral'
                  : 'Excede el Umbral Máximo Autorizado'}
              </span>
              <p className="mt-1 leading-relaxed opacity-90">
                La diferencia real ({formatCurrency(soc.diferenciasReal)}) representa el{' '}
                <span className="font-mono font-bold">{pctVariance.toFixed(2)}%</span> del valor pagado frente
                al umbral de diferencias máximas del 0.50% ({formatCurrency(soc.umbralMaximo)}).
              </p>
            </div>
          </div>

          {/* Breakdown Grid with Large Numbers */}
          <div className="grid grid-cols-2 gap-3.5">
            <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80">
              <span className="text-slate-500 font-serif-title uppercase text-xs font-semibold block mb-1">
                Declaración (ECC)
              </span>
              <span className="font-mono text-base sm:text-lg font-bold text-slate-950">
                {formatCurrency(soc.totalPago)}
              </span>
            </div>

            <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80">
              <span className="text-slate-500 font-serif-title uppercase text-xs font-semibold block mb-1">
                Total Contabilidad (SAP)
              </span>
              <span className={`font-mono text-base sm:text-lg font-bold ${getNumberColor(soc.totalContabilidad)}`}>
                {formatCurrency(soc.totalContabilidad)}
              </span>
            </div>

            <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80">
              <span className="text-slate-500 font-serif-title uppercase text-xs font-semibold block mb-1">
                Diferencias Real ECC
              </span>
              <span
                className={`font-mono text-base sm:text-lg font-bold ${getNumberColor(soc.diferenciasReal)}`}
              >
                {formatCurrency(soc.diferenciasReal)}
              </span>
            </div>

            <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80">
              <span className="text-slate-500 font-serif-title uppercase text-xs font-semibold block mb-1">
                Umbral de Diferencias Máximas
              </span>
              <span className="font-mono text-base sm:text-lg font-bold text-slate-950">
                {formatCurrency(soc.umbralMaximo)}
              </span>
            </div>
          </div>

          {/* Rubros Especiales de Conciliación (Salario Mínimo, Suspensión Laboral, Diferencias Temporales) */}
          {(Boolean(soc.salarioMinimo) || Boolean(soc.suspensionLaboral) || Boolean(soc.diferenciasTemporales)) && (
            <div className="p-4 bg-[#8A185B]/5 rounded-2xl border border-[#8A185B]/20 space-y-2.5">
              <span className="text-xs font-serif-title font-bold uppercase tracking-wider text-[#8A185B] block">
                Rubros Especiales de Conciliación
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs sm:text-sm">
                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <span className="text-slate-500 font-medium block text-[11px] uppercase mb-0.5">Salario Mínimo</span>
                  <span className={`font-mono font-bold ${getNumberColor(soc.salarioMinimo || 0)}`}>
                    {formatCurrency(soc.salarioMinimo || 0, true)}
                  </span>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <span className="text-slate-500 font-medium block text-[11px] uppercase mb-0.5">Suspensión Laboral</span>
                  <span className={`font-mono font-bold ${getNumberColor(soc.suspensionLaboral || 0)}`}>
                    {formatCurrency(soc.suspensionLaboral || 0, true)}
                  </span>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <span className="text-slate-500 font-medium block text-[11px] uppercase mb-0.5">Diferencias Temporales</span>
                  <span className={`font-mono font-bold ${getNumberColor(soc.diferenciasTemporales || 0)}`}>
                    {formatCurrency(soc.diferenciasTemporales || 0, true)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Analysis Note */}
          <div className="bg-[#8A185B]/5 rounded-2xl p-4 sm:p-5 border border-[#8A185B]/20 space-y-2">
            <span className="font-bold text-[#8A185B] flex items-center gap-2 text-sm sm:text-base font-serif-title">
              <ShieldCheck className="w-4 h-4 text-[#8A185B]" />
              Diagnóstico de Conciliación Contable
            </span>
            <p className="text-slate-700 text-xs sm:text-sm leading-relaxed">
              {soc.totalContabilidad === 0 ? (
                <span className="text-red-700 font-medium">
                  Atención requerida: No existe registro en contabilidad para esta razón social. Se requiere la provisión
                  contable urgente del pago efectuado en SAP ECC por {formatCurrency(soc.totalPago)}.
                </span>
              ) : soc.diferenciasReal > 0 ? (
                <>
                  El pago en ECC supera la póliza contable registrada por{' '}
                  <span className="font-semibold font-mono text-slate-950">
                    {formatCurrency(soc.diferenciasReal)}
                  </span>
                  . Corresponde verificar diferencias en cédulas SUA/SIPARE o pagos complementarios extemporáneos.
                </>
              ) : soc.diferenciasReal < 0 ? (
                <>
                  La contabilidad registrada supera el monto pagado por{' '}
                  <span className="font-semibold font-mono text-red-600">
                    {formatCurrency(soc.diferenciasReal)}
                  </span>
                  . Requiere validar notas de crédito, saldos a favor o cancelación de pasivos no devengados.
                </>
              ) : (
                'Conciliación exacta sin variaciones entre sistema transaccional y libro mayor contable.'
              )}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">
            IMSS, SAR E INFONAVIT · {getPeriodFullTitle(selectedPeriod)}
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 text-sm font-semibold text-white bg-[#8A185B] hover:bg-[#7D1A56] rounded-xl transition-colors shadow-xs cursor-pointer"
          >
            Cerrar Ficha
          </button>
        </div>
      </div>
    </div>
  );
};
