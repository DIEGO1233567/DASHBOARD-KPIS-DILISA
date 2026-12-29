import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ArrowUp,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  ArrowUp as ArrowUpIcon,
  ArrowDown,
  Check,
  Search,
  X,
  Calendar,
  Award,
  Clock,
  ExternalLink,
  Link2,
  Save,
  Users,
  Building2,
  Filter,
  Layers,
  Table,
  FileSpreadsheet,
  RotateCcw,
  TrendingUp,
  TrendingDown,
  Minus,
  Info,
  Sparkles,
  MessageSquarePlus,
  FileText,
  CheckCircle2,
  Trash2,
  Download,
  Mail,
  ChevronRight,
  RefreshCw,
  LogIn,
  AlertCircle,
} from 'lucide-react';
import { PdfExportButton } from './PdfExportButton';
import { exportIsrPdf } from '../utils/exportIsrPdf';
import * as XLSX from 'xlsx';
import type { IsrContralorRow, IsrSociedadRow } from '../data/isrData';
import {
  formatIsrCurrency as formatIsrCurrencyData,
  formatIsrNumber,
} from '../data/isrData';
import {
  persistKpiPeriods,
  syncKpiFromGoogleSheets,
  KpiSheetsAuthRequiredError,
  isKpiPeriodsAllZero,
} from '../utils/ivaIsrSheetsSync';
import {
  ensureValidGoogleToken,
  invalidateExpiredGoogleToken,
  isDriveTokenValid,
  loadDriveConfig,
  saveDriveConfig,
  subscribeDriveAuthChange,
} from '../../utils/driveSync';
import { requestGoogleAccessToken } from '../../utils/googleAuth';
import { useCurrencyUnit } from '../context/CurrencyUnitContext';
import { CurrencyUnitToggle } from './CurrencyUnitToggle';
import { getKpiSemaforo } from '../utils/kpiFormatters';
import { useKpiDatabase } from '../context/KpiDatabaseContext';
import type { IsrPeriodOverrideData } from '../types/kpiDatabase';

export interface ContralorJustificacion {
  contralor: string;
  correoUsuario?: string;
  motivoCausa?: string;
  justificacionMovimientos: string;
  justificacionDiferencia: string;
  planAccion?: string;
  fechaCompromiso?: string;
  estatus: 'justificado' | 'en_analisis' | 'pendiente';
  revisor?: string;
  updatedAt: string;
}

export const CONTRALOR_EMAILS: Record<string, string> = {
  'Alberto Otero': 'aoteroc@liverpool.com.mx',
  'David Espino': 'despinor@liverpool.com.mx',
  'Enrique Muñoz': 'emunozv@liverpool.com.mx',
  'Etzna Serna': 'esernag@liverpool.com.mx',
  'Gerardo Garcia': 'ggarcia@liverpool.com.mx',
  'Jazmín Romero': 'jromero@liverpool.com.mx',
  'Jonathan Salazar': 'mlsalazars@liverpool.com.mx',
  'Jorge Ramirez': 'jramirez@liverpool.com.mx',
  'Mario Maciel': 'mmacielr@liverpool.com.mx',
  'Miriam Rodríguez': 'mrodriguezl@liverpool.com.mx',
  'Rafael Gómez': 'rgomezm@liverpool.com.mx',
  'Salvador Resendiz': 'sresendiz@liverpool.com.mx',
  'Sergio del Valle': 'sdelvalle@liverpool.com.mx',
};

export const DEFAULT_JUSTIFICACIONES: Record<string, ContralorJustificacion> = {
  'Alberto Otero': {
    contralor: 'Alberto Otero',
    correoUsuario: 'aoteroc@liverpool.com.mx',
    justificacionMovimientos: 'Diferencia en movimientos en conciliación (-$209.9M) derivada de la consolidación de provisiones bimestrales en 21 sociedades inmobiliarias vs declaraciones definitivas del ejercicio.',
    justificacionDiferencia: 'Diferencia real residual de -$5.1M por compensación de saldos a favor en proceso de validación ante el SAT.',
    planAccion: 'Conciliación y regularización de saldos a favor en mesa de trabajo fiscal quincenal.',
    fechaCompromiso: '2026-11-15',
    estatus: 'en_analisis',
    revisor: 'Alberto Otero',
    updatedAt: '2026-10-21 10:30',
  },
  'Salvador Resendiz': {
    contralor: 'Salvador Resendiz',
    correoUsuario: 'sresendiz@liverpool.com.mx',
    justificacionMovimientos: 'Sin movimientos ni partidas abiertas en conciliación para la sociedad asignada.',
    justificacionDiferencia: 'Cero diferencia contable vs fiscal en el periodo evaluado.',
    planAccion: 'Monitoreo preventivo continuo.',
    fechaCompromiso: '2026-10-31',
    estatus: 'justificado',
    revisor: 'Salvador Resendiz',
    updatedAt: '2026-10-21 09:15',
  },
};

interface IsrReportProps {
  className?: string;
  rubroNumero?: number;
  totalRubros?: number;
  onVolver?: () => void;
}

type TableroViewMode = 'all' | 'contralor' | 'sociedad';
type ContralorSortField = keyof IsrContralorRow | null;
type SociedadSortField = keyof IsrSociedadRow | null;
type SortDirection = 'asc' | 'desc';

