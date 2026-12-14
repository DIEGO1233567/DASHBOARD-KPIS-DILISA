import React, { useState, useMemo } from 'react';
import { PivotRowData, IntercoRecord } from '../../types/interempresas';
import { exportPivotToExcel } from '../../utils/interempresasParser';
import { Building2, Search, Download } from 'lucide-react';
import { getKpiSemaforo } from '../../utils/kpiFormatters';

interface PivotTableProps {
  pivotData: PivotRowData[];
  records: IntercoRecord[];
  availableContraloresList?: string[];
}

export const PivotTable: React.FC<PivotTableProps> = ({ pivotData, availableContraloresList }) => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showOnlyRisk, setShowOnlyRisk] = useState<boolean>(false);

  // Filtrado de la tabla dinámica
  const filteredData = useMemo(() => {
    return pivotData.filter((row) => {
      const matchSearch =
        row.socNombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
        row.sociedad.includes(searchTerm) ||
        row.contralor.toLowerCase().includes(searchTerm.toLowerCase());

      if (!matchSearch) return false;
      if (showOnlyRisk && row.semaforo === 'cumplido') return false;

      return true;
    });
  }, [pivotData, searchTerm, showOnlyRisk]);

  // Totales
  const totales = useMemo(() => {
    return filteredData.reduce(
      (acc, r) => ({
        partidas: acc.partidas + r.totalPartidas,
        importe: acc.importe + r.importeTotal,
        r0_30_p: acc.r0_30_p + r.rango0_30_partidas,
        r0_30_i: acc.r0_30_i + r.rango0_30_importe,
        r31_60_p: acc.r31_60_p + r.rango31_60_partidas,
        r31_60_i: acc.r31_60_i + r.rango31_60_importe,
        r61_90_p: acc.r61_90_p + r.rango61_90_partidas,
        r61_90_i: acc.r61_90_i + r.rango61_90_importe,
        r91_p: acc.r91_p + r.rango91_mas_partidas,
        r91_i: acc.r91_i + r.rango91_mas_importe,
      }),
      {
        partidas: 0,
        importe: 0,
        r0_30_p: 0,
        r0_30_i: 0,
        r31_60_p: 0,
        r31_60_i: 0,
        r61_90_p: 0,
        r61_90_i: 0,
        r91_p: 0,
        r91_i: 0,
      }
    );
  }, [filteredData]);

  const formatMXN = (val: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="bg-white rounded-2xl border-2 border-pink-200/80 shadow-sm overflow-hidden space-y-4 p-4 sm:p-6">
      {/* Título de la Sección 2 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b-2 border-pink-100 pb-4">
        <div className="space-y-1">
          <span className="text-[11px] font-black uppercase tracking-wider text-[#D80075] flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-[#D80075]" />
            Sección 2 • KPI Interempresas
          </span>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight">
            Informe de Partidas Abiertas por Sociedad
          </h3>
          <p className="text-xs text-slate-500">
            Matriz pivot con desglose por antigüedad, importes en libros y semáforo de cumplimiento
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportPivotToExcel(filteredData)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs transition-all cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Exportar a Excel (.xlsx)</span>
        </button>
      </div>

      {/* Controles de Búsqueda y Filtro de Riesgo */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FFF5F8] p-3 rounded-xl border border-pink-200/60">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por sociedad, código o contralor..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-pink-200 bg-white text-xs text-slate-800 font-bold focus:border-[#8A185B] focus:outline-hidden"
          />
        </div>

        <div className="flex items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={showOnlyRisk}
              onChange={(e) => setShowOnlyRisk(e.target.checked)}
              className="rounded text-[#8A185B] focus:ring-[#8A185B]"
            />
            <span>Solo sociedades con atención/crítico</span>
          </label>
        </div>
      </div>

      {/* Matriz Pivot */}
      <div className="overflow-x-auto rounded-xl border-2 border-pink-200/80 shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            {/* Fila de Encabezados Superiores */}
            <tr className="bg-[#8A185B] text-white font-black uppercase text-[11px] border-b-2 border-[#E86C1D]">
              <th className="py-2.5 px-3" rowSpan={2}>Sociedad</th>
              <th className="py-2.5 px-3" rowSpan={2}>Razón Social</th>
              <th className="py-2.5 px-3" rowSpan={2}>Contralor</th>
              <th className="py-2.5 px-3 text-right bg-[#7D1054]" rowSpan={2}>Total Partidas</th>
              <th className="py-2.5 px-3 text-right bg-[#7D1054]" rowSpan={2}>Importe Total</th>
              <th className="py-2 px-2 text-center bg-[#8E135F] border-l border-white/20" colSpan={2}>&lt; 30 días</th>
              <th className="py-2 px-2 text-center bg-[#8E135F] border-l border-white/20" colSpan={2}>31-60 días</th>
              <th className="py-2 px-2 text-center bg-[#A3186D] border-l border-white/20" colSpan={2}>61-90 días</th>
              <th className="py-2 px-2 text-center bg-[#B81D7C] border-l border-white/20" colSpan={2}>&gt; 90 días</th>
              <th className="py-2.5 px-3 text-center bg-[#6E0C42] border-l border-white/20" rowSpan={2}>KPI</th>
            </tr>
            {/* Sub-encabezados Partidas / Importe */}
            <tr className="bg-[#5a0935] text-white font-bold text-[10px] uppercase">
              <th className="py-1 px-2 text-right border-l border-white/10">Part</th>
              <th className="py-1 px-2 text-right">Importe</th>
              <th className="py-1 px-2 text-right border-l border-white/10">Part</th>
              <th className="py-1 px-2 text-right">Importe</th>
              <th className="py-1 px-2 text-right border-l border-white/10">Part</th>
              <th className="py-1 px-2 text-right">Importe</th>
              <th className="py-1 px-2 text-right border-l border-white/10">Part</th>
              <th className="py-1 px-2 text-right">Importe</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-pink-100 bg-white">
            {filteredData.map((row) => (
              <tr key={row.sociedad} className="hover:bg-pink-50/50 transition-colors">
                <td className="py-2.5 px-3 font-mono font-bold text-slate-700 bg-slate-50">
                  {row.sociedad}
                </td>
                <td className="py-2.5 px-3 font-black text-slate-900 truncate max-w-[220px]" title={row.socNombre}>
                  {row.socNombre}
                </td>
                <td className="py-2.5 px-3 text-slate-600 font-medium truncate max-w-[160px]" title={row.contralor}>
                  {row.contralor}
                </td>
                <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 bg-pink-50/30">
                  {row.totalPartidas.toLocaleString('es-MX')}
                </td>
                <td className="py-2.5 px-3 text-right font-mono font-bold text-[#8A185B] bg-pink-50/30">
                  {formatMXN(row.importeTotal)}
                </td>

                {/* <30 días */}
                <td className="py-2.5 px-2 text-right font-mono text-slate-700 border-l border-slate-100">
                  {row.rango0_30_partidas.toLocaleString('es-MX')}
                </td>
                <td className="py-2.5 px-2 text-right font-mono text-slate-600">
                  {formatMXN(row.rango0_30_importe)}
                </td>

                {/* 31-60 días */}
                <td className="py-2.5 px-2 text-right font-mono text-slate-700 border-l border-slate-100">
                  {row.rango31_60_partidas.toLocaleString('es-MX')}
                </td>
                <td className="py-2.5 px-2 text-right font-mono text-slate-600">
                  {formatMXN(row.rango31_60_importe)}
                </td>

                {/* 61-90 días */}
                <td className="py-2.5 px-2 text-right font-mono text-amber-700 font-bold border-l border-slate-100 bg-amber-50/20">
                  {row.rango61_90_partidas.toLocaleString('es-MX')}
                </td>
                <td className="py-2.5 px-2 text-right font-mono text-amber-800 bg-amber-50/20">
                  {formatMXN(row.rango61_90_importe)}
                </td>

                {/* >90 días */}
                <td className="py-2.5 px-2 text-right font-mono text-rose-700 font-bold border-l border-slate-100 bg-rose-50/20">
                  {row.rango91_mas_partidas.toLocaleString('es-MX')}
                </td>
                <td className="py-2.5 px-2 text-right font-mono text-rose-800 bg-rose-50/20">
                  {formatMXN(row.rango91_mas_importe)}
                </td>

                {/* KPI */}
                <td
                  className={`py-2.5 px-3 text-center border-l border-slate-100 font-mono font-bold ${
                    getKpiSemaforo(row.kpiScore).bg
                  } ${getKpiSemaforo(row.kpiScore).text}`}
                >
                  {getKpiSemaforo(row.kpiScore).formatted}
                </td>
              </tr>
            ))}
          </tbody>

          {/* Fila de Totales */}
          <tfoot>
            <tr className="bg-[#6E0C42] text-white font-black text-xs border-t-2 border-[#5a0935]">
              <td className="py-3 px-3" colSpan={3}>
                TOTAL GENERAL ({filteredData.length} Sociedades)
              </td>
              <td className="py-3 px-3 text-right font-mono">
                {totales.partidas.toLocaleString('es-MX')}
              </td>
              <td className="py-3 px-3 text-right font-mono">
                {formatMXN(totales.importe)}
              </td>

              <td className="py-3 px-2 text-right font-mono border-l border-white/20">
                {totales.r0_30_p.toLocaleString('es-MX')}
              </td>
              <td className="py-3 px-2 text-right font-mono">
                {formatMXN(totales.r0_30_i)}
              </td>

              <td className="py-3 px-2 text-right font-mono border-l border-white/20">
                {totales.r31_60_p.toLocaleString('es-MX')}
              </td>
              <td className="py-3 px-2 text-right font-mono">
                {formatMXN(totales.r31_60_i)}
              </td>

              <td className="py-3 px-2 text-right font-mono border-l border-white/20">
                {totales.r61_90_p.toLocaleString('es-MX')}
              </td>
              <td className="py-3 px-2 text-right font-mono">
                {formatMXN(totales.r61_90_i)}
              </td>

              <td className="py-3 px-2 text-right font-mono border-l border-white/20">
                {totales.r91_p.toLocaleString('es-MX')}
              </td>
              <td className="py-3 px-2 text-right font-mono">
                {formatMXN(totales.r91_i)}
              </td>

              <td className="py-3 px-3 text-center border-l border-white/20">
                <span className="font-mono text-emerald-300">2.7</span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
