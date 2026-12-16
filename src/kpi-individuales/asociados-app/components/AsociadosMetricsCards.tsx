import React from 'react';
import { 
  Building2, 
  UserCheck, 
  Users, 
  Sparkles,
  ArrowUpRight,
  ArrowDownLeft
} from 'lucide-react';
import { AreaResponsableSummary, AsociadoRecord } from '../types';
import { roundKpiToOneDecimal, formatKpi, getKpiBadgeStyle, getKpiDotColor } from '../utils/excelParser';
import { getKpiSemaforo } from './AreaResponsableTable';

interface AsociadosMetricsCardsProps {
  records: AsociadoRecord[];
  summaries: AreaResponsableSummary[];
}

export const AsociadosMetricsCards: React.FC<AsociadosMetricsCardsProps> = ({ 
  records, 
  summaries 
}) => {
  // Conteo de asociados únicos (contar los que son iguales por No. asoc., no sumar filas duplicadas)
  const uniqueAsociadosSet = new Set<string>();
  records.forEach(r => {
    const id = r.noAsoc !== undefined && r.noAsoc !== null && String(r.noAsoc).trim() !== ''
      ? String(r.noAsoc).trim()
      : (r.nombreAsociado ? String(r.nombreAsociado).trim() : String(r.id));
    if (id) uniqueAsociadosSet.add(id);
  });
  const totalAsociados = uniqueAsociadosSet.size || records.length;
  
  // KPI average calculation (dinámico sobre registros cargados)
  const promedioKpi = React.useMemo(() => {
    if (records.length === 0) return 0;
    const hasQ3 = records.some(r => r.quarter === 'Q3' || (typeof r.q3 === 'number' && r.q3 > 0));
    let sum = 0;
    let count = 0;
    records.forEach(r => {
      if (hasQ3) {
        const q3Val = typeof r.q3 === 'number' && !isNaN(r.q3) && r.q3 > 0
          ? r.q3
          : (r.quarter === 'Q3' && typeof r.promedioFinal === 'number' && r.promedioFinal > 0 ? r.promedioFinal : 0);
        if (q3Val > 0) {
          sum += q3Val;
          count += 1;
        }
      } else if (typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal) && r.promedioFinal > 0) {
        sum += r.promedioFinal;
        count += 1;
      }
    });
    return count > 0 ? roundKpiToOneDecimal(sum / count) : 0;
  }, [records]);

  // Areas, Contralores and Sociedades count
  const uniqueAreas = new Set(records.map(r => r.areaResponsable)).size;
  const uniqueContralores = new Set(records.map(r => r.contralor || r.responsable)).size;
  const uniqueSociedades = React.useMemo(() => {
    const contralorNoSoc = new Map<string, number>();
    records.forEach(r => {
      const c = String(r.contralor || r.responsable || '').replace(/\s+/g, ' ').trim();
      if (c && typeof r.noSociedades === 'number' && r.noSociedades > 0 && !contralorNoSoc.has(c)) {
        contralorNoSoc.set(c, r.noSociedades);
      }
    });
    if (contralorNoSoc.size > 0) {
      return Array.from(contralorNoSoc.values()).reduce((sum, n) => sum + n, 0);
    }
    return new Set(records.map(r => r.soc).filter(s => Boolean(s) && s !== 'Sin Sociedad')).size;
  }, [records]);

  // Deudores vs Acreedores
  const totalDeudores = records.filter(r => r.tipo === 'Deudor').length;
  const totalAcreedores = records.filter(r => r.tipo === 'Acreedor').length;

  // Q1 and Q2 counts computed strictly from live Google Sheets records
  const periodCounts = React.useMemo(() => {
    const q1Set = new Set<string>();
    const q2Set = new Set<string>();

    records.forEach(r => {
      const id = r.noAsoc !== undefined && r.noAsoc !== null && String(r.noAsoc).trim() !== ''
        ? String(r.noAsoc).trim()
        : (r.nombreAsociado ? String(r.nombreAsociado).trim() : String(r.id));
      if (!id) return;

      const pStr = String(r.periodo || '').toUpperCase();
      const isQ1 = r.quarter === 'Q1' || /P0?[123]\b|Q1|ENE|FEB|MAR/i.test(pStr);
      const isQ2 = r.quarter === 'Q2' || /P0?[456]\b|Q2|ABR|MAY|JUN/i.test(pStr);

      if (isQ1) q1Set.add(id);
      if (isQ2) q2Set.add(id);
    });

    return { q1: q1Set.size, q2: q2Set.size };
  }, [records]);

  // Semáforo para el KPI Promedio Global
  const semaforoGlobal = getKpiSemaforo(promedioKpi);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      
      {/* 1. No Asociados por Periodo (Q1 y Q2) */}
      <div className="bg-white rounded-2xl border border-[#FBCFE8] shadow-2xs hover:shadow-md transition-shadow overflow-hidden flex flex-col justify-between">
        {/* Encabezado con formato de matrices (#8A185B con texto blanco y división) */}
        <div className="bg-[#8A185B] px-4 py-2.5 sm:py-3 flex items-center justify-between border-b border-[#75114C]">
          <span className="font-serif text-xs sm:text-[13px] font-black uppercase tracking-wider text-white">
            TOTAL ASOCIADOS
          </span>
          <div className="h-8 w-8 rounded-xl bg-white/15 text-white flex items-center justify-center shadow-2xs shrink-0">
            <Users className="w-4 h-4 text-white" />
          </div>
        </div>

        {/* Tabla Periodo / No Asociados con formato idéntico de colores magenta corporativo (#8A185B) */}
        <div className="p-3.5 sm:p-4 flex flex-col justify-between flex-1 bg-white">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-pink-100">
                <th className="pb-1 text-[10pt] font-serif font-bold tracking-wider text-[#8A185B] uppercase">Periodo</th>
                <th className="pb-1 text-[10pt] font-serif font-bold tracking-wider text-[#8A185B] uppercase text-right">No Asociados</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pink-50/80">
              <tr className="hover:bg-pink-50/40 transition-colors">
                <td className="py-1 text-[14pt] font-serif font-black text-[#8A185B]">
                  Q1
                </td>
                <td className="py-1 text-[20pt] font-black font-mono text-black text-right">
                  {periodCounts.q1.toLocaleString('es-MX')}
                </td>
              </tr>
              <tr className="hover:bg-pink-50/40 transition-colors">
                <td className="py-1 text-[14pt] font-serif font-black text-[#8A185B]">
                  Q2
                </td>
                <td className="py-1 text-[20pt] font-black font-mono text-black text-right">
                  {periodCounts.q2.toLocaleString('es-MX')}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. KPI Promedio Global (Semáforo) */}
      <div className="bg-white rounded-2xl border border-[#FBCFE8] shadow-2xs hover:shadow-md transition-shadow overflow-hidden flex flex-col justify-between">
        {/* Encabezado con formato de matrices (#8A185B con texto blanco y división) */}
        <div className="bg-[#8A185B] px-4 py-2.5 sm:py-3 flex items-center justify-between border-b border-[#75114C]">
          <span className="font-serif text-xs sm:text-[13px] font-black uppercase tracking-wider text-white">
            KPI PROMEDIO GLOBAL
          </span>
          <div className="h-8 w-8 rounded-xl bg-white/15 text-white flex items-center justify-center shadow-2xs shrink-0">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
        </div>

        {/* Contenido / Cuerpo de la tarjeta */}
        <div className="p-3.5 sm:p-4 flex flex-col justify-center flex-1 bg-white min-h-[95px]">
          <div className="flex items-center justify-start">
            <div 
              className={`inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl border text-[20pt] font-black font-mono shadow-2xs transition-all ${getKpiBadgeStyle(promedioKpi)}`}
              title={`Semáforo: ${semaforoGlobal.level}`}
            >
              <span className={`w-3 h-3 rounded-full shrink-0 shadow-xs ${getKpiDotColor(promedioKpi)}`} />
              <span className="leading-none">{formatKpi(promedioKpi)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Áreas Responsables y Sociedades */}
      <div className="bg-white rounded-2xl border border-[#FBCFE8] shadow-2xs hover:shadow-md transition-shadow overflow-hidden flex flex-col justify-between">
        {/* Encabezado con formato de matrices (#8A185B con texto blanco y división) */}
        <div className="bg-[#8A185B] px-4 py-2.5 sm:py-3 flex items-center justify-between border-b border-[#75114C]">
          <span className="font-serif text-xs sm:text-[13px] font-black uppercase tracking-wider text-white">
            ÁREAS Y SOCIEDADES
          </span>
          <div className="h-8 w-8 rounded-xl bg-white/15 text-white flex items-center justify-center shadow-2xs shrink-0">
            <Building2 className="w-4 h-4 text-white" />
          </div>
        </div>

        {/* Contenido / Cuerpo de la tarjeta */}
        <div className="p-3.5 sm:p-4 flex flex-col justify-center flex-1 bg-white min-h-[95px]">
          <div className="flex items-baseline gap-2">
            <span className="text-[20pt] font-black text-slate-900 font-mono">
              {uniqueAreas}
            </span>
            <span className="text-[9pt] font-medium text-slate-500">áreas</span>
            <span className="text-[#E86C1D] font-black">•</span>
            <span className="text-[20pt] font-black text-slate-800 font-mono">
              {uniqueSociedades}
            </span>
            <span className="text-[9pt] font-medium text-slate-500">soc.</span>
          </div>
        </div>
      </div>

      {/* 4. Contralores Asignados */}
      <div className="bg-white rounded-2xl border border-[#FBCFE8] shadow-2xs hover:shadow-md transition-shadow overflow-hidden flex flex-col justify-between">
        {/* Encabezado con formato de matrices (#8A185B con texto blanco y división) */}
        <div className="bg-[#8A185B] px-4 py-2.5 sm:py-3 flex items-center justify-between border-b border-[#75114C]">
          <span className="font-serif text-xs sm:text-[13px] font-black uppercase tracking-wider text-white">
            CONTRALORES ASIGNADOS
          </span>
          <div className="h-8 w-8 rounded-xl bg-white/15 text-white flex items-center justify-center shadow-2xs shrink-0">
            <UserCheck className="w-4 h-4 text-white" />
          </div>
        </div>

        {/* Contenido / Cuerpo de la tarjeta */}
        <div className="p-3.5 sm:p-4 flex flex-col justify-center flex-1 bg-white min-h-[95px]">
          <div className="flex items-baseline gap-2">
            <span className="text-[20pt] font-black text-slate-900 font-mono">
              {uniqueContralores}
            </span>
            <span className="text-[9pt] font-medium text-slate-500">contralores</span>
          </div>
        </div>
      </div>

    </div>
  );
};
