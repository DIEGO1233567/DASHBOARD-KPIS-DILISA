import React, { useMemo } from 'react';
import { 
  ArrowUpRight, 
  Layers,
  Sparkles
} from 'lucide-react';
import { 
  formatCurrencyMatrix, 
  formatNumber, 
  formatKpi, 
  getKpiBadgeStyle, 
  getKpiDotColor,
  computeGlobalKpiByAntiguedad 
} from '../utils/excelParser';
import { IntercoRecord, PivotRowData } from '../types';

interface MetricsCardsProps {
  records: IntercoRecord[];
  pivotData: PivotRowData[];
}

export const MetricsCards: React.FC<MetricsCardsProps> = ({ records, pivotData }) => {
  const totalPartidas = records.length;
  
  // Standard Acreedor/Deudor classification matching database and pivot tables
  const isAcreedor = (r: IntercoRecord) => {
    const signedVal = r.importeSigned !== undefined ? r.importeSigned : r.importeML;
    return r.tipo === 'Acreedor' || (!r.tipo && signedVal < 0);
  };

  const totalImporteAcreedor = records
    .filter(isAcreedor)
    .reduce((acc, curr) => acc + (curr.importeSigned !== undefined ? curr.importeSigned : curr.importeML), 0);

  const totalImporteDeudor = records
    .filter(r => !isAcreedor(r))
    .reduce((acc, curr) => acc + (curr.importeSigned !== undefined ? curr.importeSigned : curr.importeML), 0);

  // Saldo Total Neto = Suma algebraica de Columna O (Deudor + Acreedor) respetando signos
  const totalImporteNeto = totalImporteDeudor + totalImporteAcreedor;

  // Cálculo del KPI Global coincidente con la tabla PARTIDAS ABIERTAS POR SOCIEDAD (Promedio consolidado por sociedad)
  const kpiGlobalSociedades = useMemo(() => {
    if (pivotData && pivotData.length > 0) {
      const sum = pivotData.reduce((acc, curr) => acc + (curr.kpiPromTotal || 0), 0);
      return Number((sum / pivotData.length).toFixed(1));
    }
    const fallback = computeGlobalKpiByAntiguedad(records);
    return Number(fallback.kpiGlobal.toFixed(1));
  }, [pivotData, records]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
      
      {/* Card 1: Total Partidas */}
      <div className="bg-white rounded-2xl border-2 border-pink-200/80 shadow-md hover:shadow-lg transition-all overflow-hidden flex flex-col justify-between">
        {/* Encabezado con formato de las matrices y línea divisoria */}
        <div className="px-4.5 py-3.5 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex items-center justify-between border-b-2 border-[#661144] shadow-xs">
          <span className="font-serif text-xs font-black uppercase tracking-wider text-white drop-shadow-2xs">
            TOTAL PARTIDAS
          </span>
          <div className="h-8 w-8 rounded-xl bg-white/15 text-white flex items-center justify-center font-bold border border-white/20 shadow-2xs backdrop-blur-xs">
            <Layers className="w-4 h-4 text-white" />
          </div>
        </div>

        {/* Cuerpo de la tarjeta debajo de la división */}
        <div className="p-4.5 flex-1 flex flex-col justify-between">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 font-mono">
              {formatNumber(totalPartidas)}
            </span>
            <span className="text-xs font-semibold text-slate-400">partidas registradas</span>
          </div>
        </div>
      </div>

      {/* Card 2: Suma Importe en Moneda Local */}
      <div className="bg-white rounded-2xl border-2 border-pink-200/80 shadow-md hover:shadow-lg transition-all overflow-hidden flex flex-col justify-between">
        {/* Encabezado con formato de las matrices y línea divisoria */}
        <div className="px-4.5 py-3.5 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex items-center justify-between border-b-2 border-[#661144] shadow-xs">
          <div>
            <span className="font-serif text-xs font-black uppercase tracking-wider text-white drop-shadow-2xs block">
              IMPORTE MONEDA LOCAL
            </span>
            <p className="text-[11px] text-pink-200 font-semibold leading-tight">Cifras en miles (k)</p>
          </div>
          <div className="h-8 w-8 rounded-xl bg-white/15 text-white flex items-center justify-center font-bold border border-white/20 shadow-2xs backdrop-blur-xs">
            <ArrowUpRight className="w-4 h-4 text-white" />
          </div>
        </div>

        {/* Cuerpo de la tarjeta debajo de la división */}
        <div className="p-4.5 flex-1 flex flex-col justify-between">
          <div className="flex items-baseline gap-2">
            <span className={`text-2xl font-black font-mono ${totalImporteNeto < 0 ? 'text-[#BE123C]' : 'text-slate-900'}`}>
              {formatCurrencyMatrix(totalImporteNeto)}
            </span>
            <span className="text-xs font-semibold text-slate-400">saldo total neto</span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-pink-100 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">Deudor (Cobro):</span>
              <span className="font-bold text-slate-900 font-mono">
                {formatCurrencyMatrix(totalImporteDeudor)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">Acreedor (Pago):</span>
              <span className="font-bold text-[#BE123C] font-mono">
                {formatCurrencyMatrix(totalImporteAcreedor)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: KPI Global (Semáforo) coincidente con PARTIDAS ABIERTAS POR SOCIEDAD */}
      <div className="bg-white rounded-2xl border-2 border-pink-200/80 shadow-md hover:shadow-lg transition-all overflow-hidden flex flex-col justify-between">
        {/* Encabezado con formato de las matrices y línea divisoria */}
        <div className="px-4.5 py-3.5 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex items-center justify-between border-b-2 border-[#661144] shadow-xs">
          <div>
            <span className="font-serif text-xs font-black uppercase tracking-wider text-white drop-shadow-2xs block">
              KPI GLOBAL (SEMÁFORO)
            </span>
            <p className="text-[11px] text-pink-200 font-bold leading-tight">Partidas Abiertas por Sociedad</p>
          </div>
          <div className="h-8 w-8 rounded-xl bg-white/15 text-white flex items-center justify-center font-bold border border-white/20 shadow-2xs backdrop-blur-xs">
            <Sparkles className="w-4 h-4 text-pink-200" />
          </div>
        </div>

        {/* Cuerpo de la tarjeta debajo de la división */}
        <div className="p-4.5 flex-1 flex flex-col justify-between">
          <div className="flex items-baseline gap-2">
            <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-xl text-2xl border font-mono font-black ${getKpiBadgeStyle(kpiGlobalSociedades)}`}>
              <span className={`w-3.5 h-3.5 rounded-full ${getKpiDotColor(kpiGlobalSociedades)} ring-2 ring-white shadow-xs`}></span>
              {formatKpi(kpiGlobalSociedades)}
            </span>
          </div>
        </div>
      </div>

    </div>
  );
};


