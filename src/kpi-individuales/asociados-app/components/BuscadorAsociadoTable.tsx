import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Download, 
  Copy, 
  Check, 
  RefreshCw, 
  User, 
  Building, 
  UserCheck, 
  FileSpreadsheet, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  ArrowUpRight, 
  ArrowDownLeft, 
  X, 
  Scale,
  Filter,
  FileText
} from 'lucide-react';
import { AsociadoRecord } from '../types';
import { 
  formatSociedadWithNombre, 
  exportAsociadoRecordsToExcel,
  getQuarterFromRecord
} from '../utils/excelParser';
import { exportTable3ToPdf } from '../utils/pdfExporter';
import { FormattedAmount } from './FormattedAmount';
import { MultiSelectDropdown } from './MultiSelectDropdown';
import { PeriodDropdown } from './PeriodDropdown';

interface BuscadorAsociadoTableProps {
  records: AsociadoRecord[];
}

type SortField = 
  | 'soc'
  | 'tipo'
  | 'contralor'
  | 'noAsoc'
  | 'nombreAsociado'
  | 'importe'
  | 'partidas';

type SortDirection = 'asc' | 'desc';

/**
 * Extracts the numerical value directly from the user's SALDO column
 * Prioritizes rawExcelRow columns with name 'SALDO' or variations
 */
export function getRecordSaldo(r: AsociadoRecord): number {
  // 1. Direct inspection of rawExcelRow from the user's uploaded file
  if (r.rawExcelRow && typeof r.rawExcelRow === 'object') {
    const raw = r.rawExcelRow;
    
    // Explicit candidate keys for SALDO
    const directKeys = [
      'SALDO', 'Saldo', 'saldo',
      'SALDO TOTAL', 'Saldo Total', 'Saldo total',
      'SALDO ML', 'Saldo ML', 'SALDO MN', 'Saldo MN',
      'SALDO LOCAL', 'Saldo Local', 'SALDO NETO', 'Saldo Neto',
      'IMPORTE', 'Importe', 'importe',
      'IMPORTE ML', 'Importe ML', 'IMPORTE TOTAL', 'Importe Total',
      'MONTO', 'Monto'
    ];

    for (const k of directKeys) {
      if (raw[k] !== undefined && raw[k] !== null && raw[k] !== '') {
        const val = typeof raw[k] === 'number' 
          ? raw[k] 
          : parseFloat(String(raw[k]).replace(/[$ €MXN]/gi, '').replace(/,/g, '').replace(/\((.*?)\)/, '-$1').trim());
        if (!isNaN(val)) return Math.round(val);
      }
    }

    // Dynamic case-insensitive search for any key containing 'saldo'
    for (const [key, val] of Object.entries(raw)) {
      const clean = key.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
      if (clean === 'saldo' || clean === 'saldototal' || clean === 'saldoml' || clean === 'saldoneto' || clean === 'saldolocal') {
        if (val !== undefined && val !== null && val !== '') {
          const num = typeof val === 'number' 
            ? val 
            : parseFloat(String(val).replace(/[$ €MXN]/gi, '').replace(/,/g, '').replace(/\((.*?)\)/, '-$1').trim());
          if (!isNaN(num)) return Math.round(num);
        }
      }
    }

    // Dynamic search for 'importe' or 'monto'
    for (const [key, val] of Object.entries(raw)) {
      const clean = key.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (clean === 'importe' || clean === 'importetotal' || clean === 'importeml' || clean === 'monto') {
        if (val !== undefined && val !== null && val !== '') {
          const num = typeof val === 'number' 
            ? val 
            : parseFloat(String(val).replace(/[$ €MXN]/gi, '').replace(/,/g, '').replace(/\((.*?)\)/, '-$1').trim());
          if (!isNaN(num)) return Math.round(num);
        }
      }
    }
  }

  // 2. Direct property on the record
  if (r.saldo !== undefined && r.saldo !== null && !isNaN(Number(r.saldo))) {
    return Math.round(Number(r.saldo));
  }

  // 3. Fallback to aging sum
  const sumAging = (r.saldoMenor90 || 0) + (r.saldoMayor90 || 0);
  if (sumAging !== 0) return Math.round(sumAging);

  // 4. Other numeric properties
  if (r.importe !== undefined && !isNaN(Number(r.importe))) return Math.round(Number(r.importe));
  if (r.importeTotal !== undefined && !isNaN(Number(r.importeTotal))) return Math.round(Number(r.importeTotal));
  if (r.monto !== undefined && !isNaN(Number(r.monto))) return Math.round(Number(r.monto));

  return 0;
}

/**
 * Extracts the number of partidas from the record or original row
 */
export function getRecordPartidas(r: AsociadoRecord): number {
  if (r.rawExcelRow && typeof r.rawExcelRow === 'object') {
    const raw = r.rawExcelRow;
    const directKeys = [
      'Partidas', 'PARTIDAS', 'partidas',
      'No. Partidas', 'No. partidas', 'No Partidas',
      'Num Partidas', 'N° Partidas', 'Total Partidas',
      'Partida', 'Ctd. Partidas', 'Ctd partidas'
    ];
    for (const k of directKeys) {
      if (raw[k] !== undefined && raw[k] !== null && raw[k] !== '') {
        const val = Number(raw[k]);
        if (!isNaN(val)) return val;
      }
    }
  }
  if (r.partidas !== undefined && !isNaN(Number(r.partidas))) return Number(r.partidas);
  return (r.partidasMenor90 || 0) + (r.partidasMayor90 || 0);
}

