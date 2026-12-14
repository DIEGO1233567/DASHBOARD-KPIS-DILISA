import React from 'react';
import { 
  Building2, 
  UserCheck, 
  ArrowUpRight, 
  Layers,
  Sparkles
} from 'lucide-react';
import { formatCurrency, formatNumber, formatKpi, getKpiBadgeStyle, getKpiDotColor } from '../utils/excelParser';
import { IntercoRecord, PivotRowData } from '../types';

interface MetricsCardsProps {
  records: IntercoRecord[];
  pivotData: PivotRowData[];
}

export const MetricsCards: React.FC<MetricsCardsProps> = ({ records }) => {
  const totalPartidas = records.length;
  
  const partidasDeudor = records.filter(r => (r.importeSigned !== undefined ? r.importeSigned : r.importeML) >= 0).length;
  const partidasAcreedor = records.filter(r => (r.importeSigned !== undefined ? r.importeSigned : r.importeML) < 0).length;
  
  // Direct sum of raw Excel local amount
  const totalImporteDirecto = records.reduce((acc, curr) => {
    const val = curr.importeSigned !== undefined ? curr.importeSigned : curr.importeML;
    return acc + val;
  }, 0);

  const totalImportePositivos = records
    .filter(r => (r.importeSigned !== undefined ? r.importeSigned : r.importeML) >= 0)
    .reduce((acc, curr) => acc + (curr.importeSigned !== undefined ? curr.importeSigned : curr.importeML), 0);

  const totalImporteNegativos = records
    .filter(r => (r.importeSigned !== undefined ? r.importeSigned : r.importeML) < 0)
    .reduce((acc, curr) => acc + (curr.importeSigned !== undefined ? curr.importeSigned : curr.importeML), 0);

  const totalImporteBruto = records.reduce((acc, curr) => {
    const val = curr.importeSigned !== undefined ? curr.importeSigned : curr.importeML;
    return acc + Math.abs(val);
  }, 0);

  const totalKpi = records.reduce((acc, curr) => acc + curr.kpiNum, 0);
  const promedioKpi = totalPartidas > 0 ? (totalKpi / totalPartidas) : 0;

  const kpiDeudorSuma = records.filter(r => (r.importeSigned !== undefined ? r.importeSigned : r.importeML) >= 0).reduce((acc, curr) => acc + curr.kpiNum, 0);
  const kpiPromDeudor = partidasDeudor > 0 ? (kpiDeudorSuma / partidasDeudor) : 0;

  const kpiAcreedorSuma = records.filter(r => (r.importeSigned !== undefined ? r.importeSigned : r.importeML) < 0).reduce((acc, curr) => acc + curr.kpiNum, 0);
  const kpiPromAcreedor = partidasAcreedor > 0 ? (kpiAcreedorSuma / partidasAcreedor) : 0;

  const uniqueSociedades = new Set(records.map(r => r.socNombre || r.sociedad)).size;
  const uniqueContralores = new Set(records.map(r => r.contralor)).size;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      
      {/* Total Partidas */}
      <div className="bg-white rounded-2xl p-4.5 border border-[#FBCFE8] shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <span className="font-serif text-xs font-black uppercase tracking-wider text-[#8A185B]">
            Total Partidas
          </span>
          <div className="h-9 w-9 rounded-xl bg-[#8A185B]/10 text-[#8A185B] flex items-center justify-center font-bold">
            <Layers className="w-4.5 h-4.5" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-black text-slate-900 font-mono">
            {formatNumber(totalPartidas)}
          </span>
          <span className="text-xs font-semibold text-slate-400">partidas registradas</span>
        </div>
        <div className="mt-2.5 flex items-center justify-between text-xs pt-2.5 border-t border-pink-100">
          <span className="text-[#8A185B] font-bold flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#8A185B]"></span>
            Positivas (Deudor): {formatNumber(partidasDeudor)}
          </span>
          <span className="text-[#7D1A56] font-bold flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#7D1A56]"></span>
            Negativas (Acreedor): {formatNumber(partidasAcreedor)}
          </span>
        </div>
      </div>

      {/* Suma Importe en Moneda Local */}
      <div className="bg-white rounded-2xl p-4.5 border border-[#FBCFE8] shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <div>
            <span className="font-serif text-xs font-black uppercase tracking-wider text-[#8A185B]">
              Importe Moneda Local
            </span>
            <p className="text-[11px] text-pink-700/80 font-semibold">Cifras en miles ($k MXN)</p>
          </div>
          <div className="h-9 w-9 rounded-xl bg-pink-50 text-[#8A185B] flex items-center justify-center">
            <ArrowUpRight className="w-4.5 h-4.5" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className={`text-2xl font-black font-mono ${totalImporteDirecto < 0 ? 'text-[#BE185D]' : 'text-slate-900'}`}>
            {formatCurrency(totalImporteDirecto)}
          </span>
          <span className="text-xs font-semibold text-slate-400">saldo total neto</span>
        </div>
        <div className="mt-2.5 pt-2 border-t border-pink-100 space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600 font-medium">Positivos (Deudor):</span>
            <span className="font-bold text-slate-900 font-mono">
              {formatCurrency(totalImportePositivos)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600 font-medium">Negativos (Acreedor):</span>
            <span className="font-bold text-[#BE185D] font-mono">
              {formatCurrency(totalImporteNegativos)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
            <span>Volumen Bruto (|Suma|):</span>
            <span className="font-bold text-slate-800 font-mono">
              {formatCurrency(totalImporteBruto)}
            </span>
          </div>
        </div>
      </div>

      {/* KPI Global */}
      <div className="bg-white rounded-2xl p-4.5 border border-[#FBCFE8] shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <span className="font-serif text-xs font-black uppercase tracking-wider text-[#8A185B]">
            KPI Global (Semáforo)
          </span>
          <div className="h-9 w-9 rounded-xl bg-[#8A185B]/10 text-[#8A185B] flex items-center justify-center">
            <Sparkles className="w-4.5 h-4.5" />
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <div>
            <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-xl text-lg border font-mono ${getKpiBadgeStyle(promedioKpi)}`}>
              <span className={`w-3 h-3 rounded-full ${getKpiDotColor(promedioKpi)}`}></span>
              {formatKpi(promedioKpi)}
            </span>
            <span className="text-xs font-bold text-slate-500 ml-1.5">Promedio</span>
          </div>
          <div className="text-right space-y-1">
            <div className="text-xs font-semibold text-slate-600 flex items-center justify-end gap-1.5">
              <span>Deudor:</span>
              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs border font-mono ${getKpiBadgeStyle(kpiPromDeudor)}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${getKpiDotColor(kpiPromDeudor)}`}></span>
                {formatKpi(kpiPromDeudor)}
              </span>
            </div>
            <div className="text-xs font-semibold text-slate-600 flex items-center justify-end gap-1.5">
              <span>Acreedor:</span>
              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs border font-mono ${getKpiBadgeStyle(kpiPromAcreedor)}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${getKpiDotColor(kpiPromAcreedor)}`}></span>
                {formatKpi(kpiPromAcreedor)}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-2.5 flex items-center justify-between text-xs pt-2.5 border-t border-pink-100 text-slate-600">
          <span className="flex items-center gap-1 font-medium">
            <Building2 className="w-3.5 h-3.5 text-[#8A185B]" />
            {uniqueSociedades} Sociedades
          </span>
          <span className="flex items-center gap-1 font-medium">
            <UserCheck className="w-3.5 h-3.5 text-[#8A185B]" />
            {uniqueContralores} Contralores
          </span>
        </div>
      </div>

    </div>
  );
};
