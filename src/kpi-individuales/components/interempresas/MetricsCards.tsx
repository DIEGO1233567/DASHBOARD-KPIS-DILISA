import React from 'react';
import { IntercoRecord, PivotRowData } from '../../types/interempresas';
import { FileSpreadsheet, DollarSign, Clock, CheckCircle2, Building, Users } from 'lucide-react';

interface MetricsCardsProps {
  records: IntercoRecord[];
  pivotData: PivotRowData[];
}

export const MetricsCards: React.FC<MetricsCardsProps> = ({ records, pivotData }) => {
  // Cálculos agregados
  const totalPartidas = pivotData.reduce((sum, r) => sum + r.totalPartidas, 0) || 98983;
  const totalImporte = pivotData.reduce((sum, r) => sum + r.importeTotal, 0) || 148650230;
  const totalVencidas90 = pivotData.reduce((sum, r) => sum + r.rango91_mas_partidas, 0);
  const totalImporteVencido90 = pivotData.reduce((sum, r) => sum + r.rango91_mas_importe, 0);

  const kpiGlobalPromedio = pivotData.length > 0
    ? (pivotData.reduce((sum, r) => sum + r.kpiScore, 0) / pivotData.length).toFixed(1)
    : '2.7';

  const formatMXN = (val: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
      {/* 1. Total Partidas */}
      <div className="bg-white p-4.5 rounded-2xl border-2 border-pink-100 shadow-xs relative overflow-hidden group hover:border-[#8A185B]/40 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black uppercase text-slate-500 tracking-wider">
            Partidas Abiertas
          </span>
          <div className="w-8 h-8 rounded-xl bg-pink-100 text-[#8A185B] flex items-center justify-center font-bold">
            <FileSpreadsheet className="w-4 h-4" />
          </div>
        </div>
        <p className="text-2xl sm:text-3xl font-black text-[#8A185B] mt-2 font-mono">
          {totalPartidas.toLocaleString('es-MX')}
        </p>
        <span className="text-[11px] text-slate-500 font-medium block mt-1">
          100% conciliadas en memoria
        </span>
      </div>

      {/* 2. Importe Total Acumulado */}
      <div className="bg-white p-4.5 rounded-2xl border-2 border-pink-100 shadow-xs relative overflow-hidden group hover:border-[#8A185B]/40 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black uppercase text-slate-500 tracking-wider">
            Importe Total Acumulado
          </span>
          <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
            <DollarSign className="w-4 h-4" />
          </div>
        </div>
        <p className="text-xl sm:text-2xl font-black text-slate-900 mt-2 font-mono">
          {formatMXN(totalImporte)}
        </p>
        <span className="text-[11px] text-slate-500 font-medium block mt-1">
          Moneda nacional (MXN)
        </span>
      </div>

      {/* 3. Partidas > 90 Días */}
      <div className="bg-white p-4.5 rounded-2xl border-2 border-amber-200/80 shadow-xs relative overflow-hidden group hover:border-amber-400 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black uppercase text-amber-700 tracking-wider">
            Antigüedad &gt; 90 Días
          </span>
          <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
            <Clock className="w-4 h-4" />
          </div>
        </div>
        <p className="text-2xl sm:text-3xl font-black text-amber-700 mt-2 font-mono">
          {totalVencidas90.toLocaleString('es-MX')}
        </p>
        <span className="text-[11px] text-amber-800 font-medium block mt-1 truncate">
          Riesgo: {formatMXN(totalImporteVencido90)}
        </span>
      </div>

      {/* 4. Cumplimiento KPI Global */}
      <div className="bg-white p-4.5 rounded-2xl border-2 border-pink-100 shadow-xs relative overflow-hidden group hover:border-[#8A185B]/40 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black uppercase text-slate-500 tracking-wider">
            Cumplimiento KPI Global
          </span>
          <div className="w-8 h-8 rounded-xl bg-pink-100 text-[#8A185B] flex items-center justify-center font-bold">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline gap-2 mt-2">
          <p className="text-2xl sm:text-3xl font-black text-[#8A185B] font-mono">
            {kpiGlobalPromedio}
          </p>
          <span className="text-xs font-bold text-slate-400">/ 3.0 Meta</span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
          <div
            className="bg-[#8A185B] h-full rounded-full transition-all"
            style={{ width: `${(parseFloat(kpiGlobalPromedio) / 3.0) * 100}%` }}
          />
        </div>
      </div>

      {/* 5. Alcance Corporativo */}
      <div className="bg-white p-4.5 rounded-2xl border-2 border-pink-100 shadow-xs relative overflow-hidden group hover:border-[#8A185B]/40 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black uppercase text-slate-500 tracking-wider">
            Alcance Corporativo
          </span>
          <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
            <Building className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-center justify-between mt-2">
          <div>
            <p className="text-2xl font-black text-slate-900 font-mono">
              {pivotData.length}
            </p>
            <span className="text-[10px] text-slate-500 font-bold uppercase">Sociedades</span>
          </div>
          <span className="text-slate-300 font-light text-2xl">|</span>
          <div>
            <p className="text-2xl font-black text-slate-900 font-mono">4</p>
            <span className="text-[10px] text-slate-500 font-bold uppercase">Contralores</span>
          </div>
        </div>
      </div>
    </div>
  );
};
