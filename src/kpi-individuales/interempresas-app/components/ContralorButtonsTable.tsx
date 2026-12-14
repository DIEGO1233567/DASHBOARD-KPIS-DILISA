import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  Download, 
  Copy, 
  Check, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  Building2, 
  ChevronDown, 
  ChevronRight, 
  RotateCcw,
  Pin,
  Bell,
  Maximize2,
  Info,
  FileText
} from 'lucide-react';
import { IntercoRecord, PivotRowData, ContralorRowData } from '../types';
import { 
  computeContralorSummary, 
  computePivotMatrix, 
  formatCurrencyMatrix, 
  formatCurrencyMatrixExact,
  formatNumber, 
  formatKpi, 
  getKpiBadgeStyle,
  getKpiCellColor,
  getKpiGlobalHorizontalCellColor,
  exportContralorSimpleToExcel
} from '../utils/excelParser';
import { exportContralorToPdf } from '../utils/pdfGenerator';
import { MultiSelectFilter } from './MultiSelectFilter';

interface ContralorButtonsTableProps {
  records: IntercoRecord[];
  selectedContralores?: string[];
  onSelectedContraloresChange?: (contralores: string[]) => void;
  availableContraloresList?: string[];
  showExactCurrency?: boolean;
  onShowExactCurrencyChange?: (val: boolean) => void;
}

type SortField =
  | 'sociedadesCount'
  | 'contralor'
  | 'partidasTotal'
  | 'importeDeudor'
  | 'importeAcreedor'
  | 'importeTotal'
  | 'kpiPromTotal';