export const IsrReport: React.FC<IsrReportProps> = ({
  className = '',
  rubroNumero = 6,
  totalRubros = 12,
  onVolver,
}) => {
  const { unit } = useCurrencyUnit();
  const { dbState } = useKpiDatabase();
  const isrDbEntry = dbState.kpis['rubro-isr'];
  const isrDbPeriods = useMemo(() => {
    const raw = (isrDbEntry?.periods || {}) as Record<string, IsrPeriodOverrideData>;
    const normalized: Record<string, IsrPeriodOverrideData> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (!v) continue;
      normalized[k.trim().toLowerCase()] = v;
    }
    return normalized;
  }, [isrDbEntry]);
  const hasIsrData =
    Object.keys(isrDbPeriods).length > 0 && !isKpiPeriodsAllZero('rubro-isr', isrDbPeriods);
  const hasIsrDataRef = useRef(false);
  hasIsrDataRef.current = hasIsrData;
  const isrUpdatedAtRef = useRef<string>('');
  isrUpdatedAtRef.current = isrDbEntry?.updatedAt || '';

  const [isSyncingSheets, setIsSyncingSheets] = useState(false);
  const [sheetsSyncError, setSheetsSyncError] = useState<string | null>(null);
  const [needsGoogleAuth, setNeedsGoogleAuth] = useState(false);
  const lastSyncedTokenRef = useRef<string>('');

  const performIsrSheetsSync = React.useCallback(async (explicitToken?: string) => {
    setIsSyncingSheets(true);
    setSheetsSyncError(null);
    try {
      let tokenToUse = explicitToken;
      let userEmail = loadDriveConfig().googleUser?.email || 'Google Sheets';
      if (tokenToUse === undefined) {
        const valid = await ensureValidGoogleToken({ allowInteractive: false });
        tokenToUse = valid?.accessToken || '';
        if (valid?.email) userEmail = valid.email;
      }

      const runFetch = async (tok?: string) => {
        const res = await syncKpiFromGoogleSheets('rubro-isr', tok || undefined, userEmail);
        lastSyncedTokenRef.current = tok || '';
        await persistKpiPeriods('rubro-isr', res.periodsMap);
        setNeedsGoogleAuth(false);
      };

      try {
        await runFetch(tokenToUse);
      } catch (firstErr: unknown) {
        if (
          firstErr instanceof KpiSheetsAuthRequiredError &&
          firstErr.reason === 'token_expired'
        ) {
          invalidateExpiredGoogleToken();
        }
        throw firstErr;
      }
    } catch (err: unknown) {
      if (err instanceof KpiSheetsAuthRequiredError) {
        setNeedsGoogleAuth(err.reason !== 'permission_denied');
        setSheetsSyncError(err.message);
      } else {
        setSheetsSyncError(
          err instanceof Error ? err.message : 'No se pudo cargar la hoja de ISR desde Google Sheets.'
        );
      }
    } finally {
      setIsSyncingSheets(false);
    }
  }, []);

  const handleGoogleLoginAndSync = React.useCallback(async () => {
    setIsSyncingSheets(true);
    setSheetsSyncError(null);
    try {
      const cfg = loadDriveConfig();
      const authRes = await requestGoogleAccessToken(
        cfg.googleClientId || undefined,
        cfg.googleUser?.email || undefined
      );
      if (authRes.accessToken) {
        saveDriveConfig({
          accessToken: authRes.accessToken,
          tokenExpiresAt: Date.now() + (authRes.expiresIn || 3599) * 1000,
          googleUser: authRes.userInfo || cfg.googleUser,
          authMethod: 'oauth',
        });
        await performIsrSheetsSync(authRes.accessToken);
      } else {
        setIsSyncingSheets(false);
      }
    } catch (err: unknown) {
      setIsSyncingSheets(false);
      const msg = err instanceof Error ? err.message : String(err || '');
      if (msg !== 'POPUP_CLOSED') {
        setSheetsSyncError(msg || 'No se pudo autenticar con Google.');
      }
    }
  }, [performIsrSheetsSync]);

  const hasIsrMonthlyData = Object.keys(isrDbPeriods).some((k) => k !== 'acumulado');
  const hasIsrMonthlyDataRef = useRef(false);
  hasIsrMonthlyDataRef.current = hasIsrMonthlyData;

  useEffect(() => {
    if (!hasIsrDataRef.current || (!hasIsrMonthlyDataRef.current && isDriveTokenValid(loadDriveConfig()))) {
      void performIsrSheetsSync();
    }
  }, [performIsrSheetsSync]);

  useEffect(() => {
    return subscribeDriveAuthChange((cfg) => {
      const validToken = isDriveTokenValid(cfg) ? cfg.accessToken.trim() : '';
      const lastUpdatedMs = Date.parse(isrUpdatedAtRef.current || '') || 0;
      const syncedVeryRecently = Date.now() - lastUpdatedMs < 25000;
      if (
        validToken &&
        (!hasIsrDataRef.current || (!syncedVeryRecently && validToken !== lastSyncedTokenRef.current))
      ) {
        void performIsrSheetsSync(validToken);
      }
    });
  }, [performIsrSheetsSync]);

  // Formateador dinámico con unidad (Miles o Pesos exactos) y formato numérico con signo negativo exacto a las imágenes
  const formatIsrCurrency = (val: number | null | undefined) => formatIsrCurrencyData(val, unit, false);

  // Regla solicitada: importes en rojo y en paréntesis los negativos, y en negro los positivos (ámbar/blanco en pie de matriz)
  const renderIsrAmount = (
    val: number | null | undefined,
    options?: { isBold?: boolean; isFooter?: boolean; isExact?: boolean }
  ) => {
    if (val === null || val === undefined) {
      return <span className={`font-mono ${options?.isFooter ? 'text-white/60' : 'text-slate-400'}`}>-</span>;
    }
    if (val === 0) {
      return <span className={`font-mono ${options?.isFooter ? 'text-white/80' : 'text-slate-700'}`}>0</span>;
    }
    const abs = Math.abs(val);
    // Escalar dinámicamente según la unidad seleccionada en el toggle (Pesos exactos o Miles) y redondear siempre a enteros
    const scaled = unit === 'miles' ? abs / 1000 : abs;
    const rounded = Math.round(scaled);
    if (rounded === 0) {
      return <span className={`font-mono ${options?.isFooter ? 'text-white/80' : 'text-slate-700'}`}>0</span>;
    }
    const formattedAbs = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(rounded);

    if (val < 0) {
      return (
        <span className={`font-mono tabular-nums ${options?.isFooter ? 'text-amber-300' : 'text-red-600'} ${options?.isBold ? 'font-black' : 'font-bold'}`}>
          ({formattedAbs})
        </span>
      );
    }
    return (
      <span className={`font-mono tabular-nums ${options?.isFooter ? 'text-white' : 'text-slate-900'} ${options?.isBold ? 'font-black' : 'font-medium'}`}>
        {formattedAbs}
      </span>
    );
  };

  // =========================================================================
  // ESTADOS DE LOS CONTROLES PRINCIPALES (MES DINÁMICO, CONTRALOR, SOCIEDAD, AÑO)
  // =========================================================================
  const [selectedContralores, setSelectedContralores] = useState<string[]>([]);
  const [selectedSociedadIds, setSelectedSociedadIds] = useState<string[]>([]);
  const [selectedMeses, setSelectedMeses] = useState<string[]>(['all']);
  const [selectedAnio, setSelectedAnio] = useState<string>('2026');

  const isAllMesesSelected = useMemo(() => {
    return (
      selectedMeses.length === 0 ||
      selectedMeses.includes('all') ||
      selectedMeses.includes('Todos') ||
      selectedMeses.includes('acumulado')
    );
  }, [selectedMeses]);

  const activeIsrPeriodKey = useMemo(() => {
    if (isAllMesesSelected) {
      return 'acumulado';
    }
    if (selectedMeses.length === 1) {
      return selectedMeses[0].toLowerCase();
    }
    return 'multiple';
  }, [isAllMesesSelected, selectedMeses]);

  const isCurrentIsrPeriodFromDb = isAllMesesSelected
    ? Boolean(isrDbPeriods['acumulado'])
    : selectedMeses.some((m) => Boolean(isrDbPeriods[m.toLowerCase()]));

  const formatMesLabel = (mesId: string) => {
    const clean = mesId.trim().toLowerCase();
    const map: Record<string, string> = {
      enero: 'Enero',
      febrero: 'Febrero',
      marzo: 'Marzo',
      abril: 'Abril',
      mayo: 'Mayo',
      junio: 'Junio',
      julio: 'Julio',
      agosto: 'Agosto',
      septiembre: 'Septiembre',
      octubre: 'Octubre',
      noviembre: 'Noviembre',
      diciembre: 'Diciembre',
    };
    return map[clean] || (mesId.charAt(0).toUpperCase() + mesId.slice(1));
  };

  const formatMesShort = (mesId: string) => {
    const clean = mesId.trim().toLowerCase();
    const map: Record<string, string> = {
      enero: 'Ene',
      febrero: 'Feb',
      marzo: 'Mar',
      abril: 'Abr',
      mayo: 'May',
      junio: 'Jun',
      julio: 'Jul',
      agosto: 'Ago',
      septiembre: 'Sep',
      octubre: 'Oct',
      noviembre: 'Nov',
      diciembre: 'Dic',
    };
    return map[clean] || formatMesLabel(mesId).slice(0, 3);
  };

  const isrPeriodDisplayShort = useMemo(() => {
    if (isAllMesesSelected) return 'Todos los periodos (acumulado)';
    if (selectedMeses.length === 1) return `${formatMesLabel(selectedMeses[0])} 2026`;
    return `${selectedMeses.map(formatMesShort).join(', ')} 2026`;
  }, [isAllMesesSelected, selectedMeses]);

  const isrPeriodFileTag = useMemo(() => {
    if (isAllMesesSelected) return 'Acumulado';
    if (selectedMeses.length === 1) return formatMesLabel(selectedMeses[0]);
    return selectedMeses.map(formatMesShort).join('_');
  }, [isAllMesesSelected, selectedMeses]);

  const isrPeriodIdKey = useMemo(() => {
    if (isAllMesesSelected) return 'acumulado';
    return selectedMeses.map((m) => m.toLowerCase()).join('-');
  }, [isAllMesesSelected, selectedMeses]);

  const isrPeriodDisplayBadge = useMemo(() => {
    if (isAllMesesSelected) return 'Todos los periodos (acumulado)';
    if (selectedMeses.length === 1) return `Mes de ${formatMesLabel(selectedMeses[0])}`;
    return `Periodos: ${selectedMeses.map(formatMesShort).join(', ')}`;
  }, [isAllMesesSelected, selectedMeses]);

  // Helpers para selección múltiple
  const handleToggleContralor = (contralorName: string) => {
    setSelectedContralores((prev) =>
      prev.includes(contralorName)
        ? prev.filter((c) => c !== contralorName)
        : [...prev, contralorName]
    );
  };

  const handleSelectAllContralores = () => {
    setSelectedContralores([]);
  };

  const handleToggleSociedad = (socId: string) => {
    setSelectedSociedadIds((prev) =>
      prev.includes(socId)
        ? prev.filter((s) => s !== socId)
        : [...prev, socId]
    );
  };

  const handleSelectAllSociedades = () => {
    setSelectedSociedadIds([]);
    setTopSociedadSearch('');
  };

  // Búsqueda y dropdowns del panel superior
  const [isTopContralorOpen, setIsTopContralorOpen] = useState<boolean>(false);
  const [isTopSociedadOpen, setIsTopSociedadOpen] = useState<boolean>(false);
  const [isTopMesOpen, setIsTopMesOpen] = useState<boolean>(false);
  const [isTopAnioOpen, setIsTopAnioOpen] = useState<boolean>(false);
  const [topSociedadSearch, setTopSociedadSearch] = useState<string>('');

  // Refs para cerrar dropdowns al hacer clic afuera
  const refTopContralor = useRef<HTMLDivElement>(null);
  const refTopSociedad = useRef<HTMLDivElement>(null);
  const refTopMes = useRef<HTMLDivElement>(null);
  const refTopAnio = useRef<HTMLDivElement>(null);
  const refPdfMenu = useRef<HTMLDivElement>(null);
  const [isPdfMenuOpen, setIsPdfMenuOpen] = useState<boolean>(false);

  // =========================================================================
  // CONFIGURACIÓN DE LIGA DE GOOGLE DRIVE (PERSISTENTE)
  // =========================================================================
  const [driveUrl, setDriveUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('isr_drive_url') || 'https://drive.google.com';
    } catch {
      return 'https://drive.google.com';
    }
  });
  const [isDriveModalOpen, setIsDriveModalOpen] = useState<boolean>(false);
  const [inputDriveUrl, setInputDriveUrl] = useState<string>(driveUrl);
  const [driveSaveSuccess, setDriveSaveSuccess] = useState<boolean>(false);

  const handleSaveDriveUrl = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    let url = inputDriveUrl.trim();
    if (!url) {
      url = 'https://drive.google.com';
    } else if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url;
    }
    setDriveUrl(url);
    setInputDriveUrl(url);
    try {
      localStorage.setItem('isr_drive_url', url);
    } catch {
      // ignore
    }
    setDriveSaveSuccess(true);
    setTimeout(() => {
      setDriveSaveSuccess(false);
      setIsDriveModalOpen(false);
    }, 1200);
  };

  // =========================================================================
  // PESTAÑAS / MODO DE VISTA DE TABLEROS
  // =========================================================================
  const [viewMode, setViewMode] = useState<TableroViewMode>('all');

  // Buscadores locales para las tablas
  const [contralorSearch, setContralorSearch] = useState<string>('');
  const [sociedadSearch, setSociedadSearch] = useState<string>('');

  // Ordenamiento para Tablero 1 (Contralor)
  const [contralorSortField, setContralorSortField] = useState<ContralorSortField>(null);
  const [contralorSortDir, setContralorSortDir] = useState<SortDirection>('asc');

  // Ordenamiento para Tablero 2 (Sociedades)
  const [sociedadSortField, setSociedadSortField] = useState<SociedadSortField>(null);
  const [sociedadSortDir, setSociedadSortDir] = useState<SortDirection>('asc');

  // Estado para el agrupador de columnas H a K
  const [isHtoKCollapsed, setIsHtoKCollapsed] = useState<boolean>(false);


  // =========================================================================
  // BITÁCORA Y JUSTIFICACIONES DE CONTRALORES PARA MOVIMIENTOS Y DIFERENCIA REAL (OPCIÓN 1)
  // =========================================================================
  const [justificaciones, setJustificaciones] = useState<Record<string, ContralorJustificacion>>(() => {
    try {
      const saved = localStorage.getItem('isr_contralor_justificaciones_v2');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return {};
  });

  const [selectedContralorForJustificacion, setSelectedContralorForJustificacion] = useState<IsrContralorRow | null>(null);
  const [selectedSociedadForJustificacion, setSelectedSociedadForJustificacion] = useState<IsrSociedadRow | null>(null);
  const [isJustificacionModalOpen, setIsJustificacionModalOpen] = useState<boolean>(false);
  const [justificacionForm, setJustificacionForm] = useState<ContralorJustificacion>({
    contralor: '',
    correoUsuario: '',
    justificacionMovimientos: '',
    justificacionDiferencia: '',
    planAccion: '',
    fechaCompromiso: '',
    estatus: 'en_analisis',
    revisor: '',
    updatedAt: '',
  });
  const [justificacionSaveSuccess, setJustificacionSaveSuccess] = useState<boolean>(false);

  const handleOpenJustificacionSociedad = (row: IsrSociedadRow) => {
    setSelectedSociedadForJustificacion(row);
    setSelectedContralorForJustificacion(null);
    const key = String(row.numSociedad);
    const defaultCorporateEmail = (row.contralor && CONTRALOR_EMAILS[row.contralor]) || 'mlsalazars@liverpool.com.mx';
    const existing = justificaciones[key] || (row.contralor ? justificaciones[row.contralor] : undefined);

    if (existing) {
      setJustificacionForm({
        ...existing,
        correoUsuario: existing.correoUsuario || defaultCorporateEmail,
      });
    } else {
      setJustificacionForm({
        contralor: row.contralor || `Sociedad ${row.numSociedad}`,
        correoUsuario: defaultCorporateEmail,
        justificacionMovimientos: '',
        justificacionDiferencia: '',
        planAccion: '',
        fechaCompromiso: '',
        estatus: 'en_analisis',
        revisor: row.contralor || 'Contraloría',
        updatedAt: '',
      });
    }
    setIsJustificacionModalOpen(true);
  };

  const handleOpenJustificacion = (row: IsrContralorRow) => {
    setSelectedContralorForJustificacion(row);
    setSelectedSociedadForJustificacion(null);
    const existing = justificaciones[row.rowLabel];
    const defaultCorporateEmail = CONTRALOR_EMAILS[row.rowLabel] || 'mlsalazars@liverpool.com.mx';

    if (existing) {
      setJustificacionForm({
        ...existing,
        correoUsuario: existing.correoUsuario || defaultCorporateEmail,
      });
    } else {
      setJustificacionForm({
        contralor: row.rowLabel,
        correoUsuario: defaultCorporateEmail,
        justificacionMovimientos: '',
        justificacionDiferencia: '',
        planAccion: '',
        fechaCompromiso: '',
        estatus: 'en_analisis',
        revisor: row.rowLabel,
        updatedAt: '',
      });
    }
    setIsJustificacionModalOpen(true);
  };

  const handleSaveJustificacion = (e: React.FormEvent) => {
    e.preventDefault();
    const key = selectedSociedadForJustificacion
      ? String(selectedSociedadForJustificacion.numSociedad)
      : selectedContralorForJustificacion?.rowLabel;
    if (!key) return;
    const now = new Date();
    const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const defaultCorporateEmail = (selectedSociedadForJustificacion?.contralor && CONTRALOR_EMAILS[selectedSociedadForJustificacion.contralor]) ||
      (selectedContralorForJustificacion && CONTRALOR_EMAILS[selectedContralorForJustificacion.rowLabel]) ||
      'mlsalazars@liverpool.com.mx';

    const updatedItem: ContralorJustificacion = {
      ...justificacionForm,
      contralor: selectedSociedadForJustificacion
        ? (selectedSociedadForJustificacion.contralor || `Sociedad ${selectedSociedadForJustificacion.numSociedad}`)
        : (selectedContralorForJustificacion?.rowLabel || ''),
      correoUsuario: justificacionForm.correoUsuario?.trim() || defaultCorporateEmail,
      updatedAt: formattedDate,
    };

    const nextState = {
      ...justificaciones,
      [key]: updatedItem,
    };

    setJustificaciones(nextState);
    try {
      localStorage.setItem('isr_contralor_justificaciones_v2', JSON.stringify(nextState));
    } catch (err) {
      console.error(err);
    }
    setJustificacionSaveSuccess(true);
    setTimeout(() => {
      setJustificacionSaveSuccess(false);
      setIsJustificacionModalOpen(false);
    }, 1000);
  };



  const handleDeleteJustificacion = () => {
    const key = selectedSociedadForJustificacion
      ? String(selectedSociedadForJustificacion.numSociedad)
      : selectedContralorForJustificacion?.rowLabel;
    if (!key) return;
    const nextState = { ...justificaciones };
    delete nextState[key];
    setJustificaciones(nextState);
    try {
      localStorage.setItem('isr_contralor_justificaciones_v2', JSON.stringify(nextState));
    } catch (err) {
      console.error(err);
    }
    setIsJustificacionModalOpen(false);
  };

  // Cerrar dropdowns superiores al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (refTopContralor.current && !refTopContralor.current.contains(target)) {
        setIsTopContralorOpen(false);
      }
      if (refTopSociedad.current && !refTopSociedad.current.contains(target)) {
        setIsTopSociedadOpen(false);
      }
      if (refTopMes.current && !refTopMes.current.contains(target)) {
        setIsTopMesOpen(false);
      }
      if (refTopAnio.current && !refTopAnio.current.contains(target)) {
        setIsTopAnioOpen(false);
      }
      if (refPdfMenu.current && !refPdfMenu.current.contains(target)) {
        setIsPdfMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleScrollToTop = () => {
    if (onVolver) {
      onVolver();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById('reporte-indice-general');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // =========================================================================
  // LISTAS PARA SELECTORES SUPERIORES
  // =========================================================================
  const mesesList = useMemo(() => {
    const base = [
      { id: 'enero', label: 'Enero', short: 'Ene', baseDisabled: true },
      { id: 'febrero', label: 'Febrero', short: 'Feb', baseDisabled: true },
      { id: 'marzo', label: 'Marzo', short: 'Mar', baseDisabled: true },
      { id: 'abril', label: 'Abril', short: 'Abr', baseDisabled: true },
      { id: 'mayo', label: 'Mayo', short: 'May', baseDisabled: true },
      { id: 'junio', label: 'Junio', short: 'Jun', baseDisabled: false },
      { id: 'julio', label: 'Julio', short: 'Jul', baseDisabled: false },
      { id: 'agosto', label: 'Agosto', short: 'Ago', baseDisabled: false },
      { id: 'septiembre', label: 'Septiembre', short: 'Sep', baseDisabled: false },
      { id: 'octubre', label: 'Octubre', short: 'Oct', baseDisabled: true },
      { id: 'noviembre', label: 'Noviembre', short: 'Nov', baseDisabled: true },
      { id: 'diciembre', label: 'Diciembre', short: 'Dic', baseDisabled: true },
    ];
    return base.map((m) => {
      const hasDb = Boolean(isrDbPeriods[m.id]);
      return {
        id: m.id,
        label: m.label,
        short: m.short,
        disabled: !hasDb,
        subtitle: hasDb ? 'Actualizado desde Google Sheets' : 'Sin datos en hoja',
      };
    });
  }, [isrDbPeriods]);

  const handleToggleMes = (mesId: string) => {
    if (mesId === 'all' || mesId === 'todos' || mesId === 'acumulado') {
      setSelectedMeses(['all']);
      return;
    }
    const normalized = mesId.toLowerCase();
    const enabledIds = mesesList.filter((m) => !m.disabled).map((m) => m.id.toLowerCase());
    setSelectedMeses((prev) => {
      const withoutAll = prev
        .filter((p) => p !== 'all' && p !== 'Todos' && p !== 'acumulado')
        .map((p) => p.toLowerCase());
      const next = withoutAll.includes(normalized)
        ? withoutAll.filter((p) => p !== normalized)
        : [...withoutAll, normalized];
      if (next.length === 0) return ['all'];
      if (enabledIds.length > 0 && enabledIds.every((id) => next.includes(id))) {
        return ['all'];
      }
      return next;
    });
  };

  // =========================================================================
  // DATOS DEL MES ACTIVO (BD DINÁMICA + BASE OFICIAL)
  // =========================================================================
  const currentMonthData = useMemo(() => {
    const periodoTexto = isAllMesesSelected
      ? 'Acumulado'
      : selectedMeses.map(formatMesLabel).join(', ');

    // Caso 1: Todos (acumulado) o un solo mes seleccionado
    if (isAllMesesSelected || selectedMeses.length === 1) {
      const dbOv = isrDbPeriods[activeIsrPeriodKey];
      if (dbOv?.contralorRows?.length) {
        const sdoSum = dbOv.contralorRows.reduce((a, b) => a + b.sdo22000001, 0);
        const diffSum = dbOv.contralorRows.reduce((a, b) => a + b.diferencia, 0);
        const avgKpi =
          dbOv.kpi ??
          dbOv.contralorTotal?.kpi ??
          Number((dbOv.contralorRows.reduce((a, b) => a + b.kpi, 0) / dbOv.contralorRows.length).toFixed(1));
        const fallbackTotal: IsrContralorRow = dbOv.contralorTotal || {
          id: `isr-c-total-${activeIsrPeriodKey}`,
          rowLabel: 'TOTAL',
          contralor: 'TOTAL',
          periodo: periodoTexto,
          mes: periodoTexto,
          sociedadesACargo: dbOv.contralorRows.reduce((a, b) => a + b.sociedadesACargo, 0),
          provisionIsrAnual: dbOv.contralorRows.reduce((a, b) => a + (b.provisionIsrAnual ?? 0), 0),
          movimientosConciliacion: dbOv.contralorRows.reduce((a, b) => a + (b.movimientosConciliacion ?? 0), 0),
          totalMovConciliados: dbOv.contralorRows.reduce((a, b) => a + (b.totalMovConciliados ?? 0), 0),
          sdo22000001: sdoSum,
          cta22000001: sdoSum,
          provPpIsr: dbOv.contralorRows.reduce((a, b) => a + (b.provPpIsr ?? 0), 0),
          declaracion: dbOv.contralorRows.reduce((a, b) => a + (b.declaracion ?? 0), 0),
          imptosConsolidacion: null,
          diferencia: diffSum,
          diferenciaReal: diffSum,
          kpi: avgKpi,
        };
        return {
          rows: dbOv.contralorRows,
          total: fallbackTotal,
          kpi: fallbackTotal.kpi,
        };
      }
    } else {
      // Caso 2: Múltiples meses seleccionados -> agregar por contralor
      const selectedPeriodsData = selectedMeses
        .map((m) => isrDbPeriods[m.toLowerCase()])
        .filter((d): d is NonNullable<typeof d> => Boolean(d?.contralorRows?.length));

      if (selectedPeriodsData.length > 0) {
        const grouped = new Map<
          string,
          {
            base: IsrContralorRow;
            sociedadesMax: number;
            provisionIsrAnual: number;
            movimientosConciliacion: number;
            totalMovConciliados: number;
            sdo22000001: number;
            provPpIsr: number;
            declaracion: number;
            imptosSum: number;
            imptosCount: number;
            diferencia: number;
            kpiSum: number;
            kpiCount: number;
          }
        >();

        selectedPeriodsData.forEach((pd) => {
          pd.contralorRows.forEach((row) => {
            const key = row.rowLabel;
            const existing = grouped.get(key);
            if (!existing) {
              grouped.set(key, {
                base: row,
                sociedadesMax: row.sociedadesACargo,
                provisionIsrAnual: row.provisionIsrAnual ?? 0,
                movimientosConciliacion: row.movimientosConciliacion ?? 0,
                totalMovConciliados: row.totalMovConciliados ?? 0,
                sdo22000001: row.sdo22000001,
                provPpIsr: row.provPpIsr ?? 0,
                declaracion: row.declaracion ?? 0,
                imptosSum: row.imptosConsolidacion ?? 0,
                imptosCount: row.imptosConsolidacion !== null && row.imptosConsolidacion !== undefined ? 1 : 0,
                diferencia: row.diferencia,
                kpiSum: row.kpi,
                kpiCount: 1,
              });
            } else {
              existing.sociedadesMax = Math.max(existing.sociedadesMax, row.sociedadesACargo);
              existing.provisionIsrAnual += row.provisionIsrAnual ?? 0;
              existing.movimientosConciliacion += row.movimientosConciliacion ?? 0;
              existing.totalMovConciliados += row.totalMovConciliados ?? 0;
              existing.sdo22000001 += row.sdo22000001;
              existing.provPpIsr += row.provPpIsr ?? 0;
              existing.declaracion += row.declaracion ?? 0;
              if (row.imptosConsolidacion !== null && row.imptosConsolidacion !== undefined) {
                existing.imptosSum += row.imptosConsolidacion;
                existing.imptosCount += 1;
              }
              existing.diferencia += row.diferencia;
              existing.kpiSum += row.kpi;
              existing.kpiCount += 1;
            }
          });
        });

        const rows: IsrContralorRow[] = Array.from(grouped.values()).map((g) => ({
          ...g.base,
          id: `isr-c-multi-${isrPeriodIdKey}-${g.base.rowLabel}`,
          periodo: periodoTexto,
          mes: periodoTexto,
          sociedadesACargo: g.sociedadesMax,
          provisionIsrAnual: g.provisionIsrAnual,
          movimientosConciliacion: g.movimientosConciliacion,
          totalMovConciliados: g.totalMovConciliados,
          sdo22000001: g.sdo22000001,
          cta22000001: g.sdo22000001,
          provPpIsr: g.provPpIsr,
          declaracion: g.declaracion,
          imptosConsolidacion: g.imptosCount > 0 ? g.imptosSum : null,
          diferencia: g.diferencia,
          diferenciaReal: g.diferencia,
          kpi: Number((g.kpiSum / g.kpiCount).toFixed(1)),
        }));

        const sdoSum = rows.reduce((a, b) => a + b.sdo22000001, 0);
        const diffSum = rows.reduce((a, b) => a + b.diferencia, 0);
        const avgKpi =
          rows.length > 0
            ? Number((rows.reduce((a, b) => a + b.kpi, 0) / rows.length).toFixed(1))
            : 0;

        const total: IsrContralorRow = {
          id: `isr-c-total-${isrPeriodIdKey}`,
          rowLabel: 'TOTAL',
          contralor: 'TOTAL',
          periodo: periodoTexto,
          mes: periodoTexto,
          sociedadesACargo: rows.reduce((a, b) => a + b.sociedadesACargo, 0),
          provisionIsrAnual: rows.reduce((a, b) => a + (b.provisionIsrAnual ?? 0), 0),
          movimientosConciliacion: rows.reduce((a, b) => a + (b.movimientosConciliacion ?? 0), 0),
          totalMovConciliados: rows.reduce((a, b) => a + (b.totalMovConciliados ?? 0), 0),
          sdo22000001: sdoSum,
          cta22000001: sdoSum,
          provPpIsr: rows.reduce((a, b) => a + (b.provPpIsr ?? 0), 0),
          declaracion: rows.reduce((a, b) => a + (b.declaracion ?? 0), 0),
          imptosConsolidacion: null,
          diferencia: diffSum,
          diferenciaReal: diffSum,
          kpi: avgKpi,
        };

        return { rows, total, kpi: total.kpi };
      }
    }

    return {
      rows: [],
      total: {
        id: `isr-c-total-${isrPeriodIdKey}`,
        rowLabel: 'TOTAL',
        contralor: 'TOTAL',
        periodo: periodoTexto,
        mes: periodoTexto,
        sociedadesACargo: 0,
        provisionIsrAnual: 0,
        movimientosConciliacion: 0,
        totalMovConciliados: 0,
        sdo22000001: 0,
        cta22000001: 0,
        provPpIsr: 0,
        declaracion: 0,
        imptosConsolidacion: null,
        diferencia: 0,
        diferenciaReal: 0,
        kpi: 0,
      },
      kpi: 0,
    };
  }, [isrDbPeriods, activeIsrPeriodKey, isAllMesesSelected, selectedMeses, isrPeriodIdKey]);

  const currentMonthSociedadRows = useMemo(() => {
    if (isAllMesesSelected || selectedMeses.length === 1) {
      const dbOv = isrDbPeriods[activeIsrPeriodKey];
      if (dbOv?.sociedadRows?.length) {
        return dbOv.sociedadRows;
      }
      return [];
    }

    const periodoTexto = selectedMeses.map(formatMesLabel).join(', ');
    const selectedPeriodsData = selectedMeses
      .map((m) => isrDbPeriods[m.toLowerCase()])
      .filter((d): d is NonNullable<typeof d> => Boolean(d?.sociedadRows?.length));

    if (selectedPeriodsData.length === 0) return [];

    const grouped = new Map<
      string,
      {
        base: IsrSociedadRow;
        sdo22000001: number;
        provisionIsrAnual: number;
        movimientosConciliacion: number;
        totalMovConciliados: number;
        provPpIsr: number;
        declaracion: number;
        diferencia: number;
        kpiSum: number;
        kpiCount: number;
      }
    >();

    selectedPeriodsData.forEach((pd) => {
      pd.sociedadRows.forEach((row) => {
        const key = String(row.numSociedad).trim();
        const existing = grouped.get(key);
        if (!existing) {
          grouped.set(key, {
            base: row,
            sdo22000001: row.sdo22000001 ?? row.cta22000001 ?? 0,
            provisionIsrAnual: row.provisionIsrAnual ?? 0,
            movimientosConciliacion: row.movimientosConciliacion ?? 0,
            totalMovConciliados: row.totalMovConciliados ?? 0,
            provPpIsr: row.provPpIsr ?? 0,
            declaracion: row.declaracion ?? 0,
            diferencia: row.diferencia ?? row.diferenciaReal ?? 0,
            kpiSum: row.kpi,
            kpiCount: 1,
          });
        } else {
          existing.sdo22000001 += row.sdo22000001 ?? row.cta22000001 ?? 0;
          existing.provisionIsrAnual += row.provisionIsrAnual ?? 0;
          existing.movimientosConciliacion += row.movimientosConciliacion ?? 0;
          existing.totalMovConciliados += row.totalMovConciliados ?? 0;
          existing.provPpIsr += row.provPpIsr ?? 0;
          existing.declaracion += row.declaracion ?? 0;
          existing.diferencia += row.diferencia ?? row.diferenciaReal ?? 0;
          existing.kpiSum += row.kpi;
          existing.kpiCount += 1;
        }
      });
    });

    return Array.from(grouped.values()).map((g) => ({
      ...g.base,
      id: `isr-soc-multi-${isrPeriodIdKey}-${g.base.numSociedad}`,
      periodo: periodoTexto,
      mes: periodoTexto,
      sdo22000001: g.sdo22000001,
      cta22000001: g.sdo22000001,
      provisionIsrAnual: g.provisionIsrAnual,
      movimientosConciliacion: g.movimientosConciliacion,
      totalMovConciliados: g.totalMovConciliados,
      provPpIsr: g.provPpIsr,
      declaracion: g.declaracion,
      diferencia: g.diferencia,
      diferenciaReal: g.diferencia,
      kpi: Number((g.kpiSum / g.kpiCount).toFixed(1)),
    }));
  }, [isrDbPeriods, activeIsrPeriodKey, isAllMesesSelected, selectedMeses, isrPeriodIdKey]);

  const currentMonthSociedadTotal = useMemo<IsrSociedadRow>(() => {
    const periodoTexto = isAllMesesSelected
      ? 'Acumulado'
      : selectedMeses.map(formatMesLabel).join(', ');

    if (isAllMesesSelected || selectedMeses.length === 1) {
      const dbOv = isrDbPeriods[activeIsrPeriodKey];
      if (dbOv?.sociedadTotal) {
        return dbOv.sociedadTotal;
      }
    }

    if (currentMonthSociedadRows.length > 0) {
      const sdoSum = currentMonthSociedadRows.reduce((a, b) => a + (b.sdo22000001 ?? b.cta22000001 ?? 0), 0);
      const diffSum = currentMonthSociedadRows.reduce((a, b) => a + (b.diferencia ?? b.diferenciaReal ?? 0), 0);
      return {
        id: `isr-soc-total-${isrPeriodIdKey}`,
        numSociedad: 'Total',
        razonSocial: '',
        periodo: periodoTexto,
        mes: periodoTexto,
        sdo22000001: sdoSum,
        cta22000001: sdoSum,
        provisionIsrAnual: currentMonthSociedadRows.reduce((a, b) => a + (b.provisionIsrAnual ?? 0), 0),
        movimientosConciliacion: currentMonthSociedadRows.reduce((a, b) => a + (b.movimientosConciliacion ?? 0), 0),
        totalMovConciliados: currentMonthSociedadRows.reduce((a, b) => a + (b.totalMovConciliados ?? 0), 0),
        provPpIsr: currentMonthSociedadRows.reduce((a, b) => a + (b.provPpIsr ?? 0), 0),
        declaracion: currentMonthSociedadRows.reduce((a, b) => a + (b.declaracion ?? 0), 0),
        diferencia: diffSum,
        diferenciaReal: diffSum,
        kpi: Number((currentMonthSociedadRows.reduce((a, b) => a + b.kpi, 0) / currentMonthSociedadRows.length).toFixed(1)),
      };
    }
    return {
      id: `isr-soc-total-${isrPeriodIdKey}`,
      numSociedad: 'Total',
      razonSocial: '',
      periodo: periodoTexto,
      mes: periodoTexto,
      sdo22000001: 0,
      cta22000001: 0,
      provisionIsrAnual: 0,
      movimientosConciliacion: 0,
      totalMovConciliados: 0,
      provPpIsr: 0,
      declaracion: 0,
      diferencia: 0,
      diferenciaReal: 0,
      kpi: 0,
    };
  }, [isrDbPeriods, activeIsrPeriodKey, isAllMesesSelected, selectedMeses, isrPeriodIdKey, currentMonthSociedadRows]);

  const contraloresList = useMemo(() => {
    return Array.from(new Set(currentMonthData.rows.map((r) => r.rowLabel))).sort();
  }, [currentMonthData]);

  const sociedadesList = useMemo(() => {
    const map = new Map<string, { id: string; name: string; contralor?: string; kpi: number }>();
    let rows = currentMonthSociedadRows;
    if (selectedContralores.length > 0 && !selectedContralores.includes('all')) {
      rows = rows.filter((r) =>
        r.contralor && selectedContralores.some((c) => c.toLowerCase() === r.contralor.toLowerCase())
      );
    }
    rows.forEach((r) => {
      if (!map.has(r.numSociedad)) {
        map.set(r.numSociedad, {
          id: r.numSociedad,
          name: r.razonSocial ? `${r.numSociedad} - ${r.razonSocial}` : `Sociedad ${r.numSociedad}`,
          contralor: r.contralor,
          kpi: r.kpi,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => {
      const na = Number(a.id);
      const nb = Number(b.id);
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
      return a.id.localeCompare(b.id);
    });
  }, [currentMonthSociedadRows, selectedContralores]);

  const aniosList = [
    { id: '2026', label: '2026 (Ejercicio en Curso)' },
    { id: 'all', label: 'Todos los Años' },
  ];

  // Si se selecciona una sociedad, encontrar su Contralor asociado
  const selectedSociedadObj = useMemo(() => {
    if (selectedSociedadIds.length === 1 && selectedSociedadIds[0] !== 'all') {
      return currentMonthSociedadRows.find((s) => s.numSociedad === selectedSociedadIds[0]) || null;
    }
    return null;
  }, [selectedSociedadIds, currentMonthSociedadRows]);

  // Contralores efectivos
  const effectiveContralores = useMemo(() => {
    if (selectedContralores.length > 0 && !selectedContralores.includes('all')) {
      return selectedContralores;
    }
    if (selectedSociedadIds.length > 0 && !selectedSociedadIds.includes('all')) {
      const matched = currentMonthSociedadRows.filter((s) => selectedSociedadIds.includes(s.numSociedad));
      return Array.from(new Set(matched.map((s) => s.contralor).filter(Boolean)));
    }
    return [];
  }, [selectedContralores, selectedSociedadIds, currentMonthSociedadRows]);

  // =========================================================================
  // FILTRADO Y ORDENAMIENTO - TABLERO 1: RESUMEN POR CONTRALOR (IMÁGENES JUNIO & JULIO)
  // =========================================================================
  const filteredContralorRows = useMemo(() => {
    let list = [...currentMonthData.rows];

    // Filtro por Contralores seleccionados en top bar
    if (effectiveContralores.length > 0) {
      list = list.filter((r) =>
        effectiveContralores.some((c) => c.toLowerCase() === r.rowLabel.toLowerCase())
      );
    }

    // Filtro local de búsqueda
    if (contralorSearch.trim()) {
      const q = contralorSearch.toLowerCase();
      list = list.filter((r) => r.rowLabel.toLowerCase().includes(q));
    }

    // Ordenamiento
    if (contralorSortField) {
      list.sort((a, b) => {
        const valA = a[contralorSortField];
        const valB = b[contralorSortField];
        if (valA === null || valA === undefined) return 1;
        if (valB === null || valB === undefined) return -1;
        if (typeof valA === 'string' && typeof valB === 'string') {
          return contralorSortDir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        if (typeof valA === 'number' && typeof valB === 'number') {
          return contralorSortDir === 'asc' ? valA - valB : valB - valA;
        }
        return 0;
      });
    }

    return list;
  }, [currentMonthData, effectiveContralores, contralorSearch, contralorSortField, contralorSortDir]);

  // Totales calculados para Tablero 1
  const calculatedContralorTotal = useMemo<IsrContralorRow>(() => {
    const isAllContralores =
      effectiveContralores.length === 0 &&
      !contralorSearch.trim() &&
      selectedSociedadIds.length === 0;

    if (isAllContralores) {
      return currentMonthData.total;
    }

    const sociedadesACargo = filteredContralorRows.reduce((a, b) => a + b.sociedadesACargo, 0);
    const provisionIsrAnual = filteredContralorRows.reduce((a, b) => a + (b.provisionIsrAnual || 0), 0);
    const movimientosConciliacion = filteredContralorRows.reduce((a, b) => a + (b.movimientosConciliacion || 0), 0);
    const totalMovConciliados = filteredContralorRows.reduce((a, b) => a + (b.totalMovConciliados || 0), 0);
    const sdo22000001 = filteredContralorRows.reduce((a, b) => a + (b.sdo22000001 || b.cta22000001 || 0), 0);
    const provPpIsr = filteredContralorRows.reduce((a, b) => a + (b.provPpIsr || 0), 0);
    const declaracion = filteredContralorRows.reduce((a, b) => a + (b.declaracion || 0), 0);
    const diferencia = filteredContralorRows.reduce((a, b) => a + (b.diferencia ?? b.diferenciaReal ?? 0), 0);

    const avgKpi =
      filteredContralorRows.length === currentMonthData.rows.length
        ? currentMonthData.kpi
        : filteredContralorRows.length > 0
        ? Number((filteredContralorRows.reduce((a, b) => a + b.kpi, 0) / filteredContralorRows.length).toFixed(1))
        : currentMonthData.kpi;

    return {
      id: `isr-c-total-${isrPeriodIdKey}`,
      rowLabel: 'TOTAL',
      contralor: 'TOTAL',
      periodo: isrPeriodDisplayShort,
      mes: isrPeriodDisplayShort,
      sociedadesACargo,
      provisionIsrAnual,
      movimientosConciliacion,
      totalMovConciliados,
      sdo22000001,
      cta22000001: sdo22000001,
      provPpIsr,
      declaracion,
      diferencia,
      diferenciaReal: diferencia,
      kpi: isAllContralores ? currentMonthData.kpi : avgKpi,
    };
  }, [filteredContralorRows, effectiveContralores, isrPeriodIdKey, isrPeriodDisplayShort, currentMonthData, contralorSearch, selectedSociedadIds.length]);

  // =========================================================================
  // FILTRADO Y ORDENAMIENTO - TABLERO 2: DETALLE POR SOCIEDAD (IMÁGENES 1 & 2)
  // =========================================================================
  const filteredSociedadRows = useMemo(() => {
    let list = [...currentMonthSociedadRows];

    // Filtro por Año seleccionado
    if (selectedAnio && selectedAnio !== 'all') {
      if (selectedAnio !== '2026') {
        return [];
      }
    }

    // Filtro por Contralores seleccionados en top bar
    if (selectedContralores.length > 0 && !selectedContralores.includes('all')) {
      list = list.filter((r) =>
        r.contralor && selectedContralores.some((c) => c.toLowerCase() === r.contralor.toLowerCase())
      );
    }

    // Filtro por Sociedades seleccionadas en top bar
    if (selectedSociedadIds.length > 0 && !selectedSociedadIds.includes('all')) {
      list = list.filter((r) => selectedSociedadIds.includes(r.numSociedad));
    }

    // Filtro local de búsqueda (número o razón social)
    if (sociedadSearch.trim()) {
      const q = sociedadSearch.toLowerCase();
      list = list.filter(
        (r) =>
          r.numSociedad.toLowerCase().includes(q) ||
          r.razonSocial.toLowerCase().includes(q) ||
          (r.contralor && r.contralor.toLowerCase().includes(q))
      );
    }

    // Ordenamiento
    if (sociedadSortField) {
      list.sort((a, b) => {
        const valA = a[sociedadSortField];
        const valB = b[sociedadSortField];
        if (valA === null || valA === undefined) return 1;
        if (valB === null || valB === undefined) return -1;
        if (typeof valA === 'string' && typeof valB === 'string') {
          return sociedadSortDir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sociedadSortDir === 'asc' ? valA - valB : valB - valA;
        }
        return 0;
      });
    }

    return list;
  }, [currentMonthSociedadRows, selectedAnio, selectedContralores, selectedSociedadIds, sociedadSearch, sociedadSortField, sociedadSortDir]);

  // Totales calculados para Tablero 2
  const calculatedSociedadTotal = useMemo<IsrSociedadRow>(() => {
    const isAllSociedades =
      filteredSociedadRows.length === currentMonthSociedadRows.length &&
      !sociedadSearch.trim() &&
      selectedContralores.length === 0 &&
      selectedSociedadIds.length === 0;

    if (isAllSociedades) {
      return currentMonthSociedadTotal;
    }

    const sdo22000001 = filteredSociedadRows.reduce((a, b) => a + (b.sdo22000001 ?? b.cta22000001 ?? 0), 0);
    const provisionIsrAnual = filteredSociedadRows.reduce((a, b) => a + (b.provisionIsrAnual ?? 0), 0);
    const movimientosConciliacion = filteredSociedadRows.reduce((a, b) => a + (b.movimientosConciliacion ?? 0), 0);
    const totalMovConciliados = filteredSociedadRows.reduce((a, b) => a + (b.totalMovConciliados ?? 0), 0);
    const provPpIsr = filteredSociedadRows.reduce((a, b) => a + (b.provPpIsr ?? 0), 0);
    const declaracion = filteredSociedadRows.reduce((a, b) => a + (b.declaracion ?? 0), 0);
    const diferencia = filteredSociedadRows.reduce((a, b) => a + (b.diferencia ?? b.diferenciaReal ?? 0), 0);
    const avgKpi =
      filteredSociedadRows.length > 0
        ? Number((filteredSociedadRows.reduce((a, b) => a + b.kpi, 0) / filteredSociedadRows.length).toFixed(1))
        : 0;

    return {
      id: `isr-soc-total-${isrPeriodIdKey}`,
      numSociedad: 'Total',
      razonSocial: '',
      periodo: isrPeriodDisplayShort,
      mes: isrPeriodDisplayShort,
      sdo22000001,
      cta22000001: sdo22000001,
      provisionIsrAnual,
      movimientosConciliacion,
      totalMovConciliados,
      provPpIsr,
      declaracion,
      diferencia,
      diferenciaReal: diferencia,
      kpi: avgKpi,
      contralor: '',
    };
  }, [filteredSociedadRows, currentMonthSociedadRows.length, currentMonthSociedadTotal, isrPeriodIdKey, isrPeriodDisplayShort, sociedadSearch, selectedContralores.length, selectedSociedadIds.length]);

  const justifiedContraloresCount = useMemo(() => {
    return filteredContralorRows.filter((r) => !!justificaciones[r.rowLabel]).length;
  }, [filteredContralorRows, justificaciones]);

  const justifiedSociedadesCount = useMemo(() => {
    return filteredSociedadRows.filter((r) => {
      const j = justificaciones[String(r.numSociedad)] || (r.contralor ? justificaciones[r.contralor] : undefined);
      return j && (j.estatus === 'justificado' || j.estatus === 'en_analisis');
    }).length;
  }, [filteredSociedadRows, justificaciones]);

  const handleDownloadBitacoraExcel = () => {
    const rowsToExport = filteredSociedadRows.map((row, index) => {
      const justif = justificaciones[String(row.numSociedad)] || (row.contralor ? justificaciones[row.contralor] : undefined);
      const correo = justif?.correoUsuario || (row.contralor && CONTRALOR_EMAILS[row.contralor]) || 'mlsalazars@liverpool.com.mx';
      const fechaAcceso = justif?.updatedAt || 'Sin registro aún';
      const estatusTexto = justif
        ? justif.estatus === 'justificado'
          ? 'Justificado al 100%'
          : justif.estatus === 'en_analisis'
          ? 'En Análisis'
          : 'Pendiente'
        : 'Pendiente de Justificación';

      return {
        'No.': index + 1,
        'Fecha y Hora de Acceso / Modificación': fechaAcceso,
        'Correo de Acceso (Liverpool)': correo,
        'Sociedad': row.numSociedad,
        'Razón Social': row.razonSocial,
        'Contralor Evaluado': row.contralor || 'Sin contralor',
        'Mes / Periodo': isrPeriodDisplayShort,
        'Provisión ISR Anual (MXN)': Math.round(row.provisionIsrAnual ?? 0),
        'Movimientos en Conciliación (MXN)': Math.round(row.movimientosConciliacion ?? 0),
        'Total Mov Conciliados (MXN)': Math.round(row.totalMovConciliados ?? 0),
        'Saldo Cuenta 22000001 (MXN)': Math.round(row.sdo22000001 ?? row.cta22000001 ?? 0),
        'Prov PP ISR (MXN)': Math.round(row.provPpIsr ?? 0),
        'Declaración (MXN)': Math.round(row.declaracion ?? 0),
        'Diferencia por Aclarar (MXN)': Math.round(row.diferencia ?? row.diferenciaReal ?? 0),
        'KPI': row.kpi,
        'Estatus': row.estatus || 'Sin estatus',
        'Estatus de Conciliación': estatusTexto,
        '1. Justificación Movimientos en Conciliación': justif?.justificacionMovimientos || 'Sin justificación capturada',
        '2. Justificación Diferencia por Aclarar': justif?.justificacionDiferencia || 'Sin justificación capturada',
        'Plan de Acción y Depuración': justif?.planAccion || 'N/A',
        'Fecha Compromiso': justif?.fechaCompromiso || 'N/A',
        'Contralor / Revisor': justif?.revisor || row.contralor || 'Contraloría',
      };
    });

    // Ordenar cronológicamente por Fecha y Hora de Acceso / Modificación (más reciente primero)
    rowsToExport.sort((a, b) => {
      const dateA = a['Fecha y Hora de Acceso / Modificación'];
      const dateB = b['Fecha y Hora de Acceso / Modificación'];
      if (dateA === 'Sin registro aún' && dateB === 'Sin registro aún') return 0;
      if (dateA === 'Sin registro aún') return 1;
      if (dateB === 'Sin registro aún') return -1;
      return dateB.localeCompare(dateA);
    });

    const worksheet = XLSX.utils.json_to_sheet(rowsToExport);

    // Ajuste de anchos de columna para presentación ejecutiva en Excel
    worksheet['!cols'] = [
      { wch: 6 },  // No.
      { wch: 28 }, // Fecha y Hora de Acceso
      { wch: 32 }, // Correo de Acceso (Liverpool)
      { wch: 14 }, // Sociedad
      { wch: 30 }, // Razón Social
      { wch: 22 }, // Contralor Evaluado
      { wch: 16 }, // Mes / Periodo
      { wch: 22 }, // Provisión ISR Anual
      { wch: 24 }, // Movimientos en Conciliación
      { wch: 22 }, // Total Mov Conciliados
      { wch: 22 }, // Saldo Cuenta 22000001
      { wch: 20 }, // Prov PP ISR
      { wch: 20 }, // Declaración
      { wch: 20 }, // Diferencia Real
      { wch: 10 }, // KPI
      { wch: 24 }, // Estatus de Conciliación
      { wch: 55 }, // 1. Justificación Movimientos
      { wch: 55 }, // 2. Justificación Diferencia
      { wch: 40 }, // Plan de Acción
      { wch: 18 }, // Fecha Compromiso
      { wch: 24 }, // Contralor / Revisor
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Bitacora_ISR_${isrPeriodFileTag}_2026`.slice(0, 31));
    XLSX.writeFile(workbook, `Bitacora_Conciliacion_ISR_${isrPeriodFileTag}_2026.xlsx`);
  };

  // =========================================================================
  // KPI DINÁMICO PARA EL PANEL SUPERIOR (KPI GLOBAL ISR)
  // =========================================================================
  const displayKpi = useMemo(() => {
    if (selectedSociedadObj) return selectedSociedadObj.kpi.toFixed(1);
    if (selectedContralores.length > 0 && !selectedContralores.includes('all')) {
      const matches = currentMonthData.rows.filter((c) =>
        selectedContralores.some((sel) => sel.toLowerCase() === c.rowLabel.toLowerCase())
      );
      if (matches.length > 0) {
        const avg = matches.reduce((acc, m) => acc + m.kpi, 0) / matches.length;
        return avg.toFixed(1);
      }
    }
    return calculatedContralorTotal.kpi.toFixed(1);
  }, [selectedSociedadObj, selectedContralores, currentMonthData.rows, calculatedContralorTotal.kpi]);

  // Manejo de ordenamiento para Tablero 1
  const handleContralorSort = (field: keyof IsrContralorRow) => {
    if (contralorSortField === field) {
      if (contralorSortDir === 'asc') {
        setContralorSortDir('desc');
      } else {
        setContralorSortField(null);
        setContralorSortDir('asc');
      }
    } else {
      setContralorSortField(field);
      setContralorSortDir('asc');
    }
  };

  // Manejo de ordenamiento para Tablero 2
  const handleSociedadSort = (field: keyof IsrSociedadRow) => {
    if (sociedadSortField === field) {
      if (sociedadSortDir === 'asc') {
        setSociedadSortDir('desc');
      } else {
        setSociedadSortField(null);
        setSociedadSortDir('asc');
      }
    } else {
      setSociedadSortField(field);
      setSociedadSortDir('asc');
    }
  };

  // Limpiar todos los filtros
  const handleClearAllFilters = () => {
    setSelectedContralores([]);
    setSelectedSociedadIds([]);
    setSelectedMeses(['all']);
    setSelectedAnio('2026');
    setContralorSearch('');
    setSociedadSearch('');
    setContralorSortField(null);
    setSociedadSortField(null);
  };

  const hasActiveFilters =
    (selectedContralores.length > 0 && !selectedContralores.includes('all')) ||
    (selectedSociedadIds.length > 0 && !selectedSociedadIds.includes('all')) ||
    !isAllMesesSelected ||
    selectedAnio !== '2026' ||
    contralorSearch.trim() !== '' ||
    sociedadSearch.trim() !== '';

  const isrPeriodLabel = useMemo(() => {
    if (isAllMesesSelected) {
      return 'Acumulado (Todos los Periodos)';
    }
    if (selectedMeses.length === 1) {
      return `Mes de ${formatMesLabel(selectedMeses[0])}`;
    }
    return `Periodos: ${selectedMeses.map(formatMesLabel).join(', ')}`;
  }, [isAllMesesSelected, selectedMeses]);

  const handleExportIsr = (exportMode: 'complete' | 'contralor' | 'sociedad' = 'complete') => {
    exportIsrPdf({
      mode: exportMode,
      contralorRows: filteredContralorRows,
      contralorTotal: currentMonthData.total,
      sociedadRows: filteredSociedadRows,
      sociedadTotal: currentMonthSociedadTotal,
      unit,
      periodLabel: isrPeriodLabel,
      anioLabel: selectedAnio === 'all' ? 'Todos los Años' : selectedAnio,
      contralorFilterLabel:
        selectedContralores.length > 0 && !selectedContralores.includes('all')
          ? selectedContralores.join(', ')
          : undefined,
      sociedadFilterLabel:
        selectedSociedadIds.length > 0 && !selectedSociedadIds.includes('all')
          ? selectedSociedadIds.join(', ')
          : undefined,
      globalKpi: displayKpi,
    });
  };

  return (
    <div
      id="rubro-isr"
      className={`bg-white rounded-2xl border-2 border-[#8A185B]/30 shadow-md overflow-hidden scroll-mt-24 transition-all ${className}`}
    >
      {/* ===================================================================== */}
      {/* HEADER PRINCIPAL RUBRO 5 (ISR)                                        */}
      {/* ===================================================================== */}
      <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b-2 border-[#E86C1D] shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-[#661144] text-white flex items-center justify-center font-black text-xl shadow-md border-2 border-white/40 shrink-0">
            {rubroNumero}
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-black text-white uppercase tracking-wide drop-shadow-xs">
              KPI ISR (IMPUESTO SOBRE LA RENTA)
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-end md:self-center">
          {(isCurrentIsrPeriodFromDb || hasIsrData) && (
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-black bg-emerald-500/95 text-white border border-emerald-300 shadow-2xs"
              title="Información sincronizada desde Google Sheets"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Google Sheets al día
            </span>
          )}

          <button
            type="button"
            disabled={isSyncingSheets}
            onClick={() => {
              const cfg = loadDriveConfig();
              if (!isDriveTokenValid(cfg)) {
                void handleGoogleLoginAndSync();
              } else {
                void performIsrSheetsSync();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-[#E86C1D] hover:bg-[#d45f17] text-white border border-amber-300/70 transition-all shadow-2xs cursor-pointer active:scale-95 disabled:opacity-60"
            title="Sincronizar información de ISR directamente desde Google Sheets"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSheets ? 'animate-spin' : ''}`} />
            <span>{isSyncingSheets ? 'Sincronizando...' : 'Sincronizar Google Sheets'}</span>
          </button>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black bg-rose-600 text-white border border-rose-500 shadow-2xs">
            <AlertTriangle className="w-3.5 h-3.5 text-white" />
            EN SEGUIMIENTO (KPI {displayKpi})
          </span>

          {/* Menú de Opciones PDF: Reporte Completo (1 y 2) o por Tablero individual */}
          <div className="relative inline-flex items-center" ref={refPdfMenu}>
            <PdfExportButton
              title="KPI ISR (Impuesto Sobre la Renta)"
              kpiSubtitle={`Seguimiento Contraloría • KPI ${displayKpi}`}
              periodo={isrPeriodLabel}
              filename="Liverpool_KPI_ISR_Reporte_Completo"
              label="PDF ISR (1 y 2)"
              onExport={() => handleExportIsr('complete')}
            />
            <button
              type="button"
              onClick={() => setIsPdfMenuOpen(!isPdfMenuOpen)}
              className="ml-1 p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-all cursor-pointer border border-white/30 shadow-2xs flex items-center justify-center active:scale-95"
              title="Ver opciones de descarga PDF (Reporte Completo o por Tablero)"
            >
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isPdfMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isPdfMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-2xl shadow-2xl border-2 border-[#8A185B] p-2 z-50 animate-in fade-in zoom-in-95 duration-150 text-slate-800">
                <div className="px-3 py-1.5 bg-[#8A185B] text-white rounded-xl text-xs font-black uppercase tracking-wider text-center mb-1.5">
                  OPCIONES DE REPORTE PDF
                </div>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPdfMenuOpen(false);
                      handleExportIsr('complete');
                    }}
                    className="w-full text-left p-2 rounded-xl border border-pink-200 bg-pink-50/80 hover:bg-[#8A185B] hover:text-white transition-all cursor-pointer group flex items-start gap-2"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#8A185B] group-hover:text-white shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-black text-slate-900 group-hover:text-white">
                        Reporte Completo (1 y 2)
                      </div>
                      <div className="text-[10px] text-slate-500 group-hover:text-pink-100">
                        1. Resumen por Contralor + 2. Detalle por Sociedad
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPdfMenuOpen(false);
                      handleExportIsr('contralor');
                    }}
                    className="w-full text-left p-2 rounded-xl border border-slate-200 hover:bg-pink-50 hover:border-pink-300 transition-all cursor-pointer flex items-center gap-2"
                  >
                    <Users className="w-4 h-4 text-[#8A185B] shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-slate-800">1. Resumen por Contralor</div>
                      <div className="text-[10px] text-slate-500">Resumen y KPI por Contraloría</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPdfMenuOpen(false);
                      handleExportIsr('sociedad');
                    }}
                    className="w-full text-left p-2 rounded-xl border border-slate-200 hover:bg-pink-50 hover:border-pink-300 transition-all cursor-pointer flex items-center gap-2"
                  >
                    <Building2 className="w-4 h-4 text-[#8A185B] shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-slate-800">2. Detalle por Sociedad</div>
                      <div className="text-[10px] text-slate-500">Desglose de las {filteredSociedadRows.length} razones sociales</div>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleScrollToTop}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-black bg-white/15 hover:bg-white/25 text-white border border-white/30 transition-all shadow-2xs cursor-pointer active:scale-95"
            title="Volver al Índice General"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            Volver al Índice
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TARJETA KPI GLOBAL ISR Y BOTÓN VER DETALLE                            */}
      {/* ===================================================================== */}
      <div className="p-4 sm:p-5 bg-pink-50/50 border-b border-pink-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
        
        {/* TARJETA KPI GLOBAL ISR */}
        <div className="bg-white p-3.5 rounded-xl border border-pink-200/80 shadow-2xs flex flex-col justify-between w-full sm:w-auto sm:min-w-[340px]">
          <div className="flex items-center justify-between">
            <p className="text-[17px] font-black text-slate-800 uppercase tracking-wider">KPI GLOBAL ISR</p>
            <span
              className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                Number(displayKpi) >= 3.0
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  : Number(displayKpi) >= 2.0
                  ? 'bg-amber-100 text-amber-800 border-amber-200'
                  : 'bg-rose-100 text-rose-800 border-rose-200'
              }`}
            >
              {Number(displayKpi) >= 3.0 ? 'Meta Cumplida' : Number(displayKpi) >= 2.0 ? 'En Seguimiento' : 'En Atención'}
            </span>
          </div>
          <div className="flex items-baseline gap-2 my-1">
            <span className="text-2xl font-black text-[#D4006E]">{displayKpi}</span>
            <span className="text-[11px] text-slate-500 font-semibold">/ 3.0 Meta</span>
          </div>
          <p className="text-[10px] text-slate-500 leading-tight">
            {isrPeriodDisplayBadge} • Año {selectedAnio === 'all' ? 'Todos los Años' : selectedAnio}
          </p>
        </div>

        {/* BOTÓN VER DETALLE Y CONFIGURADOR DE LIGA DRIVE */}
        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          <a
            href={driveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-[#D4006E] to-[#B0005B] hover:from-[#B0005B] hover:to-[#96004D] text-white shadow-2xs hover:shadow-md transition-all cursor-pointer group active:scale-98"
            title={`Abrir Google Drive en una nueva pestaña:\n${driveUrl}`}
          >
            <ExternalLink className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
            <span>Ver detalle</span>
          </a>
          <button
            type="button"
            onClick={() => {
              setInputDriveUrl(driveUrl);
              setDriveSaveSuccess(false);
              setIsDriveModalOpen(true);
            }}
            className="p-2.5 rounded-xl border border-pink-300 bg-white hover:bg-pink-50 text-[#D4006E] hover:text-[#96004D] shadow-2xs transition-all cursor-pointer group shrink-0"
            title="Configurar o cambiar la liga de Google Drive"
          >
            <Link2 className="w-3.5 h-3.5 group-hover:rotate-45 transition-transform" />
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* ESTADO DE SINCRONIZACIÓN GOOGLE SHEETS (SIN DATOS MUESTRA)            */}
      {/* ===================================================================== */}
      {!hasIsrData && (
        <div className="p-5 sm:p-6 bg-pink-50/70 border-b border-pink-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#8A185B]/10 flex items-center justify-center text-[#8A185B] shrink-0">
              {isSyncingSheets ? (
                <RefreshCw className="w-5 h-5 animate-spin" />
              ) : (
                <AlertCircle className="w-5 h-5" />
              )}
            </div>
            <div>
              <h4 className="text-sm font-black text-[#8A185B]">
                {isSyncingSheets
                  ? 'Cargando información de 5. ISR desde Google Sheets...'
                  : needsGoogleAuth
                  ? 'Conecta tu cuenta corporativa de Google para cargar 5. ISR'
                  : 'Pendiente de sincronización desde Google Sheets'}
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                {sheetsSyncError ||
                  'Los datos de 5. ISR se obtienen en vivo desde Google Sheets.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {needsGoogleAuth && (
              <button
                type="button"
                disabled={isSyncingSheets}
                onClick={() => void handleGoogleLoginAndSync()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-[#8A185B] hover:bg-[#73124b] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Iniciar sesión con Google y Cargar</span>
              </button>
            )}
            <button
              type="button"
              disabled={isSyncingSheets}
              onClick={() => void performIsrSheetsSync()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSheets ? 'animate-spin' : ''}`} />
              <span>Reintentar</span>
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* BARRA DE CHIPS DE FILTROS ACTIVOS                                     */}
      {/* ===================================================================== */}
      {hasActiveFilters && (
        <div className="px-5 py-2.5 bg-pink-100/50 border-b border-pink-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#96004D] flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              Filtros activos:
            </span>

            {selectedContralores.length > 0 && !selectedContralores.includes('all') && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-pink-300 text-[#96004D] font-bold shadow-2xs">
                Contralores ({selectedContralores.length}): {selectedContralores.join(', ')}
                <button
                  type="button"
                  onClick={handleSelectAllContralores}
                  className="hover:text-red-600 cursor-pointer ml-0.5"
                  title="Quitar filtros de contralor"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {selectedSociedadIds.length > 0 && !selectedSociedadIds.includes('all') && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-pink-300 text-[#96004D] font-bold shadow-2xs">
                Sociedades ({selectedSociedadIds.length}): {selectedSociedadIds.join(', ')}
                <button
                  type="button"
                  onClick={handleSelectAllSociedades}
                  className="hover:text-red-600 cursor-pointer ml-0.5"
                  title="Quitar filtros de sociedad"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {!isAllMesesSelected && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-pink-300 text-[#96004D] font-bold shadow-2xs">
                Periodo ({selectedMeses.length}): {selectedMeses.map(formatMesShort).join(', ')}
                <button
                  type="button"
                  onClick={() => setSelectedMeses(['all'])}
                  className="hover:text-red-600 cursor-pointer ml-0.5"
                  title="Restablecer a Todos los periodos"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {(contralorSearch || sociedadSearch) && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-pink-300 text-[#96004D] font-bold shadow-2xs">
                Búsqueda: {contralorSearch || sociedadSearch}
                <button
                  type="button"
                  onClick={() => {
                    setContralorSearch('');
                    setSociedadSearch('');
                  }}
                  className="hover:text-red-600 cursor-pointer ml-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleClearAllFilters}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D4006E] hover:text-[#96004D] hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Limpiar todos los filtros
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SELECTOR DE VISTA DE TABLEROS (PESTAÑAS)                              */}
      {/* ===================================================================== */}
      <div className="p-4 sm:p-5 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-pink-50 p-1.5 rounded-xl border border-pink-200">
          <button
            type="button"
            onClick={() => setViewMode('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'all'
                ? 'bg-[#D4006E] text-white shadow-xs'
                : 'text-[#96004D] hover:bg-pink-100/70'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Ambos Tableros</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('contralor')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'contralor'
                ? 'bg-[#D4006E] text-white shadow-xs'
                : 'text-[#96004D] hover:bg-pink-100/70'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>1. Resumen por Contralor</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('sociedad')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'sociedad'
                ? 'bg-[#D4006E] text-white shadow-xs'
                : 'text-[#96004D] hover:bg-pink-100/70'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>2. Detalle por Sociedad</span>
          </button>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <CurrencyUnitToggle />
        </div>
      </div>

      {/* ===================================================================== */}
      {/* CUERPO DE TABLEROS                                                    */}
      {/* ===================================================================== */}
      <div className="p-4 sm:p-6 space-y-8 bg-slate-50/40">

        {/* =================================================================== */}
        {/* TABLERO 1: RESUMEN POR CONTRALOR (IMAGEN 1 & 3)                    */}
        {/* =================================================================== */}
        {(viewMode === 'all' || viewMode === 'contralor') && (
          <div className="bg-white rounded-2xl border-2 border-[#8A185B]/30 shadow-md p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-1 border-b border-pink-100">
              <div>
                <h4 className="text-sm sm:text-base font-black text-[#8A185B] uppercase tracking-wide flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E86C1D]" />
                  Resumen de Conciliación ISR por Contralor
                </h4>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">

                {/* Contador de justificaciones */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-pink-50 border border-pink-200 text-[#8A185B] text-xs font-bold shadow-2xs">
                  <FileText className="w-3.5 h-3.5 text-[#8A185B]" />
                  <span>Justificaciones:</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-white border border-pink-200 text-[#8A185B] font-mono font-black text-[11px]">
                    {justifiedSociedadesCount} / {filteredSociedadRows.length}
                  </span>
                </div>

                {/* Botón descarga directa PDF Tablero 1 */}
                <button
                  type="button"
                  onClick={() => handleExportIsr('contralor')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-[#8A185B] hover:bg-[#721049] text-white border border-[#8A185B] shadow-2xs transition-all cursor-pointer active:scale-95"
                  title="Descargar PDF de 1. Resumen de Conciliación ISR por Contralor"
                >
                  <Download className="w-3.5 h-3.5 text-white" />
                  <span>PDF 1. Contralor</span>
                </button>

                {/* Botón verde (flecha hacia abajo / descarga) y Botón magenta institucional (agrupador) */}
                <div className="flex flex-col gap-1 items-center justify-center">
                  <button
                    type="button"
                    onClick={handleDownloadBitacoraExcel}
                    className="inline-flex items-center justify-center w-8 h-7 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs hover:shadow-xs transition-all cursor-pointer active:scale-95"
                    title={`Descargar bitácora completa de ${isrPeriodDisplayShort} en Excel con fechas de acceso y correos`}
                    aria-label="Descargar bitácora en Excel"
                  >
                    <Download className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsHtoKCollapsed(!isHtoKCollapsed)}
                    className="inline-flex items-center justify-center w-8 h-7 rounded-md bg-[#8A185B]/10 hover:bg-[#8A185B]/20 text-[#8A185B] border border-[#8A185B]/30 shadow-2xs hover:shadow-xs transition-all cursor-pointer active:scale-95"
                    title={isHtoKCollapsed ? 'Desagrupar columnas H a K' : 'Agrupar columnas H a K'}
                    aria-label={isHtoKCollapsed ? 'Desagrupar columnas H a K' : 'Agrupar columnas H a K'}
                  >
                    <Layers className="w-4 h-4 text-[#8A185B]" />
                  </button>
                </div>

                {/* Buscador local */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={contralorSearch}
                    onChange={(e) => setContralorSearch(e.target.value)}
                    placeholder="Buscar contralor..."
                    className="pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-pink-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#8A185B] w-48 sm:w-56"
                  />
                  {contralorSearch && (
                    <button
                      type="button"
                      onClick={() => setContralorSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* BOTONES OFICIALES EN FORMATO GUINDA CORPORATIVO (AÑO, PERIODO, SOCIEDAD, CONTRALOR) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 items-stretch py-1 relative z-20">
              {/* 1. BOTÓN AÑO */}
              <div className="relative" ref={refTopAnio}>
                <div className="h-full bg-[#8A185B] text-white p-2.5 sm:p-3 rounded-2xl border-t-4 border-[#E86C1D] shadow-md flex flex-col justify-between">
                  <div className="text-center font-black uppercase tracking-wider text-white text-xs sm:text-sm py-0.5 font-['Times_New_Roman',Times,serif] drop-shadow-xs select-none">
                    AÑO
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsTopAnioOpen(!isTopAnioOpen);
                      setIsTopMesOpen(false);
                      setIsTopSociedadOpen(false);
                      setIsTopContralorOpen(false);
                    }}
                    className="mt-1.5 w-full bg-white border border-slate-200 rounded-full px-3.5 py-1.5 flex items-center justify-between shadow-xs hover:border-[#D4006E] transition-all cursor-pointer group"
                  >
                    <span className="text-xs sm:text-sm font-bold text-slate-800 truncate pr-1">
                      {selectedAnio === 'all' ? 'Todos los Años' : selectedAnio}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#8A185B] shrink-0 stroke-[2.5] transition-transform duration-200 ${
                        isTopAnioOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {isTopAnioOpen && (
                  <div className="absolute left-0 mt-2 w-64 bg-white border-2 border-pink-200 rounded-2xl shadow-2xl z-50 p-2.5 space-y-1.5 text-xs animate-in fade-in zoom-in-95 duration-150">
                    <div className="bg-[#8A185B] text-white font-black text-xs uppercase tracking-wider py-1.5 px-3 rounded-xl text-center shadow-xs">
                      FILTRAR POR AÑO
                    </div>
                    <div className="space-y-1 pt-0.5">
                      {aniosList.map((a) => {
                        const isSel = (a.id === 'all' && (selectedAnio === 'all' || !selectedAnio)) || selectedAnio === a.id;
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              setSelectedAnio(a.id);
                              setIsTopAnioOpen(false);
                            }}
                            className={`w-full flex items-center justify-between p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                              isSel
                                ? 'bg-pink-100/70 border-pink-300 text-[#8A185B] font-extrabold'
                                : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-pink-50/50 font-bold'
                            }`}
                          >
                            <span>{a.label}</span>
                            {isSel && <Check className="w-3.5 h-3.5 text-[#8A185B] stroke-[3]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. BOTÓN PERIODO */}
              <div className="relative" ref={refTopMes}>
                <div className="h-full bg-[#8A185B] text-white p-2.5 sm:p-3 rounded-2xl border-t-4 border-[#E86C1D] shadow-md flex flex-col justify-between">
                  <div className="text-center font-black uppercase tracking-wider text-white text-xs sm:text-sm py-0.5 font-['Times_New_Roman',Times,serif] drop-shadow-xs select-none">
                    PERIODO
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsTopMesOpen(!isTopMesOpen);
                      setIsTopAnioOpen(false);
                      setIsTopSociedadOpen(false);
                      setIsTopContralorOpen(false);
                    }}
                    className="mt-1.5 w-full bg-white border border-slate-200 rounded-full px-3.5 py-1.5 flex items-center justify-between shadow-xs hover:border-[#D4006E] transition-all cursor-pointer group"
                  >
                    <span className="text-xs sm:text-sm font-bold text-slate-800 truncate pr-1">
                      {isrPeriodDisplayShort}
                    </span>
                    {isTopMesOpen ? (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-800 shrink-0 stroke-[2.5]" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-800 shrink-0 stroke-[2.5]" />
                    )}
                  </button>
                </div>

                {isTopMesOpen && (
                  <div className="absolute left-0 mt-2 w-80 sm:w-96 bg-white border border-pink-200 rounded-3xl shadow-2xl z-50 p-3 sm:p-4 space-y-2.5 text-xs animate-in fade-in zoom-in-95 duration-150">
                    {/* ENCABEZADO: FILTRAR POR PERIODO */}
                    <div className="bg-[#8A185B] text-white font-black text-xs sm:text-sm uppercase tracking-wider py-2.5 px-4 rounded-2xl flex items-center justify-between shadow-xs">
                      <span>FILTRAR POR PERIODO / MES</span>
                      <button
                        type="button"
                        onClick={() => setIsTopMesOpen(false)}
                        className="text-white hover:text-pink-200 transition-colors cursor-pointer p-0.5 rounded-full"
                        title="Cerrar"
                      >
                        <X className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </div>

                    {/* 1. OPCIÓN ACUMULADA: TODOS LOS PERIODOS */}
                    {(() => {
                      const isTodosSelected = isAllMesesSelected;

                      return (
                        <button
                          type="button"
                          onClick={() => {
                            handleToggleMes('all');
                          }}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl border transition-all cursor-pointer ${
                            isTodosSelected
                              ? 'bg-pink-50/90 border-pink-300 text-[#8A185B] ring-1 ring-pink-300'
                              : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-pink-50/50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 shadow-2xs ${
                                isTodosSelected
                                  ? 'bg-[#8A185B] text-white'
                                  : 'border-2 border-slate-300 bg-white text-slate-400'
                              }`}
                            >
                              {isTodosSelected ? (
                                <Check className="w-3 h-3 text-white stroke-[3]" />
                              ) : (
                                <Minus className="w-3 h-3 text-slate-400 stroke-[3]" />
                              )}
                            </span>
                            <div className="text-left">
                              <span
                                className={`text-xs sm:text-[13px] block font-bold ${
                                  isTodosSelected ? 'text-[#8A185B] font-extrabold' : 'text-slate-800'
                                }`}
                              >
                                Todos los periodos (acumulado)
                              </span>
                              <span className="text-[10px] text-slate-500 font-medium">
                                {(() => {
                                  if (!isrDbPeriods['acumulado']) return 'Junio - Septiembre 2026';
                                  const dbMonths = mesesList.filter((m) => Boolean(isrDbPeriods[m.id]));
                                  if (dbMonths.length >= 2) {
                                    return `Base Tablero (${dbMonths[0].short} - ${dbMonths[dbMonths.length - 1].short} 2026)`;
                                  }
                                  if (dbMonths.length === 1) {
                                    return `Base Tablero (${dbMonths[0].label} 2026)`;
                                  }
                                  return 'Actualizado desde Base de Datos';
                                })()}
                              </span>
                            </div>
                          </div>
                          <span
                            className={`font-black text-[11px] px-2.5 py-0.5 rounded-full ${
                              isTodosSelected
                                ? 'bg-pink-100 text-[#8A185B]'
                                : 'bg-slate-200/80 text-slate-600'
                            }`}
                          >
                            Acumulado
                          </span>
                        </button>
                      );
                    })()}

                    {/* SEPARADOR Y TÍTULO DE MESES */}
                    <div className="pt-1 px-1 flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider border-t border-slate-100">
                      <span>Meses Disponibles (2026)</span>
                      <span className="text-[10px] lowercase text-slate-400">selección múltiple</span>
                    </div>

                    {/* LISTA DE MESES DE ENERO A DICIEMBRE */}
                    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                      {mesesList.map((m) => {
                        const isSelected =
                          !isAllMesesSelected &&
                          selectedMeses.some(
                            (sm) => sm.toLowerCase() === m.id.toLowerCase() || sm.toLowerCase() === m.label.toLowerCase()
                          );

                        if (m.disabled) {
                          return (
                            <div
                              key={m.id}
                              className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl border border-slate-100 bg-slate-50/60 select-none opacity-50"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="w-4 h-4 rounded-full border border-slate-300 bg-slate-100 flex items-center justify-center shrink-0 text-slate-400">
                                  <Minus className="w-2.5 h-2.5 text-slate-400" />
                                </span>
                                <div>
                                  <span className="font-semibold text-xs text-slate-500">
                                    {m.label} 2026
                                  </span>
                                  {m.subtitle ? (
                                    <span className="text-[10px] text-slate-400 block">
                                      {m.subtitle}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                              <span className="bg-slate-200/70 text-slate-500 font-bold text-[10px] px-2 py-0.5 rounded-full">
                                SIN DATOS
                              </span>
                            </div>
                          );
                        }

                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              handleToggleMes(m.id);
                            }}
                            className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl border transition-all cursor-pointer text-left ${
                              isSelected
                                ? 'bg-pink-50 border-pink-300 text-[#8A185B] shadow-2xs ring-1 ring-pink-300'
                                : 'bg-white border-slate-200 text-slate-800 hover:bg-pink-50/40 hover:border-pink-200'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? 'bg-[#8A185B] text-white shadow-xs'
                                    : 'border-2 border-slate-300 bg-white text-transparent'
                                }`}
                              >
                                {isSelected && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                              </span>
                              <div>
                                <span
                                  className={`text-xs font-bold block ${
                                    isSelected ? 'text-[#8A185B] font-extrabold' : 'text-slate-800'
                                  }`}
                                >
                                  {m.label} 2026
                                </span>
                                {m.subtitle ? (
                                  <span className="text-[10px] text-slate-500 block">
                                    {m.subtitle}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                isSelected
                                  ? 'bg-[#8A185B] text-white'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}
                            >
                              Con Información
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* BOTÓN LISTO */}
                    <div className="flex justify-between items-center pt-2 pb-0.5 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleToggleMes('all')}
                        className="text-xs text-slate-600 hover:text-[#8A185B] underline font-semibold cursor-pointer"
                      >
                        Restablecer a Acumulado
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsTopMesOpen(false)}
                        className="bg-[#8A185B] hover:bg-[#721049] text-white font-extrabold text-xs sm:text-sm px-5 py-1.5 rounded-xl shadow-xs transition-colors cursor-pointer"
                      >
                        Listo
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. BOTÓN SOCIEDAD */}
              <div className="relative" ref={refTopSociedad}>
                <div className="h-full bg-[#8A185B] text-white p-2.5 sm:p-3 rounded-2xl border-t-4 border-[#E86C1D] shadow-md flex flex-col justify-between">
                  <div className="text-center font-black uppercase tracking-wider text-white text-xs sm:text-sm py-0.5 font-['Times_New_Roman',Times,serif] drop-shadow-xs select-none">
                    SOCIEDAD
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsTopSociedadOpen(!isTopSociedadOpen);
                      setIsTopAnioOpen(false);
                      setIsTopMesOpen(false);
                      setIsTopContralorOpen(false);
                    }}
                    className="mt-1.5 w-full bg-white border border-slate-200 rounded-full px-3.5 py-1.5 flex items-center justify-between shadow-xs hover:border-[#D4006E] transition-all cursor-pointer group"
                  >
                    <span className="text-xs sm:text-sm font-bold text-slate-800 truncate pr-1">
                      {selectedSociedadIds.length === 0 || selectedSociedadIds.includes('all')
                        ? 'Todas las Sociedades'
                        : selectedSociedadIds.length === 1
                        ? `Soc. ${selectedSociedadIds[0]}`
                        : `${selectedSociedadIds.length} Sociedades`}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#8A185B] shrink-0 stroke-[2.5] transition-transform duration-200 ${
                        isTopSociedadOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {isTopSociedadOpen && (
                  <div className="absolute left-0 mt-2 w-80 max-h-80 overflow-y-auto bg-white border-2 border-pink-200 rounded-2xl shadow-2xl z-50 p-2.5 space-y-1.5 text-xs animate-in fade-in zoom-in-95 duration-150">
                    <div className="bg-[#8A185B] text-white font-black text-xs uppercase tracking-wider py-1.5 px-3 rounded-xl text-center shadow-xs sticky top-0 z-10 flex items-center justify-between">
                      <span>FILTRAR POR SOCIEDAD</span>
                      {selectedSociedadIds.length > 0 && !selectedSociedadIds.includes('all') && (
                        <button
                          type="button"
                          onClick={handleSelectAllSociedades}
                          className="text-[10px] text-pink-200 hover:text-white underline font-bold cursor-pointer"
                        >
                          Limpiar ({selectedSociedadIds.length})
                        </button>
                      )}
                    </div>

                    <div className="relative pt-1">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 mt-0.5" />
                      <input
                        type="text"
                        value={topSociedadSearch}
                        onChange={(e) => setTopSociedadSearch(e.target.value)}
                        placeholder="Buscar sociedad..."
                        className="w-full pl-8 pr-7 py-1.5 text-xs border border-pink-200 rounded-xl bg-slate-50 focus:outline-hidden focus:ring-1 focus:ring-[#8A185B]"
                      />
                      {topSociedadSearch && (
                        <button
                          type="button"
                          onClick={() => setTopSociedadSearch('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer mt-0.5"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="space-y-1 pt-0.5">
                      <button
                        type="button"
                        onClick={handleSelectAllSociedades}
                        className={`w-full flex items-center justify-between p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                          selectedSociedadIds.length === 0 || selectedSociedadIds.includes('all')
                            ? 'bg-pink-100/70 border-pink-300 text-[#8A185B] font-extrabold'
                            : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-pink-50/50 font-bold'
                        }`}
                      >
                        <span>Todas las Sociedades ({sociedadesList.length})</span>
                        {(selectedSociedadIds.length === 0 || selectedSociedadIds.includes('all')) && (
                          <Check className="w-3.5 h-3.5 text-[#8A185B] stroke-[3]" />
                        )}
                      </button>

                      {sociedadesList
                        .filter((s) => {
                          if (!topSociedadSearch.trim()) return true;
                          const q = topSociedadSearch.toLowerCase();
                          return s.id.toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
                        })
                        .map((s) => {
                          const isSel = selectedSociedadIds.includes(s.id);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleSociedad(s.id);
                              }}
                              className={`w-full flex items-center justify-between p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                                isSel
                                  ? 'bg-pink-100/70 border-pink-300 text-[#8A185B] font-extrabold'
                                  : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-pink-50/50 font-bold'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0 pr-2">
                                <input
                                  type="checkbox"
                                  checked={isSel}
                                  readOnly
                                  className="accent-[#8A185B] w-3.5 h-3.5 rounded pointer-events-none shrink-0"
                                />
                                <div className="min-w-0">
                                  <span className="font-bold">Soc. {s.id}</span>
                                  <span className="text-[11px] block truncate opacity-85">{s.name}</span>
                                </div>
                              </div>
                              {isSel && <Check className="w-3.5 h-3.5 text-[#8A185B] stroke-[3] shrink-0" />}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>

              {/* 4. BOTÓN CONTRALOR */}
              <div className="relative" ref={refTopContralor}>
                <div className="h-full bg-[#8A185B] text-white p-2.5 sm:p-3 rounded-2xl border-t-4 border-[#E86C1D] shadow-md flex flex-col justify-between">
                  <div className="text-center font-black uppercase tracking-wider text-white text-xs sm:text-sm py-0.5 font-['Times_New_Roman',Times,serif] drop-shadow-xs select-none">
                    CONTRALOR
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsTopContralorOpen(!isTopContralorOpen);
                      setIsTopAnioOpen(false);
                      setIsTopMesOpen(false);
                      setIsTopSociedadOpen(false);
                    }}
                    className="mt-1.5 w-full bg-white border border-slate-200 rounded-full px-3.5 py-1.5 flex items-center justify-between shadow-xs hover:border-[#D4006E] transition-all cursor-pointer group"
                  >
                    <span className="text-xs sm:text-sm font-bold text-slate-800 truncate pr-1">
                      {selectedContralores.length === 0 || selectedContralores.includes('all')
                        ? 'Todos los Contralores'
                        : selectedContralores.length === 1
                        ? selectedContralores[0]
                        : `${selectedContralores.length} Contralores`}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#8A185B] shrink-0 stroke-[2.5] transition-transform duration-200 ${
                        isTopContralorOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {isTopContralorOpen && (
                  <div className="absolute right-0 sm:right-auto sm:left-0 lg:right-0 lg:left-auto mt-2 w-72 max-h-80 overflow-y-auto bg-white border-2 border-pink-200 rounded-2xl shadow-2xl z-50 p-2.5 space-y-1.5 text-xs animate-in fade-in zoom-in-95 duration-150">
                    <div className="bg-[#8A185B] text-white font-black text-xs uppercase tracking-wider py-1.5 px-3 rounded-xl text-center shadow-xs sticky top-0 z-10 flex items-center justify-between">
                      <span>FILTRAR POR CONTRALOR</span>
                      {selectedContralores.length > 0 && !selectedContralores.includes('all') && (
                        <button
                          type="button"
                          onClick={handleSelectAllContralores}
                          className="text-[10px] text-pink-200 hover:text-white underline font-bold cursor-pointer"
                        >
                          Limpiar ({selectedContralores.length})
                        </button>
                      )}
                    </div>

                    <div className="space-y-1 pt-0.5">
                      <button
                        type="button"
                        onClick={handleSelectAllContralores}
                        className={`w-full flex items-center justify-between p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                          selectedContralores.length === 0 || selectedContralores.includes('all')
                            ? 'bg-pink-100/70 border-pink-300 text-[#8A185B] font-extrabold'
                            : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-pink-50/50 font-bold'
                        }`}
                      >
                        <span>Todos los Contralores ({contraloresList.length})</span>
                        {(selectedContralores.length === 0 || selectedContralores.includes('all')) && (
                          <Check className="w-3.5 h-3.5 text-[#8A185B] stroke-[3]" />
                        )}
                      </button>

                      {contraloresList.map((c) => {
                        const isSel = selectedContralores.includes(c);
                        const cRows = currentMonthData.rows.filter((row) => row.rowLabel === c);
                        const avgKpi = cRows.length > 0 ? (cRows.reduce((a, b) => a + b.kpi, 0) / cRows.length).toFixed(1) : '0.0';
                        const socCount = cRows[0]?.sociedadesACargo || 0;
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleContralor(c);
                            }}
                            className={`w-full flex items-center justify-between p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                              isSel
                                ? 'bg-pink-100/70 border-pink-300 text-[#8A185B] font-extrabold'
                                : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-pink-50/50 font-bold'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0 pr-2">
                              <input
                                type="checkbox"
                                checked={isSel}
                                readOnly
                                className="accent-[#8A185B] w-3.5 h-3.5 rounded pointer-events-none shrink-0"
                              />
                              <div className="min-w-0">
                                <span className="block truncate font-bold">{c}</span>
                                <span className="text-[10px] block opacity-80 font-normal">
                                  {socCount} soc. • KPI {avgKpi}
                                </span>
                              </div>
                            </div>
                            {isSel && <Check className="w-3.5 h-3.5 text-[#8A185B] stroke-[3] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* TABLA ESTILO MATRIZ CON INMOVILIZADOR */}
            <div className="overflow-x-auto overflow-y-auto rounded-2xl border-2 border-[#8A185B]/40 shadow-md max-h-[600px] isolate bg-white scroll-smooth">
              <table className="w-full text-left text-xs sm:text-sm border-separate border-spacing-0 font-sans min-w-[760px]">
                {/* ENCABEZADO INSTITUCIONAL MAGENTA CON TEXTO BLANCO Y BORDE NARANJA */}
                <thead className="sticky top-0 z-30 shadow-md bg-[#8A185B] text-white font-black uppercase tracking-wider text-[11px] sm:text-xs select-none border-b-2 border-[#E86C1D]">
                  {/* FILA 1: AGRUPADOR VISUAL Y LETRAS MAYÚSCULAS H, I, J, K CENTRADAS */}
                  <tr className="bg-[#8A185B] text-white font-black select-none border-b border-white/20">
                    {/* Contralor / Meses - rowSpan 2, Inmovilizado a la izquierda */}
                    <th
                      scope="col"
                      rowSpan={2}
                      onClick={() => handleContralorSort('rowLabel')}
                      className="py-3 px-3.5 text-left cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 border-b-2 border-[#E86C1D] sticky left-0 top-0 z-50 bg-[#8A185B] text-white uppercase tracking-wider text-xs min-w-[150px] max-w-[180px] shadow-[3px_0_6px_-2px_rgba(0,0,0,0.25)] align-middle"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <span className="p-0.5 rounded bg-white/20 border border-white/30 text-white">
                          <ChevronDown className="w-3 h-3" />
                        </span>
                        <span>Meses</span>
                        {contralorSortField === 'rowLabel' ? (
                          contralorSortDir === 'asc' ? (
                            <ArrowUpIcon className="w-3 h-3 text-pink-200" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-pink-200" />
                          )
                        ) : (
                          <ArrowUpDown className="w-2.5 h-2.5 text-pink-200/60 opacity-60" />
                        )}
                      </div>
                    </th>

                    {!isHtoKCollapsed ? (
                      <>
                        {/* [H] Letra H centrada */}
                        <th
                          scope="col"
                          onClick={() => handleContralorSort('sdo22000001')}
                          className="py-1.5 px-1.5 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 border-b border-white/20 bg-[#8A185B] text-white w-[95px] max-w-[110px]"
                          title="Columna H: Saldo 22000001"
                        >
                          <span className="text-base sm:text-lg font-black text-white tracking-widest inline-block">
                            H
                          </span>
                        </th>

                        {/* [I] Letra I centrada */}
                        <th
                          scope="col"
                          onClick={() => handleContralorSort('provisionIsrAnual')}
                          className="py-1.5 px-1.5 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 border-b border-white/20 bg-[#8A185B] text-white w-[100px] max-w-[115px]"
                          title="Columna I: (-) Provisión ISR anual"
                        >
                          <span className="text-base sm:text-lg font-black text-white tracking-widest inline-block">
                            I
                          </span>
                        </th>

                        {/* [J] Letra J centrada */}
                        <th
                          scope="col"
                          onClick={() => handleContralorSort('movimientosConciliacion')}
                          className="py-1.5 px-1.5 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 border-b border-white/20 bg-[#8A185B] text-white w-[110px] max-w-[125px]"
                          title="Columna J: (-) Movimientos en Conciliación"
                        >
                          <span className="text-base sm:text-lg font-black text-white tracking-widest inline-block">
                            J
                          </span>
                        </th>

                        {/* [K] Letra K centrada */}
                        <th
                          scope="col"
                          onClick={() => handleContralorSort('totalMovConciliados')}
                          className="py-1.5 px-1.5 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 border-b border-white/20 bg-[#8A185B] text-white w-[110px] max-w-[125px]"
                          title="Columna K: (I+J) Total mov conciliados"
                        >
                          <span className="text-base sm:text-lg font-black text-white tracking-widest inline-block">
                            K
                          </span>
                        </th>
                      </>
                    ) : (
                      /* Encabezado Fila 1 Columna Agrupada H a K */
                      <th
                        scope="col"
                        onClick={() => handleContralorSort('totalMovConciliados')}
                        className="py-1.5 px-2 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 border-b border-white/20 bg-[#8A185B] text-white w-[115px] max-w-[125px]"
                        title="Agrupador H a K: Total mov conciliados (Clic para desagrupar o ver detalles)"
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="text-base sm:text-lg font-black text-white tracking-widest inline-block">
                            H - K
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-white/20 text-white text-[10px] font-black border border-white/30">
                            [+] Agrupado
                          </span>
                        </div>
                      </th>
                    )}

                    {/* (=) Provisión pago provisional ISR (H-K) - rowSpan 2 */}
                    <th
                      scope="col"
                      rowSpan={2}
                      onClick={() => handleContralorSort('provPpIsr')}
                      className="py-2 px-2.5 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 border-b-2 border-[#E86C1D] bg-[#8A185B] text-white uppercase tracking-wider align-middle w-[130px] max-w-[140px]"
                    >
                      <div className="flex items-center justify-end gap-1 leading-tight">
                        <span className="break-words">(=) Provisión pago provisional ISR (H-K)</span>
                        {contralorSortField === 'provPpIsr' && (
                          contralorSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                        )}
                      </div>
                    </th>

                    {/* Declaración - rowSpan 2 */}
                    <th
                      scope="col"
                      rowSpan={2}
                      onClick={() => handleContralorSort('declaracion')}
                      className="py-2 px-2 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 border-b-2 border-[#E86C1D] bg-[#8A185B] text-white uppercase tracking-wider align-middle w-[95px] max-w-[105px]"
                    >
                      <div className="flex items-center justify-end gap-1 leading-tight">
                        <span>Declaración</span>
                        {contralorSortField === 'declaracion' && (
                          contralorSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                        )}
                      </div>
                    </th>

                    {/* Diferencia por Aclarar - rowSpan 2 */}
                    <th
                      scope="col"
                      rowSpan={2}
                      onClick={() => handleContralorSort('diferencia')}
                      className="py-2 px-2 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 border-b-2 border-[#E86C1D] bg-[#8A185B] text-white uppercase tracking-wider align-middle min-w-[125px]"
                    >
                      <div className="flex items-center justify-end gap-1 leading-tight">
                        <span>DIFERENCIA POR ACLARAR</span>
                        {contralorSortField === 'diferencia' && (
                          contralorSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                        )}
                      </div>
                    </th>

                    {/* KPI - rowSpan 2 */}
                    <th
                      scope="col"
                      rowSpan={2}
                      onClick={() => handleContralorSort('kpi')}
                      className="py-2 px-1.5 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 border-b-2 border-[#E86C1D] bg-[#8A185B] text-white uppercase tracking-wider w-16 max-w-[70px] align-middle"
                    >
                      <div className="flex items-center justify-center gap-1 leading-tight">
                        <span>KPI</span>
                        {contralorSortField === 'kpi' && (
                          contralorSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                        )}
                      </div>
                    </th>

                    {/* Bitácora - rowSpan 2 */}
                    <th
                      scope="col"
                      rowSpan={2}
                      className="py-2.5 px-3 text-center font-black border-b-2 border-[#E86C1D] bg-[#8A185B] text-white uppercase tracking-wider align-middle w-32 max-w-[130px]"
                    >
                      Bitácora
                    </th>
                  </tr>

                  {/* FILA 2: NOMBRES DE LAS COLUMNAS H, I, J, K CON TEXTO AJUSTADO */}
                  <tr className="bg-[#8A185B] text-white border-b-2 border-[#E86C1D] font-black select-none text-[11px] sm:text-xs">
                    {!isHtoKCollapsed ? (
                      <>
                        {/* Sdo 22000001 (Columna H) */}
                        <th
                          scope="col"
                          onClick={() => handleContralorSort('sdo22000001')}
                          className="py-2 px-2 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 w-[95px] max-w-[110px] align-middle uppercase tracking-wider"
                        >
                          <div className="flex items-center justify-end gap-1 leading-tight">
                            <span className="break-words">Sdo 22000001</span>
                            {contralorSortField === 'sdo22000001' && (
                              contralorSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                            )}
                          </div>
                        </th>

                        {/* (-) Provisión ISR anual (Columna I) */}
                        <th
                          scope="col"
                          onClick={() => handleContralorSort('provisionIsrAnual')}
                          className="py-2 px-2 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 w-[100px] max-w-[115px] align-middle uppercase tracking-wider"
                        >
                          <div className="flex items-center justify-end gap-1 leading-tight">
                            <span className="break-words">(-) Provisión ISR anual</span>
                            {contralorSortField === 'provisionIsrAnual' && (
                              contralorSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                            )}
                          </div>
                        </th>

                        {/* (-) Movimientos en Conciliación (Columna J) */}
                        <th
                          scope="col"
                          onClick={() => handleContralorSort('movimientosConciliacion')}
                          className="py-2 px-2 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 w-[110px] max-w-[125px] align-middle uppercase tracking-wider"
                        >
                          <div className="flex items-center justify-end gap-1 leading-tight">
                            <span className="break-words">(-) Movimientos en Conciliación</span>
                            {contralorSortField === 'movimientosConciliacion' && (
                              contralorSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                            )}
                          </div>
                        </th>

                        {/* (I+J) Total mov conciliados (Columna K) */}
                        <th
                          scope="col"
                          onClick={() => handleContralorSort('totalMovConciliados')}
                          className="py-2 px-2 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 w-[110px] max-w-[125px] align-middle uppercase tracking-wider"
                        >
                          <div className="flex items-center justify-end gap-1 leading-tight">
                            <span className="break-words">(I+J) Total mov conciliados</span>
                            {contralorSortField === 'totalMovConciliados' && (
                              contralorSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                            )}
                          </div>
                        </th>
                      </>
                    ) : (
                      /* Encabezado Fila 2 Columna Agrupada H a K */
                      <th
                        scope="col"
                        onClick={() => handleContralorSort('totalMovConciliados')}
                        className="py-2 px-2 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 w-[115px] max-w-[125px] align-middle uppercase tracking-wider"
                      >
                        <div className="flex items-center justify-end gap-1 leading-tight">
                          <span className="break-words">(I+J) Total mov conciliados</span>
                          {contralorSortField === 'totalMovConciliados' && (
                            contralorSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                          )}
                        </div>
                      </th>
                    )}
                  </tr>
                </thead>

                {/* CUERPO DE DATOS CON LOS NÚMEROS EXACTOS */}
                <tbody className="bg-white text-slate-800">
                  {filteredContralorRows.map((row) => {
                    const isSelected = selectedContralores.includes(row.rowLabel);
                    return (
                      <tr
                        key={row.id || `${row.rowLabel}-${row.periodo}`}
                        onClick={() => {
                          handleToggleContralor(row.rowLabel);
                        }}
                        className={`transition-colors cursor-pointer group ${
                          isSelected
                            ? 'bg-pink-100 font-medium'
                            : 'odd:bg-white even:bg-[#FAFAFC] hover:bg-[#FFF5F8]'
                        }`}
                        title="Haz clic para alternar filtro de este Contralor"
                      >
                        {/* Contralor - Inmovilizado a la izquierda con chevron > */}
                        <td className={`py-3 px-3.5 font-bold text-slate-900 border-r border-slate-200/80 border-b border-slate-100 whitespace-nowrap sticky left-0 z-20 min-w-[150px] max-w-[180px] ${
                          isSelected ? 'bg-pink-100' : 'bg-white group-even:bg-[#FAFAFC] group-hover:bg-[#FFF5F8]'
                        } shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)]`}>
                          <div className="flex items-center gap-1.5">
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#8A185B] transition-colors shrink-0" />
                            <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-[#8A185B]' : 'bg-pink-400'}`} />
                            <span className={isSelected ? 'text-[#8A185B] font-black' : ''}>{row.rowLabel}</span>
                          </div>
                        </td>

                        {!isHtoKCollapsed ? (
                          <>
                            {/* [H] Sdo 22000001 */}
                            <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums">
                              {renderIsrAmount(row.sdo22000001 ?? row.cta22000001)}
                            </td>

                            {/* [I] (-) Provisión ISR anual */}
                            <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums">
                              {row.provisionIsrAnual === null
                                ? renderIsrAmount(null)
                                : renderIsrAmount(row.provisionIsrAnual)}
                            </td>

                            {/* [J] (-) Movimientos en Conciliación */}
                            <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums">
                              {renderIsrAmount(row.movimientosConciliacion)}
                            </td>

                            {/* [K] (I+J) Total mov conciliados */}
                            <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums">
                              {renderIsrAmount(row.totalMovConciliados)}
                            </td>
                          </>
                        ) : (
                          /* Columna Agrupada H a K: Total mov conciliados */
                          <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 bg-pink-50/30 font-semibold text-slate-900 font-mono tabular-nums">
                            {renderIsrAmount(row.totalMovConciliados)}
                          </td>
                        )}

                        {/* (=) Provisión pago provisional ISR (H-K) */}
                        <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums">
                          {renderIsrAmount(row.provPpIsr)}
                        </td>

                        {/* Declaración */}
                        <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums">
                          {renderIsrAmount(row.declaracion)}
                        </td>

                        {/* Diferencia */}
                        <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums">
                          {renderIsrAmount(row.diferencia ?? row.diferenciaReal)}
                        </td>

                        {/* KPI */}
                        <td
                          className={`py-2 px-2 text-center font-mono tabular-nums font-bold border-r border-slate-200/80 border-b border-slate-100 ${
                            getKpiSemaforo(row.kpi).bg
                          } ${getKpiSemaforo(row.kpi).text}`}
                        >
                          <span className="inline-block px-2 py-0.5 rounded-md font-bold">
                            {row.kpi.toFixed(1)}
                          </span>
                        </td>

                        {/* Justificación / Bitácora */}
                        <td 
                          className="py-2.5 px-3 text-center whitespace-nowrap border-b border-slate-100"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {(() => {
                            const justif = justificaciones[row.rowLabel];
                            if (justif) {
                              const estatusColors = {
                                justificado: 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100',
                                en_analisis: 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100',
                                pendiente: 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100',
                              };
                              const estatusLabels = {
                                justificado: 'Justificado',
                                en_analisis: 'En Análisis',
                                pendiente: 'Pendiente',
                              };
                              return (
                                <button
                                  type="button"
                                  onClick={() => handleOpenJustificacion(row)}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all shadow-2xs hover:scale-105 active:scale-95 cursor-pointer ${
                                    estatusColors[justif.estatus] || estatusColors.en_analisis
                                  }`}
                                  title={`Ver o editar justificación de ${row.rowLabel}`}
                                >
                                  <FileText className="w-3.5 h-3.5 shrink-0" />
                                  <span>{estatusLabels[justif.estatus] || 'Registrado'}</span>
                                  <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                                </button>
                              );
                            }
                            return (
                              <button
                                type="button"
                                onClick={() => handleOpenJustificacion(row)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-[#8A185B] bg-pink-50 hover:bg-pink-100/90 border border-pink-200 transition-all shadow-2xs hover:scale-105 active:scale-95 cursor-pointer"
                                title={`Escribir justificación para ${row.rowLabel}`}
                              >
                                <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
                                <span>Justificar</span>
                              </button>
                            );
                          })()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                {/* FILA DE TOTAL / GRAND TOTAL EXACTA DE LA CAPTURA */}
                <tfoot className="sticky bottom-0 z-30 shadow-2xl">
                  <tr className="bg-[#8A185B] border-t-2 border-[#E86C1D] font-black text-white text-xs sm:text-sm select-none">
                    {/* Total / Grand Total - Inmovilizado a la izquierda */}
                    <td className="py-3 px-3.5 font-black uppercase text-white border-r border-white/20 border-t-2 border-[#E86C1D] sticky left-0 bottom-0 z-40 bg-[#8A185B] min-w-[150px] max-w-[180px] shadow-[3px_0_6px_-2px_rgba(0,0,0,0.25)]">
                      TOTAL CONSOLIDADO
                    </td>

                    {!isHtoKCollapsed ? (
                      <>
                        {/* [H] Sdo 22000001 */}
                        <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums">
                          {renderIsrAmount(calculatedContralorTotal.sdo22000001 ?? calculatedContralorTotal.cta22000001, { isBold: true, isFooter: true })}
                        </td>

                        {/* [I] (-) Provisión ISR anual */}
                        <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums">
                          {renderIsrAmount(calculatedContralorTotal.provisionIsrAnual, { isBold: true, isFooter: true })}
                        </td>

                        {/* [J] (-) Movimientos en Conciliación */}
                        <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums">
                          {renderIsrAmount(calculatedContralorTotal.movimientosConciliacion, { isBold: true, isFooter: true })}
                        </td>

                        {/* [K] (I+J) Total mov conciliados */}
                        <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums">
                          {renderIsrAmount(calculatedContralorTotal.totalMovConciliados, { isBold: true, isFooter: true })}
                        </td>
                      </>
                    ) : (
                      /* Total Columna Agrupada H a K: Total mov conciliados */
                      <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums">
                        {renderIsrAmount(calculatedContralorTotal.totalMovConciliados, { isBold: true, isFooter: true })}
                      </td>
                    )}

                    {/* (=) Provisión pago provisional ISR (H-K) */}
                    <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums">
                      {renderIsrAmount(calculatedContralorTotal.provPpIsr, { isBold: true, isFooter: true })}
                    </td>

                    {/* Declaración */}
                    <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums">
                      {renderIsrAmount(calculatedContralorTotal.declaracion, { isBold: true, isFooter: true })}
                    </td>

                    {/* Diferencia */}
                    <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums">
                      {renderIsrAmount(calculatedContralorTotal.diferencia ?? calculatedContralorTotal.diferenciaReal, { isBold: true, isFooter: true })}
                    </td>

                    {/* KPI */}
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums font-black text-white border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B]">
                      {calculatedContralorTotal.kpi.toFixed(1)}
                    </td>

                    {/* Resumen Justificaciones Total */}
                    <td className="py-2.5 px-3 text-center font-bold text-xs border-t-2 border-[#E86C1D] bg-[#8A185B]">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-black border border-white/30 shadow-2xs">
                        <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                        <span>{justifiedContraloresCount} Justificados</span>
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TABLERO 2: DETALLE POR SOCIEDAD (IMAGEN 2)                         */}
        {/* =================================================================== */}
        {(viewMode === 'all' || viewMode === 'sociedad') && (
          <div className="bg-white rounded-2xl border-2 border-[#8A185B]/30 shadow-md p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-1 border-b border-pink-100">
              <div className="space-y-1">
                <h4 className="text-sm sm:text-base font-black text-[#8A185B] uppercase tracking-wide flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E86C1D]" />
                  Detalle de Conciliación ISR por Sociedad / Razón Social
                </h4>
                {/* Badges interactivos sincronizados con los 4 botones superiores */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pink-50 border border-pink-200 text-[#8A185B] text-[11px] font-bold">
                    <Calendar className="w-3 h-3 text-[#8A185B]" />
                    {isrPeriodDisplayShort}
                  </span>

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold">
                    Año: {selectedAnio === 'all' ? 'Todos' : selectedAnio}
                  </span>

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pink-100/70 border border-pink-200 text-[#8A185B] text-[11px] font-bold">
                    Moneda: {unit === 'miles' ? 'Miles (K)' : 'Pesos exactos ($)'}
                  </span>

                  {selectedContralores.length > 0 && !selectedContralores.includes('all') && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#8A185B] text-white text-[11px] font-bold shadow-2xs">
                      <Users className="w-3 h-3 text-pink-200" />
                      <span>Contralor: {selectedContralores.join(', ')}</span>
                      <button
                        type="button"
                        onClick={handleSelectAllContralores}
                        className="ml-0.5 hover:text-pink-200 cursor-pointer"
                        title="Quitar filtro de contralor"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}

                  {selectedSociedadIds.length > 0 && !selectedSociedadIds.includes('all') && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E86C1D] text-white text-[11px] font-bold shadow-2xs">
                      <Building2 className="w-3 h-3 text-white" />
                      <span>
                        {selectedSociedadIds.length === 1
                          ? `Sociedad: ${selectedSociedadIds[0]}`
                          : `${selectedSociedadIds.length} Sociedades`}
                      </span>
                      <button
                        type="button"
                        onClick={handleSelectAllSociedades}
                        className="ml-0.5 hover:text-amber-100 cursor-pointer"
                        title="Quitar filtro de sociedad"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}

                  <span className="text-[11px] text-slate-500 font-medium">
                    ({filteredSociedadRows.length} de {currentMonthSociedadRows.length} sociedades)
                  </span>

                  {((selectedContralores.length > 0 && !selectedContralores.includes('all')) ||
                    (selectedSociedadIds.length > 0 && !selectedSociedadIds.includes('all')) ||
                    sociedadSearch.trim() !== '') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedContralores([]);
                        setSelectedSociedadIds([]);
                        setSociedadSearch('');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#8A185B] hover:text-[#D4006E] underline cursor-pointer ml-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Restablecer filtros
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                {/* Botón descarga directa PDF Tablero 2 */}
                <button
                  type="button"
                  onClick={() => handleExportIsr('sociedad')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-[#8A185B] hover:bg-[#721049] text-white border border-[#8A185B] shadow-2xs transition-all cursor-pointer active:scale-95"
                  title="Descargar PDF de 2. Detalle de Conciliación ISR por Sociedad"
                >
                  <Download className="w-3.5 h-3.5 text-white" />
                  <span>PDF 2. Sociedad</span>
                </button>

                {/* Selector de unidad interactivo Pesos / Miles sincronizado */}
                <CurrencyUnitToggle size="sm" />

                {/* Botón agrupador H-K con estilo institucional */}
                <button
                  type="button"
                  onClick={() => setIsHtoKCollapsed(!isHtoKCollapsed)}
                  className="inline-flex items-center justify-center w-8 h-7 rounded-md bg-[#8A185B]/10 hover:bg-[#8A185B]/20 text-[#8A185B] border border-[#8A185B]/30 shadow-2xs hover:shadow-xs transition-all cursor-pointer active:scale-95"
                  title={isHtoKCollapsed ? 'Desagrupar columnas H a K' : 'Agrupar columnas H a K'}
                  aria-label={isHtoKCollapsed ? 'Desagrupar columnas H a K' : 'Agrupar columnas H a K'}
                >
                  <Layers className="w-4 h-4 text-[#8A185B]" />
                </button>

                {/* Buscador de sociedades */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={sociedadSearch}
                    onChange={(e) => setSociedadSearch(e.target.value)}
                    placeholder="Buscar núm o razón social..."
                    className="pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-pink-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#8A185B] w-52 sm:w-64"
                  />
                  {sociedadSearch && (
                    <button
                      type="button"
                      onClick={() => setSociedadSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* TABLA ESTILO MATRIZ CON INMOVILIZADOR */}
            <div className="overflow-x-auto rounded-2xl border-2 border-[#8A185B]/40 shadow-md max-h-[600px] overflow-y-auto isolate bg-white scroll-smooth">
              <table className="w-full text-left text-xs sm:text-sm border-separate border-spacing-0 font-sans min-w-[1450px]">
                {/* ENCABEZADO INSTITUCIONAL MAGENTA CON TEXTO BLANCO Y BORDE NARANJA */}
                <thead className="sticky top-0 z-30 shadow-md bg-[#8A185B] text-white font-black uppercase tracking-wider text-[11px] sm:text-xs select-none border-b-2 border-[#E86C1D]">
                  {/* FILA 1: AGRUPADOR VISUAL Y LETRAS MAYÚSCULAS H, I, J, K CENTRADAS */}
                  <tr className="bg-[#8A185B] text-white font-black select-none border-b border-white/20">
                    {/* Soc - rowSpan 2, Inmovilizado a la izquierda */}
                    <th
                      scope="col"
                      rowSpan={2}
                      onClick={() => handleSociedadSort('numSociedad')}
                      className="py-3 px-2 text-left cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 border-b-2 border-[#E86C1D] w-[80px] min-w-[80px] max-w-[80px] whitespace-nowrap sticky left-0 top-0 z-50 bg-[#8A185B] text-white uppercase tracking-wider text-xs align-middle"
                    >
                      <div className="inline-flex items-center gap-1">
                        <span>Soc</span>
                        {sociedadSortField === 'numSociedad' ? (
                          sociedadSortDir === 'asc' ? (
                            <ArrowUpIcon className="w-3 h-3 text-pink-200" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-pink-200" />
                          )
                        ) : (
                          <ArrowUpDown className="w-2.5 h-2.5 text-pink-200/60 opacity-60" />
                        )}
                      </div>
                    </th>

                    {/* Razón Social - rowSpan 2, Inmovilizado a la izquierda */}
                    <th
                      scope="col"
                      rowSpan={2}
                      onClick={() => handleSociedadSort('razonSocial')}
                      className="py-3 px-3 text-left cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 border-b-2 border-[#E86C1D] w-[230px] min-w-[230px] max-w-[230px] sticky left-[80px] top-0 z-50 bg-[#8A185B] text-white uppercase tracking-wider text-xs shadow-[3px_0_6px_-2px_rgba(0,0,0,0.25)] align-middle"
                    >
                      <div className="inline-flex items-center gap-1">
                        <span>Razón Social</span>
                        {sociedadSortField === 'razonSocial' && (
                          sociedadSortDir === 'asc' ? (
                            <ArrowUpIcon className="w-3 h-3 text-pink-200" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-pink-200" />
                          )
                        )}
                      </div>
                    </th>

                    {!isHtoKCollapsed ? (
                      <>
                        {/* [H] Letra H centrada */}
                        <th
                          scope="col"
                          onClick={() => handleSociedadSort('sdo22000001')}
                          className="py-1.5 px-2 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 border-b border-white/20 bg-[#8A185B] text-white w-[145px] min-w-[145px]"
                          title="Columna H: Saldo 22000001"
                        >
                          <span className="text-base sm:text-lg font-black text-white tracking-widest inline-block">
                            H
                          </span>
                        </th>

                        {/* [I] Letra I centrada */}
                        <th
                          scope="col"
                          onClick={() => handleSociedadSort('provisionIsrAnual')}
                          className="py-1.5 px-1.5 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 border-b border-white/20 bg-[#8A185B] text-white w-[120px] min-w-[120px]"
                          title="Columna I: (-) Provisión ISR anual"
                        >
                          <span className="text-base sm:text-lg font-black text-white tracking-widest inline-block">
                            I
                          </span>
                        </th>

                        {/* [J] Letra J centrada */}
                        <th
                          scope="col"
                          onClick={() => handleSociedadSort('movimientosConciliacion')}
                          className="py-1.5 px-1.5 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 border-b border-white/20 bg-[#8A185B] text-white w-[120px] min-w-[120px]"
                          title="Columna J: (-) Movimientos en Conciliación"
                        >
                          <span className="text-base sm:text-lg font-black text-white tracking-widest inline-block">
                            J
                          </span>
                        </th>

                        {/* [K] Letra K centrada */}
                        <th
                          scope="col"
                          onClick={() => handleSociedadSort('totalMovConciliados')}
                          className="py-1.5 px-1.5 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 border-b border-white/20 bg-[#8A185B] text-white w-[125px] min-w-[125px]"
                          title="Columna K: (I+J) Total mov conciliados"
                        >
                          <span className="text-base sm:text-lg font-black text-white tracking-widest inline-block">
                            K
                          </span>
                        </th>
                      </>
                    ) : (
                      /* Encabezado Fila 1 Columna Agrupada H a K */
                      <th
                        scope="col"
                        onClick={() => handleSociedadSort('totalMovConciliados')}
                        className="py-1.5 px-2 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 border-b border-white/20 bg-[#8A185B] text-white w-[130px] min-w-[130px]"
                        title="Agrupador H a K: Total mov conciliados (Clic para desagrupar o ver detalles)"
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="text-base sm:text-lg font-black text-white tracking-widest inline-block">
                            H - K
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-white/20 text-white text-[10px] font-black border border-white/30">
                            [+] Agrupado
                          </span>
                        </div>
                      </th>
                    )}

                    {/* (=) Provisión pago provisional ISR (H-K) - rowSpan 2 */}
                    <th
                      scope="col"
                      rowSpan={2}
                      onClick={() => handleSociedadSort('provPpIsr')}
                      className="py-2 px-2.5 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 border-b-2 border-[#E86C1D] bg-[#8A185B] text-white uppercase tracking-wider align-middle w-[140px] min-w-[140px]"
                    >
                      <div className="flex items-center justify-end gap-1 leading-tight">
                        <span className="break-words">(=) Provisión pago provisional ISR (H-K)</span>
                        {sociedadSortField === 'provPpIsr' && (
                          sociedadSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                        )}
                      </div>
                    </th>

                    {/* Declaración - rowSpan 2 */}
                    <th
                      scope="col"
                      rowSpan={2}
                      onClick={() => handleSociedadSort('declaracion')}
                      className="py-2 px-2 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 border-b-2 border-[#E86C1D] bg-[#8A185B] text-white uppercase tracking-wider align-middle w-[120px] min-w-[120px]"
                    >
                      <div className="flex items-center justify-end gap-1 leading-tight">
                        <span>Declaración</span>
                        {sociedadSortField === 'declaracion' && (
                          sociedadSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                        )}
                      </div>
                    </th>

                    {/* Diferencia por Aclarar - rowSpan 2 */}
                    <th
                      scope="col"
                      rowSpan={2}
                      onClick={() => handleSociedadSort('diferencia')}
                      className="py-2 px-2 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 border-b-2 border-[#E86C1D] bg-[#8A185B] text-white uppercase tracking-wider align-middle min-w-[135px]"
                    >
                      <div className="flex items-center justify-end gap-1 leading-tight">
                        <span>DIFERENCIA POR ACLARAR</span>
                        {sociedadSortField === 'diferencia' && (
                          sociedadSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                        )}
                      </div>
                    </th>

                    {/* KPI - rowSpan 2 */}
                    <th
                      scope="col"
                      rowSpan={2}
                      onClick={() => handleSociedadSort('kpi')}
                      className="py-2 px-1.5 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 border-b-2 border-[#E86C1D] bg-[#8A185B] text-white uppercase tracking-wider w-16 min-w-[70px] align-middle"
                    >
                      <div className="flex items-center justify-center gap-1 leading-tight">
                        <span>KPI</span>
                        {sociedadSortField === 'kpi' && (
                          sociedadSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                        )}
                      </div>
                    </th>

                    {/* ESTATUS - rowSpan 2 */}
                    <th
                      scope="col"
                      rowSpan={2}
                      onClick={() => handleSociedadSort('estatus')}
                      className="py-2 px-3 text-left cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-b-2 border-[#E86C1D] bg-[#8A185B] text-white uppercase tracking-wider min-w-[180px] align-middle"
                    >
                      <div className="flex items-center gap-1 leading-tight">
                        <span>ESTATUS</span>
                        {sociedadSortField === 'estatus' ? (
                          sociedadSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                        ) : (
                          <ArrowUpDown className="w-2.5 h-2.5 text-pink-200/60 opacity-60" />
                        )}
                      </div>
                    </th>
                  </tr>

                  {/* FILA 2: NOMBRES DE LAS COLUMNAS H, I, J, K CON TEXTO AJUSTADO */}
                  <tr className="bg-[#8A185B] text-white border-b-2 border-[#E86C1D] font-black select-none text-[11px] sm:text-xs">
                    {!isHtoKCollapsed ? (
                      <>
                        {/* Sdo 22000001 (Columna H) */}
                        <th
                          scope="col"
                          onClick={() => handleSociedadSort('sdo22000001')}
                          className="py-2 px-2.5 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 w-[145px] min-w-[145px] align-middle uppercase tracking-wider"
                        >
                          <div className="flex items-center justify-end gap-1 leading-tight">
                            <span className="break-words">Sdo 22000001</span>
                            {sociedadSortField === 'sdo22000001' && (
                              sociedadSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                            )}
                          </div>
                        </th>

                        {/* (-) Provisión ISR anual (Columna I) */}
                        <th
                          scope="col"
                          onClick={() => handleSociedadSort('provisionIsrAnual')}
                          className="py-2 px-2 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 w-[120px] min-w-[120px] align-middle uppercase tracking-wider"
                        >
                          <div className="flex items-center justify-end gap-1 leading-tight">
                            <span className="break-words">(-) Provisión ISR anual</span>
                            {sociedadSortField === 'provisionIsrAnual' && (
                              sociedadSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                            )}
                          </div>
                        </th>

                        {/* (-) Movimientos en Conciliación (Columna J) */}
                        <th
                          scope="col"
                          onClick={() => handleSociedadSort('movimientosConciliacion')}
                          className="py-2 px-2 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 w-[120px] min-w-[120px] align-middle uppercase tracking-wider"
                        >
                          <div className="flex items-center justify-end gap-1 leading-tight">
                            <span className="break-words">(-) Movimientos en Conciliación</span>
                            {sociedadSortField === 'movimientosConciliacion' && (
                              sociedadSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                            )}
                          </div>
                        </th>

                        {/* (I+J) Total mov conciliados (Columna K) */}
                        <th
                          scope="col"
                          onClick={() => handleSociedadSort('totalMovConciliados')}
                          className="py-2 px-2 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 w-[125px] min-w-[125px] align-middle uppercase tracking-wider"
                        >
                          <div className="flex items-center justify-end gap-1 leading-tight">
                            <span className="break-words">(I+J) Total mov conciliados</span>
                            {sociedadSortField === 'totalMovConciliados' && (
                              sociedadSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                            )}
                          </div>
                        </th>
                      </>
                    ) : (
                      /* Encabezado Fila 2 Columna Agrupada H a K */
                      <th
                        scope="col"
                        onClick={() => handleSociedadSort('totalMovConciliados')}
                        className="py-2 px-2 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors font-black border-r border-white/20 w-[130px] min-w-[130px] align-middle uppercase tracking-wider"
                      >
                        <div className="flex items-center justify-end gap-1 leading-tight">
                          <span className="break-words">(I+J) Total mov conciliados</span>
                          {sociedadSortField === 'totalMovConciliados' && (
                            sociedadSortDir === 'asc' ? <ArrowUpIcon className="w-3 h-3 text-pink-200 shrink-0" /> : <ArrowDown className="w-3 h-3 text-pink-200 shrink-0" />
                          )}
                        </div>
                      </th>
                    )}
                  </tr>
                </thead>

                {/* CUERPO DE DATOS DE SOCIEDADES */}
                <tbody className="bg-white text-slate-800">
                  {filteredSociedadRows.map((row) => {
                    const isSelected = selectedSociedadIds.includes(row.numSociedad);
                    return (
                      <tr
                        key={row.id || `${row.numSociedad}-${row.periodo}`}
                        onClick={() => {
                          handleToggleSociedad(row.numSociedad);
                        }}
                        className={`transition-colors cursor-pointer group ${
                          isSelected
                            ? 'bg-pink-100 font-medium'
                            : 'odd:bg-white even:bg-[#FAFAFC] hover:bg-[#FFF5F8]'
                        }`}
                        title={`Sociedad ${row.numSociedad} (${row.contralor || 'Sin contralor'}) - Clic para alternar filtro`}
                      >
                        {/* Soc - Inmovilizado a la izquierda con chevron > */}
                        <td className={`py-3 px-2 font-mono text-slate-900 whitespace-nowrap border-r border-slate-200/80 border-b border-slate-100 sticky left-0 z-20 w-[80px] min-w-[80px] max-w-[80px] ${
                          isSelected ? 'bg-pink-100' : 'bg-white group-even:bg-[#FAFAFC] group-hover:bg-[#FFF5F8]'
                        }`}>
                          <div className="flex items-center gap-1 font-bold">
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#8A185B] transition-colors shrink-0" />
                            <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-[#8A185B]' : 'bg-pink-400'}`} />
                            <span className={isSelected ? 'text-[#8A185B] font-black' : ''}>{row.numSociedad}</span>
                          </div>
                        </td>

                        {/* Razón Social - Inmovilizado a la izquierda */}
                        <td className={`py-3 px-3 font-medium text-slate-800 whitespace-nowrap border-r border-slate-200/80 border-b border-slate-100 sticky left-[80px] z-20 w-[230px] min-w-[230px] max-w-[230px] truncate ${
                          isSelected ? 'bg-pink-100' : 'bg-white group-even:bg-[#FAFAFC] group-hover:bg-[#FFF5F8]'
                        } shadow-[4px_0_8px_-2px_rgba(0,0,0,0.18)]`} title={row.razonSocial}>
                          {row.razonSocial || (
                            <span className="text-slate-400 italic">Sin descripción</span>
                          )}
                        </td>

                        {!isHtoKCollapsed ? (
                          <>
                            {/* [H] Sdo 22000001 (rojo si negativo) */}
                            <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums whitespace-nowrap w-[145px] min-w-[145px] bg-slate-50">
                              {renderIsrAmount(row.sdo22000001 ?? row.cta22000001, { isExact: true })}
                            </td>

                            {/* [I] (-) Provisión ISR anual */}
                            <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums whitespace-nowrap">
                              {renderIsrAmount(row.provisionIsrAnual, { isExact: true })}
                            </td>

                            {/* [J] (-) Movimientos en Conciliación */}
                            <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums whitespace-nowrap">
                              {renderIsrAmount(row.movimientosConciliacion, { isExact: true })}
                            </td>

                            {/* [K] (I+J) Total mov conciliados */}
                            <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums whitespace-nowrap">
                              {renderIsrAmount(row.totalMovConciliados, { isExact: true })}
                            </td>
                          </>
                        ) : (
                          /* Columna Agrupada H a K: Total mov conciliados */
                          <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 bg-pink-50/30 font-semibold text-slate-900 font-mono tabular-nums whitespace-nowrap">
                            {renderIsrAmount(row.totalMovConciliados, { isExact: true })}
                          </td>
                        )}

                        {/* (=) Provisión pago provisional ISR (H-K) */}
                        <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums whitespace-nowrap">
                          {renderIsrAmount(row.provPpIsr, { isExact: true })}
                        </td>

                        {/* Declaración */}
                        <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums whitespace-nowrap">
                          {renderIsrAmount(row.declaracion, { isExact: true })}
                        </td>

                        {/* Diferencia */}
                        <td className="py-2.5 px-3 text-right border-r border-slate-200/80 border-b border-slate-100 font-mono tabular-nums whitespace-nowrap">
                          {renderIsrAmount(row.diferencia ?? row.diferenciaReal, { isExact: true })}
                        </td>

                        {/* KPI */}
                        <td
                          className={`py-2 px-2 text-center font-mono tabular-nums font-bold border-r border-slate-200/80 border-b border-slate-100 ${
                            getKpiSemaforo(row.kpi).bg
                          } ${getKpiSemaforo(row.kpi).text}`}
                        >
                          <span className="inline-block px-2 py-0.5 rounded-md font-bold">
                            {getKpiSemaforo(row.kpi).formatted}
                          </span>
                        </td>

                        {/* ESTATUS */}
                        <td className="py-2.5 px-3 text-left border-b border-slate-100 whitespace-nowrap text-xs font-semibold">
                          {row.estatus ? (
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                row.estatus === 'Sin Diferencias'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : row.estatus === 'Diferencia < Umbral'
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  row.estatus === 'Sin Diferencias'
                                    ? 'bg-emerald-500'
                                    : row.estatus === 'Diferencia < Umbral'
                                    ? 'bg-blue-500'
                                    : 'bg-rose-500'
                                }`}
                              />
                              {row.estatus}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-mono text-xs">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                {/* FILA DE TOTAL EN SOCIEDADES CON INMOVILIZADOR Y FORMATO INSTITUCIONAL IDÉNTICO A LA MATRIZ */}
                <tfoot className="sticky bottom-0 z-30 shadow-2xl">
                  <tr className="bg-[#8A185B] border-t-2 border-[#E86C1D] font-black text-white text-xs sm:text-sm select-none">
                    {/* Total - Inmovilizado a la izquierda */}
                    <td className="py-3 px-2 font-black uppercase tracking-wide border-r border-white/20 border-t-2 border-[#E86C1D] sticky left-0 bottom-0 z-40 bg-[#8A185B] w-[80px] min-w-[80px] max-w-[80px] text-white text-center text-xs">
                      TOTAL
                    </td>

                    {/* Razón Social - Inmovilizado a la izquierda */}
                    <td className="py-2.5 px-3 border-r border-white/20 border-t-2 border-[#E86C1D] sticky left-[80px] bottom-0 z-40 bg-[#8A185B] w-[230px] min-w-[230px] max-w-[230px] shadow-[3px_0_6px_-2px_rgba(0,0,0,0.25)]">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-black uppercase tracking-wide text-white">CONSOLIDADO</span>
                        <div className="inline-flex items-center px-2 py-0.5 rounded-full border border-pink-300/40 bg-[#7D1A56]/70 text-white shadow-inner text-[10px] font-bold">
                          <span>{filteredSociedadRows.length} Soc.</span>
                        </div>
                      </div>
                    </td>

                    {!isHtoKCollapsed ? (
                      <>
                        {/* [H] Sdo 22000001 */}
                        <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums whitespace-nowrap w-[145px] min-w-[145px]">
                          {renderIsrAmount(calculatedSociedadTotal.sdo22000001 ?? calculatedSociedadTotal.cta22000001, { isBold: true, isFooter: true, isExact: true })}
                        </td>

                        {/* [I] (-) Provisión ISR anual */}
                        <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums whitespace-nowrap">
                          {renderIsrAmount(calculatedSociedadTotal.provisionIsrAnual, { isBold: true, isFooter: true, isExact: true })}
                        </td>

                        {/* [J] (-) Movimientos en Conciliación */}
                        <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums whitespace-nowrap">
                          {renderIsrAmount(calculatedSociedadTotal.movimientosConciliacion, { isBold: true, isFooter: true, isExact: true })}
                        </td>

                        {/* [K] (I+J) Total mov conciliados */}
                        <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums whitespace-nowrap">
                          {renderIsrAmount(calculatedSociedadTotal.totalMovConciliados, { isBold: true, isFooter: true, isExact: true })}
                        </td>
                      </>
                    ) : (
                      /* Total Columna Agrupada H a K: Total mov conciliados */
                      <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums whitespace-nowrap">
                        {renderIsrAmount(calculatedSociedadTotal.totalMovConciliados, { isBold: true, isFooter: true, isExact: true })}
                      </td>
                    )}

                    {/* (=) Provisión pago provisional ISR (H-K) */}
                    <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums whitespace-nowrap">
                      {renderIsrAmount(calculatedSociedadTotal.provPpIsr, { isBold: true, isFooter: true, isExact: true })}
                    </td>

                    {/* Declaración */}
                    <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums whitespace-nowrap">
                      {renderIsrAmount(calculatedSociedadTotal.declaracion, { isBold: true, isFooter: true, isExact: true })}
                    </td>

                    {/* Diferencia */}
                    <td className="py-2.5 px-3 text-right border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] font-mono tabular-nums whitespace-nowrap">
                      {renderIsrAmount(calculatedSociedadTotal.diferencia ?? calculatedSociedadTotal.diferenciaReal, { isBold: true, isFooter: true, isExact: true })}
                    </td>

                    {/* KPI */}
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums font-black text-white border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B]">
                      {getKpiSemaforo(calculatedSociedadTotal.kpi).formatted}
                    </td>

                    {/* ESTATUS */}
                    <td className="py-2.5 px-3 text-center font-bold text-white/70 border-t-2 border-[#E86C1D] bg-[#8A185B] text-xs">
                      -
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

      </div>

      {/* ===================================================================== */}
      {/* MODAL PARA CONFIGURAR LA LIGA DE GOOGLE DRIVE (PERSISTENTE)           */}
      {/* ===================================================================== */}
      {isDriveModalOpen && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setIsDriveModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border-2 border-pink-300 shadow-2xl max-w-lg w-full p-5 sm:p-6 text-slate-800 space-y-4"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-pink-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-pink-100 text-[#D4006E] flex items-center justify-center font-bold">
                  <Link2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-black text-[#96004D]">Configurar Liga de Google Drive</h4>
                  <p className="text-xs text-slate-500">Destino del botón «Ver detalle» en Rubro 6 (ISR)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDriveModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                title="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDriveUrl} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  URL de Google Drive (Carpeta, Hoja o Archivo de ISR):
                </label>
                <div className="relative">
                  <input
                    type="url"
                    value={inputDriveUrl}
                    onChange={(e) => setInputDriveUrl(e.target.value)}
                    placeholder="https://drive.google.com/drive/folders/..."
                    className="w-full px-3.5 py-2.5 text-xs border border-pink-200 rounded-xl bg-pink-50/20 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D4006E] text-slate-800 font-medium font-mono"
                    required
                    autoFocus
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                  Pega aquí el enlace de la carpeta o archivo de conciliación fiscal de ISR en Google Drive que desees consultar.
                </p>
              </div>

              {driveSaveSuccess && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>¡Liga de Google Drive para ISR guardada y vinculada correctamente!</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setInputDriveUrl('https://drive.google.com')}
                    className="text-[11px] font-semibold text-slate-500 hover:text-[#D4006E] underline cursor-pointer"
                  >
                    Restablecer por defecto
                  </button>

                  {inputDriveUrl.trim() && (
                    <a
                      href={inputDriveUrl.startsWith('http') ? inputDriveUrl : `https://${inputDriveUrl}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D4006E] hover:underline cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Probar enlace
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsDriveModalOpen(false)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-[#D4006E] hover:bg-[#B0005B] text-white shadow-sm cursor-pointer active:scale-95 transition-all"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Guardar liga</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL DE JUSTIFICACIÓN DE CONCILIACIÓN ISR POR CONTRALOR (OPCIÓN 1) */}
      {/* =================================================================== */}
      {isJustificacionModalOpen && selectedContralorForJustificacion && (
        <div className="fixed inset-0 z-[1000] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div 
            className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-pink-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Encabezado Institucional Liverpool */}
            <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] p-4 sm:p-5 text-white flex items-center justify-between border-b-2 border-[#E86C1D]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center shadow-xs">
                  <FileText className="w-5 h-5 text-pink-100" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-[#661144] border border-white/30">
                      Bitácora de Justificación
                    </span>
                    <span className="text-xs text-pink-200 font-medium">{isrPeriodDisplayShort}</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-white tracking-wide mt-0.5">
                    {selectedContralorForJustificacion.rowLabel}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsJustificacionModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Cerrar ventana"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Ficha Resumen de Cifras Clave del Contralor */}
            <div className="bg-pink-50/60 p-4 border-b border-pink-200/80">
              <div className="text-[11px] font-black text-[#96004D] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                <span>Cifras de Conciliación en Revisión</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-2.5 rounded-xl bg-white border border-pink-200/80 shadow-2xs">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Sociedades</div>
                  <div className="text-base font-black font-mono text-slate-900 mt-0.5">
                    {selectedContralorForJustificacion.sociedadesACargo}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-pink-200/80 shadow-2xs">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Movimientos Concil.</div>
                  <div className={`text-xs sm:text-sm font-black font-mono mt-0.5 truncate ${
                    selectedContralorForJustificacion.movimientosConciliacion && selectedContralorForJustificacion.movimientosConciliacion < 0
                      ? 'text-red-600'
                      : 'text-slate-900'
                  }`}>
                    {formatIsrCurrency(selectedContralorForJustificacion.movimientosConciliacion)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-pink-200/80 shadow-2xs">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Diferencia por Aclarar</div>
                  <div className={`text-xs sm:text-sm font-black font-mono mt-0.5 truncate ${
                    selectedContralorForJustificacion.diferenciaReal < 0
                      ? 'text-red-600'
                      : selectedContralorForJustificacion.diferenciaReal > 0
                      ? 'text-slate-900 font-medium'
                      : 'text-slate-500'
                  }`}>
                    {formatIsrCurrency(selectedContralorForJustificacion.diferenciaReal)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-pink-200/80 shadow-2xs flex flex-col justify-between">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Calificación KPI</div>
                  <div className="mt-0.5">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-md font-mono font-black text-xs ${
                      getKpiSemaforo(selectedContralorForJustificacion.kpi).bg
                    } ${getKpiSemaforo(selectedContralorForJustificacion.kpi).text}`}>
                      {getKpiSemaforo(selectedContralorForJustificacion.kpi).formatted}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Formulario de Justificación */}
            <form onSubmit={handleSaveJustificacion} className="p-4 sm:p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              {/* Correo Electrónico y Fecha de Acceso del Contralor */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-pink-200/80">
                <div>
                  <label className="block text-xs font-black text-slate-800 uppercase tracking-wide mb-1 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#96004D]" />
                    <span>Correo de Acceso (Liverpool)</span> <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={justificacionForm.correoUsuario || ''}
                    onChange={(e) => setJustificacionForm({ ...justificacionForm, correoUsuario: e.target.value })}
                    placeholder="usuario@liverpool.com.mx"
                    className="w-full px-3 py-1.5 text-xs border border-pink-200 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D4006E] text-slate-800 font-medium font-mono"
                    required
                  />
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    Se exportará en el archivo Excel de la bitácora
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-800 uppercase tracking-wide mb-1 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#96004D]" />
                    <span>Fecha y Hora de Acceso / Modificación</span>
                  </label>
                  <div className="px-3 py-1.5 text-xs font-mono font-bold text-slate-800 bg-white border border-pink-200 rounded-lg flex items-center justify-between">
                    <span>{justificacionForm.updatedAt || 'Pendiente (se fijará al guardar)'}</span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    Registro automático para trazabilidad y auditoría
                  </p>
                </div>
              </div>

              {/* 2. Justificación de Movimientos en Conciliación */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-black text-slate-800 uppercase tracking-wide">
                    1. Justificación de Movimientos en Conciliación <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {justificacionForm.justificacionMovimientos.length} car.
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={justificacionForm.justificacionMovimientos}
                  onChange={(e) => setJustificacionForm({ ...justificacionForm, justificacionMovimientos: e.target.value })}
                  placeholder="Detalla aquí las partidas temporales, compensaciones o movimientos pendientes de conciliar entre cuentas contables y declaraciones..."
                  className="w-full px-3.5 py-2.5 text-xs border border-pink-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D4006E] text-slate-800 font-normal leading-relaxed resize-y"
                  required
                />
              </div>

              {/* 3. Justificación de Diferencia por Aclarar */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-black text-slate-800 uppercase tracking-wide">
                    2. Justificación de Diferencia por Aclarar <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {justificacionForm.justificacionDiferencia.length} car.
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={justificacionForm.justificacionDiferencia}
                  onChange={(e) => setJustificacionForm({ ...justificacionForm, justificacionDiferencia: e.target.value })}
                  placeholder="Explica la naturaleza de la diferencia por aclarar neta resultante y su impacto en la conciliación del ejercicio..."
                  className="w-full px-3.5 py-2.5 text-xs border border-pink-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D4006E] text-slate-800 font-normal leading-relaxed resize-y"
                  required
                />
              </div>

              {/* 4. Plan de Acción y Depuración */}
              <div>
                <label className="block text-xs font-black text-slate-800 uppercase tracking-wide mb-1">
                  3. Plan de Acción y Compromiso de Depuración
                </label>
                <input
                  type="text"
                  value={justificacionForm.planAccion || ''}
                  onChange={(e) => setJustificacionForm({ ...justificacionForm, planAccion: e.target.value })}
                  placeholder="Ej. Revisión quincenal en comité de impuestos con fecha de cierre acordada..."
                  className="w-full px-3.5 py-2 text-xs border border-pink-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D4006E] text-slate-800 font-medium"
                />
              </div>

              {/* 5. Fecha Compromiso y Revisor */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-slate-800 uppercase tracking-wide mb-1">
                    Fecha Compromiso
                  </label>
                  <input
                    type="date"
                    value={justificacionForm.fechaCompromiso || ''}
                    onChange={(e) => setJustificacionForm({ ...justificacionForm, fechaCompromiso: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-pink-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D4006E] text-slate-800 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-800 uppercase tracking-wide mb-1">
                    Contralor / Revisor
                  </label>
                  <input
                    type="text"
                    value={justificacionForm.revisor || selectedContralorForJustificacion.rowLabel}
                    onChange={(e) => setJustificacionForm({ ...justificacionForm, revisor: e.target.value })}
                    placeholder="Nombre del contralor que valida..."
                    className="w-full px-3 py-2 text-xs border border-pink-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D4006E] text-slate-800 font-medium"
                  />
                </div>
              </div>

              {/* 6. Estatus de la Justificación */}
              <div>
                <label className="block text-xs font-black text-slate-800 uppercase tracking-wide mb-1.5">
                  Estatus de la Conciliación
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setJustificacionForm({ ...justificacionForm, estatus: 'justificado' })}
                    className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                      justificacionForm.estatus === 'justificado'
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-black shadow-xs ring-2 ring-emerald-300'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1.5 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      <span>Justificado</span>
                    </div>
                    <span className="text-[10px] text-slate-500 block mt-0.5">Soportado al 100%</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setJustificacionForm({ ...justificacionForm, estatus: 'en_analisis' })}
                    className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                      justificacionForm.estatus === 'en_analisis'
                        ? 'bg-amber-50 border-amber-400 text-amber-900 font-black shadow-xs ring-2 ring-amber-300'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1.5 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      <span>En Análisis</span>
                    </div>
                    <span className="text-[10px] text-slate-500 block mt-0.5">Revisión en trámite</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setJustificacionForm({ ...justificacionForm, estatus: 'pendiente' })}
                    className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                      justificacionForm.estatus === 'pendiente'
                        ? 'bg-rose-50 border-rose-400 text-rose-900 font-black shadow-xs ring-2 ring-rose-300'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1.5 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                      <span>Pendiente</span>
                    </div>
                    <span className="text-[10px] text-slate-500 block mt-0.5">Falta soporte</span>
                  </button>
                </div>
              </div>

              {/* Mensaje de Guardado Exitoso */}
              {justificacionSaveSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>¡Justificación guardada y actualizada con éxito en la bitácora!</span>
                </div>
              )}

              {/* Botones de Acción */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <div>
                  {justificaciones[selectedContralorForJustificacion.rowLabel] && (
                    <button
                      type="button"
                      onClick={handleDeleteJustificacion}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                      title="Eliminar justificación guardada"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar nota</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadBitacoraExcel}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
                    title={`Descargar bitácora de ${isrPeriodDisplayShort} en Excel`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar Bitácora (Excel)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsJustificacionModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-[#D4006E] hover:bg-[#B0005B] text-white shadow-sm transition-all cursor-pointer active:scale-95"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Guardar Justificación</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