export const BuscadorAsociadoTable: React.FC<BuscadorAsociadoTableProps> = ({ records }) => {
  const [amountUnit, setAmountUnit] = useState<'k' | 'exact'>('k');
  const [searchInput, setSearchInput] = useState('');
  const [activeSearchTerm, setActiveSearchTerm] = useState('');
  const [selectedAsociado, setSelectedAsociado] = useState<string>('');
  const [selectedPeriodos, setSelectedPeriodos] = useState<string[]>([]);
  const [selectedSociedades, setSelectedSociedades] = useState<string[]>([]);
  const [selectedContralores, setSelectedContralores] = useState<string[]>([]);
  const [selectedAnios, setSelectedAnios] = useState<string[]>([]);
  const [selectedAntiguedad, setSelectedAntiguedad] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [sortField, setSortField] = useState<SortField>('noAsoc');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [copied, setCopied] = useState(false);

  // Determine if any search or filter criteria is currently active
  const hasActiveFilter = Boolean(
    showAll ||
    (activeSearchTerm && activeSearchTerm.trim().length > 0) ||
    (selectedAsociado && selectedAsociado.trim().length > 0) ||
    selectedPeriodos.length > 0 ||
    selectedSociedades.length > 0 ||
    selectedContralores.length > 0 ||
    selectedAnios.length > 0 ||
    selectedAntiguedad.length > 0
  );

  const getRecordYearStr = (r: AsociadoRecord): string => {
    let year = r.ejercicio;
    if (!year && r.rawExcelRow && typeof r.rawExcelRow === 'object') {
      const y = r.rawExcelRow['Ejercicio'] || r.rawExcelRow['Año'] || r.rawExcelRow['AÑO'] || r.rawExcelRow['EJERCICIO'];
      if (y && !isNaN(Number(y))) year = Number(y);
    }
    return String(year || 2026);
  };

  const matchesFacet = (
    r: AsociadoRecord,
    exclude?: 'asociado' | 'contralor' | 'sociedad' | 'periodo' | 'anio' | 'antiguedad'
  ): boolean => {
    const asocId = String(r.noAsoc ?? '').trim();
    const asocName = String(r.nombreAsociado ?? '').toLowerCase();
    const contralor = String(r.contralor ?? r.responsable ?? '').trim();
    const socFormatted = formatSociedadWithNombre(r.soc, r.nombreSociedad);
    const search = activeSearchTerm.toLowerCase().trim();

    if (exclude !== 'asociado' && selectedAsociado && asocId !== selectedAsociado) {
      return false;
    }

    if (exclude !== 'contralor' && selectedContralores.length > 0) {
      const matchesContralor = selectedContralores.some(
        sc =>
          sc === contralor ||
          contralor.toLowerCase().includes(sc.toLowerCase()) ||
          sc.toLowerCase().includes(contralor.toLowerCase())
      );
      if (!matchesContralor) return false;
    }

    if (exclude !== 'sociedad' && selectedSociedades.length > 0) {
      const socRaw = String(r.soc ?? '').trim();
      const socName = String(r.nombreSociedad ?? '').trim();
      const matchesSociedad = selectedSociedades.some(
        ss =>
          ss === socFormatted ||
          (socRaw && ss.includes(socRaw)) ||
          (socName && ss.includes(socName))
      );
      if (!matchesSociedad) return false;
    }

    if (exclude !== 'periodo' && selectedPeriodos.length > 0) {
      const q = getQuarterFromRecord(r) || r.quarter;
      const matchesPeriod =
        (q && selectedPeriodos.includes(q)) ||
        selectedPeriodos.some(sp => {
          const spKey = sp.toLowerCase() as 'q1' | 'q2' | 'q3' | 'q4';
          return typeof r[spKey] === 'number' && !isNaN(r[spKey] as number) && (r[spKey] as number) >= 0;
        });
      if (!matchesPeriod) return false;
    }

    if (exclude !== 'anio' && selectedAnios.length > 0) {
      if (!selectedAnios.includes(getRecordYearStr(r))) return false;
    }

    if (exclude !== 'antiguedad' && selectedAntiguedad.length > 0) {
      const matchesAntiguedad = selectedAntiguedad.some(ant => {
        if (ant === 'menor90') {
          return (r.saldoMenor90 !== undefined && r.saldoMenor90 !== 0) || (r.partidasMenor90 !== undefined && r.partidasMenor90 > 0);
        }
        if (ant === 'mayor90') {
          return (r.saldoMayor90 !== undefined && r.saldoMayor90 !== 0) || (r.partidasMayor90 !== undefined && r.partidasMayor90 > 0);
        }
        return true;
      });
      if (!matchesAntiguedad) return false;
    }

    if (search) {
      const matches =
        asocId.includes(search) ||
        asocName.includes(search) ||
        contralor.toLowerCase().includes(search) ||
        socFormatted.toLowerCase().includes(search) ||
        String(r.tipo ?? '').toLowerCase().includes(search);
      if (!matches) return false;
    }

    return true;
  };

  // Records available for PeriodDropdown (dynamic based on other active filters)
  const recordsForPeriodo = useMemo(() => {
    return records.filter(r => matchesFacet(r, 'periodo'));
  }, [records, activeSearchTerm, selectedAsociado, selectedContralores, selectedSociedades, selectedAnios, selectedAntiguedad]);

  // Extract unique Sociedades for MultiSelectDropdown (dynamic based on other active filters)
  const uniqueSociedadesOptions = useMemo(() => {
    const map = new Map<string, number>();
    selectedSociedades.forEach(s => map.set(s, 0));
    records.forEach(r => {
      if (!matchesFacet(r, 'sociedad')) return;
      const formatted = formatSociedadWithNombre(r.soc, r.nombreSociedad);
      if (formatted && formatted !== 'Sin Sociedad') {
        map.set(formatted, (map.get(formatted) || 0) + 1);
      }
    });

    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0], 'es'))
      .map(([soc, count]) => ({
        value: soc,
        label: soc,
        badge: `${count}`
      }));
  }, [records, activeSearchTerm, selectedAsociado, selectedContralores, selectedSociedades, selectedPeriodos, selectedAnios, selectedAntiguedad]);

  // Extract unique Contralores for MultiSelectDropdown (dynamic based on other active filters)
  const uniqueContraloresOptions = useMemo(() => {
    const map = new Map<string, number>();
    selectedContralores.forEach(c => map.set(c, 0));
    records.forEach(r => {
      if (!matchesFacet(r, 'contralor')) return;
      const c = (r.contralor || r.responsable || '').trim();
      if (c && c !== 'Sin Contralor' && c !== '-') {
        map.set(c, (map.get(c) || 0) + 1);
      }
    });

    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0], 'es'))
      .map(([contralor, count]) => ({
        value: contralor,
        label: contralor,
        badge: `${count}`
      }));
  }, [records, activeSearchTerm, selectedAsociado, selectedContralores, selectedSociedades, selectedPeriodos, selectedAnios, selectedAntiguedad]);

  // Extract unique years for AÑO filter (dynamic based on other active filters)
  const availableAnios = useMemo(() => {
    const map = new Map<string, number>();
    selectedAnios.forEach(y => map.set(y, 0));
    records.forEach(r => {
      if (!matchesFacet(r, 'anio')) return;
      const yearStr = getRecordYearStr(r);
      map.set(yearStr, (map.get(yearStr) || 0) + 1);
    });
    if (map.size === 0) {
      map.set('2026', 0);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([year, count]) => ({
        value: year,
        label: `Año ${year}`,
        badge: `${count}`
      }));
  }, [records, activeSearchTerm, selectedAsociado, selectedContralores, selectedSociedades, selectedPeriodos, selectedAnios, selectedAntiguedad]);

  // Extract Antigüedad options with dynamic counts based on other active filters
  const antiguedadCounts = useMemo(() => {
    let menor90 = 0;
    let mayor90 = 0;
    records.forEach(r => {
      if (!matchesFacet(r, 'antiguedad')) return;
      if ((r.saldoMenor90 && r.saldoMenor90 !== 0) || (r.partidasMenor90 && r.partidasMenor90 > 0)) {
        menor90++;
      }
      if ((r.saldoMayor90 && r.saldoMayor90 !== 0) || (r.partidasMayor90 && r.partidasMayor90 > 0)) {
        mayor90++;
      }
    });
    return { menor90, mayor90 };
  }, [records, activeSearchTerm, selectedAsociado, selectedContralores, selectedSociedades, selectedPeriodos, selectedAnios]);

  const antiguedadOptions = useMemo(() => {
    const opts = [
      { value: 'menor90', label: '< 90 Días (<90d)', count: antiguedadCounts.menor90 },
      { value: 'mayor90', label: '> 90 Días (>90d)', count: antiguedadCounts.mayor90 }
    ];
    return opts
      .filter(opt => opt.count > 0 || selectedAntiguedad.includes(opt.value))
      .map(({ value, label, count }) => ({ value, label, badge: `${count}` }));
  }, [antiguedadCounts, selectedAntiguedad]);

  // Extract unique associates for quick selection (dynamic based on other active filters)
  const uniqueAsociadosList = useMemo(() => {
    const map = new Map<string, { id: string; name: string; label: string; count: number }>();
    records.forEach(r => {
      if (!matchesFacet(r, 'asociado')) return;
      const id = r.noAsoc !== undefined && r.noAsoc !== null && String(r.noAsoc).trim() !== ''
        ? String(r.noAsoc).trim()
        : (r.nombreAsociado ? String(r.nombreAsociado).trim() : String(r.id));
      if (!id) return;

      const name = r.nombreAsociado ? String(r.nombreAsociado).trim() : '';
      const label = name ? `No. ${id} - ${name}` : `No. ${id}`;

      if (!map.has(id)) {
        map.set(id, { id, name, label, count: 1 });
      } else {
        map.get(id)!.count += 1;
      }
    });

    if (selectedAsociado && !map.has(selectedAsociado)) {
      const existing = records.find(r => String(r.noAsoc ?? '').trim() === selectedAsociado);
      const name = existing?.nombreAsociado ? String(existing.nombreAsociado).trim() : '';
      map.set(selectedAsociado, {
        id: selectedAsociado,
        name,
        label: name ? `No. ${selectedAsociado} - ${name}` : `No. ${selectedAsociado}`,
        count: 0
      });
    }

    return Array.from(map.values()).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  }, [records, activeSearchTerm, selectedAsociado, selectedContralores, selectedSociedades, selectedPeriodos, selectedAnios, selectedAntiguedad]);

  // Filter records based on active search/filter criteria
  const filteredRecords = useMemo(() => {
    if (!hasActiveFilter) return [];
    return records.filter(r => matchesFacet(r));
  }, [records, hasActiveFilter, activeSearchTerm, selectedAsociado, selectedContralores, selectedSociedades, selectedPeriodos, selectedAnios, selectedAntiguedad]);

  // Sorted records
  const sortedRecords = useMemo(() => {
    const list = [...filteredRecords];
    list.sort((a, b) => {
      let comparison = 0;
      if (sortField === 'soc') {
        const sA = formatSociedadWithNombre(a.soc, a.nombreSociedad);
        const sB = formatSociedadWithNombre(b.soc, b.nombreSociedad);
        comparison = sA.localeCompare(sB, 'es');
      } else if (sortField === 'tipo') {
        comparison = (a.tipo || '').localeCompare(b.tipo || '');
      } else if (sortField === 'contralor') {
        const cA = a.contralor || a.responsable || '';
        const cB = b.contralor || b.responsable || '';
        comparison = cA.localeCompare(cB, 'es');
      } else if (sortField === 'noAsoc') {
        const nA = String(a.noAsoc || '');
        const nB = String(b.noAsoc || '');
        comparison = nA.localeCompare(nB, undefined, { numeric: true });
      } else if (sortField === 'nombreAsociado') {
        const nA = a.nombreAsociado || '';
        const nB = b.nombreAsociado || '';
        comparison = nA.localeCompare(nB, 'es');
      } else if (sortField === 'importe') {
        const impA = getRecordSaldo(a);
        const impB = getRecordSaldo(b);
        comparison = impA - impB;
      } else if (sortField === 'partidas') {
        const pA = getRecordPartidas(a);
        const pB = getRecordPartidas(b);
        comparison = pA - pB;
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [filteredRecords, sortField, sortDirection]);

  // Aggregate totals for the active search
  const totals = useMemo(() => {
    let totalPartidas = 0;
    let totalDeudor = 0;
    let totalAcreedor = 0;
    let deudoresCount = 0;
    let acreedoresCount = 0;
    const socSet = new Set<string>();
    const asocSet = new Set<string>();

    filteredRecords.forEach(r => {
      const imp = getRecordSaldo(r);
      const part = getRecordPartidas(r);

      totalPartidas += part;
      if (r.tipo === 'Deudor') {
        totalDeudor += imp;
        deudoresCount += 1;
      } else {
        totalAcreedor += imp;
        acreedoresCount += 1;
      }

      if (r.soc) socSet.add(r.soc);
      if (r.noAsoc) asocSet.add(String(r.noAsoc));
    });

    return {
      totalRegistros: filteredRecords.length,
      totalAsociadosUnicos: asocSet.size,
      totalSociedades: socSet.size,
      totalPartidas,
      totalDeudor,
      totalAcreedor,
      saldoNeto: totalDeudor + totalAcreedor,
      deudoresCount,
      acreedoresCount
    };
  }, [filteredRecords]);

  // Check if a single associate is focused
  const singleAssociateInfo = useMemo(() => {
    if (!hasActiveFilter || filteredRecords.length === 0) return null;

    // Check if all filtered records belong to the same associate
    const firstNoAsoc = String(filteredRecords[0].noAsoc ?? '').trim();
    const isSingle = filteredRecords.every(r => String(r.noAsoc ?? '').trim() === firstNoAsoc);

    if (isSingle && firstNoAsoc) {
      const associateRows = filteredRecords;
      const first = associateRows[0];
      const uniqueSocs = new Set(associateRows.map(r => formatSociedadWithNombre(r.soc, r.nombreSociedad)));
      const uniqueContrs = new Set(associateRows.map(r => r.contralor || r.responsable).filter(Boolean));
      let sumPartidas = 0;
      let sumImporte = 0;
      let hasDeudor = false;
      let hasAcreedor = false;

      associateRows.forEach(r => {
        const imp = getRecordSaldo(r);
        const part = getRecordPartidas(r);
        sumPartidas += part;
        sumImporte += imp;
        if (r.tipo === 'Deudor') hasDeudor = true;
        if (r.tipo === 'Acreedor') hasAcreedor = true;
      });

      let condicion = 'Deudor';
      if (hasDeudor && hasAcreedor) condicion = 'Mixto (Deudor y Acreedor)';
      else if (hasAcreedor) condicion = 'Acreedor';

      return {
        id: firstNoAsoc,
        nombre: first.nombreAsociado || `Asociado ${firstNoAsoc}`,
        condicion,
        totalPartidas: sumPartidas,
        totalImporte: sumImporte,
        sociedades: Array.from(uniqueSocs),
        contralores: Array.from(uniqueContrs),
        rows: associateRows
      };
    }
    return null;
  }, [hasActiveFilter, filteredRecords]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Perform search
  const handleExecuteSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = searchInput.trim();
    if (selectedAsociado && selectedAsociado !== trimmed) {
      setSelectedAsociado('');
    }
    setActiveSearchTerm(trimmed);
  };

  // Download complete associate database in Excel
  const handleDownloadAsociadoExcel = () => {
    const recordsToExport = singleAssociateInfo ? singleAssociateInfo.rows : filteredRecords;
    let label = 'RESULTADOS';
    if (singleAssociateInfo) {
      label = `ASOCIADO_${singleAssociateInfo.id}`;
    } else if (selectedContralores.length === 1) {
      label = `CONTRALOR_${selectedContralores[0].replace(/[^a-zA-Z0-9]/g, '_')}`;
    } else if (selectedSociedades.length === 1) {
      label = `SOCIEDAD_${selectedSociedades[0].replace(/[^a-zA-Z0-9]/g, '_')}`;
    } else if (selectedAsociado || activeSearchTerm) {
      label = `ASOCIADO_${selectedAsociado || activeSearchTerm}`;
    }
    exportAsociadoRecordsToExcel(
      recordsToExport,
      `TABLERO3_${label}_${new Date().toISOString().split('T')[0]}.xlsx`,
      label
    );
  };

  // Download PDF of these results
  const handleDownloadAsociadoPdf = () => {
    const recordsToExport = singleAssociateInfo ? singleAssociateInfo.rows : filteredRecords;
    let label = 'RESULTADOS';
    if (singleAssociateInfo) {
      label = `ASOCIADO_${singleAssociateInfo.id}`;
    } else if (selectedContralores.length === 1) {
      label = `CONTRALOR_${selectedContralores[0].replace(/[^a-zA-Z0-9]/g, '_')}`;
    } else if (selectedSociedades.length === 1) {
      label = `SOCIEDAD_${selectedSociedades[0].replace(/[^a-zA-Z0-9]/g, '_')}`;
    } else if (selectedAsociado || activeSearchTerm) {
      label = `ASOCIADO_${selectedAsociado || activeSearchTerm}`;
    }

    exportTable3ToPdf(
      recordsToExport,
      {
        fileName: `TABLERO_3_${label}_${new Date().toISOString().split('T')[0]}.pdf`,
        title: singleAssociateInfo
          ? `TABLERO 3 • DETALLE ASOCIADO ${singleAssociateInfo.id}`
          : 'TABLERO 3 • DETALLE DE PARTIDAS'
      }
    );
  };

  // Copy visible data to clipboard
  const handleCopyTable = () => {
    const headers = [
      '#',
      'Sociedad',
      'TIPO',
      'Contralor',
      'N° Asociado',
      'Nombre Asociado',
      'SALDO',
      'Partidas'
    ].join('\t');

    const rows = sortedRecords.map((r, idx) => {
      const soc = formatSociedadWithNombre(r.soc, r.nombreSociedad);
      const imp = getRecordSaldo(r);
      const part = getRecordPartidas(r);
      return [
        idx + 1,
        soc,
        r.tipo,
        r.contralor || r.responsable || '',
        r.noAsoc,
        r.nombreAsociado || '',
        imp,
        part
      ].join('\t');
    }).join('\n');

    navigator.clipboard.writeText(`${headers}\n${rows}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Reset all search and filter fields back to initial state
  const handleResetSearch = () => {
    setSearchInput('');
    setActiveSearchTerm('');
    setSelectedAsociado('');
    setSelectedSociedades([]);
    setSelectedContralores([]);
    setSelectedPeriodos([]);
    setSelectedAnios([]);
    setSelectedAntiguedad([]);
    setShowAll(false);
  };

  return (
    <div className="bg-white rounded-3xl border border-[#FBCFE8] shadow-sm overflow-hidden mb-6 transition-all">
      {/* Top Header Card */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center text-pink-200 backdrop-blur-xs border border-white/15 shrink-0">
            <Search className="w-6 h-6 text-pink-200" />
          </div>
          <div>
            <h3 className="font-serif font-black text-[14pt] tracking-tight text-white uppercase">
              DETALLE DE PARTIDAS
            </h3>
            <p className="text-[9pt] text-pink-100 font-medium mt-0.5">
              Filtra por Sociedad, Contralor o busca por número/nombre de asociado para consultar sus partidas, SALDO y exportar su base de datos.
            </p>
          </div>
        </div>

        {/* Action Buttons (visible only when search or filter has been performed) */}
        {hasActiveFilter && filteredRecords.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <button
              onClick={handleDownloadAsociadoExcel}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition-all cursor-pointer active:scale-98"
              title="Descargar toda la base de datos de estos resultados con todas las columnas originales que subiste"
            >
              <FileSpreadsheet className="w-4.5 h-4.5" />
              <span>
                {singleAssociateInfo 
                  ? `Descargar Excel Asociado (${singleAssociateInfo.id})` 
                  : `Descargar Excel (${filteredRecords.length} reg.)`}
              </span>
            </button>

            <button
              onClick={handleDownloadAsociadoPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-white text-[#8A185B] hover:bg-pink-50 shadow-sm transition-all cursor-pointer active:scale-98"
              title="Descargar estos resultados en formato PDF con formato ejecutivo Liverpool"
            >
              <FileText className="w-4.5 h-4.5 text-[#8A185B]" />
              <span>
                {singleAssociateInfo 
                  ? `Descargar PDF Asociado (${singleAssociateInfo.id})` 
                  : `Descargar PDF (${filteredRecords.length} reg.)`}
              </span>
            </button>

            <button
              onClick={handleCopyTable}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 text-white backdrop-blur-xs transition-all cursor-pointer border border-white/20"
              title="Copiar datos visibles al portapapeles"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              <span className="hidden sm:inline">{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Search Bar & Controls con Gradiente Liverpool #FFF5F8 a #FFF0F5 */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-[#FFF5F8] to-[#FFF0F5] border-b border-[#FBCFE8] space-y-4">
        
        {/* Row 1: Búsqueda de Asociado directa */}
        <form onSubmit={handleExecuteSearch} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          
          {/* Input: Búsqueda rápida por texto o No. de Asociado */}
          <div className="md:col-span-5 relative">
            <label className="block text-[11px] font-black uppercase text-slate-700 mb-1 tracking-wider">
              Búsqueda por No. de Asociado / Nombre
            </label>
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Escribe el No. de Asociado (ej. 108401 o 19764) o Nombre..."
                className="w-full bg-white border border-[#FBCFE8] rounded-xl pl-9 pr-8 py-2.5 text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-[#E10098] focus:ring-2 focus:ring-[#E10098]/15 transition-all shadow-2xs"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    if (activeSearchTerm) setActiveSearchTerm('');
                  }}
                  className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-600 cursor-pointer rounded-full"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Select: Selector directo de Asociado */}
          <div className="md:col-span-3">
            <label className="block text-[11px] font-black uppercase text-slate-700 mb-1 tracking-wider">
              O Selecciona de la Lista
            </label>
            <select
              value={selectedAsociado}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedAsociado(val);
                if (val) {
                  setSearchInput(val);
                  setActiveSearchTerm(val);
                }
              }}
              className="w-full bg-white border border-[#FBCFE8] rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-[#E10098] focus:ring-2 focus:ring-[#E10098]/15 transition-all shadow-2xs cursor-pointer"
            >
              <option value="">Seleccionar Asociado ({uniqueAsociadosList.length})...</option>
              {uniqueAsociadosList.map(a => (
                <option key={a.id} value={a.id}>
                  {a.label} ({a.count} reg.)
                </option>
              ))}
            </select>
          </div>

          {/* Submit Search Button */}
          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-[#8A185B] hover:bg-[#7D1A56] text-white border-b-2 border-[#E86C1D] transition-all shadow-sm cursor-pointer active:scale-98"
            >
              <Search className="w-4 h-4" />
              <span>Buscar</span>
            </button>
          </div>

          {/* Clear / Reset Button */}
          <div className="md:col-span-2 flex items-end">
            <button
              type="button"
              onClick={handleResetSearch}
              disabled={!hasActiveFilter && !searchInput}
              className={`w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-[11.5pt] font-bold transition-all shadow-2xs cursor-pointer ${
                hasActiveFilter || searchInput
                  ? 'bg-[#E10098] hover:bg-[#BE185D] text-white shadow-xs active:scale-98'
                  : 'bg-slate-200/60 text-slate-400 border border-slate-200 cursor-not-allowed'
              }`}
            >
              <RefreshCw className="w-4 h-4" />
              <span>Limpiar filtros</span>
            </button>
          </div>

        </form>

        {/* Row 2: Filtros Ejecutivos (AÑO, PERIODO, SOCIEDAD, ANTIGÜEDAD, CONTRALOR) con el formato exacto de image_99433017.png */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 pt-2.5 border-t border-[#FBCFE8]">
          
          {/* 1. AÑO */}
          <div>
            <MultiSelectDropdown
              options={availableAnios}
              selectedValues={selectedAnios}
              onChange={setSelectedAnios}
              placeholder="Todos los Años"
              cardStyle={true}
              cardTitle="AÑO"
              searchable={false}
              alignRight={false}
            />
          </div>

          {/* 2. PERIODO */}
          <div>
            <PeriodDropdown
              records={recordsForPeriodo}
              selectedPeriodos={selectedPeriodos}
              onChange={setSelectedPeriodos}
              title="PERIODO"
              cardStyle={true}
              alignRight={false}
            />
          </div>

          {/* 3. SOCIEDAD */}
          <div>
            <MultiSelectDropdown
              options={uniqueSociedadesOptions}
              selectedValues={selectedSociedades}
              onChange={setSelectedSociedades}
              placeholder="Todas las Sociedades"
              cardStyle={true}
              cardTitle="SOCIEDAD"
              searchable={true}
              alignRight={false}
            />
          </div>

          {/* 4. ANTIGÜEDAD */}
          <div>
            <MultiSelectDropdown
              options={antiguedadOptions}
              selectedValues={selectedAntiguedad}
              onChange={setSelectedAntiguedad}
              placeholder="Todas las Antigüedades"
              cardStyle={true}
              cardTitle="ANTIGÜEDAD"
              searchable={false}
              alignRight={true}
            />
          </div>

          {/* 5. CONTRALOR */}
          <div>
            <MultiSelectDropdown
              options={uniqueContraloresOptions}
              selectedValues={selectedContralores}
              onChange={setSelectedContralores}
              placeholder="Todos los Contralores"
              cardStyle={true}
              cardTitle="CONTRALOR"
              searchable={true}
              alignRight={true}
            />
          </div>

        </div>

      </div>

      {/* STATE 1: INITIAL STATE (NO SEARCH OR FILTER PERFORMED YET) */}
      {!hasActiveFilter ? (
        <div className="py-14 px-4 text-center bg-white flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-[#8A185B]/10 flex items-center justify-center text-[#8A185B] mb-4 border border-[#8A185B]/20 shadow-2xs">
            <Search className="w-8 h-8 text-[#8A185B]" />
          </div>
          <h4 className="text-lg sm:text-xl font-serif font-black text-slate-900 mb-2">
            Filtra por Sociedad, Contralor o Busca por Asociado
          </h4>
          <p className="text-xs sm:text-sm text-slate-500 max-w-lg mb-4 leading-relaxed">
            Selecciona una o más <strong>Sociedades</strong>, un <strong>Contralor</strong>, o escribe el número/nombre de un asociado en los controles superiores para consultar al instante sus partidas, SALDO y exportar a Excel.
          </p>
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer border border-slate-300 shadow-2xs"
          >
            <span>Ver todos los registros ({records.length.toLocaleString('es-MX')})</span>
          </button>
        </div>
      ) : (
        /* STATE 2: SEARCH OR FILTER HAS BEEN PERFORMED -> SHOW ASSOCIATE CARD, DOWNLOAD BUTTON & TABLE */
        <div>
          {/* Single Associate Summary Banner (when 1 associate is found or focused) */}
          {singleAssociateInfo && (
            <div className="m-4 sm:m-5 p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-md border border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase bg-[#8A185B] text-white">
                    Ficha del Asociado
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-300 bg-white/10 px-2 py-0.5 rounded-md">
                    No. {singleAssociateInfo.id}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                    singleAssociateInfo.condicion.includes('Deudor') && singleAssociateInfo.condicion.includes('Acreedor')
                      ? 'bg-purple-900/80 text-purple-200 border border-purple-500/30'
                      : singleAssociateInfo.condicion === 'Deudor'
                      ? 'bg-sky-900/80 text-sky-200 border border-sky-500/30'
                      : 'bg-amber-900/80 text-amber-200 border border-amber-500/30'
                  }`}>
                    {singleAssociateInfo.condicion}
                  </span>
                </div>

                <h4 className="text-xl sm:text-2xl font-serif font-black text-white">
                  {singleAssociateInfo.nombre}
                </h4>

                <div className="flex items-center gap-4 flex-wrap text-xs text-slate-300">
                  <div>
                    <span className="text-slate-400">Sociedades:</span>{' '}
                    <strong className="text-white">{singleAssociateInfo.sociedades.length}</strong> ({singleAssociateInfo.sociedades.join(', ')})
                  </div>
                  <div>
                    <span className="text-slate-400">Contralores:</span>{' '}
                    <strong className="text-white">{singleAssociateInfo.contralores.join(', ') || 'Sin Asignar'}</strong>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 sm:gap-6 self-start lg:self-center bg-white/5 p-3 sm:p-4 rounded-xl border border-white/10 shrink-0">
                <div>
                  <div className="text-[9pt] font-medium uppercase tracking-wider text-slate-400">
                    Total Partidas
                  </div>
                  <div className="text-[20pt] font-black font-mono text-white">
                    {singleAssociateInfo.totalPartidas.toLocaleString('es-MX')}
                  </div>
                </div>

                <div className="h-8 w-px bg-white/20" />

                <div>
                  <div className="text-[9pt] font-medium uppercase tracking-wider text-slate-400">
                    SALDO Total
                  </div>
                  <div className="text-[20pt] font-black font-mono">
                    <FormattedAmount 
                      value={singleAssociateInfo.totalImporte} 
                      inThousands={amountUnit === 'k'}
                      showSymbol={false}
                      decimals={0}
                      positiveColor="text-white font-black"
                      negativeColor="text-red-400 font-black"
                      className="text-[20pt]"
                    />
                  </div>
                </div>

                <button
                  onClick={handleDownloadAsociadoExcel}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition-all cursor-pointer ml-2"
                  title="Descargar todas las columnas de la base de datos subida de este asociado"
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar Excel Completo</span>
                </button>
              </div>
            </div>
          )}

          {/* Active Search & Filter Badges Bar */}
          <div className="px-4 sm:px-5 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-3 text-xs flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-600 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-[#8A185B]" />
                <span>Resultados ({filteredRecords.length} registro{filteredRecords.length !== 1 ? 's' : ''}):</span>
              </span>

              {selectedContralores.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#8A185B]/10 text-[#8A185B] border border-[#8A185B]/20 font-bold text-xs">
                  <span>Contralor: {selectedContralores.length === 1 ? selectedContralores[0] : `${selectedContralores.length} seleccionados`}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedContralores([])}
                    className="hover:text-red-700 cursor-pointer ml-0.5"
                    title="Quitar filtro de Contralor"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {selectedSociedades.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#8A185B]/10 text-[#8A185B] border border-[#8A185B]/20 font-bold text-xs">
                  <span>Sociedad: {selectedSociedades.length === 1 ? selectedSociedades[0] : `${selectedSociedades.length} seleccionadas`}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedSociedades([])}
                    className="hover:text-red-700 cursor-pointer ml-0.5"
                    title="Quitar filtro de Sociedad"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {selectedAsociado && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-200 text-slate-800 border border-slate-300 font-mono font-bold text-xs">
                  <span>Asociado: {selectedAsociado}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAsociado('');
                      if (activeSearchTerm === selectedAsociado) setActiveSearchTerm('');
                    }}
                    className="hover:text-red-700 cursor-pointer ml-0.5"
                    title="Quitar filtro de Asociado"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {activeSearchTerm && activeSearchTerm !== selectedAsociado && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-slate-800 border border-slate-300 font-mono font-bold text-xs">
                  <span>Búsqueda: "{activeSearchTerm}"</span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSearchTerm('');
                      setSearchInput('');
                    }}
                    className="hover:text-red-700 cursor-pointer ml-0.5"
                    title="Quitar búsqueda de texto"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {showAll && selectedContralores.length === 0 && selectedSociedades.length === 0 && !selectedAsociado && !activeSearchTerm && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-200 text-slate-800 border border-slate-300 font-bold text-xs">
                  <span>Todos los registros</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {/* Botón Selector de Unidades: Miles (k) vs Pesos Exactos */}
              <div className="inline-flex items-center bg-white rounded-full p-1 border border-pink-200 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setAmountUnit('k')}
                  className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    amountUnit === 'k'
                      ? 'bg-[#8A185B] text-white shadow-xs'
                      : 'text-[#034C75] hover:text-slate-900 font-semibold'
                  }`}
                  title="Mostrar importes en miles de pesos (k)"
                >
                  Miles (k)
                </button>
                <button
                  type="button"
                  onClick={() => setAmountUnit('exact')}
                  className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    amountUnit === 'exact'
                      ? 'bg-[#8A185B] text-white shadow-xs'
                      : 'text-[#034C75] hover:text-slate-900 font-semibold'
                  }`}
                  title="Mostrar importes en pesos exactos"
                >
                  Pesos Exactos
                </button>
              </div>

              <button
                onClick={handleResetSearch}
                className="text-[11.5pt] text-[#8A185B] hover:text-[#7D1A56] font-bold cursor-pointer underline flex items-center gap-1.5"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Limpiar filtros</span>
              </button>
            </div>
          </div>

          {/* Table Container with Frozen Headers & First Columns */}
          <div className="overflow-auto max-h-[640px] relative border-b border-slate-200">
            <table className="w-full text-left border-separate border-spacing-0">
              
              {/* Frozen Sticky Thead */}
              <thead className="sticky top-0 z-30 shadow-xs">
                <tr className="bg-slate-50 text-[10pt] font-black text-slate-800 uppercase tracking-wider">
                  
                  {/* # Index (Frozen sticky left-0) */}
                  <th className="sticky top-0 left-0 z-40 bg-slate-100 py-3.5 px-3 w-12 min-w-[48px] max-w-[48px] text-center border-b border-slate-300">
                    #
                  </th>

                  {/* Sociedad (Frozen sticky left-[48px]) */}
                  <th 
                    onClick={() => handleSort('soc')}
                    className="sticky top-0 left-[48px] z-40 bg-slate-100 py-3.5 px-4 cursor-pointer hover:bg-slate-200 transition-colors select-none group min-w-[240px] max-w-[320px] border-b border-slate-300 border-r border-slate-300 shadow-[3px_0_5px_-2px_rgba(0,0,0,0.06)]"
                  >
                    <div className="flex items-center gap-1.5">
                      <Building className="w-4 h-4 text-[#8A185B]" />
                      <span>Sociedad</span>
                      <span className="text-slate-400 group-hover:text-slate-900">
                        {sortField === 'soc' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </span>
                    </div>
                  </th>

                  {/* TIPO: Deudor o Acreedor */}
                  <th 
                    onClick={() => handleSort('tipo')}
                    className="sticky top-0 z-20 bg-slate-50 py-3.5 px-3 cursor-pointer hover:bg-slate-100 transition-colors select-none group text-center min-w-[140px] border-b border-slate-300"
                  >
                    <div className="flex items-center justify-center gap-1.5">
                      <Scale className="w-4 h-4 text-[#8A185B]" />
                      <span>Deudor / Acreedor</span>
                      <span className="text-slate-400 group-hover:text-slate-900">
                        {sortField === 'tipo' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </span>
                    </div>
                  </th>

                  {/* Contralor */}
                  <th 
                    onClick={() => handleSort('contralor')}
                    className="sticky top-0 z-20 bg-slate-50 py-3.5 px-4 cursor-pointer hover:bg-slate-100 transition-colors select-none group min-w-[200px] border-b border-slate-300"
                  >
                    <div className="flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-[#8A185B]" />
                      <span>Contralor</span>
                      <span className="text-slate-400 group-hover:text-slate-900">
                        {sortField === 'contralor' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </span>
                    </div>
                  </th>

                  {/* Número de Asociado */}
                  <th 
                    onClick={() => handleSort('noAsoc')}
                    className="sticky top-0 z-20 bg-slate-50 py-3.5 px-4 cursor-pointer hover:bg-slate-100 transition-colors select-none group min-w-[140px] border-b border-slate-300"
                  >
                    <div className="flex items-center gap-1.5">
                      <User className="w-4 h-4 text-[#8A185B]" />
                      <span>N° Asociado</span>
                      <span className="text-slate-400 group-hover:text-slate-900">
                        {sortField === 'noAsoc' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </span>
                    </div>
                  </th>

                  {/* Nombre de Asociado */}
                  <th 
                    onClick={() => handleSort('nombreAsociado')}
                    className="sticky top-0 z-20 bg-slate-50 py-3.5 px-4 cursor-pointer hover:bg-slate-100 transition-colors select-none group min-w-[220px] border-b border-slate-300"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Nombre Asociado</span>
                      <span className="text-slate-400 group-hover:text-slate-900">
                        {sortField === 'nombreAsociado' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </span>
                    </div>
                  </th>

                  {/* SALDO (Tomado directamente de la columna SALDO) */}
                  <th 
                    onClick={() => handleSort('importe')}
                    className="sticky top-0 z-20 bg-slate-50 py-3.5 px-4 cursor-pointer hover:bg-slate-100 transition-colors select-none group text-right min-w-[150px] border-b border-slate-300"
                    title="Tomado directamente de la columna SALDO del archivo cargado"
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      <span>SALDO</span>
                      <span className="text-slate-400 group-hover:text-slate-900">
                        {sortField === 'importe' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </span>
                    </div>
                  </th>

                  {/* Partidas */}
                  <th 
                    onClick={() => handleSort('partidas')}
                    className="sticky top-0 z-20 bg-slate-50 py-3.5 px-3 cursor-pointer hover:bg-slate-100 transition-colors select-none group text-right min-w-[100px] border-b border-slate-300"
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      <span>Partidas</span>
                      <span className="text-slate-400 group-hover:text-slate-900">
                        {sortField === 'partidas' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </span>
                    </div>
                  </th>

                </tr>
              </thead>

              {/* Tbody */}
              <tbody className="divide-y divide-slate-200 text-xs sm:text-sm text-slate-700 font-medium">
                {sortedRecords.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Search className="w-8 h-8 text-slate-400" />
                        <p className="font-bold text-slate-700">No se encontraron registros para la búsqueda realizada.</p>
                        <button
                          onClick={handleResetSearch}
                          className="text-xs text-[#8A185B] font-black underline hover:text-[#7D1A56] cursor-pointer"
                        >
                          Limpiar búsqueda y volver al buscador
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  sortedRecords.map((r, idx) => {
                    const socFormatted = formatSociedadWithNombre(r.soc, r.nombreSociedad);
                    const imp = getRecordSaldo(r);
                    const part = getRecordPartidas(r);
                    const isDeudor = r.tipo === 'Deudor';

                    return (
                      <tr
                        key={`${r.id}-${idx}`}
                        className={`group hover:bg-slate-50 transition-colors ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-[#FAFAFB]'
                        }`}
                      >
                        {/* Index (Frozen) */}
                        <td className={`sticky left-0 z-10 py-3 px-3 text-center text-slate-400 text-[11.5pt] font-mono font-bold w-12 min-w-[48px] max-w-[48px] border-b border-slate-200 ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-[#FAFAFB]'
                        } group-hover:bg-slate-50 transition-colors`}>
                          {idx + 1}
                        </td>

                        {/* Sociedad (Frozen) */}
                        <td className={`sticky left-[48px] z-10 py-3 px-4 font-bold text-slate-900 text-[11.5pt] min-w-[240px] max-w-[320px] border-b border-slate-200 border-r border-slate-300 shadow-[3px_0_5px_-2px_rgba(0,0,0,0.06)] ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-[#FAFAFB]'
                        } group-hover:bg-slate-50 transition-colors`}>
                          <div className="flex items-center gap-2">
                            <Building className="w-4 h-4 text-slate-500 shrink-0" />
                            <span className="truncate max-w-[260px]" title={socFormatted}>
                              {socFormatted}
                            </span>
                          </div>
                        </td>

                        {/* TIPO: Deudor o Acreedor */}
                        <td className="py-3 px-3 text-center border-b border-slate-200">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5pt] font-black uppercase tracking-wide border ${
                            isDeudor
                              ? 'bg-sky-50 text-sky-800 border-sky-200'
                              : 'bg-amber-50 text-amber-900 border-amber-200'
                          }`}>
                            {isDeudor ? (
                              <ArrowUpRight className="w-3 h-3 text-sky-600" />
                            ) : (
                              <ArrowDownLeft className="w-3 h-3 text-amber-600" />
                            )}
                            <span>{r.tipo}</span>
                          </span>
                        </td>

                        {/* Contralor */}
                        <td className="py-3 px-4 text-slate-800 font-semibold text-[11.5pt] border-b border-slate-200">
                          <div className="flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[200px]" title={r.contralor || r.responsable || 'Sin Contralor'}>
                              {r.contralor || r.responsable || 'Sin Contralor'}
                            </span>
                          </div>
                        </td>

                        {/* N° Asociado */}
                        <td className="py-3 px-4 font-mono font-bold text-slate-900 text-[11.5pt] border-b border-slate-200">
                          {r.noAsoc || '-'}
                        </td>

                        {/* Nombre del Asociado */}
                        <td className="py-3 px-4 text-slate-800 font-medium text-[11.5pt] border-b border-slate-200">
                          <span className="truncate block max-w-[220px]" title={r.nombreAsociado || `Asociado ${r.noAsoc}`}>
                            {r.nombreAsociado || <span className="text-slate-400 italic font-normal">Sin nombre registrado</span>}
                          </span>
                        </td>

                        {/* SALDO (Tomado directamente de la columna SALDO) */}
                        <td className="py-3 px-4 text-right font-mono font-bold text-[11.5pt] border-b border-slate-200">
                          <FormattedAmount 
                            value={imp} 
                            inThousands={amountUnit === 'k'}
                            showSymbol={false}
                            decimals={0}
                            positiveColor="text-slate-900 font-bold"
                            negativeColor="text-red-600 font-black"
                            className="text-[11.5pt]"
                          />
                        </td>

                        {/* Partidas */}
                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-800 text-[11.5pt] border-b border-slate-200">
                          {part.toLocaleString('es-MX')}
                        </td>

                      </tr>
                    );
                  })
                )}
              </tbody>

              {/* Totals Footer (Sticky bottom) */}
              {sortedRecords.length > 0 && (
                <tfoot className="sticky bottom-0 z-30 shadow-md">
                  <tr className="bg-slate-100 font-black text-slate-900 text-[11.5pt] uppercase tracking-wider border-t-2 border-slate-300">
                    
                    {/* Index Total (Frozen sticky) */}
                    <td className="sticky bottom-0 left-0 z-40 bg-slate-200 py-3 px-3 text-center border-t-2 border-slate-300 text-[11.5pt] font-mono font-black">
                      Σ
                    </td>

                    {/* Sociedad Total (Frozen sticky) */}
                    <td className="sticky bottom-0 left-[48px] z-40 bg-slate-200 py-3 px-4 border-t-2 border-slate-300 border-r border-slate-300 shadow-[3px_0_5px_-2px_rgba(0,0,0,0.06)] font-serif font-black text-[11.5pt] text-[#8A185B]">
                      TOTAL ({totals.totalRegistros} reg. • {totals.totalSociedades} soc.)
                    </td>

                    {/* Deudor / Acreedor counts */}
                    <td className="py-3 px-3 text-center border-t-2 border-slate-300 text-[11.5pt] font-mono font-black">
                      <span className="text-sky-800">{totals.deudoresCount} D</span> / <span className="text-amber-900">{totals.acreedoresCount} A</span>
                    </td>

                    {/* Contralor Total */}
                    <td className="py-3 px-4 border-t-2 border-slate-300 text-slate-600 text-[11.5pt] font-semibold">
                      Consolidado
                    </td>

                    {/* N° Asociado */}
                    <td className="py-3 px-4 border-t-2 border-slate-300 font-mono font-black text-slate-700 text-[11.5pt]">
                      {totals.totalAsociadosUnicos} Único{totals.totalAsociadosUnicos !== 1 ? 's' : ''}
                    </td>

                    {/* Nombre Asociado */}
                    <td className="py-3 px-4 border-t-2 border-slate-300 text-slate-600 text-[11.5pt] font-medium">
                      {totals.totalSociedades} Sociedades
                    </td>

                    {/* SALDO Total Neto */}
                    <td className="py-3 px-4 text-right font-mono font-black text-[11.5pt] border-t-2 border-slate-300">
                      <FormattedAmount 
                        value={totals.saldoNeto} 
                        inThousands={amountUnit === 'k'}
                        showSymbol={false}
                        decimals={0}
                        positiveColor="text-slate-900 font-black text-[11.5pt]"
                        negativeColor="text-red-600 font-black text-[11.5pt]"
                      />
                    </td>

                    {/* Total Partidas */}
                    <td className="py-3 px-3 text-right font-mono font-black text-[11.5pt] border-t-2 border-slate-300 text-slate-900">
                      {totals.totalPartidas.toLocaleString('es-MX')}
                    </td>

                  </tr>
                </tfoot>
              )}

            </table>
          </div>

          {/* Table Results Footer Helper */}
          <div className="p-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
            <div className="flex items-center gap-2">
              <span>Mostrando <strong className="text-slate-800">{sortedRecords.length}</strong> registro{sortedRecords.length !== 1 ? 's' : ''} para este asociado</span>
              <span>•</span>
              <span>Importes tomados directamente de la columna <strong>SALDO</strong> de tu archivo</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 text-sky-700 font-semibold">
                <span className="w-2 h-2 rounded-full bg-sky-500 inline-block" /> Deudor: {totals.deudoresCount}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" /> Acreedor: {totals.acreedoresCount}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