export const ContralorButtonsTable: React.FC<ContralorButtonsTableProps> = ({ 
  records,
  selectedContralores: propsSelectedContralores,
  onSelectedContraloresChange,
  availableContraloresList,
  showExactCurrency: propsShowExactCurrency,
  onShowExactCurrencyChange
}) => {
  // Available unique values for filters
  const availableYears = useMemo(() => {
    const set = new Set<number>();
    records.forEach(r => {
      if (r.ejercicio) set.add(r.ejercicio);
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [records]);

  const availableSociedades = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      const s = r.socNombre || r.sociedad;
      if (s) set.add(s);
    });
    return Array.from(set).sort();
  }, [records]);

  const ALL_QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'] as const;

  // Total counts across all records for all 4 quarters
  const totalQuarterCounts = useMemo(() => {
    const counts: Record<string, number> = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    records.forEach(r => {
      const q = r.trimestre || (r.periodo ? (r.periodo <= 3 ? 'Q1' : r.periodo <= 6 ? 'Q2' : r.periodo <= 9 ? 'Q3' : 'Q4') : undefined);
      if (q && counts[q] !== undefined) counts[q]++;
    });
    return counts;
  }, [records]);

  // Available quarters present in the database
  const availableQuarters = useMemo(() => {
    const present = ALL_QUARTERS.filter(q => (totalQuarterCounts[q] || 0) > 0);
    return present.length > 0 ? present : ['Q2'];
  }, [totalQuarterCounts]);

  // Available antiguedades present in the database
  const availableAntiguedades = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      if (r.antiguedad) set.add(r.antiguedad);
    });
    const standard = ['Menor a 30 días', '31 a 60 días', 'Mayor a 60 días'];
    const present = standard.filter(a => set.has(a));
    return present.length > 0 ? present : (set.size > 0 ? Array.from(set) : standard);
  }, [records]);

  // Available contralores homologated with MATRIZ DE EVALUACIÓN POR CONTRALOR
  const availableContralores = useMemo(() => {
    if (availableContraloresList && availableContraloresList.length > 0) {
      return availableContraloresList;
    }
    const summary = computeContralorSummary(records);
    return summary.map(c => c.contralor);
  }, [records, availableContraloresList]);

  // Controlled or uncontrolled support for Contralor multi-selection
  const isContralorControlled = propsSelectedContralores !== undefined;
  const [internalSelectedContralores, setInternalSelectedContralores] = useState<string[]>(() => availableContralores);

  const selectedContralores = isContralorControlled ? propsSelectedContralores : internalSelectedContralores;

  const handleContraloresChange = (newContralores: string[]) => {
    if (onSelectedContraloresChange) {
      onSelectedContraloresChange(newContralores);
    }
    if (!isContralorControlled) {
      setInternalSelectedContralores(newContralores);
    }
  };

  // Multi-selection states (all selected by default according to the database)
  const [selectedYears, setSelectedYears] = useState<string[]>(() => availableYears.map(String));
  const [selectedQuarters, setSelectedQuarters] = useState<string[]>(() => availableQuarters);
  const [selectedClases, setSelectedClases] = useState<string[]>(['Deudor', 'Acreedor']);
  const [selectedSociedades, setSelectedSociedades] = useState<string[]>(() => availableSociedades);
  const [selectedAntiguedades, setSelectedAntiguedades] = useState<string[]>(() => availableAntiguedades);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const isCurrencyControlled = propsShowExactCurrency !== undefined;
  const [internalShowExactCurrency, setInternalShowExactCurrency] = useState<boolean>(false);
  const showExactCurrency = isCurrencyControlled ? propsShowExactCurrency : internalShowExactCurrency;

  const handleToggleCurrency = (val: boolean) => {
    if (onShowExactCurrencyChange) onShowExactCurrencyChange(val);
    if (!isCurrencyControlled) setInternalShowExactCurrency(val);
  };

  const [sortField, setSortField] = useState<SortField>('sociedadesCount');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [expandedContralor, setExpandedContralor] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Sync default selections when records change (e.g. file upload or sample load)
  useEffect(() => {
    setSelectedYears(availableYears.map(String));
    setSelectedSociedades(availableSociedades);
    if (!isContralorControlled) {
      setInternalSelectedContralores(availableContralores);
    }
    setSelectedQuarters(availableQuarters);
    setSelectedClases(['Deudor', 'Acreedor']);
    setSelectedAntiguedades(availableAntiguedades);
    setSearchTerm('');
  }, [records, availableYears, availableSociedades, availableContralores, availableQuarters, availableAntiguedades, isContralorControlled]);

  // Active filter checks based on what's available in the database
  const isYearFiltered = selectedYears.length !== availableYears.length;
  const isQuarterFiltered = selectedQuarters.length !== availableQuarters.length;
  const isClaseFiltered = selectedClases.length !== 2;
  const isSociedadFiltered = selectedSociedades.length !== availableSociedades.length;
  const isAntiguedadFiltered = selectedAntiguedades.length !== availableAntiguedades.length;
  const isContralorFiltered = selectedContralores.length !== availableContralores.length;

  const selectedYearSet = useMemo(() => new Set(selectedYears), [selectedYears]);
  const selectedQuarterSet = useMemo(() => new Set(selectedQuarters), [selectedQuarters]);
  const selectedClaseSet = useMemo(() => new Set(selectedClases), [selectedClases]);
  const selectedSociedadSet = useMemo(() => new Set(selectedSociedades), [selectedSociedades]);
  const selectedAntiguedadSet = useMemo(() => new Set(selectedAntiguedades), [selectedAntiguedades]);
  const selectedContralorSet = useMemo(() => new Set(selectedContralores), [selectedContralores]);

  // Helper to test if a record satisfies all active filters except one dimension
  const matchesFiltersExcept = (
    r: IntercoRecord,
    ignore: 'year' | 'quarter' | 'clase' | 'sociedad' | 'antiguedad' | 'contralor' | 'none'
  ): boolean => {
    if (ignore !== 'year' && isYearFiltered) {
      if (!selectedYearSet.has(String(r.ejercicio || 2026))) return false;
    }
    if (ignore !== 'quarter' && isQuarterFiltered) {
      const q = r.trimestre || (r.periodo ? (r.periodo <= 3 ? 'Q1' : r.periodo <= 6 ? 'Q2' : r.periodo <= 9 ? 'Q3' : 'Q4') : 'Q2');
      if (!selectedQuarterSet.has(q)) return false;
    }
    if (ignore !== 'clase' && isClaseFiltered) {
      const signedVal = r.importeSigned !== undefined ? r.importeSigned : r.importeML;
      const c = r.tipo ? r.tipo : (signedVal < 0 ? 'Acreedor' : 'Deudor');
      if (!selectedClaseSet.has(c)) return false;
    }
    if (ignore !== 'sociedad' && isSociedadFiltered) {
      const s = r.socNombre || r.sociedad;
      if (!selectedSociedadSet.has(s)) return false;
    }
    if (ignore !== 'antiguedad' && isAntiguedadFiltered) {
      if (!r.antiguedad || !selectedAntiguedadSet.has(r.antiguedad)) return false;
    }
    if (ignore !== 'contralor' && isContralorFiltered) {
      const c = r.contralor || 'Sin Contralor Asignado';
      if (!selectedContralorSet.has(c)) return false;
    }
    return true;
  };

  // Cross-filtered counts and available options for each dimension
  const yearCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'year')) {
        const y = String(r.ejercicio || 2026);
        counts[y] = (counts[y] || 0) + 1;
      }
    });
    return counts;
  }, [records, isQuarterFiltered, isClaseFiltered, isSociedadFiltered, isAntiguedadFiltered, isContralorFiltered, selectedQuarterSet, selectedClaseSet, selectedSociedadSet, selectedAntiguedadSet, selectedContralorSet]);

  const quarterCounts = useMemo(() => {
    const counts: Record<string, number> = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'quarter')) {
        const q = r.trimestre || (r.periodo ? (r.periodo <= 3 ? 'Q1' : r.periodo <= 6 ? 'Q2' : r.periodo <= 9 ? 'Q3' : 'Q4') : undefined);
        if (q && counts[q] !== undefined) counts[q]++;
      }
    });
    return counts;
  }, [records, isYearFiltered, isClaseFiltered, isSociedadFiltered, isAntiguedadFiltered, isContralorFiltered, selectedYearSet, selectedClaseSet, selectedSociedadSet, selectedAntiguedadSet, selectedContralorSet]);

  const claseCounts = useMemo(() => {
    const counts: Record<string, number> = { Deudor: 0, Acreedor: 0 };
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'clase')) {
        const signedVal = r.importeSigned !== undefined ? r.importeSigned : r.importeML;
        const c = r.tipo ? r.tipo : (signedVal < 0 ? 'Acreedor' : 'Deudor');
        counts[c] = (counts[c] || 0) + 1;
      }
    });
    return counts;
  }, [records, isYearFiltered, isQuarterFiltered, isSociedadFiltered, isAntiguedadFiltered, isContralorFiltered, selectedYearSet, selectedQuarterSet, selectedSociedadSet, selectedAntiguedadSet, selectedContralorSet]);

  const sociedadCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'sociedad')) {
        const s = r.socNombre || r.sociedad;
        if (s) counts[s] = (counts[s] || 0) + 1;
      }
    });
    return counts;
  }, [records, isYearFiltered, isQuarterFiltered, isClaseFiltered, isAntiguedadFiltered, isContralorFiltered, selectedYearSet, selectedQuarterSet, selectedClaseSet, selectedAntiguedadSet, selectedContralorSet]);

  const antiguedadCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    availableAntiguedades.forEach(a => { counts[a] = 0; });
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'antiguedad')) {
        if (r.antiguedad && counts[r.antiguedad] !== undefined) {
          counts[r.antiguedad]++;
        }
      }
    });
    return counts;
  }, [records, availableAntiguedades, isYearFiltered, isQuarterFiltered, isClaseFiltered, isSociedadFiltered, isContralorFiltered, selectedYearSet, selectedQuarterSet, selectedClaseSet, selectedSociedadSet, selectedContralorSet]);

  const contralorCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'contralor')) {
        const c = r.contralor || 'Sin Contralor Asignado';
        counts[c] = (counts[c] || 0) + 1;
      }
    });
    return counts;
  }, [records, isYearFiltered, isQuarterFiltered, isClaseFiltered, isSociedadFiltered, isAntiguedadFiltered, selectedYearSet, selectedQuarterSet, selectedClaseSet, selectedSociedadSet, selectedAntiguedadSet]);

  // Dynamically filter options according to the database
  const currentAvailableYears = useMemo(() => {
    if (!isQuarterFiltered && !isSociedadFiltered && !isAntiguedadFiltered && !isContralorFiltered && !isClaseFiltered) {
      return availableYears;
    }
    const matching = availableYears.filter(y => (yearCounts[String(y)] || 0) > 0);
    return matching.length > 0 ? matching : availableYears;
  }, [availableYears, yearCounts, isQuarterFiltered, isSociedadFiltered, isAntiguedadFiltered, isContralorFiltered, isClaseFiltered]);

  const currentAvailableQuarters = useMemo(() => {
    if (!isSociedadFiltered && !isYearFiltered && !isAntiguedadFiltered && !isContralorFiltered && !isClaseFiltered) {
      return availableQuarters;
    }
    const matching = availableQuarters.filter(q => (quarterCounts[q] || 0) > 0);
    return matching.length > 0 ? matching : availableQuarters;
  }, [availableQuarters, quarterCounts, isSociedadFiltered, isYearFiltered, isAntiguedadFiltered, isContralorFiltered, isClaseFiltered]);

  const currentAvailableSociedades = useMemo(() => {
    if (!isContralorFiltered && !isYearFiltered && !isQuarterFiltered && !isAntiguedadFiltered && !isClaseFiltered) {
      return availableSociedades;
    }
    const matching = availableSociedades.filter(s => (sociedadCounts[s] || 0) > 0);
    return matching.length > 0 ? matching : availableSociedades;
  }, [availableSociedades, sociedadCounts, isContralorFiltered, isYearFiltered, isQuarterFiltered, isAntiguedadFiltered, isClaseFiltered]);

  const currentAvailableAntiguedades = useMemo(() => {
    if (!isYearFiltered && !isQuarterFiltered && !isSociedadFiltered && !isContralorFiltered && !isClaseFiltered) {
      return availableAntiguedades;
    }
    const matching = availableAntiguedades.filter(a => (antiguedadCounts[a] || 0) > 0);
    return matching.length > 0 ? matching : availableAntiguedades;
  }, [availableAntiguedades, antiguedadCounts, isYearFiltered, isQuarterFiltered, isSociedadFiltered, isContralorFiltered, isClaseFiltered]);

  const currentAvailableContralores = useMemo(() => {
    if (!isSociedadFiltered && !isYearFiltered && !isQuarterFiltered && !isAntiguedadFiltered && !isClaseFiltered) {
      return availableContralores;
    }
    const matching = availableContralores.filter(c => (contralorCounts[c] || 0) > 0);
    return matching.length > 0 ? matching : availableContralores;
  }, [availableContralores, contralorCounts, isSociedadFiltered, isYearFiltered, isQuarterFiltered, isAntiguedadFiltered, isClaseFiltered]);

  const yearOptions = useMemo(() => {
    return currentAvailableYears.map(y => ({
      id: String(y),
      label: `Ejercicio ${y}`,
      count: yearCounts[String(y)] || 0
    }));
  }, [currentAvailableYears, yearCounts]);

  const quarterLabels: Record<string, string> = {
    Q1: 'Primer Periodo (Q1)',
    Q2: 'Segundo Periodo (Q2)',
    Q3: 'Tercer Periodo (Q3)',
    Q4: 'Cuarto Periodo (Q4)',
  };

  const quarterOptions = useMemo(() => {
    return ALL_QUARTERS.map(q => {
      const hasInfo = (totalQuarterCounts[q] || 0) > 0;
      return {
        id: q,
        label: quarterLabels[q] || q,
        count: quarterCounts[q] || 0,
        disabled: !hasInfo,
      };
    });
  }, [totalQuarterCounts, quarterCounts]);

  const claseOptions = useMemo(() => [
    { id: 'Deudor', label: 'Deudor (Col. F)', count: claseCounts.Deudor || 0 },
    { id: 'Acreedor', label: 'Acreedor (Col. F)', count: claseCounts.Acreedor || 0 },
  ], [claseCounts]);

  const sociedadOptions = useMemo(() => {
    return currentAvailableSociedades.map(s => ({
      id: s,
      label: s,
      count: sociedadCounts[s] || 0
    }));
  }, [currentAvailableSociedades, sociedadCounts]);

  const antiguedadOptions = useMemo(() => {
    return currentAvailableAntiguedades.map(a => ({
      id: a,
      label: a,
      count: antiguedadCounts[a] || 0
    }));
  }, [currentAvailableAntiguedades, antiguedadCounts]);

  const contralorOptions = useMemo(() => {
    return currentAvailableContralores.map(c => ({
      id: c,
      label: c,
      count: contralorCounts[c] || 0
    }));
  }, [currentAvailableContralores, contralorCounts]);

  // Filter raw records based on active multi-select controls
  const filteredRecords = useMemo(() => {
    return records.filter(r => matchesFiltersExcept(r, 'none'));
  }, [records, isYearFiltered, isQuarterFiltered, isClaseFiltered, isSociedadFiltered, isAntiguedadFiltered, isContralorFiltered, selectedYearSet, selectedQuarterSet, selectedClaseSet, selectedSociedadSet, selectedAntiguedadSet, selectedContralorSet]);

  // Compute Contralor Summary for the button-filtered dataset
  const contralorData = useMemo(() => {
    return computeContralorSummary(filteredRecords);
  }, [filteredRecords]);

  // Map of individual society KPI for transparent inspection in expanded row
  const societyPivotMap = useMemo(() => {
    const pivot = computePivotMatrix(filteredRecords);
    const map = new Map<string, number>();
    pivot.forEach(p => {
      map.set(p.sociedad, p.kpiPromTotal);
    });
    return map;
  }, [filteredRecords]);

  // Filter by Contralor search term
  const displayedContralores = useMemo(() => {
    if (!searchTerm.trim()) return contralorData;
    const q = searchTerm.toLowerCase();
    return contralorData.filter(c => 
      c.contralor.toLowerCase().includes(q) || 
      c.sociedadesList.some(s => s.toLowerCase().includes(q))
    );
  }, [contralorData, searchTerm]);

  // Sort displayed contralores
  const sortedData = useMemo(() => {
    return [...displayedContralores].sort((a, b) => {
      const valA: any = a[sortField];
      const valB: any = b[sortField];
      if (typeof valA === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortAsc ? (valA - valB) : (valB - valA);
    });
  }, [displayedContralores, sortField, sortAsc]);

  const toggleYear = (yStr: string) => {
    if (selectedYears.includes(yStr)) {
      if (selectedYears.length === 1) {
        setSelectedYears(availableYears.map(String));
      } else {
        setSelectedYears(selectedYears.filter(y => y !== yStr));
      }
    } else {
      setSelectedYears([...selectedYears, yStr]);
    }
  };

  const toggleQuarter = (qId: string) => {
    if (selectedQuarters.includes(qId)) {
      if (selectedQuarters.length === 1) {
        setSelectedQuarters(['Q1', 'Q2', 'Q3', 'Q4']);
      } else {
        setSelectedQuarters(selectedQuarters.filter(q => q !== qId));
      }
    } else {
      setSelectedQuarters([...selectedQuarters, qId]);
    }
  };

  const toggleClase = (claseId: string) => {
    if (selectedClases.includes(claseId)) {
      if (selectedClases.length === 1) {
        setSelectedClases(['Deudor', 'Acreedor']);
      } else {
        setSelectedClases(selectedClases.filter(c => c !== claseId));
      }
    } else {
      setSelectedClases([...selectedClases, claseId]);
    }
  };

  const toggleAntiguedad = (antId: string) => {
    if (selectedAntiguedades.includes(antId)) {
      if (selectedAntiguedades.length === 1) {
        setSelectedAntiguedades(['Menor a 30 días', '31 a 60 días', 'Mayor a 60 días']);
      } else {
        setSelectedAntiguedades(selectedAntiguedades.filter(a => a !== antId));
      }
    } else {
      setSelectedAntiguedades([...selectedAntiguedades, antId]);
    }
  };

  // Grand Totals for Footer (respecting exact signs from Column O by Clase F)
  const grandTotals = useMemo(() => {
    const totalPartidas = sortedData.reduce((acc, curr) => acc + curr.partidasTotal, 0);
    const totalPartidasDeudor = sortedData.reduce((acc, curr) => acc + curr.partidasDeudor, 0);
    const totalPartidasAcreedor = sortedData.reduce((acc, curr) => acc + curr.partidasAcreedor, 0);
    const totalImporteDeudor = sortedData.reduce((acc, curr) => acc + curr.importeDeudor, 0);
    const totalImporteAcreedor = sortedData.reduce((acc, curr) => acc + curr.importeAcreedor, 0);
    const totalImporte = totalImporteDeudor + totalImporteAcreedor;
    const totalImporteBruto = sortedData.reduce((acc, curr) => acc + (curr.importeBruto ?? (Math.abs(curr.importeDeudor) + Math.abs(curr.importeAcreedor))), 0);
    
    const uniqueSociedades = new Set<string>();
    sortedData.forEach(c => c.sociedadesList.forEach(s => uniqueSociedades.add(s)));

    // Promedio del KPI consolidado a nivel Sociedad (garantizando coincidencia exacta 1:1 con PARTIDAS ABIERTAS POR SOCIEDAD):
    const allSocKpis = Array.from(uniqueSociedades)
      .map(s => societyPivotMap.get(s))
      .filter((k): k is number => k !== undefined);

    const kpiPromTotal = allSocKpis.length > 0
      ? Number((allSocKpis.reduce((acc, curr) => acc + curr, 0) / allSocKpis.length).toFixed(1))
      : (sortedData.length > 0 ? Number((sortedData.reduce((acc, curr) => acc + curr.kpiPromTotal, 0) / sortedData.length).toFixed(1)) : 0);

    return {
      totalSociedades: uniqueSociedades.size,
      totalContralores: sortedData.length,
      totalPartidas,
      totalPartidasDeudor,
      totalPartidasAcreedor,
      totalImporte,
      totalImporteBruto,
      totalImporteDeudor,
      totalImporteAcreedor,
      kpiPromTotal
    };
  }, [sortedData, societyPivotMap]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'contralor');
    }
  };

  const handleCopyTable = () => {
    const headers = [
      'Numero de Sociedades',
      'Contralor',
      'Partidas Deudor (Col. F)',
      'Importe Deudor Moneda Local (Col. O)',
      'Partidas Acreedor (Col. F)',
      'Importe Acreedor Moneda Local (Col. O)',
      'No. Partidas Total',
      'Importe Neto en Moneda Local (Col. O)',
      'Promedio KPI'
    ];
    const rows = sortedData.map(r => [
      r.sociedadesCount,
      r.contralor,
      r.partidasDeudor,
      r.importeDeudor,
      r.partidasAcreedor,
      r.importeAcreedor,
      r.partidasTotal,
      r.importeTotal,
      r.kpiPromTotal
    ].join('\t'));

    const text = [headers.join('\t'), ...rows].join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportExcel = () => {
    const antiguedadLabel = selectedAntiguedades.length === antiguedadOptions.length 
      ? 'TODAS' 
      : selectedAntiguedades.map(a => a.replace(/[^a-zA-Z0-9]/g, '_')).join('-');
    const quarterLabel = selectedQuarters.length === availableQuarters.length
      ? 'TODOS'
      : selectedQuarters.join('-');
    const yearLabel = selectedYears.length === availableYears.length
      ? 'TODOS'
      : selectedYears.join('-');
    exportContralorSimpleToExcel(
      sortedData, 
      `INFORME_CONTRALOR_BOTONES_${yearLabel}_${quarterLabel}_${antiguedadLabel}.xlsx`,
      'Contralores x Botones'
    );
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity ml-1.5 shrink-0" />;
    }
    return sortAsc ? (
      <ArrowUp className="w-4 h-4 text-[#E10098] ml-1.5 shrink-0" />
    ) : (
      <ArrowDown className="w-4 h-4 text-[#E10098] ml-1.5 shrink-0" />
    );
  };

  const isAnyButtonActive = 
    selectedYears.length < availableYears.length || 
    selectedQuarters.length < availableQuarters.length || 
    selectedClases.length < 2 ||
    selectedSociedades.length < availableSociedades.length || 
    selectedAntiguedades.length < availableAntiguedades.length || 
    selectedContralores.length < availableContralores.length ||
    searchTerm.trim() !== '';

  const resetAllButtons = () => {
    setSelectedYears(availableYears.map(String));
    setSelectedQuarters([...availableQuarters]);
    setSelectedClases(['Deudor', 'Acreedor']);
    setSelectedSociedades([...availableSociedades]);
    setSelectedAntiguedades([...availableAntiguedades]);
    handleContraloresChange([...availableContralores]);
    setSearchTerm('');
  };

  const fmtCurr = (val: number) => showExactCurrency ? formatCurrencyMatrixExact(val) : formatCurrencyMatrix(val);

  return (
    <div className="bg-white rounded-2xl border-2 border-pink-200/80 shadow-md">
      
      {/* Title Header matching Image Banner Format */}
      <div className="px-5 py-4 border-b border-pink-950/30 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex items-center justify-between flex-wrap gap-3 rounded-t-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-[#E86C1D] inline-block shadow-xs shrink-0 ring-2 ring-white/20"></span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-serif font-black tracking-wider text-white uppercase drop-shadow-2xs">
                MATRIZ DE EVALUACIÓN POR CONTRALOR
              </h2>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleCopyTable}
            className="p-1.5 rounded-xl text-white/80 hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-all cursor-pointer shadow-2xs"
            title={copied ? '¡Copiado!' : 'Copiar tabla'}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={resetAllButtons}
            disabled={!isAnyButtonActive}
            className={`p-1.5 rounded-xl border transition-all cursor-pointer shadow-2xs ${
              isAnyButtonActive 
                ? 'text-white bg-white/20 hover:bg-white/30 border-white/30' 
                : 'text-white/40 bg-white/5 border-white/10 opacity-60'
            }`}
            title="Restablecer filtros"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-black/30 text-white border border-white/20 shadow-2xs">
            {sortedData.length} Contralores
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-500/25 text-emerald-100 border border-emerald-400/30 shadow-2xs">
            {filteredRecords.length.toLocaleString('es-MX')} partidas
          </span>
        </div>
      </div>

      {/* Filter Cards - Multi-Selection Dropdowns with Image 1 Rich Plum Cards */}
      <div className="p-4 sm:p-5 border-b border-pink-200/80 bg-gradient-to-b from-[#FFF5F8] to-[#FFF0F5]/50">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
          
          {/* Card 1: AÑO */}
          <MultiSelectFilter
            id="select-filter-contralor-buttons-year"
            title="AÑO"
            allLabel="Todos los Años"
            options={yearOptions}
            selected={selectedYears}
            onChange={setSelectedYears}
          />

          {/* Card 2: PERIODO */}
          <MultiSelectFilter
            id="select-filter-contralor-buttons-quarter"
            title="PERIODO"
            headerTitle="FILTRAR POR PERIODO"
            allLabel="Todos los periodos (acumulado)"
            showAllOptionInList={true}
            options={quarterOptions}
            selected={selectedQuarters}
            onChange={setSelectedQuarters}
          />

          {/* Card 3: SOCIEDAD */}
          <MultiSelectFilter
            id="select-filter-contralor-buttons-sociedad"
            title="SOCIEDAD"
            allLabel="Todas las Sociedades"
            options={sociedadOptions}
            selected={selectedSociedades}
            onChange={setSelectedSociedades}
            enableSearch={true}
            searchPlaceholder="Buscar sociedad..."
          />

          {/* Card 4: ANTIGÜEDAD */}
          <MultiSelectFilter
            id="select-filter-contralor-buttons-antiguedad"
            title="ANTIGÜEDAD"
            allLabel="Todas las Antigüedades"
            options={antiguedadOptions}
            selected={selectedAntiguedades}
            onChange={setSelectedAntiguedades}
          />

          {/* Card 5: CONTRALOR (Columna AE) - Desplegable e interactivo */}
          <MultiSelectFilter
            id="select-filter-contralor-buttons-contralor"
            title="CONTRALOR"
            allLabel="Todos los Contralores"
            options={contralorOptions}
            selected={selectedContralores}
            onChange={handleContraloresChange}
            enableSearch={true}
            searchPlaceholder="Buscar contralor..."
          />

        </div>

        {/* Action bar under filters */}
        <div className="mt-3 pt-3 border-t border-pink-200/60 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            {isAnyButtonActive && (
              <button
                onClick={resetAllButtons}
                className="text-sm font-bold text-[#BE185D] hover:text-[#9D174D] bg-pink-100/70 hover:bg-pink-100 px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer shadow-2xs"
              >
                Limpiar filtros
              </button>
            )}
            <span className="text-xs font-medium text-slate-500">
              Mostrando <strong>{sortedData.length}</strong> contralores y <strong>{filteredRecords.length.toLocaleString('es-MX')}</strong> partidas
            </span>

            {/* Currency View Toggle */}
            <div className="inline-flex items-center gap-1 bg-white border border-pink-200 rounded-xl p-1 shadow-2xs ml-1">
              <button
                type="button"
                onClick={() => handleToggleCurrency(false)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  !showExactCurrency
                    ? 'bg-[#7D1054] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-pink-50'
                }`}
                title="Mostrar cifras abreviadas en miles de pesos (k MXN)"
              >
                Miles (k)
              </button>
              <button
                type="button"
                onClick={() => handleToggleCurrency(true)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  showExactCurrency
                    ? 'bg-[#7D1054] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-pink-50'
                }`}
                title="Mostrar cifras en pesos exactos (MXN) para validar 1:1 con Excel"
              >
                Pesos Exactos
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="btn-copy-contralor-buttons-table"
              onClick={handleCopyTable}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-all shadow-2xs cursor-pointer"
              title="Copiar tabla al portapapeles"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 font-bold" /> : <Copy className="w-3.5 h-3.5 text-slate-600" />}
              <span>{copied ? '¡Copiado!' : 'Copiar'}</span>
            </button>

            <button
              id="btn-export-contralor-buttons-table"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold text-white bg-[#107C41] hover:bg-[#0b5c30] rounded-xl transition-all shadow-xs cursor-pointer"
              title="Descargar esta tabla filtrada a Excel"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar Excel</span>
            </button>

            <button
              id="btn-export-contralor-pdf"
              onClick={() => exportContralorToPdf(sortedData, showExactCurrency, undefined, selectedQuarters, grandTotals.kpiPromTotal)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold text-white bg-gradient-to-r from-[#8A185B] to-[#7D1A56] hover:from-[#7D1A56] hover:to-[#661144] border border-pink-400/40 rounded-xl transition-all shadow-xs cursor-pointer"
              title="Descargar informe oficial de Contralores en PDF para Dirección"
            >
              <FileText className="w-3.5 h-3.5 text-pink-200" />
              <span>Descargar PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Table Component */}
      <div className="overflow-x-auto border-t border-pink-900/40">
        <table className="w-full text-left border-collapse min-w-[750px]">
          <thead>
            <tr className="bg-[#8A185B] text-white text-xs uppercase tracking-wider font-black select-none border-b-2 border-[#661144]">
              
              {/* Columna 1: Contralor */}
              <th 
                onClick={() => handleSort('contralor')}
                className="py-3.5 px-4 cursor-pointer hover:bg-[#7D1A56] transition-colors group border-r border-white/15"
              >
                <div className="flex items-center justify-between">
                  <span>CONTRALOR</span>
                  {renderSortIcon('contralor')}
                </div>
              </th>

              {/* Columna 2: Numero de Sociedades */}
              <th 
                onClick={() => handleSort('sociedadesCount')}
                className="py-3.5 px-4 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors group w-44 border-r border-white/15"
              >
                <div className="inline-flex items-center justify-center">
                  <span>N° SOCIEDADES</span>
                  {renderSortIcon('sociedadesCount')}
                </div>
              </th>

              {/* Columna 3: No partidas */}
              <th 
                onClick={() => handleSort('partidasTotal')}
                className="py-3.5 px-4 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors group w-36 border-r border-white/15"
              >
                <div className="flex items-center justify-end">
                  <span>NO. PARTIDAS</span>
                  {renderSortIcon('partidasTotal')}
                </div>
              </th>

              {/* Columna 4: Importe Total en moneda local (Columna O Neta = Deudor + Acreedor) */}
              <th 
                onClick={() => handleSort('importeTotal')}
                className="py-3.5 px-4 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors group w-60 border-r border-white/15"
              >
                <div className="flex flex-col items-end">
                  <div className="flex items-center justify-end">
                    <span>IMPORTE EN MONEDA LOCAL</span>
                    {renderSortIcon('importeTotal')}
                  </div>
                  <span className="text-[10px] font-normal text-pink-200 normal-case tracking-normal">
                    {showExactCurrency ? 'cifras exactas (MXN)' : 'en miles de pesos (k)'}
                  </span>
                </div>
              </th>

              {/* Columna 5: KPI */}
              <th 
                onClick={() => handleSort('kpiPromTotal')}
                className="py-3.5 px-4 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors group w-44"
              >
                <div className="inline-flex items-center justify-center">
                  <span title="Promedio KPI">PROMEDIO KPI</span>
                  {renderSortIcon('kpiPromTotal')}
                </div>
              </th>

            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 text-sm font-medium">
            {sortedData.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-slate-500">
                  <p className="text-base font-bold text-slate-700">No hay partidas que coincidan con la combinación de filtros seleccionada</p>
                  <p className="text-xs text-slate-400 mt-1">Intenta seleccionar "Todos" en alguno de los filtros superiores o pulsar "Restablecer".</p>
                </td>
              </tr>
            ) : (
              sortedData.map((row, idx) => {
                const isExpanded = expandedContralor === row.contralor;
                const isEven = idx % 2 === 0;

                return (
                  <React.Fragment key={row.contralor}>
                    <tr className={`transition-colors hover:bg-pink-50/60 ${isEven ? 'bg-white' : 'bg-slate-50/40'}`}>
                      
                      {/* Columna 1: Contralor */}
                      <td className="py-3 px-4 border-r border-slate-200/80">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#8A185B] to-[#BE185D] text-white flex items-center justify-center font-bold text-xs shadow-2xs shrink-0">
                            {row.contralor.replace(/^(C\.P\.|Mtra\.|Lic\.|Mtro\.|Ing\.)\s*/i, '').charAt(0)}
                          </div>
                          <div>
                            <span className="font-extrabold text-slate-900 block leading-tight">
                              {row.contralor}
                            </span>
                            <span className="text-[11px] text-slate-400 font-medium">
                              Responsable Contralor
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Columna 2: Numero de Sociedades */}
                      <td className="py-3 px-4 text-center border-r border-slate-200/80">
                        <button
                          onClick={() => setExpandedContralor(isExpanded ? null : row.contralor)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-pink-50 text-[#9D174D] border border-pink-200 hover:bg-pink-100 transition-all cursor-pointer shadow-2xs"
                          title="Click para ver las sociedades que tiene asignadas"
                        >
                          <Building2 className="w-3.5 h-3.5 text-[#D80075]" />
                          <span>{row.sociedadesCount}</span>
                          {isExpanded ? (
                            <ChevronDown className="w-3 h-3 text-[#D80075]" />
                          ) : (
                            <ChevronRight className="w-3 h-3 text-pink-400" />
                          )}
                        </button>
                      </td>

                      {/* Columna 3: No partidas */}
                      <td className="py-3 px-4 text-right font-black text-slate-900 font-mono border-r border-slate-200/80">
                        {formatNumber(row.partidasTotal)}
                      </td>

                      {/* Columna 4: Importe Total en moneda local (Columna O Neta = Deudor + Acreedor) */}
                      <td 
                        className="py-3 px-4 text-right font-mono text-sm border-r border-slate-200/80"
                        title={`Suma Columna O exacta: ${formatCurrencyMatrixExact(row.importeTotal)} MXN (Deudor: ${formatCurrencyMatrixExact(row.importeDeudor)} | Acreedor: ${formatCurrencyMatrixExact(row.importeAcreedor)})`}
                      >
                        <div className={`font-black ${row.importeTotal < 0 ? 'text-red-600' : 'text-slate-900'}`}>
                          {fmtCurr(row.importeTotal)}
                        </div>
                      </td>

                      {/* Columna 5: KPI styled with semáforo palette */}
                      <td 
                        className={`py-3 px-4 text-center font-mono font-black text-base ${getKpiCellColor(row.kpiPromTotal)}`}
                        title={`KPI para ${row.contralor}: ${formatKpi(row.kpiPromTotal)} (Promedio consolidado de sus ${row.sociedadesCount} sociedades)`}
                      >
                        {formatKpi(row.kpiPromTotal)}
                      </td>

                    </tr>

                    {/* Desglose de Sociedades si está expandido */}
                    {isExpanded && (
                      <tr className="bg-pink-50/40 border-y border-pink-100">
                        <td colSpan={5} className="py-3 px-6">
                          <div className="pl-6 space-y-1.5">
                            <p className="text-xs font-black uppercase text-[#8A185B] tracking-wider">
                              Sociedades asignadas a {row.contralor} ({row.sociedadesCount}):
                            </p>
                            <div className="flex flex-wrap gap-2 pt-1">
                              {row.sociedadesList.map(soc => {
                                const kpiVal = societyPivotMap.get(soc);
                                return (
                                  <div
                                    key={soc}
                                    className="inline-flex items-center gap-2 px-3 py-1.5 bg-white rounded-xl border border-pink-200 text-xs font-bold text-slate-800 shadow-2xs hover:border-pink-300 transition-colors"
                                  >
                                    <Building2 className="w-3.5 h-3.5 text-[#D80075] shrink-0" />
                                    <span>{soc}</span>
                                    {kpiVal !== undefined && (
                                      <span 
                                        className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-black border ${getKpiBadgeStyle(kpiVal)}`}
                                        title={`KPI Sociedad ${soc}: ${formatKpi(kpiVal)}`}
                                      >
                                        KPI: {formatKpi(kpiVal)}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>

          {/* Grand Totals Footer */}
          {sortedData.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-[#661144] bg-[#8A185B] text-white font-black text-sm transition-colors">
                
                {/* Etiqueta Total General (Header vino/ciruela corporativo) */}
                <td className="py-4 px-4 font-black tracking-wider uppercase text-white bg-[#8A185B] border-r border-pink-900/40">
                  TOTAL GENERAL ({grandTotals.totalContralores} CONTRALORES)
                </td>

                {/* Total Sociedades */}
                <td className="py-4 px-4 text-center border-r border-pink-900/40 bg-[#8A185B]">
                  <span className="px-3 py-1 bg-white/10 text-white rounded-full text-xs font-black border border-white/20 shadow-2xs">
                    {grandTotals.totalSociedades} Sociedades
                  </span>
                </td>

                {/* Total No partidas */}
                <td className="py-4 px-4 text-right text-pink-100 font-mono text-sm font-black border-r border-pink-900/40 bg-[#8A185B]">
                  {formatNumber(grandTotals.totalPartidas)}
                </td>

                {/* Total Importe Neto en moneda local (Columna O) */}
                <td 
                  className="py-4 px-4 text-right font-mono border-r border-pink-900/40 bg-[#8A185B]"
                  title={`Total Moneda Local exacto: ${formatCurrencyMatrixExact(grandTotals.totalImporte)} MXN`}
                >
                  <div className={`font-black text-base ${grandTotals.totalImporte < 0 ? 'text-amber-300' : 'text-white'}`}>
                    {fmtCurr(grandTotals.totalImporte)}
                  </div>
                </td>

                {/* Total KPI: Solo donde hay KPI va el semáforo/color global con hover */}
                <td 
                  className={`py-3 px-4 text-center font-mono font-black text-base border-l border-pink-900/40 ${getKpiGlobalHorizontalCellColor(grandTotals.kpiPromTotal)}`}
                  title={`KPI Global (Semáforo al pasar el cursor): ${formatKpi(grandTotals.kpiPromTotal)}`}
                >
                  <div className="flex flex-col items-center justify-center leading-tight">
                    <span className="text-base font-black">{formatKpi(grandTotals.kpiPromTotal)}</span>
                  </div>
                </td>

              </tr>
            </tfoot>
          )}
        </table>
      </div>

    </div>
  );
};
