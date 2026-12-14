import React from 'react';
import { ArrowUp, ArrowDown, CheckCircle2, AlertTriangle, ArrowUpRight, Building2 } from 'lucide-react';
import { getKpiSemaforo } from '../utils/kpiFormatters';

interface RubroReportCardProps {
  id: string;
  numero: number;
  nombre: string;
  subtitulo: string;
  kpiGlobal: number;
  q1: number;
  q2: number;
  contralorResponsable: string;
  areaResponsable: string;
  estatus: 'Cumplido' | 'En Proceso' | 'Atención';
  sociedadesData: {
    sociedad: string;
    contralor: string;
    q1: number;
    q2: number;
    kpi: number;
    partidasConciliadas: number;
    montoPromedio: string;
  }[];
}

export const RubroReportCard: React.FC<RubroReportCardProps> = ({
  id,
  numero,
  nombre,
  subtitulo,
  kpiGlobal,
  q1,
  q2,
  contralorResponsable,
  areaResponsable,
  estatus,
  sociedadesData,
}) => {
  const handleScrollToTop = () => {
    const el = document.getElementById('reporte-indice-general');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const getStatusBadge = () => {
    switch (estatus) {
      case 'Cumplido':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            META CUMPLIDA (KPI {kpiGlobal.toFixed(1)})
          </span>
        );
      case 'En Proceso':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-800 border border-amber-300 shadow-2xs">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            EN SEGUIMIENTO (KPI {kpiGlobal.toFixed(1)})
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-rose-100 text-rose-800 border border-rose-300 shadow-2xs">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            REQUIERE ATENCIÓN (KPI {kpiGlobal.toFixed(1)})
          </span>
        );
    }
  };

  return (
    <div 
      id={id}
      className="bg-white rounded-2xl border-2 border-[#D4006E]/30 shadow-md overflow-hidden scroll-mt-24 transition-all"
    >
      {/* Header del Rubro con Liverpool magenta brand accent */}
      <div className="bg-gradient-to-r from-[#B0005B] via-[#D4006E] to-[#E6007A] text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b-2 border-[#FF2E93] shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-[#96004D] text-white flex items-center justify-center font-black text-xl shadow-md border-2 border-white/40 shrink-0">
            {numero}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-pink-100">
                Rubro {numero} de 11
              </span>
              <span className="text-pink-200/60">•</span>
              <span className="text-xs text-pink-100 font-semibold">{areaResponsable}</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white uppercase tracking-wide drop-shadow-xs">
              {nombre}
            </h3>
            <p className="text-xs sm:text-sm text-pink-100/90 mt-0.5 font-medium">
              {subtitulo}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end md:self-center">
          {getStatusBadge()}
          <button
            type="button"
            onClick={handleScrollToTop}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-black bg-white/15 hover:bg-white/25 text-white border border-white/30 transition-all shadow-2xs cursor-pointer active:scale-95"
            title="Volver al Índice General"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            Volver al Índice
          </button>
        </div>
      </div>

      {/* KPI Cards de Resumen */}
      <div className="p-5 sm:p-6 bg-pink-50/40 border-b border-pink-100 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-pink-100 shadow-2xs">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">KPI Global</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black text-[#D4006E]">{kpiGlobal.toFixed(1)}</span>
            <span className="text-xs font-bold text-emerald-800 flex items-center">
              <ArrowUp className="w-3 h-3" /> +{(kpiGlobal - 2.0).toFixed(1)}
            </span>
          </div>
          <p className="text-[11px] text-slate-700 mt-0.5">Meta: 3.0</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Periodo Q1</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black text-slate-800">{q1.toFixed(1)}</span>
            <span className="text-xs text-slate-700 font-semibold">Periodo 1</span>
          </div>
          <p className="text-[11px] text-slate-700 mt-0.5">Evaluación inicial</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Periodo Q2</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black text-slate-800">{q2.toFixed(1)}</span>
            <span className="text-xs font-semibold text-emerald-800 flex items-center">
              {q2 >= q1 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
              {((q2 - q1) >= 0 ? '+' : '') + (q2 - q1).toFixed(1)}
            </span>
          </div>
          <p className="text-[11px] text-slate-700 mt-0.5">Cierre del periodo</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Contralor Líder</p>
          <div className="mt-1">
            <span className="text-sm font-black text-slate-900 line-clamp-1">{contralorResponsable}</span>
          </div>
          <p className="text-[11px] text-slate-700 mt-0.5">{areaResponsable}</p>
        </div>
      </div>

      {/* Tabla Ejecutiva de Sociedades */}
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs sm:text-sm font-black text-[#96004D] uppercase tracking-wide flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#D4006E]" />
            Desglose por Sociedad y Contralor
          </h4>
          <span className="text-xs font-bold text-slate-700">
            {sociedadesData.length} Sociedades Evaluadas
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border-2 border-[#D4006E]/30 shadow-xs">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#D4006E] text-white font-black text-xs uppercase tracking-wider border-b-2 border-[#96004D]">
                <th scope="col" className="py-2.5 px-3.5">Sociedad</th>
                <th scope="col" className="py-2.5 px-3">Contralor</th>
                <th scope="col" className="py-2.5 px-3 text-center">Partidas</th>
                <th scope="col" className="py-2.5 px-3 text-right">Importe Promedio</th>
                <th scope="col" className="py-2.5 px-3 text-center">Q1</th>
                <th scope="col" className="py-2.5 px-3 text-center">Q2</th>
                <th scope="col" className="py-2.5 px-3 text-center">KPI Global</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {sociedadesData.map((row, idx) => (
                <tr key={idx} className="hover:bg-pink-50/40 transition-colors">
                  <td className="py-2.5 px-3.5 font-bold text-slate-900">{row.sociedad}</td>
                  <td className="py-2.5 px-3 text-slate-700">{row.contralor}</td>
                  <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800">{row.partidasConciliadas}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800">{row.montoPromedio}</td>
                  <td className="py-2.5 px-3 text-center font-semibold text-slate-800">{row.q1.toFixed(1)}</td>
                  <td className="py-2.5 px-3 text-center font-semibold text-slate-800">{row.q2.toFixed(1)}</td>
                  <td
                    className={`py-2.5 px-3 text-center font-mono font-bold ${
                      getKpiSemaforo(row.kpi).bg
                    } ${getKpiSemaforo(row.kpi).text}`}
                  >
                    {getKpiSemaforo(row.kpi).formatted}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
