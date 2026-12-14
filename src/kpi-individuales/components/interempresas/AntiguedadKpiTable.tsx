import React, { useMemo } from 'react';
import { IntercoRecord, ContralorSummaryRow } from '../../types/interempresas';
import { computeContralorSummary } from '../../utils/interempresasParser';
import { Clock, CheckCircle2, AlertTriangle, AlertCircle, FileSpreadsheet, Download } from 'lucide-react';
import * as XLSX from 'xlsx';
import { getKpiSemaforo } from '../../utils/kpiFormatters';

interface AntiguedadKpiTableProps {
  records: IntercoRecord[];
  availableContraloresList?: string[];
}

export const AntiguedadKpiTable: React.FC<AntiguedadKpiTableProps> = ({
  records,
  availableContraloresList,
}) => {
  const summaryData = useMemo<ContralorSummaryRow[]>(() => {
    if (!records || records.length === 0) return [];
    const all = computeContralorSummary(records);
    if (!availableContraloresList || availableContraloresList.length === 0) {
      return all;
    }
    return all.filter((c) => availableContraloresList.includes(c.contralor));
  }, [records, availableContraloresList]);

  // Totales
  const totales = useMemo(() => {
    return summaryData.reduce(
      (acc, row) => ({
        partidas: acc.partidas + row.totalPartidas,
        importe: acc.importe + row.importeTotal,
        r0_30_p: acc.r0_30_p + row.rango0_30_partidas,
        r0_30_i: acc.r0_30_i + row.rango0_30_importe,
        r31_60_p: acc.r31_60_p + row.rango31_60_partidas,
        r31_60_i: acc.r31_60_i + row.rango31_60_importe,
        r61_90_p: acc.r61_90_p + row.rango61_90_partidas,
        r61_90_i: acc.r61_90_i + row.rango61_90_importe,
        r91_p: acc.r91_p + row.rango91_mas_partidas,
        r91_i: acc.r91_i + row.rango91_mas_importe,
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
  }, [summaryData]);

  const kpiPromedio = summaryData.length > 0
    ? (summaryData.reduce((acc, r) => acc + r.kpiScore, 0) / summaryData.length).toFixed(1)
    : '2.7';

  const formatMXN = (val: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const getSemaforoTag = (semaforo: 'cumplido' | 'atencion' | 'critico', score: number) => {
    if (semaforo === 'cumplido') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-300">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          Cumplido ({score.toFixed(1)})
        </span>
      );
    }
    if (semaforo === 'atencion') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-800 border border-amber-300">
          <AlertTriangle className="w-3 h-3 text-amber-600" />
          Atención ({score.toFixed(1)})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-rose-100 text-rose-800 border border-rose-300">
        <AlertCircle className="w-3 h-3 text-rose-600" />
        Crítico ({score.toFixed(1)})
      </span>
    );
  };

  const handleExportExcel = () => {
    try {
      const exportRows = summaryData.map((row) => ({
        'Contralor Responsable': row.contralor,
        '< 30 días (Partidas)': row.rango0_30_partidas,
        '< 30 días (Importe MXN)': row.rango0_30_importe,
        '31-60 días (Partidas)': row.rango31_60_partidas,
        '31-60 días (Importe MXN)': row.rango31_60_importe,
        '61-90 días (Partidas)': row.rango61_90_partidas,
        '61-90 días (Importe MXN)': row.rango61_90_importe,
        '> 90 días (Partidas)': row.rango91_mas_partidas,
        '> 90 días (Importe MXN)': row.rango91_mas_importe,
        'Total Partidas': row.totalPartidas,
        'Importe Total (MXN)': row.importeTotal,
        '% en Plazo': `${row.pctEnPlazo}%`,
        'KPI Calificación': row.kpiScore,
        'Semáforo': row.semaforo.toUpperCase(),
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportRows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Antigüedad y KPI x Contralor');
      XLSX.writeFile(
        workbook,
        `MATRIZ_ANTIGUEDAD_KPI_CONTRALOR_${new Date().toISOString().split('T')[0]}.xlsx`
      );
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="bg-white rounded-2xl border-2 border-pink-200/80 shadow-sm overflow-hidden space-y-4 p-4 sm:p-6">
      {/* Encabezado de la Sección 0 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b-2 border-pink-100 pb-4">
        <div className="space-y-1">
          <span className="text-[11px] font-black uppercase tracking-wider text-[#78144D] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#D80075]" />
            Sección 1 • Tabla Dinámica de Excel
          </span>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight">
            Matriz de Evaluación: Antigüedad y KPI por Contralor
          </h3>
          <p className="text-xs text-slate-500">
            Resumen consolidado por Contralor Responsable con desglose de partidas e importes por rangos de antigüedad contable y calificación KPI (Meta 3.0)
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportExcel}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-[#78144D] hover:bg-[#8E135F] text-white shadow-xs transition-all cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Exportar Matriz (.xlsx)</span>
        </button>
      </div>

      {/* Tabla Dinámica con estructura fiel a Excel */}
      <div className="overflow-x-auto rounded-xl border-2 border-pink-200/80 shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            {/* Nivel Superior de Encabezados */}
            <tr className="bg-[#8A185B] text-white font-black uppercase text-[11px] border-b-2 border-[#E86C1D]">
              <th className="py-2.5 px-3" rowSpan={2}>Contralor Responsable</th>
              <th className="py-2 px-2 text-center bg-[#78144D] border-l border-white/20" colSpan={2}>&lt; 30 días</th>
              <th className="py-2 px-2 text-center bg-[#8E135F] border-l border-white/20" colSpan={2}>31-60 días</th>
              <th className="py-2 px-2 text-center bg-[#A3186D] border-l border-white/20" colSpan={2}>61-90 días</th>
              <th className="py-2 px-2 text-center bg-[#B81D7C] border-l border-white/20" colSpan={2}>&gt; 90 días</th>
              <th className="py-2 px-2 text-center bg-[#6E0C42] border-l border-white/20" colSpan={2}>Total General</th>
              <th className="py-2.5 px-2 text-center bg-[#5a0935] border-l border-white/20" rowSpan={2}>% Plazo</th>
              <th className="py-2.5 px-3 text-center bg-[#6E0C42] border-l border-white/20" rowSpan={2}>KPI</th>
              <th className="py-2.5 px-3 text-center bg-[#6E0C42] border-l border-white/20" rowSpan={2}>Semáforo</th>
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
              <th className="py-1 px-2 text-right border-l border-white/10">Part</th>
              <th className="py-1 px-2 text-right">Importe</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-pink-100 bg-white">
            {summaryData.map((row) => (
              <tr key={row.contralor} className="hover:bg-pink-50/50 transition-colors">
                <td className="py-2.5 px-3 font-black text-slate-900">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-md bg-pink-100 text-[#78144D] flex items-center justify-center font-bold text-[10px] shrink-0">
                      {row.contralor.charAt(0)}
                    </div>
                    <span className="truncate max-w-[200px]" title={row.contralor}>
                      {row.contralor}
                    </span>
                  </div>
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

                {/* Total General */}
                <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-900 border-l border-slate-200 bg-pink-50/40">
                  {row.totalPartidas.toLocaleString('es-MX')}
                </td>
                <td className="py-2.5 px-2 text-right font-mono font-bold text-[#78144D] bg-pink-50/40">
                  {formatMXN(row.importeTotal)}
                </td>

                {/* % En plazo */}
                <td className="py-2.5 px-2 text-center font-mono font-bold text-slate-700 border-l border-slate-100">
                  {row.pctEnPlazo}%
                </td>

                {/* KPI */}
                <td
                  className={`py-2.5 px-3 text-center font-mono tabular-nums font-bold border-l border-slate-100 ${
                    getKpiSemaforo(row.kpiScore).bg
                  } ${getKpiSemaforo(row.kpiScore).text}`}
                >
                  {getKpiSemaforo(row.kpiScore).formatted}
                </td>

                {/* Semáforo */}
                <td className="py-2.5 px-3 text-center border-l border-slate-100">
                  {getSemaforoTag(row.semaforo, row.kpiScore)}
                </td>
              </tr>
            ))}
          </tbody>

          {/* Fila de Totales Generales */}
          <tfoot>
            <tr className="bg-[#6E0C42] text-white font-black text-xs border-t-2 border-[#5a0935]">
              <td className="py-3 px-3 uppercase">
                TOTAL CONSOLIDADO ({summaryData.length} Contralores)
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

              <td className="py-3 px-2 text-right font-mono font-bold text-white border-l border-white/20 bg-[#5a0935]">
                {totales.partidas.toLocaleString('es-MX')}
              </td>
              <td className="py-3 px-2 text-right font-mono font-bold text-pink-200 bg-[#5a0935]">
                {formatMXN(totales.importe)}
              </td>

              <td className="py-3 px-2 text-center font-mono border-l border-white/20">
                88%
              </td>

              <td
                className={`py-3 px-3 text-center font-mono tabular-nums font-black border-l border-white/20 ${
                  getKpiSemaforo(Number(kpiPromedio)).bg
                } ${getKpiSemaforo(Number(kpiPromedio)).text}`}
              >
                {getKpiSemaforo(Number(kpiPromedio)).formatted}
              </td>

              <td className="py-3 px-3 text-center border-l border-white/20">
                <span className="text-[10px] font-bold uppercase tracking-wider text-pink-200">
                  Meta 3.0
                </span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
