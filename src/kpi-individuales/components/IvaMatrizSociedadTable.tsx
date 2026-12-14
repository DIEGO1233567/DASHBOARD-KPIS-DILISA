import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Users,
  Search,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Maximize2,
  Minimize2,
  DollarSign,
  FileSpreadsheet
} from 'lucide-react';
import { IvaDetalleSociedadRow } from '../data/ivaData';
import { CurrencyUnit } from '../utils/currencyFormatters';

interface IvaMatrizSociedadTableProps {
  rows: IvaDetalleSociedadRow[];
  totalRow: IvaDetalleSociedadRow;
  selectedTrimestre: string;
  setSelectedTrimestre: (t: string) => void;
  selectedContralor: string;
  setSelectedContralor: (c: string) => void;
  contraloresList: string[];
  selectedSociedadId: string;
  setSelectedSociedadId: (s: string) => void;
  unit: CurrencyUnit;
  onToggleUnit?: () => void;
}

type SortField =
  | 'sociedad'
  | 'razonSocial'
  | 'cuenta22000011'
  | 'declaracionMensual'
  | 'movimientosConciliacion'
  | 'diferenciaReal'
  | 'kpi'
  | 'contralor';

type NumberFormatStyle = 'image' | 'currency' | 'accounting';

export const IvaMatrizSociedadTable: React.FC<IvaMatrizSociedadTableProps> = ({
  rows,
  totalRow,
  selectedTrimestre,
  setSelectedTrimestre,
  selectedContralor,
  setSelectedContralor,
  contraloresList,
  selectedSociedadId,
  setSelectedSociedadId,
  unit,
  onToggleUnit,
}) => {
  // Estados locales de interacción
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [showAllRows, setShowAllRows] = useState(true); // Default true para ver la tabla completa como en la imagen
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [formatStyle, setFormatStyle] = useState<NumberFormatStyle>('image');

  // Formateador de números
  const formatCellNumber = (val: number): string => {
    if (val === 0) return '0';
    const abs = Math.abs(val);
    const scaled = unit === 'miles' ? Math.round(abs / 1000) : Math.round(abs);
    const formatted = scaled.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });

    if (formatStyle === 'accounting') {
      return val < 0 ? `(${formatted})` : formatted;
    }
    if (formatStyle === 'currency') {
      return val < 0 ? `-$${formatted}` : `$${formatted}`;
    }
    // 'image': idéntico a las capturas de imagen (-350,372,206)
    return val < 0 ? `-${formatted}` : formatted;
  };

  // Filtrado y ordenamiento de las filas
  const processedRows = useMemo(() => {
    let result = [...rows];

    // Búsqueda en vivo
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      result = result.filter(
        (r) =>
          r.sociedad.toLowerCase().includes(q) ||
          r.razonSocial.toLowerCase().includes(q) ||
          (r.contralor && r.contralor.toLowerCase().includes(q))
      );
    }

    // Ordenamiento por columna
    if (sortField) {
      result.sort((a, b) => {
        let valA = a[sortField];
        let valB = b[sortField];

        // Manejo de valores numéricos de sociedad
        if (sortField === 'sociedad') {
          const numA = parseInt(a.sociedad, 10);
          const numB = parseInt(b.sociedad, 10);
          if (!isNaN(numA) && !isNaN(numB)) {
            valA = numA;
            valB = numB;
          }
        }

        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortDirection === 'asc'
            ? valA.localeCompare(valB)
            : valB.localeCompare(valA);
        }
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortDirection === 'asc' ? valA - valB : valB - valA;
        }
        return 0;
      });
    }

    return result;
  }, [rows, searchTerm, sortField, sortDirection]);

  // Paginación
  const totalPages = Math.max(1, Math.ceil(processedRows.length / pageSize));
  const displayedRows = showAllRows
    ? processedRows
    : processedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Manejo de ordenamiento
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else {
        setSortField(null);
        setSortDirection('asc');
      }
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Exportar a CSV idéntico a la vista activa
  const handleExportCsv = () => {
    const headers = [
      'Sociedad',
      'Razón Social',
      'Cuenta 22000011',
      'Declaración Mensual',
      'Movimientos en Conciliación',
      'Diferencia Real',
      'KPI',
      'Contralor',
      'Periodo',
    ];
    const csvRows = processedRows.map((r) => [
      `"${r.sociedad}"`,
      `"${r.razonSocial}"`,
      r.cuenta22000011,
      r.declaracionMensual,
      r.movimientosConciliacion,
      r.diferenciaReal,
      r.kpi,
      `"${r.contralor || ''}"`,
      `"${r.periodo}"`,
    ]);
    const totalLine = [
      'Total',
      'Total General',
      totalRow.cuenta22000011,
      totalRow.declaracionMensual,
      totalRow.movimientosConciliacion,
      totalRow.diferenciaReal,
      totalRow.kpi,
      '',
      selectedTrimestre === 'all' ? 'Q1 + Q2' : selectedTrimestre,
    ];

    const content = [
      headers.join(','),
      ...csvRows.map((line) => line.join(',')),
      totalLine.join(','),
    ].join('\n');

    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Matriz_IVA_Detalle_Sociedades_${selectedTrimestre || 'Total'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-md p-4 sm:p-6 space-y-4 font-sans">
      {/* ===================================================================== */}
      {/* ENCABEZADO DEL TABLERO                                                */}
      {/* ===================================================================== */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#D4006E]" />
            <h3 className="text-base sm:text-lg font-black text-slate-900 uppercase tracking-wide">
              Matriz Oficial: Detalle por Sociedad / Razón Social
            </h3>
            <span className="px-2 py-0.5 rounded text-[11px] font-black uppercase tracking-wider bg-slate-900 text-white">
              Oficial
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Reconciliación idéntica a las imágenes oficiales: Cuenta 22000011 vs Declaración Mensual, Movimientos en Conciliación, Diferencia Real y KPI.
          </p>
        </div>

        {/* Acciones Rápidas del Tablero */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Botón Exportar CSV */}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 transition-colors shadow-2xs cursor-pointer"
            title="Exportar información en formato CSV / Excel"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>Exportar CSV</span>
          </button>

          {/* Toggle de estilo de formato */}
          <button
            type="button"
            onClick={() => {
              if (formatStyle === 'image') setFormatStyle('currency');
              else if (formatStyle === 'currency') setFormatStyle('accounting');
              else setFormatStyle('image');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 transition-colors shadow-2xs cursor-pointer"
            title="Alternar estilo numérico: Formato Imagen (-123), Moneda (-$123) o Contable ((123))"
          >
            <DollarSign className="w-3.5 h-3.5 text-[#D4006E]" />
            <span className="hidden sm:inline">Formato:</span>
            <span className="font-mono text-[#D4006E]">
              {formatStyle === 'image' ? '-123' : formatStyle === 'currency' ? '-$123' : '(123)'}
            </span>
          </button>

          {/* Alternar Ver Todas / Paginar */}
          <button
            type="button"
            onClick={() => setShowAllRows(!showAllRows)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 transition-colors shadow-2xs cursor-pointer"
          >
            {showAllRows ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Paginar ({pageSize})</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Ver todas ({processedRows.length})</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* BARRA INTERACTIVA DE BOTONES DE PERIODO Y FILTROS                     */}
      {/* ===================================================================== */}
      <div className="bg-slate-50 p-3 sm:p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        {/* GRUPO 1: BOTONES INTERACTIVOS DE PERIODO */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-black uppercase text-slate-600 flex items-center gap-1.5 mr-1">
            <Calendar className="w-4 h-4 text-[#D4006E]" />
            <span>Periodo:</span>
          </span>

          <div className="inline-flex rounded-lg border border-slate-300 p-0.5 bg-white shadow-2xs">
            <button
              type="button"
              onClick={() => setSelectedTrimestre('Q1')}
              className={`px-3 py-1.5 rounded-md text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                selectedTrimestre === 'Q1'
                  ? 'bg-[#D4006E] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>Q1</span>
              {selectedTrimestre === 'Q1' && <Check className="w-3 h-3 text-white" />}
            </button>

            <button
              type="button"
              onClick={() => setSelectedTrimestre('Q2')}
              className={`px-3 py-1.5 rounded-md text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                selectedTrimestre === 'Q2'
                  ? 'bg-[#D4006E] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>Q2</span>
              {selectedTrimestre === 'Q2' && <Check className="w-3 h-3 text-white" />}
            </button>

            <button
              type="button"
              onClick={() => setSelectedTrimestre('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                selectedTrimestre === 'all'
                  ? 'bg-[#D4006E] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>Consolidado (Q1 + Q2)</span>
              {selectedTrimestre === 'all' && <Check className="w-3 h-3 text-white" />}
            </button>
          </div>
        </div>

        {/* GRUPO 2: FILTRO RÁPIDO DE CONTRALOR */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-black uppercase text-slate-600 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#D4006E]" />
            <span>Contralor:</span>
          </span>

          <select
            value={selectedContralor}
            onChange={(e) => setSelectedContralor(e.target.value)}
            className="py-1.5 px-3 text-xs font-bold rounded-lg bg-white border border-slate-300 text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#D4006E] shadow-2xs cursor-pointer"
          >
            <option value="all">Todos los Contralores ({contraloresList.length})</option>
            {contraloresList.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* GRUPO 3: BUSCADOR EN VIVO DE SOCIEDAD */}
        <div className="relative min-w-[220px] flex-1 max-w-xs">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por Sociedad o Razón Social..."
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#D4006E] shadow-2xs"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filtro activo de sociedad específica */}
        {selectedSociedadId !== 'all' && (
          <button
            type="button"
            onClick={() => setSelectedSociedadId('all')}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#D4006E] hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Quitar filtro sociedad ({selectedSociedadId})</span>
          </button>
        )}
      </div>

      {/* ===================================================================== */}
      {/* TABLA PRINCIPAL ESTILO IMAGEN OFICIAL                                 */}
      {/* ===================================================================== */}
      <div className="overflow-x-auto overflow-y-auto max-h-[600px] rounded-xl border border-slate-300 shadow-sm relative bg-white isolate">
        <table className="w-full text-left text-xs border-separate border-spacing-0 font-sans">
          {/* ENCABEZADO OSCURO IDÉNTICO A LA IMAGEN */}
          <thead className="sticky top-0 z-20 shadow-xs">
            <tr className="bg-[#1E293B] text-white select-none border-b border-slate-700">
              {/* Sociedad */}
              <th
                onClick={() => handleSort('sociedad')}
                className="py-3 px-3 w-20 sm:w-24 text-center font-black uppercase tracking-wider border-r border-slate-700 hover:bg-[#334155] cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>Sociedad</span>
                  {sortField === 'sociedad' ? (
                    sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-pink-300" /> : <ArrowDown className="w-3 h-3 text-pink-300" />
                  ) : (
                    <ArrowUpDown className="w-2.5 h-2.5 text-slate-400" />
                  )}
                </div>
              </th>

              {/* Razón Social */}
              <th
                onClick={() => handleSort('razonSocial')}
                className="py-3 px-3 min-w-[230px] font-black uppercase tracking-wider border-r border-slate-700 hover:bg-[#334155] cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-1">
                  <span>Razón Social</span>
                  {sortField === 'razonSocial' ? (
                    sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-pink-300" /> : <ArrowDown className="w-3 h-3 text-pink-300" />
                  ) : (
                    <ArrowUpDown className="w-2.5 h-2.5 text-slate-400" />
                  )}
                </div>
              </th>

              {/* Cuenta 22000011 */}
              <th
                onClick={() => handleSort('cuenta22000011')}
                className="py-3 px-3 min-w-[150px] text-right font-black uppercase tracking-wider border-r border-slate-700 hover:bg-[#334155] cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Cuenta 22000011</span>
                  {sortField === 'cuenta22000011' ? (
                    sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-pink-300" /> : <ArrowDown className="w-3 h-3 text-pink-300" />
                  ) : (
                    <ArrowUpDown className="w-2.5 h-2.5 text-slate-400" />
                  )}
                </div>
              </th>

              {/* Declaración Mensual */}
              <th
                onClick={() => handleSort('declaracionMensual')}
                className="py-3 px-3 min-w-[150px] text-right font-black uppercase tracking-wider border-r border-slate-700 hover:bg-[#334155] cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Declaración Mensual</span>
                  {sortField === 'declaracionMensual' ? (
                    sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-pink-300" /> : <ArrowDown className="w-3 h-3 text-pink-300" />
                  ) : (
                    <ArrowUpDown className="w-2.5 h-2.5 text-slate-400" />
                  )}
                </div>
              </th>

              {/* Movimientos en Conciliación */}
              <th
                onClick={() => handleSort('movimientosConciliacion')}
                className="py-3 px-3 min-w-[170px] text-right font-black uppercase tracking-wider border-r border-slate-700 hover:bg-[#334155] cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Movimientos en Conciliación</span>
                  {sortField === 'movimientosConciliacion' ? (
                    sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-pink-300" /> : <ArrowDown className="w-3 h-3 text-pink-300" />
                  ) : (
                    <ArrowUpDown className="w-2.5 h-2.5 text-slate-400" />
                  )}
                </div>
              </th>

              {/* Diferencia Real */}
              <th
                onClick={() => handleSort('diferenciaReal')}
                className="py-3 px-3 min-w-[150px] text-right font-black uppercase tracking-wider border-r border-slate-700 hover:bg-[#334155] cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Diferencia por Conciliar</span>
                  {sortField === 'diferenciaReal' ? (
                    sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-pink-300" /> : <ArrowDown className="w-3 h-3 text-pink-300" />
                  ) : (
                    <ArrowUpDown className="w-2.5 h-2.5 text-slate-400" />
                  )}
                </div>
              </th>

              {/* KPI */}
              <th
                onClick={() => handleSort('kpi')}
                className="py-3 px-3 w-20 text-center font-black uppercase tracking-wider border-r border-slate-700 hover:bg-[#334155] cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>KPI</span>
                  {sortField === 'kpi' ? (
                    sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-pink-300" /> : <ArrowDown className="w-3 h-3 text-pink-300" />
                  ) : (
                    <ArrowUpDown className="w-2.5 h-2.5 text-slate-400" />
                  )}
                </div>
              </th>

              {/* Contralor */}
              <th
                onClick={() => handleSort('contralor')}
                className="py-3 px-3 min-w-[150px] font-black uppercase tracking-wider hover:bg-[#334155] cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-1">
                  <span>Contralor</span>
                  {sortField === 'contralor' ? (
                    sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-pink-300" /> : <ArrowDown className="w-3 h-3 text-pink-300" />
                  ) : (
                    <ArrowUpDown className="w-2.5 h-2.5 text-slate-400" />
                  )}
                </div>
              </th>
            </tr>
          </thead>

          {/* CUERPO DE DATOS CON LÍNEAS CRISP Y FORMATO DE IMAGEN */}
          <tbody className="divide-y divide-slate-200 bg-white text-slate-800">
            {displayedRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-400 font-medium">
                  No se encontraron sociedades con los filtros seleccionados.
                </td>
              </tr>
            ) : (
              displayedRows.map((row, idx) => {
                const isSelected = selectedSociedadId === row.sociedad;
                const isEven = idx % 2 === 0;

                return (
                  <tr
                    key={`matriz-${row.id}-${row.sociedad}-${idx}`}
                    onClick={() => {
                      if (row.sociedad) {
                        setSelectedSociedadId(isSelected ? 'all' : row.sociedad);
                      }
                    }}
                    className={`transition-colors cursor-pointer text-xs ${
                      isSelected
                        ? 'bg-pink-100 font-semibold'
                        : isEven
                        ? 'bg-white hover:bg-slate-100/70'
                        : 'bg-slate-50/70 hover:bg-slate-100/70'
                    }`}
                  >
                    {/* Sociedad */}
                    <td className="py-2 px-3 text-center font-mono font-bold text-slate-800 border-r border-slate-200">
                      {row.sociedad || '-'}
                    </td>

                    {/* Razón Social */}
                    <td className="py-2 px-3 font-medium text-slate-900 border-r border-slate-200 truncate max-w-[280px]">
                      {row.razonSocial}
                    </td>

                    {/* Cuenta 22000011 */}
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800 border-r border-slate-200">
                      {formatCellNumber(row.cuenta22000011)}
                    </td>

                    {/* Declaración Mensual */}
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800 border-r border-slate-200">
                      {formatCellNumber(row.declaracionMensual)}
                    </td>

                    {/* Movimientos en Conciliación */}
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800 border-r border-slate-200">
                      {formatCellNumber(row.movimientosConciliacion)}
                    </td>

                    {/* Diferencia Real */}
                    <td
                      className={`py-2 px-3 text-right font-mono tabular-nums font-semibold border-r border-slate-200 ${
                        row.diferenciaReal !== 0
                          ? row.diferenciaReal > 0
                            ? 'text-emerald-700'
                            : 'text-rose-700'
                          : 'text-slate-800'
                      }`}
                    >
                      {formatCellNumber(row.diferenciaReal)}
                    </td>

                    {/* KPI */}
                    <td className="py-2 px-3 text-center border-r border-slate-200">
                      <span
                        className={`inline-block px-2 py-0.5 rounded font-mono font-bold text-[11px] ${
                          row.kpi >= 3.0
                            ? 'bg-emerald-100 text-emerald-800'
                            : row.kpi >= 2.0
                            ? 'bg-amber-100 text-amber-800'
                            : row.kpi > 0
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {row.kpi.toFixed(1)}
                      </span>
                    </td>

                    {/* Contralor */}
                    <td className="py-2 px-3 text-slate-700 font-medium">
                      {row.contralor || '-'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {/* ================================================================= */}
          {/* RENGLÓN TOTAL IDÉNTICO AL PIE DE PÁGINA DE LAS IMÁGENES           */}
          {/* ================================================================= */}
          <tfoot className="sticky bottom-0 z-20 border-t-2 border-slate-900 shadow-md">
            <tr className="bg-[#0F172A] text-white font-black text-xs">
              {/* Sociedad */}
              <td className="py-2.5 px-3 text-center border-r border-slate-800 font-mono">
                {/* Vacío como en la imagen oficial */}
              </td>

              {/* Razón Social: Total */}
              <td className="py-2.5 px-3 uppercase tracking-wider font-black text-white border-r border-slate-800 text-sm">
                Total
              </td>

              {/* Suma Cuenta 22000011 */}
              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-black text-white border-r border-slate-800">
                {formatCellNumber(totalRow.cuenta22000011)}
              </td>

              {/* Suma Declaración Mensual */}
              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-black text-white border-r border-slate-800">
                {formatCellNumber(totalRow.declaracionMensual)}
              </td>

              {/* Suma Movimientos en Conciliación */}
              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-black text-white border-r border-slate-800">
                {formatCellNumber(totalRow.movimientosConciliacion)}
              </td>

              {/* Suma Diferencia Real */}
              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-black text-white border-r border-slate-800">
                {formatCellNumber(totalRow.diferenciaReal)}
              </td>

              {/* Promedio KPI */}
              <td className="py-2.5 px-3 text-center border-r border-slate-800">
                <span className="inline-block px-2 py-0.5 rounded font-mono font-black text-[11px] bg-white text-[#0F172A]">
                  {totalRow.kpi.toFixed(1)}
                </span>
              </td>

              {/* Contralor */}
              <td className="py-2.5 px-3 text-slate-400 font-normal">
                {/* Vacío como en la imagen oficial */}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Pie de tabla con resumen y paginación (si está paginada) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-500 border-t border-slate-100">
        <div>
          <span>
            Mostrando <strong>{displayedRows.length}</strong> de <strong>{processedRows.length}</strong> sociedades registradas
          </span>
          {selectedTrimestre !== 'all' && (
            <span className="ml-2 font-bold text-[#D4006E]">
              • Periodo: {selectedTrimestre}
            </span>
          )}
          {unit === 'miles' && (
            <span className="ml-2 text-slate-400">
              (Cifras expresadas en Miles de pesos)
            </span>
          )}
        </div>

        {!showAllRows && totalPages > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded border border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-bold">
              Página {currentPage} de {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded border border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
