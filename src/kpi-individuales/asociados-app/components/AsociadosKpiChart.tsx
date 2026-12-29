import React, { useState, useMemo } from 'react';
import { 
  ResponsiveContainer, 
  BarChart, 
  ComposedChart,
  Bar, 
  Line,
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend, 
  CartesianGrid, 
  ReferenceLine, 
  Cell
} from 'recharts';
import { 
  BarChart3, 
  ChevronDown, 
  ChevronUp,
  Building2,
  UserCheck
} from 'lucide-react';
import { AreaResponsableSummary, AsociadoRecord } from '../types';
import { roundKpiToOneDecimal } from '../utils/excelParser';

interface AsociadosKpiChartProps {
  records: AsociadoRecord[];
  summaries: AreaResponsableSummary[];
}

type ChartViewType = 'ranking' | 'trimestral' | 'asociadosVsKpi';
type ChartGroupBy = 'area' | 'contralor';

export const AsociadosKpiChart: React.FC<AsociadosKpiChartProps> = ({ 
  records, 
  summaries 
}) => {
  const [viewType, setViewType] = useState<ChartViewType>('asociadosVsKpi');
  const [groupBy, setGroupBy] = useState<ChartGroupBy>('area');
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);

  // Helper to ensure values are strictly within KPI scale 1.0 to 3.0 with standard 1 decimal rounding
  const ensureKpiScale = (val: number | null | undefined): number | null => {
    if (val === null || val === undefined || isNaN(val)) return null;
    if (val > 3) {
      // If data is in 0-100 scale, project to [1.0, 3.0]
      const mapped = 1 + (Math.min(100, Math.max(0, val)) / 100) * 2;
      return roundKpiToOneDecimal(mapped);
    }
    return roundKpiToOneDecimal(Math.min(3, Math.max(0, val)));
  };

  // Prepare data sorted by KPI from lowest to highest (as requested by user)
  const chartData = useMemo(() => {
    if (groupBy === 'contralor' && records && records.length > 0) {
      const contralorMap = new Map<string, {
        fullName: string;
        name: string;
        asociadosSet: Set<string>;
        kpiSum: number;
        kpiCount: number;
        q1Sum: number;
        q1Count: number;
        q2Sum: number;
        q2Count: number;
        q3Sum: number;
        q3Count: number;
        q4Sum: number;
        q4Count: number;
      }>();

      records.forEach(r => {
        const cName = r.contralor || r.responsable || 'Sin Asignar';
        if (!contralorMap.has(cName)) {
          contralorMap.set(cName, {
            fullName: cName,
            name: cName.length > 18 ? cName.slice(0, 16) + '...' : cName,
            asociadosSet: new Set(),
            kpiSum: 0,
            kpiCount: 0,
            q1Sum: 0,
            q1Count: 0,
            q2Sum: 0,
            q2Count: 0,
            q3Sum: 0,
            q3Count: 0,
            q4Sum: 0,
            q4Count: 0,
          });
        }
        const entry = contralorMap.get(cName)!;
        const id = r.noAsoc !== undefined && r.noAsoc !== null && String(r.noAsoc).trim() !== ''
          ? String(r.noAsoc).trim()
          : (r.nombreAsociado ? String(r.nombreAsociado).trim() : String(r.id));
        if (id) entry.asociadosSet.add(id);

        const hasProm = r.hasPromedioFinal !== false && typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal) && r.promedioFinal >= 0;
        if (hasProm) {
          entry.kpiSum += r.promedioFinal;
          entry.kpiCount += 1;
        }

        const qVal = hasProm ? r.promedioFinal : null;
        const pStr = String(r.periodo || '').toUpperCase();
        if (typeof r.q1 === 'number' && !isNaN(r.q1) && r.q1 >= 0) {
          entry.q1Sum += r.q1; entry.q1Count += 1;
        } else if ((r.quarter === 'Q1' || /P0?[123]\b|Q1|ENE|FEB|MAR/i.test(pStr)) && qVal !== null) {
          entry.q1Sum += qVal; entry.q1Count += 1;
        }
        if (typeof r.q2 === 'number' && !isNaN(r.q2) && r.q2 >= 0) {
          entry.q2Sum += r.q2; entry.q2Count += 1;
        } else if ((r.quarter === 'Q2' || /P0?[456]\b|Q2|ABR|MAY|JUN/i.test(pStr)) && qVal !== null) {
          entry.q2Sum += qVal; entry.q2Count += 1;
        }
        if (typeof r.q3 === 'number' && !isNaN(r.q3) && r.q3 >= 0) {
          entry.q3Sum += r.q3; entry.q3Count += 1;
        } else if ((r.quarter === 'Q3' || /P0?[789]\b|Q3|JUL|AGO|SEP/i.test(pStr)) && qVal !== null) {
          entry.q3Sum += qVal; entry.q3Count += 1;
        }
        if (typeof r.q4 === 'number' && !isNaN(r.q4) && r.q4 >= 0) {
          entry.q4Sum += r.q4; entry.q4Count += 1;
        } else if ((r.quarter === 'Q4' || /P1[012]\b|Q4|OCT|NOV|DIC/i.test(pStr)) && qVal !== null) {
          entry.q4Sum += qVal; entry.q4Count += 1;
        }
      });

      const list = Array.from(contralorMap.values()).map(c => {
        const avgKpi = c.kpiCount > 0 ? c.kpiSum / c.kpiCount : 0;
        const kpiVal = ensureKpiScale(avgKpi) ?? 0;
        return {
          id: c.fullName,
          fullName: c.fullName,
          name: c.name,
          contralor: c.fullName,
          kpi: kpiVal,
          numAsociados: c.asociadosSet.size,
          q1: c.q1Count > 0 ? ensureKpiScale(c.q1Sum / c.q1Count) : null,
          q2: c.q2Count > 0 ? ensureKpiScale(c.q2Sum / c.q2Count) : null,
          q3: c.q3Count > 0 ? ensureKpiScale(c.q3Sum / c.q3Count) : null,
          q4: c.q4Count > 0 ? ensureKpiScale(c.q4Sum / c.q4Count) : null,
        };
      });

      return list.sort((a, b) => a.kpi - b.kpi).map((item, index) => ({
        ...item,
        rank: index + 1
      }));
    }

    if (!summaries || summaries.length === 0) return [];

    // Sort lowest to highest by kpiProm
    const sorted = [...summaries].sort((a, b) => a.kpiProm - b.kpiProm);

    return sorted.map((item, index) => {
      // Short display name for X axis
      const shortName = item.areaResponsable
        .replace('Operaciones y Ventas Tiendas', 'Operaciones Tiendas')
        .replace('Logística y Cadena de Suministro', 'Logística')
        .replace('Crédito y Servicios Financieros', 'Crédito y Serv. Fin.')
        .replace('Recursos Humanos y Nóminas', 'RH y Nóminas')
        .replace('Tecnología e Información (TI)', 'Tecnología TI')
        .replace('Inmobiliaria y Centros Galerías', 'Inmobiliaria Galerías')
        .replace('Contraloría y Finanzas Corporativas', 'Contraloría Finanzas')
        .replace('Mercadotecnia y Publicidad', 'Mercadotecnia')
        .replace('Compras y Abastecimiento', 'Compras')
        .replace('Servicios Jurídicos y Cumplimiento', 'Jurídico');

      const kpiVal = ensureKpiScale(item.kpiProm) ?? 0;

      return {
        id: item.id,
        rank: index + 1,
        fullName: item.areaResponsable,
        name: shortName,
        contralor: item.contralor || item.responsable,
        kpi: kpiVal,
        numAsociados: item.numAsociados,
        q1: ensureKpiScale(item.q1),
        q2: ensureKpiScale(item.q2),
        q3: ensureKpiScale(item.q3),
        q4: ensureKpiScale(item.q4),
      };
    });
  }, [summaries, records, groupBy]);

  // Global KPI Average for reference line (1 decimal, dinámico sobre los registros cargados)
  const globalAvgKpi = useMemo(() => {
    if (records.length === 0) return 0;
    const hasQ3 = records.some(r => r.quarter === 'Q3' || (typeof r.q3 === 'number' && !isNaN(r.q3) && r.q3 >= 0));
    let sum = 0;
    let count = 0;
    records.forEach(r => {
      const hasProm = r.hasPromedioFinal !== false && typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal) && r.promedioFinal >= 0;
      if (hasQ3) {
        const q3Val = typeof r.q3 === 'number' && !isNaN(r.q3) && r.q3 >= 0
          ? r.q3
          : (r.quarter === 'Q3' && hasProm ? r.promedioFinal : null);
        if (q3Val !== null) {
          sum += q3Val;
          count += 1;
        }
      } else if (hasProm) {
        sum += r.promedioFinal;
        count += 1;
      }
    });
    return count > 0 ? roundKpiToOneDecimal(sum / count) : 0;
  }, [records]);

  // Highest and lowest performing areas
  const lowestArea = chartData[0];
  const highestArea = chartData[chartData.length - 1];

  // Custom bar color based on Liverpool Semáforo de KPI
  const getBarColor = (kpi: number) => {
    if (kpi >= 3.0) return '#10B981'; // Verde (Excelente >= 3.0)
    if (kpi >= 2.0) return '#F59E0B'; // Ámbar (Atención 2.0 a 2.99)
    return '#EF4444'; // Rojo (Crítico < 2.0)
  };

  // Custom tooltip for ranking
  const CustomRankingTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white/95 backdrop-blur-md p-4 rounded-xl border border-slate-200 shadow-xl max-w-xs text-xs space-y-2 z-50">
          <div className="border-b border-slate-200 pb-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#8A185B]">
              #{data.rank} de {chartData.length} en Ranking KPI
            </span>
            <div className="font-serif font-black text-sm text-[#8A185B] mt-0.5">
              {data.fullName}
            </div>
            <div className="text-slate-500 font-medium text-[11px]">
              Resp: <strong className="text-slate-800">{data.contralor}</strong>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="bg-pink-50/70 p-2 rounded-lg">
              <span className="text-[10px] text-slate-500 block font-bold uppercase">KPI Promedio</span>
              <span className="text-lg font-black font-mono text-[#8A185B]">
                {data.kpi.toFixed(1)}
              </span>
            </div>
            <div className="bg-slate-50 p-2 rounded-lg">
              <span className="text-[10px] text-slate-500 block font-bold uppercase">Total Asociados</span>
              <span className="text-lg font-black font-mono text-slate-800">
                {data.numAsociados.toLocaleString('es-MX')}
              </span>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-2 grid grid-cols-4 gap-1 text-center text-[10px]">
            <div className="bg-pink-50/50 p-1 rounded">
              <div className="text-slate-400 font-bold">Q1</div>
              <div className="font-mono font-bold text-[#7D1054]">{data.q1 ? data.q1.toFixed(1) : '-'}</div>
            </div>
            <div className="bg-pink-50/50 p-1 rounded">
              <div className="text-slate-400 font-bold">Q2</div>
              <div className="font-mono font-bold text-[#7D1054]">{data.q2 ? data.q2.toFixed(1) : '-'}</div>
            </div>
            <div className="bg-pink-50/50 p-1 rounded">
              <div className="text-slate-400 font-bold">Q3</div>
              <div className="font-mono font-bold text-[#7D1054]">{data.q3 ? data.q3.toFixed(1) : '-'}</div>
            </div>
            <div className="bg-pink-50/50 p-1 rounded">
              <div className="text-slate-400 font-bold">Q4</div>
              <div className="font-mono font-bold text-[#7D1054]">{data.q4 ? data.q4.toFixed(1) : '-'}</div>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-3xl border border-[#FBCFE8] shadow-sm overflow-hidden mb-6 transition-all">
      {/* Header Bar */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center text-pink-200 backdrop-blur-xs border border-white/15">
            <BarChart3 className="w-5 h-5 text-pink-200" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-serif font-black text-[14pt] tracking-tight text-white uppercase">
                Gráfica de Desempeño y Evaluación KPI
              </h3>
            </div>
          </div>
        </div>

        {/* Action Controls & View Switcher */}
        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
          {/* Selector de Agrupación: Área Responsable vs Contralor */}
          <div className="flex items-center bg-black/25 rounded-xl p-1 border border-white/20">
            <button
              onClick={() => setGroupBy('area')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                groupBy === 'area'
                  ? 'bg-[#E86C1D] text-white shadow-xs'
                  : 'text-pink-100 hover:text-white'
              }`}
              title="Agrupar gráfica por Área Responsable"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Área Responsable</span>
            </button>
            <button
              onClick={() => setGroupBy('contralor')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                groupBy === 'contralor'
                  ? 'bg-[#E86C1D] text-white shadow-xs'
                  : 'text-pink-100 hover:text-white'
              }`}
              title="Agrupar gráfica por Contralor"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Contralor</span>
            </button>
          </div>

          {/* View Mode Buttons: Ranking KPI | Trimestres (Q1-Q4) | Asociados vs KPI */}
          <div className="flex items-center bg-white/10 rounded-xl p-1 backdrop-blur-xs border border-white/15">
            <button
              onClick={() => setViewType('ranking')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewType === 'ranking'
                  ? 'bg-white text-[#8A185B] border-b-2 border-[#E86C1D] shadow-xs'
                  : 'text-pink-100 hover:text-white'
              }`}
            >
              Ranking KPI
            </button>
            <button
              onClick={() => setViewType('trimestral')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewType === 'trimestral'
                  ? 'bg-white text-[#8A185B] border-b-2 border-[#E86C1D] shadow-xs'
                  : 'text-pink-100 hover:text-white'
              }`}
            >
              Trimestres (Q1-Q4)
            </button>
            <button
              onClick={() => setViewType('asociadosVsKpi')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewType === 'asociadosVsKpi'
                  ? 'bg-white text-[#8A185B] border-b-2 border-[#E86C1D] shadow-xs'
                  : 'text-pink-100 hover:text-white'
              }`}
            >
              Asociados vs KPI
            </button>
          </div>

          {/* Collapse/Expand button */}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            title={isCollapsed ? "Expandir gráfica" : "Colapsar gráfica"}
          >
            {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {!isCollapsed && (
        <div className="p-4 sm:p-6 bg-slate-50/40 space-y-4">
          
          {/* Chart Rendering Container */}
          <div className="bg-white p-4 rounded-2xl border border-[#FBCFE8] shadow-2xs">
            
            {/* 1. View Mode: Ranking KPI (Ascendente) */}
            {viewType === 'ranking' && (
              <div className="h-80 sm:h-96 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 20, right: 30, left: 10, bottom: 65 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                    <XAxis 
                      dataKey="name" 
                      angle={-25} 
                      textAnchor="end" 
                      interval={0}
                      height={70}
                      tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }}
                    />
                    <YAxis 
                      domain={[1, 3]} 
                      ticks={[1.0, 1.5, 2.0, 2.5, 3.0]}
                      tickFormatter={(val) => Number(val).toFixed(1)}
                      tick={{ fill: '#64748B', fontSize: 11, fontWeight: 600 }}
                      label={{ value: 'KPI (Min 1.0 - Max 3.0)', angle: -90, position: 'insideLeft', fill: '#64748B', fontSize: 11 }}
                    />
                    <Tooltip content={<CustomRankingTooltip />} />
                    <ReferenceLine 
                      y={globalAvgKpi} 
                      stroke="#8A185B" 
                      strokeDasharray="4 4" 
                      strokeWidth={2}
                      label={{ 
                        value: `Promedio Global: ${globalAvgKpi.toFixed(1)}`, 
                        position: 'top', 
                        fill: '#8A185B', 
                        fontSize: 11, 
                        fontWeight: 'bold' 
                      }} 
                    />
                    <Bar 
                      dataKey="kpi" 
                      radius={[8, 8, 0, 0]}
                      maxBarSize={48}
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={getBarColor(entry.kpi)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* 2. View Mode: Trimestres (Q1 - Q4) */}
            {viewType === 'trimestral' && (
              <div className="h-80 sm:h-96 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 20, right: 30, left: 10, bottom: 65 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                    <XAxis 
                      dataKey="name" 
                      angle={-25} 
                      textAnchor="end" 
                      interval={0}
                      height={70}
                      tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }}
                    />
                    <YAxis 
                      domain={[1, 3]} 
                      ticks={[1.0, 1.5, 2.0, 2.5, 3.0]}
                      tickFormatter={(val) => Number(val).toFixed(1)}
                      tick={{ fill: '#64748B', fontSize: 11, fontWeight: 600 }}
                      label={{ value: 'KPI (Min 1.0 - Max 3.0)', angle: -90, position: 'insideLeft', fill: '#64748B', fontSize: 11 }}
                    />
                    <Tooltip content={<CustomRankingTooltip />} />
                    <Legend verticalAlign="top" height={36} />
                    <Bar dataKey="q1" name="Q1 (Ene-Mar)" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={16} />
                    <Bar dataKey="q2" name="Q2 (Abr-Jun)" fill="#F472B6" radius={[4, 4, 0, 0]} maxBarSize={16} />
                    <Bar dataKey="q3" name="Q3 (Jul-Sep)" fill="#8A185B" radius={[4, 4, 0, 0]} maxBarSize={16} />
                    <Bar dataKey="q4" name="Q4 (Oct-Dic)" fill="#661144" radius={[4, 4, 0, 0]} maxBarSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* 3. View Mode: Asociados vs KPI (Idéntico a imagen corporativa Liverpool) */}
            {viewType === 'asociadosVsKpi' && (
              <div className="h-80 sm:h-96 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={chartData}
                    margin={{ top: 20, right: 35, left: 10, bottom: 65 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                    <XAxis 
                      dataKey="name" 
                      angle={-25} 
                      textAnchor="end" 
                      interval={0}
                      height={70}
                      tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }}
                    />
                    <YAxis 
                      yAxisId="left"
                      orientation="left"
                      domain={[0, 'auto']}
                      tick={{ fill: '#64748B', fontSize: 11, fontWeight: 600 }}
                      label={{ value: 'Asociados', angle: -90, position: 'insideLeft', fill: '#64748B', fontSize: 11 }}
                    />
                    <YAxis 
                      yAxisId="right"
                      orientation="right"
                      domain={[1, 3]} 
                      ticks={[1.0, 1.5, 2.0, 2.5, 3.0]}
                      tickFormatter={(val) => Number(val).toFixed(1)}
                      tick={{ fill: '#BE185D', fontSize: 11, fontWeight: 700 }}
                      label={{ value: 'KPI (Min 1.0 - Max 3.0)', angle: 90, position: 'insideRight', fill: '#BE185D', fontSize: 11 }}
                    />
                    <Tooltip content={<CustomRankingTooltip />} />
                    <Legend 
                      verticalAlign="top" 
                      height={36} 
                      formatter={(val) => <span className="text-xs font-bold text-slate-700">{val}</span>}
                    />
                    <Bar 
                      yAxisId="left"
                      dataKey="numAsociados" 
                      name="Total Asociados Evaluados" 
                      fill="#CBD5E1" 
                      radius={[6, 6, 0, 0]} 
                      maxBarSize={48} 
                    />
                    <Line 
                      yAxisId="right"
                      type="monotone"
                      dataKey="kpi" 
                      name="KPI Promedio (1.0 - 3.0)" 
                      stroke="#E10098" 
                      strokeWidth={3}
                      dot={{ r: 5, fill: '#8A185B', stroke: '#FFFFFF', strokeWidth: 2 }}
                      activeDot={{ r: 7, fill: '#E86C1D' }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Subtitle guidance */}
            <div className="mt-3 pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-[#DC2626] inline-block" /> &lt;2.0 Por atender
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-[#8A185B] inline-block" /> 2.0 - 2.5 Cumplimiento
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-[#661144] inline-block" /> &gt;2.5 Destacado (Máx 3.0)
                </span>
              </div>
              <div className="font-semibold text-[#8A185B]">
                Eje KPI: Mínimo 1.0 • Máximo 3.0 | Desglose por Área y Trimestre
              </div>
            </div>

          </div>

        </div>
      )}
    </div>
  );
};
