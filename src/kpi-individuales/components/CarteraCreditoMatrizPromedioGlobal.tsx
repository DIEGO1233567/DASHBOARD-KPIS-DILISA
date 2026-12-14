import React, { useState } from 'react';
import { 
  ChevronDown, 
  ChevronUp, 
  Table as TableIcon,
  FolderMinus,
  FolderPlus,
  Calculator,
  Percent
} from 'lucide-react';
import { 
  MATRIZ_CREDITO_ROWS_GLOBAL, 
  MatrizCreditoRowGlobal,
  formatGlobalValue 
} from '../data/carteraMatrizDataGlobal';
import { useCurrencyUnit } from '../context/CurrencyUnitContext';
import { formatCurrencyValue } from '../utils/currencyFormatters';

interface CarteraCreditoMatrizPromedioGlobalProps {
  className?: string;
}

export const CarteraCreditoMatrizPromedioGlobal: React.FC<CarteraCreditoMatrizPromedioGlobalProps> = ({ 
  className = '' 
}) => {
  const { unit } = useCurrencyUnit();

  // Estado para agrupar / desagrupar renglones de detalle (las partidas de conciliación)
  const [isGrouped, setIsGrouped] = useState<boolean>(true);

  // Filtrar renglones según estado de agrupación
  const displayedRows = isGrouped 
    ? MATRIZ_CREDITO_ROWS_GLOBAL.filter((r) => r.rowType !== 'detail')
    : MATRIZ_CREDITO_ROWS_GLOBAL;

  const toggleGrouping = () => {
    setIsGrouped((prev) => !prev);
  };

  return (
    <div className={`space-y-3.5 ${className}`} id="cartera-matriz-promedio-global">
      {/* ----------------------------------------------------------------------- */}
      {/* Título de Sección con nombre "Promedio y rangos" y colores Q2          */}
      {/* ----------------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-2.5 h-8 bg-[#D4006E] rounded-sm shadow-xs mt-0.5 shrink-0" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-black text-[#96004D] underline decoration-[#D4006E] decoration-2 underline-offset-4 tracking-wide uppercase">
                CONCILIACIÓN SISTEMA DE CRÉDITO VS CONTABILIDAD (SAP)
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase px-2 py-0.5 rounded-md bg-pink-100 text-[#96004D] border border-pink-300">
                <Calculator className="w-3 h-3 text-[#D4006E]" />
                Promedio y rangos
              </span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-slate-600 tracking-wide mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-slate-800">Promedio y rangos</span>
              <span className="text-slate-400">•</span>
              <span>Promedio 1Q y 2Q</span>
              <span className="text-slate-400">•</span>
              <span className="text-[#96004D] font-bold">5% (Multiplicación por 5%)</span>
              <span className="text-slate-400">•</span>
              <span className="text-[#96004D] font-bold">Rango (Promedio Global + 5%)</span>
            </p>
          </div>
        </div>

        {/* Botón de Control Interactivo (agrupador de partidas) */}
        <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
          <button
            type="button"
            onClick={toggleGrouping}
            id="btn-agrupador-matriz-credito-global"
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-xs font-bold transition-all duration-200 cursor-pointer shadow-xs border active:scale-95 ${
              isGrouped
                ? 'bg-[#D4006E] hover:bg-[#B0005B] text-white border-[#96004D]'
                : 'bg-pink-100 hover:bg-pink-200 text-[#96004D] border-pink-300'
            }`}
            title={isGrouped ? "Desagrupar conceptos de detalle" : "Agrupar conceptos de detalle"}
            aria-label={isGrouped ? "Desagrupar conceptos" : "Agrupar conceptos"}
          >
            {isGrouped ? (
              <>
                <FolderPlus className="w-4 h-4" />
                <span>Desplegar partidas</span>
              </>
            ) : (
              <>
                <FolderMinus className="w-4 h-4" />
                <span>Agrupar partidas</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* ----------------------------------------------------------------------- */}
      {/* TABLA CONCILIACIÓN PROMEDIO Y RANGOS (COLORES DEL Q2)                   */}
      {/* ----------------------------------------------------------------------- */}
      <div className="overflow-x-auto rounded-xl border-2 border-[#D4006E]/40 shadow-xs bg-white">
        <table className="w-full text-left border-separate border-spacing-0 text-xs sm:text-sm min-w-[920px]">
          {/* Encabezado con los colores institucionales idénticos a Q2 (#D4006E, #B0005B, #800040) */}
          <thead>
            {/* Nivel 1 Superior */}
            <tr className="bg-[#D4006E] text-white border-b border-pink-400/40 text-[11px] sm:text-xs uppercase tracking-wider font-black">
              {/* Celda Concepto / Rubro (Abarca 2 niveles de altura) */}
              <th 
                scope="col" 
                rowSpan={2}
                className="py-3 px-4 text-left font-black text-white bg-[#D4006E] border-r border-pink-400/40 border-b-2 border-[#800040] align-middle min-w-[340px] sticky left-0 top-0 z-50 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.15)]"
              >
                <div className="flex items-center gap-2">
                  <TableIcon className="w-4 h-4 text-pink-200 shrink-0" />
                  <span>CONCEPTO / RUBRO</span>
                </div>
              </th>

              {/* Columna 1: PROMEDIO GLOBAL (Rosa/Magenta Q2: #B0005B) */}
              <th 
                scope="col" 
                rowSpan={2}
                className="py-3 px-4 text-center font-black text-white bg-[#B0005B] border-r border-pink-400/40 border-b-2 border-[#800040] align-middle min-w-[170px]"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <Calculator className="w-4 h-4 text-pink-200" />
                  <span>PROMEDIO GLOBAL</span>
                </div>
              </th>

              {/* Bloque 5% (Rosa intenso #800040) */}
              <th 
                scope="col"
                className="py-1.5 px-3 text-center font-black text-white bg-[#800040] border-r border-pink-300/30 min-w-[120px]"
              >
                5%
              </th>

              {/* Bloque Rango (#800040) */}
              <th 
                scope="col"
                className="py-1.5 px-3 text-center font-black text-white bg-[#800040] border-r-2 border-[#600030] min-w-[130px]"
              >
                Rango
              </th>

              {/* Columnas PROMEDIO 1Q y 2Q (#D4006E y #B0005B) */}
              <th 
                scope="col"
                className="py-1.5 px-3 text-center font-black text-white bg-[#D4006E] border-r border-pink-300/40 min-w-[130px]"
              >
                PROMEDIO
              </th>

              <th 
                scope="col"
                className="py-1.5 px-3 text-center font-black text-white bg-[#D4006E] min-w-[130px]"
              >
                PROMEDIO
              </th>
            </tr>

            {/* Nivel 2 Sub-encabezados (Colores Q2: #800040 y #B0005B) */}
            <tr className="bg-[#B0005B] text-pink-100 border-b-2 border-[#800040] text-[11px] uppercase font-black">
              {/* Subencabezado 5% */}
              <th 
                scope="col" 
                className="py-1.5 px-3 text-center text-white bg-[#800040] border-r border-pink-300/30"
              >
                <div className="flex items-center justify-center gap-1 text-pink-200">
                  <Percent className="w-3 h-3 text-pink-200" />
                  <span>(Global × 5%)</span>
                </div>
              </th>

              {/* Subencabezado Rango */}
              <th 
                scope="col" 
                className="py-1.5 px-3 text-center text-white bg-[#800040] border-r-2 border-[#600030]"
              >
                <span className="text-pink-100">(Global + 5%)</span>
              </th>

              {/* Subencabezado 1Q */}
              <th 
                scope="col" 
                className="py-1.5 px-3 text-center text-white bg-[#B0005B] border-r border-pink-400/40 tracking-wider"
              >
                1Q
              </th>

              {/* Subencabezado 2Q */}
              <th 
                scope="col" 
                className="py-1.5 px-3 text-center text-white bg-[#B0005B] tracking-wider"
              >
                2Q
              </th>
            </tr>
          </thead>

          {/* Cuerpo de la tabla */}
          <tbody className="divide-y divide-slate-200">
            {displayedRows.map((row: MatrizCreditoRowGlobal) => {
              const renderVal = (
                val: number | string | null | undefined,
                isBold: boolean = false,
                isHeaderTheme: boolean = false
              ) => {
                if (val === null || val === undefined || val === '' || val === '-') {
                  return <span className="font-mono text-slate-400">-</span>;
                }
                const { formatted, isNegative } = formatCurrencyValue(val, unit, { decimals: 0 });
                const colorClass = isNegative
                  ? 'text-red-600 font-bold'
                  : isHeaderTheme
                  ? 'text-[#96004D] font-black'
                  : isBold
                  ? 'text-slate-950 font-black'
                  : 'text-slate-900 font-semibold';
                return <span className={colorClass}>{formatted}</span>;
              };

              // 1. SALDO DE CRÉDITO
              if (row.rowType === 'sistema_credito') {
                return (
                  <tr key={row.id} className="bg-white font-black text-slate-950 border-b border-slate-300">
                    <td className="py-2.5 px-4 font-black uppercase text-slate-950 text-xs sm:text-sm sticky left-0 z-20 bg-white border-r border-b border-slate-200 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      {row.concepto}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-black bg-slate-100/90 border-r border-slate-200">
                      {renderVal(row.promedioGlobal, true)}
                    </td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-400">-</td>
                  </tr>
                );
              }

              // 2. PARTIDAS EN CONCILIACIÓN (Fila de agrupación con botón desplegable, colores Q2)
              if (row.rowType === 'partidas_header') {
                return (
                  <tr key={row.id} className="bg-pink-50/80 hover:bg-pink-100/80 text-slate-950 font-black border-y-2 border-pink-200 transition-colors">
                    <td className="py-2.5 px-4 font-black text-[#96004D] text-xs sm:text-sm sticky left-0 z-20 bg-pink-50 border-r border-b border-pink-200 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="uppercase tracking-wide">{row.concepto}</span>
                        <button
                          type="button"
                          onClick={toggleGrouping}
                          className="w-6 h-6 rounded flex items-center justify-center bg-pink-200 hover:bg-pink-300 text-[#96004D] border border-pink-300 transition-colors cursor-pointer shrink-0 shadow-2xs active:scale-95"
                          title={isGrouped ? "Ver desglose de partidas" : "Ocultar detalle de partidas"}
                          aria-label={isGrouped ? "Ver desglose" : "Ocultar"}
                        >
                          {isGrouped ? (
                            <ChevronDown className="w-4 h-4 text-[#96004D]" />
                          ) : (
                            <ChevronUp className="w-4 h-4 text-[#96004D]" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-black bg-pink-100/60 border-r border-pink-200">
                      {renderVal(row.promedioGlobal, true)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-black border-r border-pink-200">
                      {renderVal(row.factor5Pct, true)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-black border-r border-pink-200">
                      {renderVal(row.rango, true)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-black border-r border-pink-200">
                      {renderVal(row.promedio1Q, true)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-black">
                      {renderVal(row.promedio2Q, true)}
                    </td>
                  </tr>
                );
              }

              // 3. RENGLONES DE DETALLE (Limpio sin sombreado verde ni lila, estilo Q2)
              if (row.rowType === 'detail') {
                return (
                  <tr key={row.id} className="hover:bg-pink-50/50 transition-colors bg-white">
                    {/* Celda Concepto sin sombreado verde/lila */}
                    <td className="py-2 px-4 pl-8 sm:pl-10 text-xs sm:text-[13px] font-medium text-slate-800 sticky left-0 z-20 bg-white border-r border-b border-pink-100 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D4006E]/60 shrink-0" />
                        <span className="uppercase tracking-tight">{row.concepto}</span>
                      </div>
                    </td>

                    {/* PROMEDIO GLOBAL */}
                    <td className="py-2 px-4 text-right font-mono font-semibold border-r border-slate-200">
                      {renderVal(row.promedioGlobal)}
                    </td>

                    {/* 5% */}
                    <td className="py-2 px-4 text-right font-mono font-semibold border-r border-slate-200">
                      {renderVal(row.factor5Pct)}
                    </td>

                    {/* RANGO */}
                    <td className="py-2 px-4 text-right font-mono font-semibold border-r border-slate-200">
                      {renderVal(row.rango)}
                    </td>

                    {/* PROMEDIO 1Q */}
                    <td className="py-2 px-4 text-right font-mono font-semibold border-r border-slate-200">
                      {renderVal(row.promedio1Q)}
                    </td>

                    {/* PROMEDIO 2Q */}
                    <td className="py-2 px-4 text-right font-mono font-semibold">
                      {renderVal(row.promedio2Q)}
                    </td>
                  </tr>
                );
              }

              // 4. LÍNEA DIVISORIA
              if (row.rowType === 'divider') {
                return (
                  <tr key={row.id} className="bg-white border-y border-slate-200">
                    <td className="py-1 px-4 sticky left-0 z-20 bg-white border-r border-b border-slate-200 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]" />
                    <td className="py-1 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-1 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-1 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-1 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-1 px-4 text-center font-mono text-slate-400">-</td>
                  </tr>
                );
              }

              // 5. TOTAL SISTEMA CRÉDITO
              if (row.rowType === 'total_sistema') {
                return (
                  <tr key={row.id} className="bg-white font-black text-slate-950 border-t-2 border-slate-300">
                    <td className="py-3 px-4 font-black uppercase text-slate-950 text-xs sm:text-sm sticky left-0 z-20 bg-white border-r border-b border-slate-200 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      {row.concepto}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black border-r border-slate-200">
                      {renderVal(row.promedioGlobal, true)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black border-r border-slate-200">
                      {renderVal(row.factor5Pct, true)}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400">-</td>
                  </tr>
                );
              }

              // 5.5 TARJETA GARANTIZADA
              if (row.rowType === 'tarjeta_garantizada') {
                return (
                  <tr key={row.id} className="bg-white font-black text-slate-950 border-t border-slate-200">
                    <td className="py-3 px-4 font-black uppercase text-slate-950 text-xs sm:text-sm sticky left-0 z-20 bg-white border-r border-b border-slate-200 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      {row.concepto}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black border-r border-slate-200">
                      {renderVal(row.promedioGlobal, true)}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400">-</td>
                  </tr>
                );
              }

              // 6. SALDO CONTABILIDAD (SAP)
              if (row.rowType === 'saldo_sap') {
                return (
                  <tr key={row.id} className="bg-white font-black text-slate-950 border-t border-slate-200">
                    <td className="py-3 px-4 font-black uppercase text-slate-950 text-xs sm:text-sm sticky left-0 z-20 bg-white border-r border-b border-slate-200 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      {row.concepto}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black border-r border-slate-200">
                      {renderVal(row.promedioGlobal, true)}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400">-</td>
                  </tr>
                );
              }

              // 7. DIFERENCIA
              if (row.rowType === 'diferencia') {
                return (
                  <tr key={row.id} className="bg-white font-black text-slate-950 border-b-2 border-slate-400">
                    <td className="py-3 px-4 font-black uppercase text-slate-950 text-xs sm:text-sm sticky left-0 z-20 bg-white border-r border-b border-slate-300 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      {row.concepto}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black text-slate-500 border-r border-slate-200">
                      -
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400 border-r border-slate-200">-</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400">-</td>
                  </tr>
                );
              }

              return null;
            })}
          </tbody>
        </table>
      </div>

      {/* Nota de pie explicativa de Promedio y rangos con colores de Q2 */}
      <div className="flex items-center justify-end flex-wrap gap-2 text-[11px] text-slate-500 px-1">
        <p className="font-medium">
          Cálculo: <span className="font-mono font-bold text-[#96004D]">PROMEDIO GLOBAL = (1Q + 2Q) / 2</span> | <span className="font-mono font-bold text-[#96004D]">5% = Global × 0.05</span> | <span className="font-mono font-bold text-[#96004D]">Rango = Global + 5%</span>
        </p>
      </div>
    </div>
  );
};

