import React, { useState, useMemo, useEffect } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid
} from 'recharts';
import { 
  BarChart3, 
  Building2, 
  UserCheck, 
  Coins, 
  FileSpreadsheet,
  Check,
  Filter,
  RotateCcw,
  Sparkles,
  TrendingUp
} from 'lucide-react';
import { PivotRowData } from '../types';
import { formatCurrency, formatNumber } from '../utils/excelParser';

interface ImporteVsPartidasChartProps {
  pivotData: PivotRowData[];
  mode?: 'sociedades' | 'contralores';
}

export const ImporteVsPartidasChart: React.FC<ImporteVsPartidasChartProps> = ({ 
  pivotData, 
  mode = 'sociedades' 
}) => {
  const [currentMode, setCurrentMode] = useState<'sociedades' | 'contralores'>(mode);
  const isSociedad = currentMode === 'sociedades';

  // Extract all available raw entities
  const allAvailableItems = useMemo(() => {
    if (isSociedad) {
      return pivotData.map(p => ({
        id: p.sociedad,
        shortName: p.sociedad.split(' - ')[0] || p.sociedad,
        fullName: p.sociedad,
        subLabel: p.contralor,
        importe: p.importeBrutoTotal,
        partidas: p.partidasTotal,
        promedioPorPartida: p.partidasTotal > 0 ? p.importeBrutoTotal / p.partidasTotal : 0,
        kpi: p.kpiPromTotal
      }));
    } else {
      const map = new Map<string, {
        id: string;
        shortName: string;
        fullName: string;
        subLabel: string;
        importe: number;
        partidas: number;
        sociedadesCount: number;
        kpiNumTotal: number;
      }>();

      pivotData.forEach(p => {
        const c = p.contralor;
        const existing = map.get(c) || {
          id: c,
          shortName: c,
          fullName: c,
          subLabel: 'Responsable Contralor',
          importe: 0,
          partidas: 0,
          sociedadesCount: 0,
          kpiNumTotal: 0,
        };

        existing.importe += p.importeBrutoTotal;
        existing.partidas += p.partidasTotal;
        existing.sociedadesCount += 1;
        existing.kpiNumTotal += p.kpiNumTotal;
        map.set(c, existing);
      });

      return Array.from(map.values()).map(item => ({
        ...item,
        promedioPorPartida: item.partidas > 0 ? item.importe / item.partidas : 0,
        kpi: item.partidas > 0 ? item.kpiNumTotal / item.partidas : 0
      }));
    }
  }, [pivotData, isSociedad]);

  // Selected item IDs state (by default, all items are selected)
  const [selectedIds, setSelectedIds] = useState<string[]>(() => 
    allAvailableItems.map(i => i.id)
  );

  // Sync selectedIds when data or mode changes
  useEffect(() => {
    setSelectedIds(allAvailableItems.map(i => i.id));
  }, [allAvailableItems]);

  // Filter items based on user selection
  const chartData = useMemo(() => {
    return allAvailableItems
      .filter(item => selectedIds.includes(item.id))
      .map(item => ({
        name: item.shortName,
        fullName: item.fullName,
        subLabel: item.subLabel,
        importe: item.importe,
        partidas: item.partidas,
        promedioPorPartida: item.promedioPorPartida,
        kpi: item.kpi
      }));
  }, [allAvailableItems, selectedIds]);

  // Totals for the currently selected items
  const totals = useMemo(() => {
    let totImporte = 0;
    let totPartidas = 0;
    chartData.forEach(d => {
      totImporte += d.importe;
      totPartidas += d.partidas;
    });
    const avgTicket = totPartidas > 0 ? totImporte / totPartidas : 0;
    return { totImporte, totPartidas, avgTicket };
  }, [chartData]);

  // Quick preset button handlers
  const handleSelectAll = () => {
    setSelectedIds(allAvailableItems.map(i => i.id));
  };

  const handleClearAll = () => {
    setSelectedIds([]);
  };

  const handleSelectTopImporte = (count: number = 5) => {
    const top = [...allAvailableItems]
      .sort((a, b) => b.importe - a.importe)
      .slice(0, count)
      .map(i => i.id);
    setSelectedIds(top);
  };

  const handleSelectTopPartidas = (count: number = 5) => {
    const top = [...allAvailableItems]
      .sort((a, b) => b.partidas - a.partidas)
      .slice(0, count)
      .map(i => i.id);
    setSelectedIds(top);
  };

  const toggleItem = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  // Custom rich tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900/95 text-white p-3.5 rounded-xl shadow-2xl border border-rose-500/30 text-xs backdrop-blur-md max-w-xs">
          <div className="border-b border-slate-700/80 pb-2 mb-2">
            <p className="font-extrabold text-sm text-pink-300">{data.fullName}</p>
            <p className="text-[11px] text-slate-300">{data.subLabel}</p>
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-300 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D80075]"></span>
                <Coins className="w-3.5 h-3.5 text-pink-400" />
                Importe (k MXN):
              </span>
              <strong className="text-pink-300 font-mono font-bold">{formatCurrency(data.importe)}</strong>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-300 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]"></span>
                <FileSpreadsheet className="w-3.5 h-3.5 text-amber-400" />
                N° Partidas (Barras):
              </span>
              <strong className="text-amber-300 font-mono font-bold">{formatNumber(data.partidas)}</strong>
            </div>
            <div className="flex items-center justify-between gap-4 pt-1.5 border-t border-slate-800">
              <span className="text-slate-400">Imp. Promedio / Partida:</span>
              <span className="text-slate-200 font-mono">{formatCurrency(data.promedioPorPartida)}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-400">KPI Promedio:</span>
              <span className="text-pink-300 font-mono font-bold">{data.kpi.toFixed(1)}</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-2xl border-2 border-pink-200/80 shadow-md overflow-hidden space-y-0">
      
      {/* Header Bar matching Image 1 Banner */}
      <div className="px-5 py-4 border-b border-pink-950/20 bg-gradient-to-r from-[#7D1054] via-[#8E135F] to-[#6E0C42] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-amber-400 inline-block shadow-xs shrink-0"></span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-serif font-black tracking-wide text-white uppercase">
                {isSociedad 
                  ? 'N° PARTIDAS VS IMPORTE TOTAL POR SOCIEDAD' 
                  : 'N° PARTIDAS VS IMPORTE TOTAL POR CONTRALOR'}
              </h3>
            </div>
            <p className="text-xs text-pink-100/90 font-medium mt-0.5">
              {isSociedad
                ? 'Barras ámbar para partidas y línea magenta para importe • Cifras en miles (k)'
                : 'Barras ámbar para partidas y línea magenta para importe asignado al contralor • Cifras en miles (k)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {/* Mode Switcher */}
          <div className="flex items-center bg-black/25 p-1 rounded-xl border border-white/20">
            <button
              onClick={() => setCurrentMode(prev => prev === 'contralores' ? 'sociedades' : 'contralores')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                !isSociedad
                  ? 'bg-[#D80075] text-white shadow-2xs font-black'
                  : 'text-pink-100 hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Por Contralor</span>
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black bg-black/25 text-white border border-white/20">
            {isSociedad ? (
              <span>{selectedIds.length} de {allAvailableItems.length} Sociedades</span>
            ) : (
              <span>{selectedIds.length} de {allAvailableItems.length} Contralores</span>
            )}
          </span>
        </div>
      </div>

      {/* Interactive Selection Buttons & Preset Filters */}
      <div className="bg-[#FFF5F8]/50 p-4 border-b border-pink-100 space-y-3">
        
        {/* Preset Actions Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-pink-200/60">
          <div className="flex items-center gap-2 text-xs font-bold text-[#6E0C42]">
            <Filter className="w-4 h-4 text-[#D80075]" />
            <span className="font-serif uppercase tracking-wider font-bold">Filtrar {isSociedad ? 'Sociedades' : 'Contralores'} a Graficar:</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleSelectAll}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-2xs ${
                selectedIds.length === allAvailableItems.length
                  ? 'bg-[#6E0C42] text-white'
                  : 'bg-white text-slate-700 hover:bg-pink-100/70 border border-pink-200'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>Todas ({allAvailableItems.length})</span>
            </button>

            <button
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-pink-100/70 border border-pink-200 transition-all cursor-pointer shadow-2xs"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#BE123C]" />
              <span>Deseleccionar</span>
            </button>

            {isSociedad && (
              <>
                <button
                  onClick={() => handleSelectTopImporte(5)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#6E0C42] bg-pink-100/80 hover:bg-pink-200/80 border border-pink-300 transition-all cursor-pointer shadow-2xs"
                  title="Seleccionar las 5 sociedades con mayor importe"
                >
                  <TrendingUp className="w-3.5 h-3.5 text-[#D80075]" />
                  <span>Top 5 Mayor Importe</span>
                </button>

                <button
                  onClick={() => handleSelectTopPartidas(5)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-amber-900 bg-amber-100/80 hover:bg-amber-200/80 border border-amber-300 transition-all cursor-pointer shadow-2xs"
                  title="Seleccionar las 5 sociedades con más partidas"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>Top 5 Partidas</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Chips / Buttons for each item */}
        <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto pr-1">
          {allAvailableItems.map(item => {
            const isSelected = selectedIds.includes(item.id);
            return (
              <button
                key={item.id}
                onClick={() => toggleItem(item.id)}
                className={`group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer select-none active:scale-95 ${
                  isSelected
                    ? 'bg-[#D80075] text-white shadow-2xs font-extrabold border border-[#B3005F]'
                    : 'bg-white text-slate-700 hover:bg-pink-50 border border-pink-200 shadow-2xs'
                }`}
                title={`${item.fullName} | Partidas: ${formatNumber(item.partidas)} | Imp: ${formatCurrency(item.importe)}`}
              >
                <span className={`w-2 h-2 rounded-full transition-colors ${
                  isSelected ? 'bg-white' : 'bg-slate-300 group-hover:bg-pink-400'
                }`} />
                <span>{item.shortName}</span>
                {isSelected && (
                  <Check className="w-3.5 h-3.5 ml-0.5 text-white stroke-[3]" />
                )}
              </button>
            );
          })}
        </div>

      </div>

      {/* Summary KPI Pills Bar for Selected Items */}
      {selectedIds.length > 0 && (
        <div className="p-4 border-b border-pink-100 bg-white">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex items-center justify-between px-3.5 py-2 bg-[#FFF5F8] rounded-xl border border-pink-200 shadow-2xs">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#D80075]"></span>
                <span className="text-xs font-bold text-slate-700">Importe Total ({chartData.length}):</span>
              </div>
              <span className="text-xs sm:text-sm font-black font-mono text-[#6E0C42]">
                {formatCurrency(totals.totImporte)}
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2 bg-amber-50/60 rounded-xl border border-amber-200 shadow-2xs">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-[#F59E0B]"></span>
                <span className="text-xs font-bold text-slate-700">Total de Partidas:</span>
              </div>
              <span className="text-xs sm:text-sm font-black font-mono text-[#B45309]">
                {formatNumber(totals.totPartidas)} partidas
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2 bg-slate-50 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-xs font-bold text-slate-700">Promedio por Partida:</span>
              <span className="text-xs sm:text-sm font-black font-mono text-slate-800">
                {formatCurrency(totals.avgTicket)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Chart Canvas or Empty State */}
      <div className="p-4 sm:p-5">
        {chartData.length === 0 ? (
          <div className="py-16 text-center border-2 border-dashed border-pink-200 rounded-2xl bg-[#FFF5F8]/40">
            <Building2 className="w-10 h-10 text-pink-300 mx-auto mb-2" />
            <p className="font-extrabold text-sm text-slate-800">No hay elementos seleccionados</p>
            <p className="text-xs text-slate-500 mb-3">Haga clic en los botones de arriba o en "Todas" para visualizar la gráfica.</p>
            <button
              onClick={handleSelectAll}
              className="px-4 py-2 bg-[#D80075] text-white text-xs font-black rounded-xl hover:bg-[#B3005F] transition-colors shadow-sm cursor-pointer"
            >
              Seleccionar Todas
            </button>
          </div>
        ) : (
          <div className="h-88 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartData}
                margin={{ top: 15, right: 35, left: 15, bottom: isSociedad ? 45 : 35 }}
              >
                <defs>
                  <linearGradient id="barPartidasGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#D97706" stopOpacity={0.75} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="name"
                  angle={isSociedad ? -30 : -15}
                  textAnchor="end"
                  interval={0}
                  tick={{ fontSize: 16, fill: '#334155', fontWeight: 600 }}
                  height={isSociedad ? 65 : 50}
                />
                {/* Left Axis: Importe en Miles (k) */}
                <YAxis
                  yAxisId="left"
                  orientation="left"
                  tickFormatter={(val) => `$${Math.round(val / 1000).toLocaleString('es-MX')}k`}
                  tick={{ fontSize: 16, fill: '#D80075', fontWeight: 700 }}
                  label={{ 
                    value: 'Importe (k MXN)', 
                    angle: -90, 
                    position: 'insideLeft', 
                    fill: '#D80075', 
                    fontSize: 16, 
                    fontWeight: 'bold',
                    offset: 0
                  }}
                />
                {/* Right Axis: Partidas (Cant.) */}
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickFormatter={(val) => formatNumber(val)}
                  tick={{ fontSize: 16, fill: '#D97706', fontWeight: 700 }}
                  label={{ 
                    value: 'Número de Partidas', 
                    angle: 90, 
                    position: 'insideRight', 
                    fill: '#D97706', 
                    fontSize: 16, 
                    fontWeight: 'bold',
                    offset: 0
                  }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend 
                  verticalAlign="top"
                  align="right"
                  wrapperStyle={{ fontSize: '17px', paddingBottom: '10px', fontWeight: 700 }} 
                />

                {/* Bar: Partidas Count (Barras) */}
                <Bar
                  yAxisId="right"
                  dataKey="partidas"
                  name="N° de Partidas (Barras)"
                  fill="url(#barPartidasGrad)"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={48}
                />

                {/* Line: Importe Total (k Línea) */}
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="importe"
                  name="Importe (k Línea)"
                  stroke="#D80075"
                  strokeWidth={3.5}
                  dot={{ fill: '#7D1054', stroke: '#fff', strokeWidth: 2, r: 4.5 }}
                  activeDot={{ r: 7, fill: '#D80075', stroke: '#fff', strokeWidth: 2.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
