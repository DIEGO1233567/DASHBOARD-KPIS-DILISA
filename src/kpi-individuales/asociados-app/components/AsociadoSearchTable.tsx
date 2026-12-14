import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Download, 
  User, 
  Building, 
  FileSpreadsheet, 
  Layers, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Scale, 
  Check, 
  Copy, 
  RefreshCw, 
  X, 
  Users,
  Award,
  Calendar,
  Filter
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { AsociadoRecord } from '../types';
import { FormattedAmount } from './FormattedAmount';
import { formatSociedadWithNombre, normalizeAsociadoKey } from '../utils/excelParser';

interface AsociadoSearchTableProps {
  records: AsociadoRecord[];
  fileName?: string;
}

export const AsociadoSearchTable: React.FC<AsociadoSearchTableProps> = ({ 
  records,
  fileName = 'Base_Datos_Asociados.xlsx'
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAsociadoId, setSelectedAsociadoId] = useState<string>('');
  const [tipoFilter, setTipoFilter] = useState<'all' | 'Deudor' | 'Acreedor'>('all');
  const [copied, setCopied] = useState(false);

  // Map of unique associates with summary data
  const associatesList = useMemo(() => {
    const map = new Map<string, {
      id: string;
      noAsoc: string;
      nombre: string;
      areaResponsable: string;
      contralores: Set<string>;
      sociedades: Set<string>;
      totalRecords: number;
      totalPartidas: number;
      totalSaldo: number;
      importeDeudor: number;
      importeAcreedor: number;
      records: AsociadoRecord[];
    }>();

    for (const r of records) {
      const asocKey = normalizeAsociadoKey(r.noAsoc, r.nombreAsociado) || String(r.id);
      if (!asocKey) continue;

      if (!map.has(asocKey)) {
        map.set(asocKey, {
          id: asocKey,
          noAsoc: String(r.noAsoc || asocKey),
          nombre: r.nombreAsociado ? String(r.nombreAsociado).trim() : `Asociado #${asocKey}`,
          areaResponsable: r.areaResponsable || 'Sin Área',
          contralores: new Set<string>(),
          sociedades: new Set<string>(),
          totalRecords: 0,
          totalPartidas: 0,
          totalSaldo: 0,
          importeDeudor: 0,
          importeAcreedor: 0,
          records: []
        });
      }

      const item = map.get(asocKey)!;
      item.totalRecords++;
      item.records.push(r);
      if (r.contralor || r.responsable) item.contralores.add(String(r.contralor || r.responsable).trim());
      const socDisplay = formatSociedadWithNombre(r.soc, r.nombreSociedad);
      if (socDisplay) item.sociedades.add(socDisplay);

      const saldo = typeof r.saldo === 'number' && !isNaN(r.saldo) 
        ? r.saldo 
        : (Number(r.saldoMenor90) || 0) + (Number(r.saldoMayor90) || 0);

      const partidas = typeof r.partidas === 'number' && !isNaN(r.partidas) && r.partidas > 0
        ? r.partidas
        : (Number(r.partidasMenor90) || 0) + (Number(r.partidasMayor90) || 0) || 1;

      item.totalPartidas += partidas;
      item.totalSaldo += saldo;

      if (r.tipo === 'Deudor') {
        item.importeDeudor += saldo;
      } else {
        item.importeAcreedor += saldo;
      }
    }

    return Array.from(map.values()).sort((a, b) => b.totalPartidas - a.totalPartidas);
  }, [records]);

  // Set initial selected associate if none is chosen
  const currentSelectedId = useMemo(() => {
    if (selectedAsociadoId && associatesList.some(a => a.id === selectedAsociadoId)) {
      return selectedAsociadoId;
    }
    return associatesList.length > 0 ? associatesList[0].id : '';
  }, [selectedAsociadoId, associatesList]);

  // Filtered associates for search dropdown / results
  const matchingAssociates = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return associatesList.slice(0, 10);
    return associatesList.filter(a => 
      a.noAsoc.toLowerCase().includes(term) ||
      a.nombre.toLowerCase().includes(term) ||
      a.areaResponsable.toLowerCase().includes(term) ||
      Array.from(a.contralores).some((c: any) => String(c).toLowerCase().includes(term)) ||
      Array.from(a.sociedades).some((s: any) => String(s).toLowerCase().includes(term))
    );
  }, [associatesList, searchTerm]);

  // Get active selected associate profile
  const activeAssociate = useMemo(() => {
    return associatesList.find(a => a.id === currentSelectedId) || null;
  }, [associatesList, currentSelectedId]);

  // Filter associate records based on tipo filter
  const displayedRecords = useMemo(() => {
    if (!activeAssociate) return [];
    if (tipoFilter === 'all') return activeAssociate.records;
    return activeAssociate.records.filter(r => r.tipo === tipoFilter);
  }, [activeAssociate, tipoFilter]);

  // Totals for active associate
  const associateTotals = useMemo(() => {
    if (!activeAssociate) return { partidas: 0, deudor: 0, acreedor: 0, neto: 0, count: 0 };
    const filtered = displayedRecords;

    let totalPartidas = 0;
    let totalDeudor = 0;
    let totalAcreedor = 0;

    filtered.forEach(r => {
      const saldo = typeof r.saldo === 'number' && !isNaN(r.saldo) 
        ? r.saldo 
        : (Number(r.saldoMenor90) || 0) + (Number(r.saldoMayor90) || 0);

      const partidas = typeof r.partidas === 'number' && !isNaN(r.partidas) && r.partidas > 0
        ? r.partidas
        : (Number(r.partidasMenor90) || 0) + (Number(r.partidasMayor90) || 0) || 1;

      totalPartidas += partidas;
      if (r.tipo === 'Deudor') {
        totalDeudor += saldo;
      } else {
        totalAcreedor += saldo;
      }
    });

    return {
      partidas: totalPartidas,
      deudor: totalDeudor,
      acreedor: totalAcreedor,
      neto: totalDeudor + totalAcreedor,
      count: filtered.length
    };
  }, [activeAssociate, displayedRecords]);

  // Download entire raw & processed database of this associate
  const handleDownloadAssociateDatabase = () => {
    if (!activeAssociate) return;

    // Sheet 1: Detalle estructurado
    const rowsDetail = activeAssociate.records.map((r, idx) => {
      const socDisplay = formatSociedadWithNombre(r.soc, r.nombreSociedad);
      const saldo = typeof r.saldo === 'number' && !isNaN(r.saldo) 
        ? r.saldo 
        : (Number(r.saldoMenor90) || 0) + (Number(r.saldoMayor90) || 0);
      const partidas = typeof r.partidas === 'number' && !isNaN(r.partidas) && r.partidas > 0
        ? r.partidas
        : (Number(r.partidasMenor90) || 0) + (Number(r.partidasMayor90) || 0) || 1;

      return {
        '#': idx + 1,
        'No. Asociado': r.noAsoc,
        'Nombre Asociado': r.nombreAsociado || activeAssociate.nombre,
        'Área Responsable': r.areaResponsable,
        'Contralor Responsable': r.contralor || r.responsable,
        'Sociedad (No. y Nombre)': socDisplay,
        'No. Sociedad': r.soc,
        'Nombre de Sociedad': r.nombreSociedad || '',
        'TIPO': r.tipo,
        'Partidas': partidas,
        'Importe (Miles de Pesos)': Math.round(saldo / 1000),
        'Importe Exacto (Pesos MXN)': saldo,
        'Periodo': r.periodo,
        'Trimestre': r.quarter || '',
        'Ejercicio': r.ejercicio || 2026,
        'Partidas <90 días': r.partidasMenor90 || 0,
        'Saldo <90 días': r.saldoMenor90 || 0,
        'Partidas >90 días': r.partidasMayor90 || 0,
        'Saldo >90 días': r.saldoMayor90 || 0,
        'KPI Promedio': r.promedioFinal || 0
      };
    });

    // Sheet 2: Base original de datos crudos (lo que subió el usuario en el Excel)
    const rawRows = activeAssociate.records.map(r => {
      if (r.rawExcelRow && typeof r.rawExcelRow === 'object') {
        return r.rawExcelRow;
      }
      return {
        'Área Responsable': r.areaResponsable,
        'Contralor': r.contralor,
        'No. asoc.': r.noAsoc,
        'Nombre': r.nombreAsociado,
        'Soc': r.soc,
        'Nombre Sociedad': r.nombreSociedad,
        'TIPO': r.tipo,
        'Periodo': r.periodo,
        'SALDO': r.saldo,
        'Partidas': r.partidas,
        'Saldo Menor 90 días': r.saldoMenor90,
        'Importe Total >90 días': r.saldoMayor90,
        'Promedio Final': r.promedioFinal
      };
    });

    const workbook = XLSX.utils.book_new();

    const sheetDetail = XLSX.utils.json_to_sheet(rowsDetail);
    XLSX.utils.book_append_sheet(workbook, sheetDetail, `Resumen_${activeAssociate.noAsoc}`);

    const sheetRaw = XLSX.utils.json_to_sheet(rawRows);
    XLSX.utils.book_append_sheet(workbook, sheetRaw, 'Base_Datos_Original');

    const cleanAsocId = String(activeAssociate.noAsoc).replace(/[^a-zA-Z0-9_-]/g, '');
    const dateStr = new Date().toISOString().split('T')[0];
    XLSX.writeFile(workbook, `BASE_DATOS_ASOCIADO_${cleanAsocId}_${dateStr}.xlsx`);
  };

  const handleCopyClipboard = () => {
    if (!activeAssociate) return;

    const headers = [
      '#',
      'Sociedad',
      'Tipo',
      'Contralor',
      'No. Asociado',
      'Importe (Miles)',
      'Partidas',
      'Área Responsable',
      'Periodo'
    ].join('\t');

    const rows = displayedRecords.map((r, idx) => {
      const socDisplay = formatSociedadWithNombre(r.soc, r.nombreSociedad);
      const saldo = typeof r.saldo === 'number' && !isNaN(r.saldo) 
        ? r.saldo 
        : (Number(r.saldoMenor90) || 0) + (Number(r.saldoMayor90) || 0);
      const partidas = typeof r.partidas === 'number' && !isNaN(r.partidas) && r.partidas > 0
        ? r.partidas
        : (Number(r.partidasMenor90) || 0) + (Number(r.partidasMayor90) || 0) || 1;

      return [
        idx + 1,
        socDisplay,
        r.tipo,
        r.contralor || r.responsable,
        r.noAsoc,
        Math.round(saldo / 1000),
        partidas,
        r.areaResponsable,
        r.periodo
      ].join('\t');
    });

    const text = [headers, ...rows].join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden space-y-0">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#2A0845] via-[#4A0E4E] to-[#8A185B] text-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-pink-200 uppercase tracking-wider mb-1">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span>TABLERO 3 • CONSULTA Y DESCARGA INDIVIDUAL DE ASOCIADO</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-black tracking-tight text-white">
              Buscador de Asociado y Base de Datos Completa
            </h2>
            <p className="text-xs text-pink-200/90 font-medium mt-0.5">
              Consulta de sociedades, condición deudor/acreedor, contralor, importe, partidas y descarga íntegra del archivo Excel.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {activeAssociate && (
              <>
                <button
                  onClick={handleCopyClipboard}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-white/20 hover:bg-white/30 text-white border border-white/30 transition-all cursor-pointer active:scale-98 shadow-2xs"
                  title="Copiar tabla del asociado al portapapeles"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                      <span>¡Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-pink-200" />
                      <span>Copiar Tabla</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleDownloadAssociateDatabase}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black bg-amber-400 text-slate-950 hover:bg-amber-300 transition-all cursor-pointer active:scale-98 shadow-sm"
                  title="Descarga la base de datos completa con todas las columnas cargadas para este asociado"
                >
                  <FileSpreadsheet className="w-4 h-4 text-slate-950" />
                  <span>Descargar Base de Datos del Asociado</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Control & Search Bar */}
      <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          
          {/* Main Search Input */}
          <div className="lg:col-span-7 relative">
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1.5 font-serif">
              BUSCAR ASOCIADO (POR NÚMERO O NOMBRE)
            </label>
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#8A185B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Ingresa número de asociado (ej. 108401) o nombre del asociado..."
                className="w-full bg-white border border-slate-300 rounded-xl pl-10 pr-9 py-2.5 text-xs sm:text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#8A185B]/30 focus:border-[#8A185B] shadow-2xs transition-all"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                  title="Limpiar búsqueda"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Quick Dropdown Picker */}
          <div className="lg:col-span-5">
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1.5 font-serif">
              SELECCIÓN RÁPIDA ({associatesList.length.toLocaleString('es-MX')} ASOCIADOS)
            </label>
            <select
              value={currentSelectedId}
              onChange={(e) => {
                setSelectedAsociadoId(e.target.value);
                setSearchTerm('');
              }}
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#8A185B]/30 focus:border-[#8A185B] shadow-2xs cursor-pointer truncate"
            >
              {matchingAssociates.map(a => (
                <option key={a.id} value={a.id}>
                  {a.noAsoc} • {a.nombre} ({a.areaResponsable}) — {a.totalPartidas} part.
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Suggested Associates Pills */}
        <div className="flex items-center gap-2 flex-wrap pt-1 text-xs">
          <span className="font-bold text-slate-500 text-[11px] uppercase">Sugerencias rápidas:</span>
          {associatesList.slice(0, 6).map((a) => {
            const isSelected = a.id === currentSelectedId;
            return (
              <button
                key={a.id}
                onClick={() => {
                  setSelectedAsociadoId(a.id);
                  setSearchTerm('');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                  isSelected 
                    ? 'bg-[#8A185B] text-white border-[#8A185B] shadow-xs' 
                    : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'
                }`}
              >
                <User className="w-3 h-3 text-[#8A185B]" />
                <span>{a.noAsoc}</span>
                <span className="text-[10px] opacity-70">({a.totalPartidas}p)</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Associate Summary Profile Card */}
      {activeAssociate && (
        <div className="p-4 sm:p-5 bg-white border-b border-slate-200">
          <div className="bg-slate-50 rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-4">
            
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#8A185B] text-white flex items-center justify-center font-bold text-lg shadow-sm">
                  <User className="w-6 h-6 text-pink-200" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-base sm:text-lg font-black text-[#8A185B]">
                      No. Asoc: {activeAssociate.noAsoc}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-800 text-xs font-bold">
                      {activeAssociate.areaResponsable}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    {activeAssociate.nombre}
                  </h3>
                </div>
              </div>

              {/* Filter by Tipo: Deudor vs Acreedor */}
              <div className="inline-flex items-center bg-white p-1 rounded-xl border border-slate-300 self-start md:self-auto shadow-2xs">
                <button
                  onClick={() => setTipoFilter('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    tipoFilter === 'all'
                      ? 'bg-[#8A185B] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Todos ({activeAssociate.records.length})
                </button>
                <button
                  onClick={() => setTipoFilter('Deudor')}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    tipoFilter === 'Deudor'
                      ? 'bg-sky-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowUpRight className="w-3 h-3" />
                  <span>Deudor</span>
                </button>
                <button
                  onClick={() => setTipoFilter('Acreedor')}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    tipoFilter === 'Acreedor'
                      ? 'bg-amber-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowDownLeft className="w-3 h-3" />
                  <span>Acreedor</span>
                </button>
              </div>
            </div>

            {/* Quick Metrics of this associate */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black uppercase text-slate-400 block font-serif">
                  Total Partidas
                </span>
                <span className="text-lg sm:text-xl font-mono font-black text-slate-900">
                  {associateTotals.partidas.toLocaleString('es-MX')}
                </span>
              </div>

              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black uppercase text-sky-700 block font-serif">
                  Importe Deudor (Cobro)
                </span>
                <FormattedAmount 
                  value={associateTotals.deudor}
                  inThousands={true}
                  positiveColor="text-sky-900 font-black text-base sm:text-lg"
                  negativeColor="text-red-600 font-black text-base sm:text-lg"
                />
              </div>

              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black uppercase text-amber-800 block font-serif">
                  Importe Acreedor (Pago)
                </span>
                <FormattedAmount 
                  value={associateTotals.acreedor}
                  inThousands={true}
                  positiveColor="text-amber-950 font-black text-base sm:text-lg"
                  negativeColor="text-red-600 font-black text-base sm:text-lg"
                />
              </div>

              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black uppercase text-slate-600 block font-serif">
                  Saldo Neto Contable
                </span>
                <FormattedAmount 
                  value={associateTotals.neto}
                  inThousands={true}
                  positiveColor="text-emerald-800 font-black text-base sm:text-lg"
                  negativeColor="text-red-600 font-black text-base sm:text-lg"
                />
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Associate Records Table */}
      <div className="overflow-auto max-h-[580px] relative border-b border-slate-200">
        <table className="w-full text-left border-separate border-spacing-0">
          <thead className="sticky top-0 z-30 shadow-xs">
            <tr className="bg-slate-100 text-xs sm:text-sm font-black text-slate-800 uppercase tracking-wider">
              {/* Frozen Col 1: # */}
              <th className="sticky top-0 left-0 z-40 bg-slate-100 py-3.5 px-3 w-12 min-w-[48px] max-w-[48px] text-center border-b border-slate-300">
                #
              </th>

              {/* Frozen Col 2: Sociedad */}
              <th className="sticky top-0 left-[48px] z-40 bg-slate-100 py-3.5 px-4 min-w-[230px] max-w-[280px] border-b border-slate-300 border-r-2 border-slate-300 shadow-[3px_0_5px_-2px_rgba(0,0,0,0.08)]">
                <div className="flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-[#8A185B]" />
                  <span>Sociedad (No. y Nombre)</span>
                </div>
              </th>

              {/* Tipo (Deudor o Acreedor) */}
              <th className="sticky top-0 z-20 bg-slate-100 border-b border-slate-300 py-3.5 px-3 text-center min-w-[120px]">
                <span>Tipo</span>
              </th>

              {/* Contralor */}
              <th className="sticky top-0 z-20 bg-slate-100 border-b border-slate-300 py-3.5 px-4 min-w-[200px]">
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#8A185B]" />
                  <span>Contralor</span>
                </div>
              </th>

              {/* No. Asociado */}
              <th className="sticky top-0 z-20 bg-slate-100 border-b border-slate-300 py-3.5 px-3 text-center min-w-[130px]">
                <span>No. Asociado</span>
              </th>

              {/* Importe */}
              <th className="sticky top-0 z-20 bg-slate-100 border-b border-slate-300 py-3.5 px-4 text-right min-w-[150px]">
                <span>Importe (Miles de $)</span>
              </th>

              {/* Partidas */}
              <th className="sticky top-0 z-20 bg-slate-100 border-b border-slate-300 py-3.5 px-3 text-right min-w-[100px]">
                <span>Partidas</span>
              </th>

              {/* Área Responsable */}
              <th className="sticky top-0 z-20 bg-slate-100 border-b border-slate-300 py-3.5 px-4 min-w-[190px]">
                <span>Área Responsable</span>
              </th>

              {/* Periodo */}
              <th className="sticky top-0 z-20 bg-slate-100 border-b border-slate-300 py-3.5 px-3 text-center min-w-[140px]">
                <span>Periodo</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 text-xs text-slate-700 font-medium">
            {!activeAssociate || displayedRecords.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Search className="w-8 h-8 text-slate-300" />
                    <p className="font-bold text-slate-700">No se encontraron registros para este asociado con el filtro seleccionado.</p>
                  </div>
                </td>
              </tr>
            ) : (
              displayedRecords.map((row, idx) => {
                const socDisplay = formatSociedadWithNombre(row.soc, row.nombreSociedad);
                const saldo = typeof row.saldo === 'number' && !isNaN(row.saldo) 
                  ? row.saldo 
                  : (Number(row.saldoMenor90) || 0) + (Number(row.saldoMayor90) || 0);

                const partidas = typeof row.partidas === 'number' && !isNaN(row.partidas) && row.partidas > 0
                  ? row.partidas
                  : (Number(row.partidasMenor90) || 0) + (Number(row.partidasMayor90) || 0) || 1;

                const isDeudor = row.tipo === 'Deudor';

                return (
                  <tr
                    key={row.id || idx}
                    className={`group hover:bg-slate-50/80 transition-colors ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'
                    }`}
                  >
                    {/* Frozen Col 1: Index */}
                    <td className={`sticky left-0 z-10 py-3 px-3 text-center text-slate-400 text-xs font-mono font-bold w-12 min-w-[48px] max-w-[48px] border-b border-slate-200 ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'
                    } group-hover:bg-slate-100 transition-colors`}>
                      {idx + 1}
                    </td>

                    {/* Frozen Col 2: Sociedad */}
                    <td className={`sticky left-[48px] z-10 py-3 px-4 font-bold text-slate-900 text-xs sm:text-sm min-w-[230px] max-w-[280px] border-b border-slate-200 border-r-2 border-slate-300 shadow-[3px_0_5px_-2px_rgba(0,0,0,0.08)] ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'
                    } group-hover:bg-slate-100 transition-colors`}>
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                          <Building className="w-3.5 h-3.5" />
                        </div>
                        <span className="truncate max-w-[220px]" title={socDisplay}>
                          {socDisplay}
                        </span>
                      </div>
                    </td>

                    {/* Tipo: Deudor o Acreedor */}
                    <td className="py-3 px-3 text-center border-b border-slate-200">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold text-xs ${
                        isDeudor 
                          ? 'bg-sky-50 text-sky-800 border border-sky-200' 
                          : 'bg-amber-50 text-amber-900 border border-amber-200'
                      }`}>
                        {isDeudor ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownLeft className="w-3 h-3" />}
                        <span>{row.tipo}</span>
                      </span>
                    </td>

                    {/* Contralor */}
                    <td className="py-3 px-4 border-b border-slate-200">
                      <span className="font-semibold text-slate-800 text-xs sm:text-sm">
                        {row.contralor || row.responsable || 'Sin Contralor'}
                      </span>
                    </td>

                    {/* No. Asociado */}
                    <td className="py-3 px-3 text-center font-mono font-bold text-slate-800 border-b border-slate-200">
                      {row.noAsoc}
                    </td>

                    {/* Importe */}
                    <td className="py-3 px-4 text-right font-mono font-bold text-xs sm:text-sm border-b border-slate-200">
                      <FormattedAmount 
                        value={saldo}
                        inThousands={true}
                        showSymbol={false}
                        decimals={0}
                        positiveColor={isDeudor ? 'text-sky-900 font-black' : 'text-slate-900 font-black'}
                        negativeColor="text-red-600 font-black"
                      />
                    </td>

                    {/* Partidas */}
                    <td className="py-3 px-3 text-right font-mono border-b border-slate-200">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-black text-xs sm:text-sm">
                        {partidas.toLocaleString('es-MX')}
                      </span>
                    </td>

                    {/* Área Responsable */}
                    <td className="py-3 px-4 text-slate-700 text-xs sm:text-sm border-b border-slate-200">
                      <span className="truncate block max-w-[200px]" title={row.areaResponsable}>
                        {row.areaResponsable}
                      </span>
                    </td>

                    {/* Periodo */}
                    <td className="py-3 px-3 text-center text-slate-600 text-xs font-mono border-b border-slate-200">
                      {row.periodo}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {/* Table Footer: Totales */}
          {activeAssociate && displayedRecords.length > 0 && (
            <tfoot className="sticky bottom-0 z-30 shadow-md">
              <tr className="bg-slate-800 text-white font-black text-xs sm:text-sm border-t-2 border-slate-400">
                <td className="sticky bottom-0 left-0 z-40 bg-slate-800 py-3.5 px-3 text-center w-12 min-w-[48px] max-w-[48px]">
                  <Award className="w-5 h-5 text-amber-300 mx-auto" />
                </td>

                <td className="sticky bottom-0 left-[48px] z-40 bg-slate-800 py-3.5 px-4 font-serif text-sm uppercase tracking-wide min-w-[230px] max-w-[280px] border-r-2 border-slate-600 shadow-[3px_0_5px_-2px_rgba(0,0,0,0.2)]">
                  TOTAL ASOCIADO ({associateTotals.count} registros)
                </td>

                <td className="sticky bottom-0 z-20 bg-slate-800 py-3.5 px-3 text-center text-slate-300">
                  {tipoFilter === 'all' ? 'Deudor y Acreedor' : tipoFilter}
                </td>

                <td className="sticky bottom-0 z-20 bg-slate-800 py-3.5 px-4 text-slate-300 text-xs">
                  {Array.from(activeAssociate.contralores).join(', ')}
                </td>

                <td className="sticky bottom-0 z-20 bg-slate-800 py-3.5 px-3 text-center font-mono text-amber-300 font-bold">
                  {activeAssociate.noAsoc}
                </td>

                <td className="sticky bottom-0 z-20 bg-slate-800 py-3.5 px-4 text-right font-mono font-black">
                  <FormattedAmount 
                    value={associateTotals.neto}
                    inThousands={true}
                    positiveColor="text-white font-black"
                    negativeColor="text-red-300 font-black"
                  />
                </td>

                <td className="sticky bottom-0 z-20 bg-slate-800 py-3.5 px-3 text-right font-mono font-black text-amber-300">
                  {associateTotals.partidas.toLocaleString('es-MX')}
                </td>

                <td className="sticky bottom-0 z-20 bg-slate-800 py-3.5 px-4 text-slate-300 text-xs">
                  {activeAssociate.areaResponsable}
                </td>

                <td className="sticky bottom-0 z-20 bg-slate-800 py-3.5 px-3 text-center text-slate-400 text-xs">
                  Consolidado
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Footer Info & Database Download Reminder */}
      <div className="p-3.5 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-[#8A185B]" />
          <span>
            Mostrando <strong>{displayedRecords.length}</strong> partidas del asociado <strong>{activeAssociate?.noAsoc}</strong>.
          </span>
        </div>

        {activeAssociate && (
          <button
            onClick={handleDownloadAssociateDatabase}
            className="inline-flex items-center gap-1.5 font-bold text-[#8A185B] hover:text-[#8A185B] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#8A185B]" />
            <span>Descargar archivo Excel con la base completa cargada ({activeAssociate.records.length} filas)</span>
          </button>
        )}
      </div>

    </div>
  );
};
