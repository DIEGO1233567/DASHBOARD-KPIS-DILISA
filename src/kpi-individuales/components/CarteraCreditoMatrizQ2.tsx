import React, { useState } from 'react';
import { 
  ChevronDown, 
  ChevronUp, 
  Table as TableIcon,
  FolderMinus,
  FolderPlus,
  Columns3
} from 'lucide-react';
import { 
  MATRIZ_CREDITO_ROWS_Q2, 
  PeriodoData 
} from '../data/carteraMatrizDataQ2';
import { useCurrencyUnit } from '../context/CurrencyUnitContext';
import { CurrencyUnitToggle } from './CurrencyUnitToggle';
import { formatCurrencyValue, formatPromedioCurrency } from '../utils/currencyFormatters';

interface CarteraCreditoMatrizQ2Props {
  className?: string;
}

type PeriodoKeyQ2 = 'abril' | 'mayo' | 'junio';

interface PeriodoConfigQ2 {
  key: PeriodoKeyQ2;
  label: string;
}

const PERIODOS_Q2: PeriodoConfigQ2[] = [
  { key: 'abril', label: 'ABRIL' },
  { key: 'mayo', label: 'MAYO' },
  { key: 'junio', label: 'JUNIO' },
];

export const CarteraCreditoMatrizQ2: React.FC<CarteraCreditoMatrizQ2Props> = ({ className = '' }) => {
  const { unit } = useCurrencyUnit();

  // Estado para agrupar / desagrupar renglones de detalle (las 9 partidas)
  const [isGrouped, setIsGrouped] = useState<boolean>(true);

  // Estado para agrupar / desagrupar las 5 columnas de detalle de cada mes
  const [expandedMonths, setExpandedMonths] = useState<Record<PeriodoKeyQ2, boolean>>({
    abril: false,
    mayo: false,
    junio: false,
  });

  // Verificar si todas las columnas de detalle están agrupadas (ocultas)
  const areAllColumnsGrouped = !expandedMonths.abril && !expandedMonths.mayo && !expandedMonths.junio;

  // Filtrar o mostrar renglones según el estado de agrupación de renglones
  const displayedRows = isGrouped 
    ? MATRIZ_CREDITO_ROWS_Q2.filter((r) => r.rowType !== 'detail')
    : MATRIZ_CREDITO_ROWS_Q2;

  const toggleGrouping = () => {
    setIsGrouped((prev) => !prev);
  };

  // Botón maestro: Agrupar / Desagrupar todas las columnas de detalle (Crédito Liverpool a Minipagos)
  const toggleColumnsGrouping = () => {
    if (areAllColumnsGrouped) {
      setExpandedMonths({ abril: true, mayo: true, junio: true });
    } else {
      setExpandedMonths({ abril: false, mayo: false, junio: false });
    }
  };

  // Agrupar / desagrupar columnas de un mes individual
  const toggleMonth = (key: PeriodoKeyQ2) => {
    setExpandedMonths((prev) => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  return (
    <div className={`space-y-3.5 ${className}`} id="cartera-matriz-conciliacion-q2">
      {/* ----------------------------------------------------------------------- */}
      {/* Título de Sección con Subtítulo Segundo Trimestre (Q2)                  */}
      {/* ----------------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-2.5 h-8 bg-[#D4006E] rounded-sm shadow-xs mt-0.5 shrink-0" />
          <div>
            <h3 className="text-base sm:text-lg font-black text-[#96004D] underline decoration-[#D4006E] decoration-2 underline-offset-4 tracking-wide uppercase">
              CONCILIACIÓN SISTEMA DE CRÉDITO VS CONTABILIDAD (SAP)
            </h3>
            <p className="text-xs sm:text-sm font-bold text-slate-600 tracking-wide mt-0.5">
              Segundo Periodo (Q2)
            </p>
          </div>
        </div>

        {/* Botones de Control Interactivos */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Selector de Unidad: Miles ($k) y Pesos Exactos ($) */}
          <CurrencyUnitToggle />

          {/* 1. Botón Agrupador de Renglones */}
          <button
            type="button"
            onClick={toggleGrouping}
            id="btn-agrupador-matriz-credito-q2"
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200 cursor-pointer shadow-xs border active:scale-95 ${
              isGrouped
                ? 'bg-[#D4006E] hover:bg-[#B0005B] text-white border-[#96004D]'
                : 'bg-pink-100 hover:bg-pink-200 text-[#96004D] border-pink-300'
            }`}
            title={isGrouped ? "Desagrupar renglones de detalle" : "Agrupar renglones de detalle"}
            aria-label={isGrouped ? "Desagrupar renglones" : "Agrupar renglones"}
          >
            {isGrouped ? (
              <FolderPlus className="w-4 h-4" />
            ) : (
              <FolderMinus className="w-4 h-4" />
            )}
          </button>

          {/* 2. Botón Agrupador de Columnas */}
          <button
            type="button"
            onClick={toggleColumnsGrouping}
            id="btn-agrupador-columnas-credito-q2"
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200 cursor-pointer shadow-xs border active:scale-95 ${
              areAllColumnsGrouped
                ? 'bg-[#D4006E] hover:bg-[#B0005B] text-white border-[#96004D]'
                : 'bg-pink-100 hover:bg-pink-200 text-[#96004D] border-pink-300'
            }`}
            title={
              areAllColumnsGrouped
                ? "Desagrupar columnas (mostrar detalle desde Crédito Liverpool hasta Minipagos)"
                : "Agrupar columnas desde Crédito Liverpool hasta Minipagos (ver solo Totales)"
            }
            aria-label={areAllColumnsGrouped ? "Desagrupar columnas" : "Agrupar columnas"}
          >
            <Columns3 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ----------------------------------------------------------------------- */}
      {/* Tabla Matriz Multiperiodo: ABRIL, MAYO Y JUNIO                          */}
      {/* ----------------------------------------------------------------------- */}
      <div className="overflow-x-auto rounded-xl border-2 border-[#D4006E]/40 shadow-xs bg-white">
        <table className={`w-full text-left border-separate border-spacing-0 text-xs sm:text-sm ${areAllColumnsGrouped ? 'min-w-[880px]' : 'min-w-[2050px]'}`}>
          {/* Encabezado multinivel institucional Liverpool */}
          <thead>
            {/* Nivel 1: Producto / Canal + Periodo */}
            <tr className="bg-[#D4006E] text-white border-b border-pink-400/40 text-[11px] sm:text-xs uppercase tracking-wider font-black">
              <th 
                scope="col" 
                rowSpan={4} 
                className="py-3 px-4 text-left font-black text-white bg-[#D4006E] border-r border-pink-400/40 border-b-2 border-[#800040] align-middle min-w-[280px] sticky left-0 top-0 z-50 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.15)]"
              >
                <div className="flex items-center gap-2">
                  <TableIcon className="w-4 h-4 text-pink-200 shrink-0" />
                  <span>CONCEPTO / RUBRO</span>
                </div>
              </th>

              {PERIODOS_Q2.map((p) => {
                const isExpanded = expandedMonths[p.key];
                return (
                  <React.Fragment key={`th-q2-n1-${p.key}`}>
                    {isExpanded && (
                      <>
                        <th scope="col" className="py-2.5 px-3 text-center font-black border-r border-pink-400/30">
                          CREDITO LIVERPOOL
                        </th>
                        <th scope="col" className="py-2.5 px-3 text-center font-black border-r border-pink-400/30">
                          VISA LIVERPOOL
                        </th>
                        <th scope="col" className="py-2.5 px-3 text-center font-black border-r border-pink-400/30">
                          VISA SBB
                        </th>
                        <th scope="col" className="py-2.5 px-3 text-center font-black border-r border-pink-400/30">
                          CREDITO SBB
                        </th>
                        <th scope="col" className="py-2.5 px-3 text-center font-black border-r border-pink-400/30">
                          <div>CREDITO AL CONSUMO</div>
                          <div className="text-[10px] text-pink-200 normal-case font-semibold">Minipagos</div>
                        </th>
                      </>
                    )}
                    <th 
                      scope="col" 
                      className="py-2 px-4 text-center font-black text-white bg-[#B0005B] border-b border-pink-300/30 uppercase tracking-wider border-r-2 border-pink-400/40"
                    >
                      <button
                        type="button"
                        onClick={() => toggleMonth(p.key)}
                        className="inline-flex items-center justify-center gap-1 hover:text-pink-200 cursor-pointer font-black"
                        title={isExpanded ? `Agrupar columnas de ${p.label}` : `Desagrupar columnas de ${p.label}`}
                      >
                        {/* Título de los meses con el tamaño que tenía la palabra TOTAL (text-sm font-black) */}
                        <span className="text-sm font-black tracking-wider">{p.label}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/20 font-mono">
                          {isExpanded ? '[-]' : '[+]'}
                        </span>
                      </button>
                    </th>
                  </React.Fragment>
                );
              })}

              {/* Columna PROMEDIO a lado de Junio */}
              <th 
                scope="col" 
                className="py-2 px-4 text-center font-black text-white bg-[#D4006E] border-b border-pink-300/40 uppercase tracking-wider min-w-[145px]"
              >
                <span className="text-sm font-black tracking-wider">PROMEDIO</span>
              </th>
            </tr>

            {/* Nivel 2: Sociedad SAP */}
            <tr className="bg-[#B0005B] text-pink-100 border-b border-pink-400/30 text-[14px] font-black uppercase">
              {PERIODOS_Q2.map((p) => {
                const isExpanded = expandedMonths[p.key];
                return (
                  <React.Fragment key={`th-q2-n2-${p.key}`}>
                    {isExpanded && (
                      <>
                        <th scope="col" className="py-1.5 px-3 text-center border-r border-pink-300/20 text-[14px]">
                          SOC 110
                        </th>
                        <th scope="col" className="py-1.5 px-3 text-center border-r border-pink-300/20 text-[14px]">
                          SOC 111
                        </th>
                        <th scope="col" className="py-1.5 px-3 text-center border-r border-pink-300/20 text-[14px]">
                          SOC 111
                        </th>
                        <th scope="col" className="py-1.5 px-3 text-center border-r border-pink-300/20 text-[14px]">
                          SOC 114
                        </th>
                        <th scope="col" className="py-1.5 px-3 text-center border-r border-pink-300/20 text-[14px]">
                          SOC 114
                        </th>
                      </>
                    )}
                    <th 
                      scope="col" 
                      rowSpan={3} 
                      className="py-3 px-4 text-center font-black text-white bg-[#800040] border-b-2 border-[#600030] align-middle min-w-[150px] border-r-2 border-[#600030]"
                    >
                      {/* Concepto TOTAL con el tamaño que tenían los meses (text-[11px] sm:text-xs font-black) */}
                      <div className="text-[11px] sm:text-xs font-black uppercase tracking-wider">TOTAL</div>
                    </th>
                  </React.Fragment>
                );
              })}

              {/* Subencabezado PROMEDIO Q2 */}
              <th 
                scope="col" 
                rowSpan={3} 
                className="py-3 px-4 text-center font-black text-white bg-[#B0005B] border-b-2 border-[#800040] align-middle min-w-[145px]"
              >
                <div className="text-[11px] sm:text-xs font-black uppercase tracking-wider">Q2</div>
              </th>
            </tr>

            {/* Nivel 3: Cuentas Contables */}
            <tr className="bg-[#9D0050] text-pink-100 border-b border-pink-400/20 text-[13.5px] font-mono font-bold">
              {PERIODOS_Q2.map((p) => {
                const isExpanded = expandedMonths[p.key];
                if (!isExpanded) return null;
                return (
                  <React.Fragment key={`th-q2-n3-${p.key}`}>
                    <th scope="col" className="py-1 px-3 text-center border-r border-pink-300/20 text-[13.5px]">
                      11490009
                    </th>
                    <th scope="col" className="py-1 px-3 text-center border-r border-pink-300/20 text-[13.5px]">
                      11490008,11490012
                    </th>
                    <th scope="col" className="py-1 px-3 text-center border-r border-pink-300/20 text-[13.5px]">
                      11490006
                    </th>
                    <th scope="col" className="py-1 px-3 text-center border-r border-pink-300/20 text-[13.5px]">
                      11490009
                    </th>
                    <th scope="col" className="py-1 px-3 text-center border-r border-pink-300/20 text-[13.5px]">
                      11490013
                    </th>
                  </React.Fragment>
                );
              })}
            </tr>

            {/* Nivel 4: Razón Social */}
            <tr className="bg-[#870044] text-white border-b-2 border-[#800040] text-[10.5px] sm:text-[11px] font-semibold">
              {PERIODOS_Q2.map((p) => {
                const isExpanded = expandedMonths[p.key];
                if (!isExpanded) return null;
                return (
                  <React.Fragment key={`th-q2-n4-${p.key}`}>
                    <th scope="col" className="py-2 px-3 text-center border-r border-pink-300/20 leading-tight">
                      Distribuidora Liverpool, S.A. De C.V.
                    </th>
                    <th scope="col" className="py-2 px-3 text-center border-r border-pink-300/20 leading-tight">
                      Liverpool Pc, S.A. De C.V.
                    </th>
                    <th scope="col" className="py-2 px-3 text-center border-r border-pink-300/20 leading-tight">
                      Liverpool Pc, S.A. De C.V.
                    </th>
                    <th scope="col" className="py-2 px-3 text-center border-r border-pink-300/20 leading-tight">
                      Suburbia Td S.A. De C.V.
                    </th>
                    <th scope="col" className="py-2 px-3 text-center border-r border-pink-300/20 leading-tight">
                      Suburbia Td S.A. De C.V.
                    </th>
                  </React.Fragment>
                );
              })}
            </tr>
          </thead>

          {/* Cuerpo de renglones */}
          <tbody className="divide-y divide-slate-100 font-sans">
            {displayedRows.map((row) => {
              // Función auxiliar para renderizar los datos de un mes
              const renderPeriodoCells = (pData: PeriodoData, pKey: PeriodoKeyQ2, isDetailRow: boolean) => {
                const isExpanded = expandedMonths[pKey];
                const renderCellContent = (val: number | null | '-' | undefined) => {
                  const { formatted, isNegative } = formatCurrencyValue(val, unit, { decimals: 0 });
                  const colorClass = isNegative
                    ? 'text-red-600 font-bold'
                    : isDetailRow
                    ? 'text-slate-800'
                    : 'font-black text-slate-950';
                  return <span className={colorClass}>{formatted}</span>;
                };

                const totalRes = formatCurrencyValue(pData.total, unit, { decimals: 0 });

                return (
                  <React.Fragment key={`cells-q2-${row.id}-${pKey}`}>
                    {isExpanded && (
                      <>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {renderCellContent(pData.creditoLiverpool)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {renderCellContent(pData.visaLiverpool)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {renderCellContent(pData.visaSbb)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {renderCellContent(pData.creditoSbb)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {renderCellContent(pData.minipagos)}
                        </td>
                      </>
                    )}
                    <td className={`py-2.5 px-4 text-right font-mono border-l border-r border-slate-300/50 ${
                      isDetailRow 
                        ? 'font-semibold bg-slate-50/70 border-slate-200/60' 
                        : 'font-black bg-pink-200/80 border-pink-300/60'
                    } ${totalRes.isNegative ? 'text-red-600 font-bold' : isDetailRow ? 'text-slate-900' : 'text-slate-950'}`}>
                      {totalRes.formatted}
                    </td>
                  </React.Fragment>
                );
              };

              const renderPromedioCell = (isDetailRow: boolean) => {
                const promRes = formatPromedioCurrency(row.promedioQ2, unit);
                const colorClass = promRes.isNegative
                  ? 'text-red-600 font-bold'
                  : isDetailRow
                  ? 'text-slate-900'
                  : 'text-slate-950';

                if (row.rowType === 'diferencia') {
                  return (
                    <td className={`py-2.5 px-4 text-right font-mono font-black bg-white border-l-2 border-slate-300 ${colorClass}`}>
                      {promRes.formatted}
                    </td>
                  );
                }
                return (
                  <td className={`py-2.5 px-4 text-right font-mono border-l-2 ${
                    isDetailRow 
                      ? 'font-semibold bg-slate-50/80 border-slate-300/70' 
                      : 'font-black bg-pink-200/90 border-pink-300/80'
                  } ${colorClass}`}>
                    {promRes.formatted}
                  </td>
                );
              };

              // 1. SISTEMA DE CRÉDITO (Fila destacada en rosa claro)
              if (row.rowType === 'sistema_credito') {
                return (
                  <tr key={row.id} className="bg-pink-100/90 hover:bg-pink-100 text-slate-950 font-black border-y-2 border-pink-300 transition-colors">
                    <td className="py-3 px-4 font-black uppercase text-slate-950 text-xs sm:text-sm sticky left-0 z-20 bg-pink-100 border-r border-b border-pink-300 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.1)]">
                      {row.concepto}
                    </td>
                    {PERIODOS_Q2.map((p) => renderPeriodoCells(row[p.key], p.key, false))}
                    {renderPromedioCell(false)}
                  </tr>
                );
              }

              // 2. PARTIDAS EN CONCILIACIÓN (Fila padre con botón de colapso/desglose)
              if (row.rowType === 'partidas_header') {
                return (
                  <tr key={row.id} className="bg-pink-50 hover:bg-pink-100/70 text-slate-900 font-black border-b-2 border-pink-200 transition-colors">
                    <td className="py-3 px-4 font-black text-slate-900 text-xs sm:text-sm sticky left-0 z-20 bg-pink-50 border-r border-b border-pink-200 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="uppercase tracking-wide">{row.concepto}</span>
                        <button
                          type="button"
                          onClick={toggleGrouping}
                          className="w-6 h-6 rounded flex items-center justify-center bg-pink-100 hover:bg-pink-200 text-black border border-pink-300/60 transition-colors cursor-pointer shrink-0 shadow-2xs active:scale-95"
                          title={isGrouped ? "Ver desglose de partidas" : "Ocultar detalle de partidas"}
                          aria-label={isGrouped ? "Ver desglose" : "Ocultar"}
                        >
                          {isGrouped ? (
                            <ChevronDown className="w-4 h-4 text-black" />
                          ) : (
                            <ChevronUp className="w-4 h-4 text-black" />
                          )}
                        </button>
                      </div>
                    </td>
                    {PERIODOS_Q2.map((p) => renderPeriodoCells(row[p.key], p.key, false))}
                    {renderPromedioCell(false)}
                  </tr>
                );
              }

              // 3. RENGLONES DE DETALLE (Indolados y agrupables)
              if (row.rowType === 'detail') {
                return (
                  <tr key={row.id} className="hover:bg-pink-50/50 transition-colors bg-white">
                    <td className="py-2 px-4 pl-8 sm:pl-10 text-xs sm:text-[13px] font-medium text-slate-700 flex items-center gap-2 sticky left-0 z-20 bg-white border-r border-b border-pink-100 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D4006E]/60 shrink-0" />
                      <span>{row.concepto}</span>
                    </td>
                    {PERIODOS_Q2.map((p) => renderPeriodoCells(row[p.key], p.key, true))}
                    {renderPromedioCell(true)}
                  </tr>
                );
              }

              // 4. TOTAL SISTEMA CRÉDITO (Fila rosa claro)
              if (row.rowType === 'total_sistema') {
                return (
                  <tr key={row.id} className="bg-pink-100/70 hover:bg-pink-100 text-slate-950 font-black border-t-2 border-pink-300 transition-colors">
                    <td className="py-3 px-4 font-black uppercase text-slate-950 text-xs sm:text-sm sticky left-0 z-20 bg-pink-100 border-r border-b border-pink-300 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.1)]">
                      {row.concepto}
                    </td>
                    {PERIODOS_Q2.map((p) => renderPeriodoCells(row[p.key], p.key, false))}
                    {renderPromedioCell(false)}
                  </tr>
                );
              }

              // 4.5 TARJETA GARANTIZADA
              if (row.rowType === 'tarjeta_garantizada') {
                return (
                  <tr key={row.id} className="bg-white hover:bg-pink-50/70 text-slate-950 font-black border-t border-pink-200 transition-colors">
                    <td className="py-3 px-4 font-black uppercase text-slate-950 text-xs sm:text-sm sticky left-0 z-20 bg-white border-r border-b border-pink-200 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.1)]">
                      {row.concepto}
                    </td>
                    {PERIODOS_Q2.map((p) => renderPeriodoCells(row[p.key], p.key, false))}
                    {renderPromedioCell(false)}
                  </tr>
                );
              }

              // 5. SALDO CONTABILIDAD (SAP) (Fila rosa claro)
              if (row.rowType === 'saldo_sap') {
                return (
                  <tr key={row.id} className="bg-pink-100/90 hover:bg-pink-100 text-slate-950 font-black border-t border-pink-300 transition-colors">
                    <td className="py-3 px-4 font-black uppercase text-slate-950 text-xs sm:text-sm sticky left-0 z-20 bg-pink-100 border-r border-b border-pink-300 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.1)]">
                      {row.concepto}
                    </td>
                    {PERIODOS_Q2.map((p) => renderPeriodoCells(row[p.key], p.key, false))}
                    {renderPromedioCell(false)}
                  </tr>
                );
              }

              // 6. DIFERENCIA (Fila blanca con doble línea inferior)
              if (row.rowType === 'diferencia') {
                return (
                  <tr key={row.id} className="bg-white font-black text-slate-900 border-b-4 border-double border-slate-900 transition-colors">
                    <td className="py-3 px-4 font-black uppercase text-slate-900 text-xs sm:text-sm sticky left-0 z-20 bg-white border-r border-b border-slate-300 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)]">
                      {row.concepto}
                    </td>
                    {PERIODOS_Q2.map((p) => renderPeriodoCells(row[p.key], p.key, false))}
                    {renderPromedioCell(false)}
                  </tr>
                );
              }

              return null;
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
