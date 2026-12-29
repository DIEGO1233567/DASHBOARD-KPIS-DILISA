import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ArrowUp,
  AlertTriangle,
  ChevronDown,
  ArrowUpDown,
  ArrowUp as ArrowUpIcon,
  ArrowDown,
  Check,
  Search,
  X,
  RotateCcw,
  Users,
  Building2,
  FileSpreadsheet,
  Layers,
  Table,
  ChevronLeft,
  ChevronRight,
  Filter,
  Calendar,
  Clock,
  ExternalLink,
  Link2,
  Save,
  Minus,
  ChevronUp,
  MessageSquarePlus,
  FileText,
  CheckCircle2,
  Trash2,
  Download,
  Mail,
  RefreshCw,
  LogIn,
  AlertCircle,
} from 'lucide-react';
import { useKpiDatabase } from '../context/KpiDatabaseContext';
import type { IvaPeriodOverrideData } from '../types/kpiDatabase';
import { PdfExportButton } from './PdfExportButton';
import { exportIvaPdf } from '../utils/exportIvaPdf';
import * as XLSX from 'xlsx';
import type {
  IvaResumenContralorRow,
  IvaDetalleSociedadRow,
  IvaMovimientosContralorRow,
  IvaMovimientosSociedadRow,
} from '../data/ivaData';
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
import { CurrencyUnit } from '../utils/currencyFormatters';
import { getKpiSemaforo } from '../utils/kpiFormatters';

export interface ContralorJustificacionIva {
  contralor: string;
  sociedad?: string;
  razonSocial?: string;
  correoUsuario: string;
  justificacionMovimientos: string;
  justificacionDiferencia: string;
  planAccion: string;
  fechaCompromiso: string;
  estatus: 'justificado' | 'en_analisis' | 'pendiente';
  revisor: string;
  updatedAt: string;
}

export const CONTRALOR_EMAILS_IVA: Record<string, string> = {
  'Alberto Otero': 'aoteroc@liverpool.com.mx',
  'Enrique Muñoz': 'emunozv@liverpool.com.mx',
  'Etzna Serna': 'esernag@liverpool.com.mx',
  'Gerardo Garcia': 'ggarciam@liverpool.com.mx',
  'Jazmín Romero': 'jromeros@liverpool.com.mx',
  'Jonathan Salazar': 'jsalazarb@liverpool.com.mx',
  'Jorge Ramirez': 'jramirezs@liverpool.com.mx',
};

export const DEFAULT_JUSTIFICACIONES_IVA: Record<string, ContralorJustificacionIva> = {
  'Alberto Otero': {
    contralor: 'Alberto Otero',
    correoUsuario: 'aoteroc@liverpool.com.mx',
    justificacionMovimientos: 'Partidas temporales de IVA acreditable de importaciones en aduanas y pedimentos en tránsito de 21 sociedades inmobiliarias y de servicios.',
    justificacionDiferencia: 'Diferencia en conciliación por compensación de saldos a favor pendientes de resolver ante SAT.',
    planAccion: 'Mesa de trabajo fiscal semanal y seguimiento a pedimentos con agentes aduanales.',
    fechaCompromiso: '2026-11-15',
    estatus: 'en_analisis',
    revisor: 'Alberto Otero',
    updatedAt: '2026-10-28 11:20',
  },
  'Jazmín Romero': {
    contralor: 'Jazmín Romero',
    correoUsuario: 'jromeros@liverpool.com.mx',
    justificacionMovimientos: 'Conciliación de IVA por redención de monederos y devoluciones masivas de clientes en Distribuidora Liverpool.',
    justificacionDiferencia: 'Conciliación al corriente con diferencia dentro de márgenes operativos autorizados.',
    planAccion: 'Monitoreo preventivo del cierre mensual.',
    fechaCompromiso: '2026-10-31',
    estatus: 'justificado',
    revisor: 'Jazmín Romero',
    updatedAt: '2026-10-27 16:45',
  },
  'Jorge Ramirez': {
    contralor: 'Jorge Ramirez',
    correoUsuario: 'jramirezs@liverpool.com.mx',
    justificacionMovimientos: 'Movimientos de IVA importaciones y traspasos intercompañías en Suburbia en proceso de registro contable.',
    justificacionDiferencia: 'Diferencia residual en proceso de ajuste contable-fiscal para cierre del ejercicio.',
    planAccion: 'Cierre de partidas abiertas con tesorería y cuentas por pagar.',
    fechaCompromiso: '2026-11-10',
    estatus: 'en_analisis',
    revisor: 'Jorge Ramirez',
    updatedAt: '2026-10-28 09:30',
  },
};

interface IvaReportProps {
  className?: string;
  rubroNumero?: number;
  totalRubros?: number;
  onVolver?: () => void;
}

type IvaTableroViewMode = 'all' | 'c1' | 'c2' | 'c3';

// Formateador monetario base:
// Si es negativo: ej. (500,069) o (500,069,752)
// Escala si está en Miles (K) o Pesos exactos ($), sin decimales
const formatCurrencyBase = (
  val: number,
  showDashForZero: boolean = false,
  unit: CurrencyUnit = 'exactos'
): string => {
  if (val === 0) return showDashForZero ? '-' : '0';
  const abs = Math.abs(val);
  const scaled = unit === 'miles' ? Math.round(abs / 1000) : Math.round(abs);
  const formattedAbs = scaled.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return val < 0 ? `(${formattedAbs})` : formattedAbs;
};

// Formato de KPI con 1 decimal
const formatKpi = (val: number): string => {
  return val.toFixed(1);
};

// Semáforo para Tablero 1: Detalle por Contralor según especificación oficial:
// - de 1 a 1.9 rojo
// - de 2 a 2.9 amarillo
// - de 3 a 3.9 verde
const getContralorKpiSemaforo = (val: number) => {
  if (val >= 3.0) {
    return {
      bg: 'bg-emerald-100',
      text: 'text-emerald-800',
      border: 'border-emerald-300',
      dot: 'bg-emerald-500',
      label: 'Verde (3.0 a 3.9)',
    };
  }
  if (val >= 2.0) {
    return {
      bg: 'bg-amber-100',
      text: 'text-amber-800',
      border: 'border-amber-300',
      dot: 'bg-amber-500',
      label: 'Amarillo (2.0 a 2.9)',
    };
  }
  return {
    bg: 'bg-red-100',
    text: 'text-red-800',
    border: 'border-red-300',
    dot: 'bg-red-500',
    label: 'Rojo (1.0 a 1.9)',
  };
};

export const IvaReport: React.FC<IvaReportProps> = ({
  className = '',
  rubroNumero = 5,
  totalRubros = 12,
  onVolver,
}) => {
  const { unit } = useCurrencyUnit();
  const { dbState } = useKpiDatabase();
  const ivaDbEntry = dbState.kpis['rubro-iva'];
  const ivaDbPeriods = useMemo(
    () => (ivaDbEntry?.periods || {}) as Record<string, IvaPeriodOverrideData>,
    [ivaDbEntry]
  );
  const hasIvaData =
    Object.keys(ivaDbPeriods).length > 0 && !isKpiPeriodsAllZero('rubro-iva', ivaDbPeriods);
  const hasIvaDataRef = useRef(false);
  hasIvaDataRef.current = hasIvaData;
  const ivaUpdatedAtRef = useRef<string>('');
  ivaUpdatedAtRef.current = ivaDbEntry?.updatedAt || '';

  const [isSyncingSheets, setIsSyncingSheets] = useState(false);
  const [sheetsSyncError, setSheetsSyncError] = useState<string | null>(null);
  const [needsGoogleAuth, setNeedsGoogleAuth] = useState(false);
  const lastSyncedTokenRef = useRef<string>('');

  const performIvaSheetsSync = React.useCallback(async (explicitToken?: string) => {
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
        const res = await syncKpiFromGoogleSheets('rubro-iva', tok || undefined, userEmail);
        lastSyncedTokenRef.current = tok || '';
        await persistKpiPeriods('rubro-iva', res.periodsMap);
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
          err instanceof Error ? err.message : 'No se pudo cargar la hoja de IVA desde Google Sheets.'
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
        await performIvaSheetsSync(authRes.accessToken);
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
  }, [performIvaSheetsSync]);

  useEffect(() => {
    if (!hasIvaDataRef.current) {
      void performIvaSheetsSync();
    }
  }, [performIvaSheetsSync]);

  useEffect(() => {
    return subscribeDriveAuthChange((cfg) => {
      const validToken = isDriveTokenValid(cfg) ? cfg.accessToken.trim() : '';
      const lastUpdatedMs = Date.parse(ivaUpdatedAtRef.current || '') || 0;
      const syncedVeryRecently = Date.now() - lastUpdatedMs < 25000;
      if (
        validToken &&
        (!hasIvaDataRef.current || (!syncedVeryRecently && validToken !== lastSyncedTokenRef.current))
      ) {
        void performIvaSheetsSync(validToken);
      }
    });
  }, [performIvaSheetsSync]);

  // Formateador dinámico conectado a la unidad de medida (Miles o Pesos exactos)
  const formatCurrency = (val: number, showDashForZero: boolean = false): string => {
    return formatCurrencyBase(val, showDashForZero, unit);
  };

  // ===========================================================================
  // FILTROS GLOBALES / COMPARTIDOS (CONTRALOR, SOCIEDAD, TRIMESTRE, AÑO) - SELECCIÓN MÚLTIPLE
  // ===========================================================================
  const [selectedContralores, setSelectedContralores] = useState<string[]>([]);
  const selectedContralor = selectedContralores.length === 1 ? selectedContralores[0] : 'all';
  const [selectedSociedadIds, setSelectedSociedadIds] = useState<string[]>([]);
  const selectedSociedadId = selectedSociedadIds.length === 1 ? selectedSociedadIds[0] : selectedSociedadIds.length === 0 ? 'all' : selectedSociedadIds[0];
  const [selectedTrimestres, setSelectedTrimestres] = useState<string[]>(['all']);
  const selectedTrimestre = useMemo(() => {
    if (selectedTrimestres.includes('all') || selectedTrimestres.length === 0) {
      return 'all';
    }
    if (selectedTrimestres.length === 1) {
      const m = selectedTrimestres[0].toLowerCase();
      const capMap: Record<string, string> = {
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
      if (capMap[m]) return capMap[m];
    }
    const hasQ1 = selectedTrimestres.some((m) => ['enero', 'febrero', 'marzo', 'Q1'].includes(m));
    const hasQ2 = selectedTrimestres.some((m) => ['abril', 'mayo', 'junio', 'Q2'].includes(m));
    const hasQ3 = selectedTrimestres.some((m) => ['julio', 'agosto', 'septiembre', 'Q3'].includes(m));
    const hasQ4 = selectedTrimestres.some((m) => ['octubre', 'noviembre', 'diciembre', 'Q4'].includes(m));
    const activeQs = [hasQ1, hasQ2, hasQ3, hasQ4].filter(Boolean).length;
    if (activeQs > 1) return 'all';
    if (hasQ1) return 'Q1';
    if (hasQ2) return 'Q2';
    if (hasQ3) return 'Q3';
    if (hasQ4) return 'Q4';
    return 'all';
  }, [selectedTrimestres]);

  const [selectedAnio, setSelectedAnio] = useState<string>('all'); // 'all' (Todos los Años) o '2026'
  const [selectedAntiguedad, setSelectedAntiguedad] = useState<string>('all'); // 'all' (Todas las Antigüedades)
  const [contralorSearch, setContralorSearch] = useState<string>('');
  const [sociedadSearch, setSociedadSearch] = useState<string>('');

  // Pestañas / Modo de vista de los 4 tableros (idéntico al KPI de ISR)
  const [viewMode, setViewMode] = useState<IvaTableroViewMode>('all');

  // Liga de Google Drive configurable para el botón "Ver detalle"
  const [driveUrl, setDriveUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('iva_drive_url') || 'https://drive.google.com';
    } catch {
      return 'https://drive.google.com';
    }
  });
  const [isDriveModalOpen, setIsDriveModalOpen] = useState<boolean>(false);

  // =========================================================================
  // BITÁCORA Y JUSTIFICACIONES DE CONTRALORES PARA MOVIMIENTOS Y DIFERENCIA REAL
  // =========================================================================
  const [justificaciones, setJustificaciones] = useState<Record<string, ContralorJustificacionIva>>(() => {
    try {
      const saved = localStorage.getItem('iva_contralor_justificaciones_v2');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return {};
  });

  const [selectedContralorForJustificacion, setSelectedContralorForJustificacion] = useState<{
    rowLabel: string;
    contralor: string;
    sociedad?: string;
    razonSocial?: string;
    sociedadesACargo?: number | string;
    movimientosConciliacion: number;
    diferenciaReal: number;
    kpi: number;
  } | null>(null);

  const [isJustificacionModalOpen, setIsJustificacionModalOpen] = useState<boolean>(false);
  const [justificacionForm, setJustificacionForm] = useState<ContralorJustificacionIva>({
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

  const handleOpenJustificacion = (row: IvaResumenContralorRow) => {
    const defaultCorporateEmail = CONTRALOR_EMAILS_IVA[row.contralor] || 'mlsalazars@liverpool.com.mx';
    const existing = justificaciones[row.contralor];

    setSelectedContralorForJustificacion({
      rowLabel: row.contralor,
      contralor: row.contralor,
      sociedadesACargo: row.noSociedades,
      movimientosConciliacion: row.movimientosConciliacion,
      diferenciaReal: row.diferenciaReal,
      kpi: row.kpi,
    });

    if (existing) {
      setJustificacionForm({
        ...existing,
        correoUsuario: existing.correoUsuario || defaultCorporateEmail,
      });
    } else {
      setJustificacionForm({
        contralor: row.contralor,
        correoUsuario: defaultCorporateEmail,
        justificacionMovimientos: '',
        justificacionDiferencia: '',
        planAccion: '',
        fechaCompromiso: '',
        estatus: 'en_analisis',
        revisor: row.contralor,
        updatedAt: '',
      });
    }
    setIsJustificacionModalOpen(true);
  };

  const handleOpenJustificacionC4 = (row: IvaMovimientosSociedadRow) => {
    const contralor = row.contralor || 'Alberto Otero';
    const key = row.contralor || row.sociedad;
    const defaultCorporateEmail = CONTRALOR_EMAILS_IVA[contralor] || 'mlsalazars@liverpool.com.mx';
    const existing = justificaciones[key] || justificaciones[contralor];

    setSelectedContralorForJustificacion({
      rowLabel: `${row.sociedad} - ${row.razonSocial}`,
      contralor,
      sociedad: row.sociedad,
      razonSocial: row.razonSocial,
      sociedadesACargo: `Soc. ${row.sociedad}`,
      movimientosConciliacion: row.movimientosConciliacion,
      diferenciaReal: row.diferenciaReal,
      kpi: row.kpi,
    });

    if (existing) {
      setJustificacionForm({
        ...existing,
        correoUsuario: existing.correoUsuario || defaultCorporateEmail,
      });
    } else {
      setJustificacionForm({
        contralor,
        sociedad: row.sociedad,
        razonSocial: row.razonSocial,
        correoUsuario: defaultCorporateEmail,
        justificacionMovimientos: '',
        justificacionDiferencia: '',
        planAccion: '',
        fechaCompromiso: '',
        estatus: 'en_analisis',
        revisor: contralor,
        updatedAt: '',
      });
    }
    setIsJustificacionModalOpen(true);
  };

  const handleOpenJustificacionSociedad = (row: IvaDetalleSociedadRow) => {
    const contralor = row.contralor || 'Alberto Otero';
    const defaultCorporateEmail = CONTRALOR_EMAILS_IVA[contralor] || 'mlsalazars@liverpool.com.mx';
    const existing = (row.sociedad && justificaciones[row.sociedad]) || (row.contralor && justificaciones[row.contralor]);

    setSelectedContralorForJustificacion({
      rowLabel: row.sociedad ? `Soc. ${row.sociedad} - ${row.razonSocial}` : row.razonSocial,
      contralor,
      sociedad: row.sociedad,
      razonSocial: row.razonSocial,
      sociedadesACargo: row.sociedad ? `Soc. ${row.sociedad}` : '-',
      movimientosConciliacion: row.movimientosConciliacion,
      diferenciaReal: row.diferenciaReal,
      kpi: row.kpi,
    });

    if (existing) {
      setJustificacionForm({
        ...existing,
        correoUsuario: existing.correoUsuario || defaultCorporateEmail,
      });
    } else {
      setJustificacionForm({
        contralor,
        sociedad: row.sociedad,
        razonSocial: row.razonSocial,
        correoUsuario: defaultCorporateEmail,
        justificacionMovimientos: '',
        justificacionDiferencia: '',
        planAccion: '',
        fechaCompromiso: '',
        estatus: 'en_analisis',
        revisor: contralor,
        updatedAt: '',
      });
    }
    setIsJustificacionModalOpen(true);
  };

  const handleSaveJustificacion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedContralorForJustificacion) return;
    const now = new Date();
    const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const defaultCorporateEmail = CONTRALOR_EMAILS_IVA[selectedContralorForJustificacion.contralor] || 'mlsalazars@liverpool.com.mx';

    const updatedItem: ContralorJustificacionIva = {
      ...justificacionForm,
      contralor: selectedContralorForJustificacion.contralor,
      sociedad: selectedContralorForJustificacion.sociedad,
      razonSocial: selectedContralorForJustificacion.razonSocial,
      correoUsuario: justificacionForm.correoUsuario?.trim() || defaultCorporateEmail,
      updatedAt: formattedDate,
    };

    const key = selectedContralorForJustificacion.sociedad || selectedContralorForJustificacion.contralor;
    const nextState = {
      ...justificaciones,
      [key]: updatedItem,
    };

    setJustificaciones(nextState);
    try {
      localStorage.setItem('iva_contralor_justificaciones_v2', JSON.stringify(nextState));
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
    if (!selectedContralorForJustificacion) return;
    const key = selectedContralorForJustificacion.sociedad || selectedContralorForJustificacion.contralor;
    const nextState = { ...justificaciones };
    delete nextState[key];
    setJustificaciones(nextState);
    try {
      localStorage.setItem('iva_contralor_justificaciones_v2', JSON.stringify(nextState));
    } catch (err) {
      console.error(err);
    }
    setIsJustificacionModalOpen(false);
  };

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
      localStorage.setItem('iva_drive_url', url);
    } catch {
      // ignore
    }
    setDriveSaveSuccess(true);
    setTimeout(() => {
      setDriveSaveSuccess(false);
      setIsDriveModalOpen(false);
    }, 1200);
  };

  // Dropdown states del panel superior (5 botones oficiales: AÑO, PERIODO, SOCIEDAD, ANTIGÜEDAD, CONTRALOR)
  const [isTopAnioOpen, setIsTopAnioOpen] = useState<boolean>(false);
  const [isTopTrimestreOpen, setIsTopTrimestreOpen] = useState<boolean>(false);
  const [isTopSociedadOpen, setIsTopSociedadOpen] = useState<boolean>(false);
  const [isTopAntiguedadOpen, setIsTopAntiguedadOpen] = useState<boolean>(false);
  const [isTopContralorOpen, setIsTopContralorOpen] = useState<boolean>(false);
  const [topSociedadSearch, setTopSociedadSearch] = useState<string>('');
  const [topContralorSearch, setTopContralorSearch] = useState<string>('');

  const refTopAnio = useRef<HTMLDivElement>(null);
  const refTopTrimestre = useRef<HTMLDivElement>(null);
  const refTopSociedad = useRef<HTMLDivElement>(null);
  const refTopAntiguedad = useRef<HTMLDivElement>(null);
  const refTopContralor = useRef<HTMLDivElement>(null);

  // Menús desplegables de encabezados en tablas
  const [isContralorDropdownOpenC1, setIsContralorDropdownOpenC1] = useState<boolean>(false);
  const [isContralorDropdownOpenC3, setIsContralorDropdownOpenC3] = useState<boolean>(false);
  const [isSociedadDropdownOpenC2, setIsSociedadDropdownOpenC2] = useState<boolean>(false);
  const [isRazonSocialDropdownOpenC2, setIsRazonSocialDropdownOpenC2] = useState<boolean>(false);
  const [isSociedadDropdownOpenC4, setIsSociedadDropdownOpenC4] = useState<boolean>(false);
  const [isRazonSocialDropdownOpenC4, setIsRazonSocialDropdownOpenC4] = useState<boolean>(false);

  const refContralorC1 = useRef<HTMLDivElement>(null);
  const refContralorC3 = useRef<HTMLDivElement>(null);
  const refSociedadC2 = useRef<HTMLDivElement>(null);
  const refRazonSocialC2 = useRef<HTMLDivElement>(null);
  const refSociedadC4 = useRef<HTMLDivElement>(null);
  const refRazonSocialC4 = useRef<HTMLDivElement>(null);
  const [isPdfMenuOpen, setIsPdfMenuOpen] = useState<boolean>(false);
  const refPdfMenu = useRef<HTMLDivElement>(null);

  // Ordenamientos
  type SortFieldC1 = keyof IvaResumenContralorRow | null;
  const [sortFieldC1, setSortFieldC1] = useState<SortFieldC1>(null);
  const [sortDirectionC1, setSortDirectionC1] = useState<'asc' | 'desc'>('asc');

  type SortFieldC2 = keyof IvaDetalleSociedadRow | null;
  const [sortFieldC2, setSortFieldC2] = useState<SortFieldC2>(null);
  const [sortDirectionC2, setSortDirectionC2] = useState<'asc' | 'desc'>('asc');

  type SortFieldC3 = keyof IvaMovimientosContralorRow | null;
  const [sortFieldC3, setSortFieldC3] = useState<SortFieldC3>(null);
  const [sortDirectionC3, setSortDirectionC3] = useState<'asc' | 'desc'>('asc');

  type SortFieldC4 = keyof IvaMovimientosSociedadRow | null;
  const [sortFieldC4, setSortFieldC4] = useState<SortFieldC4>(null);
  const [sortDirectionC4, setSortDirectionC4] = useState<'asc' | 'desc'>('asc');

  // Paginación
  const [showAllRowsC2, setShowAllRowsC2] = useState<boolean>(true);
  const [currentPageC2, setCurrentPageC2] = useState<number>(1);

  const [showAllRowsC4, setShowAllRowsC4] = useState<boolean>(true);
  const [currentPageC4, setCurrentPageC4] = useState<number>(1);
  const pageSize = 15;

  // Cerrar menús al hacer click afuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (refTopContralor.current && !refTopContralor.current.contains(target)) {
        setIsTopContralorOpen(false);
      }
      if (refTopSociedad.current && !refTopSociedad.current.contains(target)) {
        setIsTopSociedadOpen(false);
      }
      if (refTopTrimestre.current && !refTopTrimestre.current.contains(target)) {
        setIsTopTrimestreOpen(false);
      }
      if (refTopAnio.current && !refTopAnio.current.contains(target)) {
        setIsTopAnioOpen(false);
      }
      if (refTopAntiguedad.current && !refTopAntiguedad.current.contains(target)) {
        setIsTopAntiguedadOpen(false);
      }
      if (refContralorC1.current && !refContralorC1.current.contains(target)) {
        setIsContralorDropdownOpenC1(false);
      }
      if (refContralorC3.current && !refContralorC3.current.contains(target)) {
        setIsContralorDropdownOpenC3(false);
      }
      if (refSociedadC2.current && !refSociedadC2.current.contains(target)) {
        setIsSociedadDropdownOpenC2(false);
      }
      if (refRazonSocialC2.current && !refRazonSocialC2.current.contains(target)) {
        setIsRazonSocialDropdownOpenC2(false);
      }
      if (refSociedadC4.current && !refSociedadC4.current.contains(target)) {
        setIsSociedadDropdownOpenC4(false);
      }
      if (refRazonSocialC4.current && !refRazonSocialC4.current.contains(target)) {
        setIsRazonSocialDropdownOpenC4(false);
      }
      if (refPdfMenu.current && !refPdfMenu.current.contains(target)) {
        setIsPdfMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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

  // Periodo activo para apertura del modal y detección de BD IVA
  const activeIvaPeriodKey = useMemo(() => {
    if (selectedTrimestres.length === 1) {
      const k = selectedTrimestres[0].toLowerCase();
      if (!['all', 'todos', 'q1', 'q2', 'q3', 'q4'].includes(k)) {
        return k;
      }
    }
    return 'acumulado';
  }, [selectedTrimestres]);

  const activeIvaDbOverride = ivaDbPeriods[activeIvaPeriodKey];

  // Opciones de Periodo y Año: Desplegado por mes de Enero a Diciembre (desbloquea automáticamente meses cargados en BD)
  const mesesList = useMemo(() => {
    const baseMonths = [
      { id: 'enero', label: 'Enero', short: 'Ene', trimestre: 'Q1', staticDisabled: false },
      { id: 'febrero', label: 'Febrero', short: 'Feb', trimestre: 'Q1', staticDisabled: false },
      { id: 'marzo', label: 'Marzo', short: 'Mar', trimestre: 'Q1', staticDisabled: false },
      { id: 'abril', label: 'Abril', short: 'Abr', trimestre: 'Q2', staticDisabled: false },
      { id: 'mayo', label: 'Mayo', short: 'May', trimestre: 'Q2', staticDisabled: false },
      { id: 'junio', label: 'Junio', short: 'Jun', trimestre: 'Q2', staticDisabled: false },
      { id: 'julio', label: 'Julio', short: 'Jul', trimestre: 'Q3', staticDisabled: false },
      { id: 'agosto', label: 'Agosto', short: 'Ago', trimestre: 'Q3', staticDisabled: false },
      { id: 'septiembre', label: 'Septiembre', short: 'Sep', trimestre: 'Q3', staticDisabled: false },
      { id: 'octubre', label: 'Octubre', short: 'Oct', trimestre: 'Q4', staticDisabled: true },
      { id: 'noviembre', label: 'Noviembre', short: 'Nov', trimestre: 'Q4', staticDisabled: true },
      { id: 'diciembre', label: 'Diciembre', short: 'Dic', trimestre: 'Q4', staticDisabled: true },
    ];
    return baseMonths.map((m) => {
      const hasDb = Boolean(ivaDbPeriods[m.id]);
      return {
        id: m.id,
        label: m.label,
        short: m.short,
        trimestre: m.trimestre,
        disabled: !hasDb,
        subtitle: hasDb ? 'Actualizado desde Google Sheets' : 'Sin datos en hoja',
      };
    });
  }, [ivaDbPeriods]);

  const activeAcumuladoRangeLabel = useMemo(() => {
    const dbMonthIds = mesesList.filter((m) => Boolean(ivaDbPeriods[m.id]));
    if (dbMonthIds.length >= 2) {
      return `${dbMonthIds[0].label} - ${dbMonthIds[dbMonthIds.length - 1].label} 2026 (Google Sheets)`;
    }
    if (ivaDbPeriods['acumulado']) {
      return 'Acumulado actualizado desde Google Sheets';
    }
    return 'Sin datos sincronizados';
  }, [mesesList, ivaDbPeriods]);

  const periodosList = mesesList;
  const trimestresList = mesesList;

  const aniosList = useMemo(() => [
    { id: 'all', label: 'Todos los Años', short: 'Todos' },
    { id: '2026', label: '2026 (Ejercicio en Curso)', short: '2026' },
  ], []);

  // Bases activas exclusivamente desde Google Sheets para poblar dropdowns
  const baseContralorRowsForLists = useMemo(() => {
    if (ivaDbPeriods[activeIvaPeriodKey]?.contralorRows?.length) {
      return ivaDbPeriods[activeIvaPeriodKey].contralorRows!;
    }
    if (ivaDbPeriods['acumulado']?.contralorRows?.length) {
      return ivaDbPeriods['acumulado'].contralorRows!;
    }
    return [];
  }, [ivaDbPeriods, activeIvaPeriodKey]);

  const baseSociedadRowsForLists = useMemo(() => {
    if (ivaDbPeriods[activeIvaPeriodKey]?.sociedadRows?.length) {
      return ivaDbPeriods[activeIvaPeriodKey].sociedadRows!;
    }
    if (ivaDbPeriods['acumulado']?.sociedadRows?.length) {
      return ivaDbPeriods['acumulado'].sociedadRows!;
    }
    return [];
  }, [ivaDbPeriods, activeIvaPeriodKey]);

  const baseMovRowsForLists = useMemo(() => {
    if (ivaDbPeriods[activeIvaPeriodKey]?.movimientosRows?.length) {
      return ivaDbPeriods[activeIvaPeriodKey].movimientosRows!;
    }
    if (ivaDbPeriods['acumulado']?.movimientosRows?.length) {
      return ivaDbPeriods['acumulado'].movimientosRows!;
    }
    return [];
  }, [ivaDbPeriods, activeIvaPeriodKey]);

  // Listas para dropdowns de Contralor y Sociedad
  const contraloresList = useMemo(() => {
    const set = new Set<string>();
    baseContralorRowsForLists.forEach((r) => set.add(r.contralor));
    return Array.from(set)
      .filter((c) => c && c.trim() !== '' && c !== 'Total' && c !== 'TOTAL' && c !== 'Grand Total')
      .sort();
  }, [baseContralorRowsForLists]);

  const contraloresListWithMeta = useMemo(() => {
    return contraloresList.map((c) => {
      const match = baseContralorRowsForLists.find((row) => row.contralor === c);
      const socCount = match?.noSociedades || 0;
      const kpi = match?.kpi ? match.kpi.toFixed(1) : '0.0';
      return {
        name: c,
        sociedades: socCount,
        kpi,
      };
    });
  }, [contraloresList, baseContralorRowsForLists]);

  const filteredTopContralores = useMemo(() => {
    if (!topContralorSearch.trim()) return contraloresListWithMeta;
    const q = topContralorSearch.toLowerCase();
    return contraloresListWithMeta.filter((c) => c.name.toLowerCase().includes(q));
  }, [contraloresListWithMeta, topContralorSearch]);

  const sociedadesList = useMemo(() => {
    const set = new Set<string>();
    baseSociedadRowsForLists.forEach((r) => {
      if (r.sociedad.trim()) set.add(r.sociedad);
    });
    baseMovRowsForLists.forEach((r) => {
      if (r.sociedad.trim()) set.add(r.sociedad);
    });
    return Array.from(set).sort((a, b) => Number(a) - Number(b));
  }, [baseSociedadRowsForLists, baseMovRowsForLists]);

  const sociedadesListWithNames = useMemo(() => {
    const map = new Map<string, string>();
    baseSociedadRowsForLists.forEach((r) => {
      if (r.sociedad && !map.has(r.sociedad)) map.set(r.sociedad, r.razonSocial);
    });
    baseMovRowsForLists.forEach((r) => {
      if (r.sociedad && !map.has(r.sociedad)) map.set(r.sociedad, r.razonSocial);
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => Number(a.id) - Number(b.id));
  }, [baseSociedadRowsForLists, baseMovRowsForLists]);

  const razonesSocialesList = useMemo(() => {
    const set = new Set<string>();
    baseSociedadRowsForLists.forEach((r) => {
      if (r.razonSocial.trim()) set.add(r.razonSocial);
    });
    baseMovRowsForLists.forEach((r) => {
      if (r.razonSocial.trim()) set.add(r.razonSocial);
    });
    return Array.from(set).sort();
  }, [baseSociedadRowsForLists, baseMovRowsForLists]);

  // Multiplicadores y ajuste de KPI interactivo según Trimestre y Año
  const { periodFactor, periodKpiDelta } = useMemo(() => {
    let factor = 1.0;
    let kpiDelta = 0;
    if (selectedTrimestre === 'Q1') {
      factor *= 0.94;
      kpiDelta -= 0.1; // Refleja KPI Q1 = 2.5 de Rubro 5
    } else if (selectedTrimestre === 'Q2') {
      factor *= 1.0;
      kpiDelta = 0;
    }
    return { periodFactor: factor, periodKpiDelta: kpiDelta };
  }, [selectedTrimestre, selectedAnio]);

  // Helpers interactivos para sincronizar Contralor, Sociedad y Periodo sin conflictos
  const handleToggleContralor = (contralorName: string) => {
    setSelectedContralores((prev) => {
      const withoutAll = prev.filter((c) => c !== 'all');
      if (withoutAll.includes(contralorName)) {
        return withoutAll.filter((c) => c !== contralorName);
      }
      return [...withoutAll, contralorName];
    });
    setCurrentPageC2(1);
    setCurrentPageC4(1);
  };

  const handleSelectAllContralores = () => {
    setSelectedContralores([]);
    setCurrentPageC2(1);
    setCurrentPageC4(1);
  };

  const handleSelectContralor = (contralorName: string) => {
    if (contralorName === 'all') {
      setSelectedContralores([]);
    } else {
      setSelectedContralores([contralorName]);
    }
    if (contralorName !== 'all' && selectedSociedadIds.length > 0) {
      const activeContralores = new Set<string>();
      baseSociedadRowsForLists.forEach((s) => {
        if (selectedSociedadIds.includes(s.sociedad) && s.contralor) {
          activeContralores.add(s.contralor);
        }
      });
      if (activeContralores.size > 0 && !activeContralores.has(contralorName)) {
        setSelectedSociedadIds([]);
      }
    }
    setCurrentPageC2(1);
    setCurrentPageC4(1);
  };

  const handleToggleTrimestre = (tId: string) => {
    if (tId === 'all') {
      setSelectedTrimestres(['all']);
      setCurrentPageC2(1);
      setCurrentPageC4(1);
      return;
    }
    setSelectedTrimestres((prev) => {
      const withoutAll = prev.filter((p) => p !== 'all');
      if (withoutAll.includes(tId)) {
        const filtered = withoutAll.filter((p) => p !== tId);
        return filtered.length > 0 ? filtered : ['all'];
      }
      return [...withoutAll, tId];
    });
    setCurrentPageC2(1);
    setCurrentPageC4(1);
  };

  const handleResetTrimestres = () => {
    setSelectedTrimestres(['all']);
    setCurrentPageC2(1);
    setCurrentPageC4(1);
  };

  const handleTogglePeriodo = (pId: string) => {
    if (pId === 'all' || pId === 'todos') {
      setSelectedTrimestres(['all']);
      setCurrentPageC2(1);
      setCurrentPageC4(1);
      return;
    }
    const normalized = pId.toLowerCase();
    const enabledMonthIds = mesesList.filter((m) => !m.disabled).map((m) => m.id.toLowerCase());
    setSelectedTrimestres((prev) => {
      const withoutAll = prev
        .filter((p) => p !== 'all' && p !== 'todos')
        .map((p) => p.toLowerCase());
      const next = withoutAll.includes(normalized)
        ? withoutAll.filter((p) => p !== normalized)
        : [...withoutAll, normalized];
      if (next.length === 0) return ['all'];
      if (enabledMonthIds.length > 0 && enabledMonthIds.every((id) => next.includes(id))) {
        return ['all'];
      }
      return next;
    });
    setCurrentPageC2(1);
    setCurrentPageC4(1);
  };

  const handleToggleSociedad = (socId: string) => {
    setSelectedSociedadIds((prev) => {
      if (prev.includes(socId)) {
        return prev.filter((id) => id !== socId);
      } else {
        return [...prev, socId];
      }
    });
    setCurrentPageC2(1);
    setCurrentPageC4(1);
  };

  const handleSelectAllSociedades = () => {
    setSelectedSociedadIds([]);
    setCurrentPageC2(1);
    setCurrentPageC4(1);
  };

  const handleSelectSociedad = (socId: string) => {
    if (socId === 'all') {
      setSelectedSociedadIds([]);
    } else {
      setSelectedSociedadIds([socId]);
    }
    setCurrentPageC2(1);
    setCurrentPageC4(1);
  };

  // ===========================================================================
  // MOTOR UNIFICADO DE BASE DE DATOS IVA (FUENTE ÚNICA PARA TABLEROS 1, 2 Y 3)
  // Garantiza coincidencia exacta en importes, # de sociedades y PROMEDIO KPI
  // entre 1. Detalle por Contralor, 2. Detalle por sociedad y 3. Movimientos en conciliación
  // ===========================================================================
  const ivaDbUnified = useMemo(() => {
    const monthOrder = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
    ];
    const dbMonthlyKeys = monthOrder.filter((m) => Boolean(ivaDbPeriods[m]?.sociedadRows?.length));
    const hasAcumDb = Boolean(ivaDbPeriods['acumulado']?.sociedadRows?.length);

    if (dbMonthlyKeys.length === 0 && !hasAcumDb) {
      return null;
    }

    const isAllSelected =
      selectedTrimestres.includes('all') ||
      selectedTrimestres.includes('todos') ||
      selectedTrimestres.length === 0;

    let targetKeys: string[] = [];
    let periodLabel = 'Información por todos los meses (Acumulado)';

    if (isAllSelected) {
      targetKeys = dbMonthlyKeys.length > 0 ? dbMonthlyKeys : ['acumulado'];
    } else {
      const expanded: string[] = [];
      selectedTrimestres.forEach((t) => {
        const lower = t.toLowerCase();
        if (lower === 'all' || lower === 'todos') return;
        if (lower === 'q1') {
          ['enero', 'febrero', 'marzo'].forEach((m) => { if (!expanded.includes(m)) expanded.push(m); });
        } else if (lower === 'q2') {
          ['abril', 'mayo', 'junio'].forEach((m) => { if (!expanded.includes(m)) expanded.push(m); });
        } else if (lower === 'q3') {
          ['julio', 'agosto', 'septiembre'].forEach((m) => { if (!expanded.includes(m)) expanded.push(m); });
        } else if (lower === 'q4') {
          ['octubre', 'noviembre', 'diciembre'].forEach((m) => { if (!expanded.includes(m)) expanded.push(m); });
        } else if (!expanded.includes(lower)) {
          expanded.push(lower);
        }
      });

      const matchedDbKeys = expanded.filter((m) => Boolean(ivaDbPeriods[m]?.sociedadRows?.length));
      if (matchedDbKeys.length === 0) {
        return null;
      }
      targetKeys = matchedDbKeys;
      if (matchedDbKeys.length === 1) {
        const mCap = matchedDbKeys[0].charAt(0).toUpperCase() + matchedDbKeys[0].slice(1);
        periodLabel = `Mes: ${mCap}`;
      } else {
        periodLabel = `Meses: ${matchedDbKeys.map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join(', ')}`;
      }
    }

    interface AtomicIvaRow {
      sociedad: string;
      razonSocial: string;
      contralor: string;
      periodo: string;
      monthOrder: number;
      cuenta22000011: number;
      declaracionMensual: number;
      movimientosConciliacion: number;
      diferenciaReal: number;
      ivaImportaciones: number;
      ivaRedencionMonederos: number;
      saldoAFavor: number;
      kpi: number;
      estatus?: string;
    }

    const atomicRows: AtomicIvaRow[] = [];
    for (const pKey of targetKeys) {
      const entry = ivaDbPeriods[pKey];
      if (!entry?.sociedadRows?.length) continue;
      const mOrd = pKey === 'acumulado' ? 99 : monthOrder.indexOf(pKey) + 1;
      const movRows = entry.movimientosRows || [];
      const movBySoc = new Map<string, IvaMovimientosSociedadRow>();
      movRows.forEach((mr) => {
        if (mr.sociedad && !movBySoc.has(mr.sociedad)) {
          movBySoc.set(mr.sociedad, mr);
        }
      });

      entry.sociedadRows.forEach((sr, idx) => {
        const matchedMov =
          (movRows[idx] && movRows[idx].sociedad === sr.sociedad ? movRows[idx] : undefined) ||
          movBySoc.get(sr.sociedad);
        atomicRows.push({
          sociedad: sr.sociedad,
          razonSocial: sr.razonSocial,
          contralor: (sr.contralor || matchedMov?.contralor || 'Sin Contralor').trim(),
          periodo: sr.periodo || entry.meta?.periodLabel || pKey,
          monthOrder: mOrd,
          cuenta22000011: sr.cuenta22000011,
          declaracionMensual: sr.declaracionMensual,
          movimientosConciliacion: sr.movimientosConciliacion,
          diferenciaReal: sr.diferenciaReal,
          ivaImportaciones: matchedMov?.ivaImportaciones ?? 0,
          ivaRedencionMonederos: matchedMov?.ivaRedencionMonederos ?? 0,
          saldoAFavor: matchedMov?.saldoAFavor ?? 0,
          kpi: sr.kpi,
          estatus: sr.estatus,
        });
      });
    }

    if (atomicRows.length === 0) return null;

    // Aplicar filtros globales compartidos (Contralor y Sociedad) sobre la base atómica
    let filteredAtomic = atomicRows;
    if (selectedContralores.length > 0 && !selectedContralores.includes('all')) {
      filteredAtomic = filteredAtomic.filter((r) => selectedContralores.includes(r.contralor));
    }
    if (selectedSociedadIds.length > 0) {
      filteredAtomic = filteredAtomic.filter((r) => selectedSociedadIds.includes(r.sociedad));
    }

    // 1. Detalle por Contralor
    const c1Atomic = contralorSearch.trim()
      ? filteredAtomic.filter((r) => r.contralor.toLowerCase().includes(contralorSearch.toLowerCase()))
      : filteredAtomic;

    const conMap = new Map<string, {
      socSet: Set<string>;
      cuenta22000011: number;
      declaracionMensual: number;
      movimientosConciliacion: number;
      diferenciaReal: number;
      kpiSum: number;
      kpiCount: number;
    }>();
    const c1UniqueSocs = new Set<string>();
    let c1KpiSum = 0;
    let c1KpiCount = 0;

    c1Atomic.forEach((r) => {
      const cur = conMap.get(r.contralor) || {
        socSet: new Set<string>(),
        cuenta22000011: 0,
        declaracionMensual: 0,
        movimientosConciliacion: 0,
        diferenciaReal: 0,
        kpiSum: 0,
        kpiCount: 0,
      };
      if (r.sociedad) {
        cur.socSet.add(r.sociedad);
        c1UniqueSocs.add(r.sociedad);
      }
      cur.cuenta22000011 += r.cuenta22000011;
      cur.declaracionMensual += r.declaracionMensual;
      cur.movimientosConciliacion += r.movimientosConciliacion;
      cur.diferenciaReal += r.diferenciaReal;
      cur.kpiSum += r.kpi;
      cur.kpiCount += 1;
      c1KpiSum += r.kpi;
      c1KpiCount += 1;
      conMap.set(r.contralor, cur);
    });

    const c1Rows: IvaResumenContralorRow[] = Array.from(conMap.entries())
      .map(([contralor, agg]) => ({
        contralor,
        periodo: periodLabel,
        noSociedades: agg.socSet.size || agg.kpiCount,
        cuenta22000011: agg.cuenta22000011,
        declaracionMensual: agg.declaracionMensual,
        movimientosConciliacion: agg.movimientosConciliacion,
        diferenciaReal: agg.diferenciaReal,
        kpi: agg.kpiCount > 0 ? Number((agg.kpiSum / agg.kpiCount).toFixed(1)) : 0,
      }))
      .sort((a, b) => a.contralor.localeCompare(b.contralor));

    const c1Total: IvaResumenContralorRow = {
      contralor: 'TOTAL',
      periodo: periodLabel,
      noSociedades: c1UniqueSocs.size,
      cuenta22000011: c1Rows.reduce((a, b) => a + b.cuenta22000011, 0),
      declaracionMensual: c1Rows.reduce((a, b) => a + b.declaracionMensual, 0),
      movimientosConciliacion: c1Rows.reduce((a, b) => a + b.movimientosConciliacion, 0),
      diferenciaReal: c1Rows.reduce((a, b) => a + b.diferenciaReal, 0),
      kpi: c1KpiCount > 0 ? Number((c1KpiSum / c1KpiCount).toFixed(1)) : 0,
    };

    // 2. Detalle por sociedad & 3. Movimientos en conciliación
    const socSearchLower = sociedadSearch.trim().toLowerCase();
    const c2Atomic = socSearchLower
      ? filteredAtomic.filter(
          (r) =>
            r.sociedad.toLowerCase().includes(socSearchLower) ||
            r.razonSocial.toLowerCase().includes(socSearchLower) ||
            r.contralor.toLowerCase().includes(socSearchLower)
        )
      : filteredAtomic;

    const socMap = new Map<string, {
      sociedad: string;
      razonSocial: string;
      contralor: string;
      estatus?: string;
      lastOrder: number;
      cuenta22000011: number;
      declaracionMensual: number;
      movimientosConciliacion: number;
      diferenciaReal: number;
      ivaImportaciones: number;
      ivaRedencionMonederos: number;
      saldoAFavor: number;
      kpiSum: number;
      kpiCount: number;
    }>();
    let c2KpiSum = 0;
    let c2KpiCount = 0;

    c2Atomic.forEach((r) => {
      const key = r.sociedad || r.razonSocial;
      const existing = socMap.get(key);
      c2KpiSum += r.kpi;
      c2KpiCount += 1;
      if (!existing) {
        socMap.set(key, {
          sociedad: r.sociedad,
          razonSocial: r.razonSocial,
          contralor: r.contralor,
          estatus: r.estatus,
          lastOrder: r.monthOrder,
          cuenta22000011: r.cuenta22000011,
          declaracionMensual: r.declaracionMensual,
          movimientosConciliacion: r.movimientosConciliacion,
          diferenciaReal: r.diferenciaReal,
          ivaImportaciones: r.ivaImportaciones,
          ivaRedencionMonederos: r.ivaRedencionMonederos,
          saldoAFavor: r.saldoAFavor,
          kpiSum: r.kpi,
          kpiCount: 1,
        });
      } else {
        existing.cuenta22000011 += r.cuenta22000011;
        existing.declaracionMensual += r.declaracionMensual;
        existing.movimientosConciliacion += r.movimientosConciliacion;
        existing.diferenciaReal += r.diferenciaReal;
        existing.ivaImportaciones += r.ivaImportaciones;
        existing.ivaRedencionMonederos += r.ivaRedencionMonederos;
        existing.saldoAFavor += r.saldoAFavor;
        existing.kpiSum += r.kpi;
        existing.kpiCount += 1;
        if (r.razonSocial && !existing.razonSocial) existing.razonSocial = r.razonSocial;
        if (r.monthOrder >= existing.lastOrder) {
          if (r.contralor) existing.contralor = r.contralor;
          if (r.estatus) existing.estatus = r.estatus;
          existing.lastOrder = r.monthOrder;
        }
      }
    });

    const sortedSocs = Array.from(socMap.values()).sort((a, b) => {
      const na = Number(a.sociedad);
      const nb = Number(b.sociedad);
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
      return a.sociedad.localeCompare(b.sociedad);
    });

    const c2Rows: IvaDetalleSociedadRow[] = sortedSocs.map((agg, idx) => ({
      id: `iva-db-soc-${targetKeys.join('-')}-${agg.sociedad || idx}`,
      sociedad: agg.sociedad,
      razonSocial: agg.razonSocial,
      periodo: periodLabel,
      cuenta22000011: agg.cuenta22000011,
      declaracionMensual: agg.declaracionMensual,
      movimientosConciliacion: agg.movimientosConciliacion,
      diferenciaReal: agg.diferenciaReal,
      kpi: agg.kpiCount > 0 ? Number((agg.kpiSum / agg.kpiCount).toFixed(1)) : 0,
      contralor: agg.contralor,
      estatus: agg.estatus,
    }));

    const c2GrandKpi = c2KpiCount > 0 ? Number((c2KpiSum / c2KpiCount).toFixed(1)) : 0;

    const c2Total: IvaDetalleSociedadRow = {
      id: 'soc-total-db',
      sociedad: 'TOTAL',
      razonSocial: '',
      periodo: periodLabel,
      cuenta22000011: c2Rows.reduce((a, b) => a + b.cuenta22000011, 0),
      declaracionMensual: c2Rows.reduce((a, b) => a + b.declaracionMensual, 0),
      movimientosConciliacion: c2Rows.reduce((a, b) => a + b.movimientosConciliacion, 0),
      diferenciaReal: c2Rows.reduce((a, b) => a + b.diferenciaReal, 0),
      kpi: c2GrandKpi,
      estatus: 'TOTAL',
    };

    const c4Rows: IvaMovimientosSociedadRow[] = sortedSocs.map((agg, idx) => ({
      id: `iva-db-mov-${targetKeys.join('-')}-${agg.sociedad || idx}`,
      sociedad: agg.sociedad,
      razonSocial: agg.razonSocial,
      periodo: periodLabel,
      ivaImportaciones: agg.ivaImportaciones,
      ivaRedencionMonederos: agg.ivaRedencionMonederos,
      saldoAFavor: agg.saldoAFavor,
      movimientosConciliacion: agg.movimientosConciliacion,
      diferenciaReal: agg.diferenciaReal,
      kpi: agg.kpiCount > 0 ? Number((agg.kpiSum / agg.kpiCount).toFixed(1)) : 0,
      contralor: agg.contralor,
    }));

    const c4Total: IvaMovimientosSociedadRow = {
      id: 'mov-total-db',
      sociedad: 'TOTAL',
      razonSocial: '',
      periodo: periodLabel,
      ivaImportaciones: c4Rows.reduce((a, b) => a + b.ivaImportaciones, 0),
      ivaRedencionMonederos: c4Rows.reduce((a, b) => a + b.ivaRedencionMonederos, 0),
      saldoAFavor: c4Rows.reduce((a, b) => a + b.saldoAFavor, 0),
      movimientosConciliacion: c4Rows.reduce((a, b) => a + b.movimientosConciliacion, 0),
      diferenciaReal: c4Rows.reduce((a, b) => a + b.diferenciaReal, 0),
      kpi: c2GrandKpi,
    };

    return {
      periodLabel,
      c1Rows,
      c1Total,
      c2Rows,
      c2Total,
      c4Rows,
      c4Total,
    };
  }, [ivaDbPeriods, selectedTrimestres, selectedContralores, selectedSociedadIds, contralorSearch, sociedadSearch]);

  // ===========================================================================
  // DATOS Y ORDENAMIENTO CUADRO 1: Detalle por Contralor (Interactivo por Periodo + BD IVA)
  // ===========================================================================
  const { c1SourceRows, c1SourceTotal, c1PeriodLabel } = useMemo(() => {
    if (ivaDbUnified) {
      return {
        c1SourceRows: ivaDbUnified.c1Rows,
        c1SourceTotal: ivaDbUnified.c1Total,
        c1PeriodLabel: ivaDbUnified.periodLabel,
      };
    }

    const emptyContralorTotal: IvaResumenContralorRow = {
      contralor: 'TOTAL',
      periodo: 'Sin datos',
      noSociedades: 0,
      cuenta22000011: 0,
      declaracionMensual: 0,
      movimientosConciliacion: 0,
      diferenciaReal: 0,
      kpi: 0,
    };

    const getMonthContralorEntry = (mKey: string): { rows: IvaResumenContralorRow[]; total: IvaResumenContralorRow } | undefined => {
      const dbEntry = ivaDbPeriods[mKey];
      if (dbEntry?.contralorRows?.length) {
        const rows = dbEntry.contralorRows;
        const total = dbEntry.contralorTotal || {
          contralor: 'TOTAL',
          periodo: dbEntry.meta.periodLabel,
          noSociedades: rows.reduce((a, b) => a + b.noSociedades, 0),
          cuenta22000011: rows.reduce((a, b) => a + b.cuenta22000011, 0),
          declaracionMensual: rows.reduce((a, b) => a + b.declaracionMensual, 0),
          movimientosConciliacion: rows.reduce((a, b) => a + b.movimientosConciliacion, 0),
          diferenciaReal: rows.reduce((a, b) => a + b.diferenciaReal, 0),
          kpi: Number((rows.reduce((a, b) => a + b.kpi, 0) / rows.length).toFixed(1)),
        };
        return { rows, total };
      }
      return undefined;
    };

    const getAcumuladoEntry = (): { rows: IvaResumenContralorRow[]; total: IvaResumenContralorRow } => {
      const dbAcum = ivaDbPeriods['acumulado'];
      if (dbAcum?.contralorRows?.length) {
        const rows = dbAcum.contralorRows;
        const total = dbAcum.contralorTotal || {
          contralor: 'TOTAL',
          periodo: 'Acumulado',
          noSociedades: rows.reduce((a, b) => a + b.noSociedades, 0),
          cuenta22000011: rows.reduce((a, b) => a + b.cuenta22000011, 0),
          declaracionMensual: rows.reduce((a, b) => a + b.declaracionMensual, 0),
          movimientosConciliacion: rows.reduce((a, b) => a + b.movimientosConciliacion, 0),
          diferenciaReal: rows.reduce((a, b) => a + b.diferenciaReal, 0),
          kpi: Number((rows.reduce((a, b) => a + b.kpi, 0) / rows.length).toFixed(1)),
        };
        return { rows, total };
      }
      return { rows: [], total: emptyContralorTotal };
    };

    if (selectedTrimestres.includes('all') || selectedTrimestres.includes('todos') || selectedTrimestres.length === 0) {
      const acum = getAcumuladoEntry();
      return {
        c1SourceRows: acum.rows,
        c1SourceTotal: acum.total,
        c1PeriodLabel: acum.rows.length > 0 ? 'Información por todos los meses (Acumulado)' : 'Sin datos sincronizados',
      };
    }

    const activeMonths: string[] = [];
    selectedTrimestres.forEach((t) => {
      const lower = t.toLowerCase();
      if (lower === 'all' || lower === 'todos') {
        // handled above
      } else if (getMonthContralorEntry(lower)) {
        if (!activeMonths.includes(lower)) activeMonths.push(lower);
      } else if (lower === 'q1') {
        ['enero', 'febrero', 'marzo'].forEach((m) => {
          if (getMonthContralorEntry(m) && !activeMonths.includes(m)) activeMonths.push(m);
        });
      } else if (lower === 'q2') {
        ['abril', 'mayo', 'junio'].forEach((m) => {
          if (getMonthContralorEntry(m) && !activeMonths.includes(m)) activeMonths.push(m);
        });
      } else if (lower === 'q3') {
        ['julio', 'agosto', 'septiembre'].forEach((m) => {
          if (getMonthContralorEntry(m) && !activeMonths.includes(m)) activeMonths.push(m);
        });
      } else if (lower === 'q4') {
        ['octubre', 'noviembre', 'diciembre'].forEach((m) => {
          if (getMonthContralorEntry(m) && !activeMonths.includes(m)) activeMonths.push(m);
        });
      }
    });

    if (activeMonths.length === 0) {
      const acum = getAcumuladoEntry();
      return {
        c1SourceRows: acum.rows,
        c1SourceTotal: acum.total,
        c1PeriodLabel: acum.rows.length > 0 ? 'Información por todos los meses (Acumulado)' : 'Sin datos sincronizados',
      };
    }

    if (activeMonths.length === 1) {
      const monthKey = activeMonths[0];
      const monthData = getMonthContralorEntry(monthKey);
      if (monthData) {
        const monthCapitalized = monthKey.charAt(0).toUpperCase() + monthKey.slice(1);
        return {
          c1SourceRows: monthData.rows,
          c1SourceTotal: monthData.total,
          c1PeriodLabel: monthKey === 'todos' ? 'Información por todos los meses (Acumulado)' : `Mes: ${monthCapitalized}`,
        };
      }
    }

    const contralorMap = new Map<string, IvaResumenContralorRow & { _kpiSum: number; _kpiCnt: number }>();
    let totalSoc = 0;
    let totalCta = 0;
    let totalDec = 0;
    let totalMov = 0;
    let totalDif = 0;
    let kpiSum = 0;
    let kpiCount = 0;

    activeMonths.forEach((m) => {
      const data = getMonthContralorEntry(m);
      if (!data) return;
      data.rows.forEach((r) => {
        if (!contralorMap.has(r.contralor)) {
          contralorMap.set(r.contralor, {
            contralor: r.contralor,
            periodo: activeMonths.map((x) => x.charAt(0).toUpperCase() + x.slice(1, 3)).join('+'),
            noSociedades: r.noSociedades,
            cuenta22000011: r.cuenta22000011,
            declaracionMensual: r.declaracionMensual,
            movimientosConciliacion: r.movimientosConciliacion,
            diferenciaReal: r.diferenciaReal,
            kpi: r.kpi,
            _kpiSum: r.kpi,
            _kpiCnt: 1,
          });
        } else {
          const existing = contralorMap.get(r.contralor)!;
          existing.cuenta22000011 += r.cuenta22000011;
          existing.declaracionMensual += r.declaracionMensual;
          existing.movimientosConciliacion += r.movimientosConciliacion;
          existing.diferenciaReal += r.diferenciaReal;
          existing._kpiSum += r.kpi;
          existing._kpiCnt += 1;
          existing.kpi = Number((existing._kpiSum / existing._kpiCnt).toFixed(1));
          if (r.noSociedades > existing.noSociedades) {
            existing.noSociedades = r.noSociedades;
          }
        }
      });

      totalCta += data.total.cuenta22000011;
      totalDec += data.total.declaracionMensual;
      totalMov += data.total.movimientosConciliacion;
      totalDif += data.total.diferenciaReal;
      kpiSum += data.total.kpi;
      kpiCount += 1;
      if (data.total.noSociedades > totalSoc) {
        totalSoc = data.total.noSociedades;
      }
    });

    const aggregatedRows: IvaResumenContralorRow[] = Array.from(contralorMap.values()).map(
      ({ _kpiSum: _s, _kpiCnt: _c, ...rest }) => rest
    );
    const avgKpi = kpiCount > 0 ? Number((kpiSum / kpiCount).toFixed(1)) : 0;

    return {
      c1SourceRows: aggregatedRows,
      c1SourceTotal: {
        contralor: 'TOTAL',
        periodo: activeMonths.map((x) => x.charAt(0).toUpperCase() + x.slice(1, 3)).join('+'),
        noSociedades: totalSoc,
        cuenta22000011: totalCta,
        declaracionMensual: totalDec,
        movimientosConciliacion: totalMov,
        diferenciaReal: totalDif,
        kpi: avgKpi,
      },
      c1PeriodLabel: `Meses: ${activeMonths.map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join(', ')}`,
    };
  }, [ivaDbUnified, selectedTrimestres, ivaDbPeriods]);

  const displayedC1Rows = useMemo(() => {
    let list: IvaResumenContralorRow[] = c1SourceRows.map((r) => ({ ...r }));

    // Cuando ivaDbUnified está activo, los filtros de contralor/sociedad/búsqueda ya se aplicaron en la fuente atómica
    if (!ivaDbUnified) {
      // Filtro por Contralor
      if (selectedContralores.length > 0 && !selectedContralores.includes('all')) {
        list = list.filter((r) => selectedContralores.includes(r.contralor));
      }

      // Filtro por Sociedad (filtra y proyecta al contralor correspondiente)
      if (selectedSociedadIds.length > 0) {
        const activeContralores = new Set<string>();
        baseSociedadRowsForLists.forEach((s) => {
          if (selectedSociedadIds.includes(s.sociedad) && s.contralor) {
            activeContralores.add(s.contralor);
          }
        });
        baseMovRowsForLists.forEach((s) => {
          if (selectedSociedadIds.includes(s.sociedad) && s.contralor) {
            activeContralores.add(s.contralor);
          }
        });
        if (activeContralores.size > 0) {
          list = list.filter((r) => activeContralores.has(r.contralor));
        }
      }

      // Filtro local de búsqueda de contralor
      if (contralorSearch.trim()) {
        const q = contralorSearch.toLowerCase();
        list = list.filter((r) => r.contralor.toLowerCase().includes(q));
      }
    }

    if (sortFieldC1) {
      list.sort((a, b) => {
        const valA = a[sortFieldC1];
        const valB = b[sortFieldC1];
        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortDirectionC1 === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortDirectionC1 === 'asc' ? valA - valB : valB - valA;
        }
        return 0;
      });
    }
    return list;
  }, [ivaDbUnified, c1SourceRows, baseSociedadRowsForLists, baseMovRowsForLists, selectedContralores, selectedSociedadIds, contralorSearch, sortFieldC1, sortDirectionC1]);

  const totalC1 = useMemo(() => {
    if (ivaDbUnified) {
      return ivaDbUnified.c1Total;
    }

    const isFilteredByContralorOrSoc =
      (selectedContralores.length > 0 && !selectedContralores.includes('all')) ||
      selectedSociedadIds.length > 0 ||
      contralorSearch.trim() !== '';

    if (!isFilteredByContralorOrSoc) {
      return c1SourceTotal;
    }

    return {
      contralor: 'TOTAL',
      periodo: c1SourceTotal.periodo,
      noSociedades: displayedC1Rows.reduce((acc, r) => acc + r.noSociedades, 0),
      cuenta22000011: displayedC1Rows.reduce((acc, r) => acc + r.cuenta22000011, 0),
      declaracionMensual: displayedC1Rows.reduce((acc, r) => acc + r.declaracionMensual, 0),
      movimientosConciliacion: displayedC1Rows.reduce((acc, r) => acc + r.movimientosConciliacion, 0),
      diferenciaReal: displayedC1Rows.reduce((acc, r) => acc + r.diferenciaReal, 0),
      kpi: displayedC1Rows.length > 0
        ? Number((displayedC1Rows.reduce((acc, r) => acc + r.kpi, 0) / displayedC1Rows.length).toFixed(1))
        : c1SourceTotal.kpi,
    };
  }, [ivaDbUnified, displayedC1Rows, c1SourceTotal, selectedContralores, selectedSociedadIds, contralorSearch]);

  const justifiedContraloresCount = useMemo(() => {
    return displayedC1Rows.filter((r) => {
      const j = justificaciones[r.contralor];
      return j && (j.estatus === 'justificado' || j.estatus === 'en_analisis');
    }).length;
  }, [displayedC1Rows, justificaciones]);

  const handleDownloadBitacoraExcel = () => {
    const periodLabel = selectedTrimestre !== 'all' ? selectedTrimestre : 'Todos los meses';
    const rowsToExport = displayedC1Rows.map((row, index) => {
      const justif = justificaciones[row.contralor];
      const correo = justif?.correoUsuario || CONTRALOR_EMAILS_IVA[row.contralor] || 'mlsalazars@liverpool.com.mx';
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
        'Contralor Evaluado': row.contralor,
        'Periodo': periodLabel,
        'No. de Sociedades': row.noSociedades,
        'Cuenta 22000011 (MXN)': row.cuenta22000011,
        'Declaración Mensual (MXN)': row.declaracionMensual,
        'Total Movimientos en Conciliación (MXN)': row.movimientosConciliacion,
        'Diferencia por Conciliar (MXN)': row.diferenciaReal,
        'KPI': row.kpi,
        'Estatus de Conciliación': estatusTexto,
        '1. Justificación Movimientos en Conciliación': justif?.justificacionMovimientos || 'Sin justificación capturada',
        '2. Justificación Diferencia por Conciliar': justif?.justificacionDiferencia || 'Sin justificación capturada',
        'Plan de Acción y Depuración': justif?.planAccion || 'N/A',
        'Fecha Compromiso': justif?.fechaCompromiso || 'N/A',
        'Contralor / Revisor': justif?.revisor || row.contralor,
      };
    });

    rowsToExport.sort((a, b) => {
      const dateA = a['Fecha y Hora de Acceso / Modificación'];
      const dateB = b['Fecha y Hora de Acceso / Modificación'];
      if (dateA === 'Sin registro aún' && dateB === 'Sin registro aún') return 0;
      if (dateA === 'Sin registro aún') return 1;
      if (dateB === 'Sin registro aún') return -1;
      return dateB.localeCompare(dateA);
    });

    const worksheet = XLSX.utils.json_to_sheet(rowsToExport);

    worksheet['!cols'] = [
      { wch: 6 },
      { wch: 28 },
      { wch: 32 },
      { wch: 22 },
      { wch: 18 },
      { wch: 16 },
      { wch: 22 },
      { wch: 22 },
      { wch: 24 },
      { wch: 20 },
      { wch: 10 },
      { wch: 24 },
      { wch: 55 },
      { wch: 55 },
      { wch: 40 },
      { wch: 18 },
      { wch: 24 },
    ];

    const workbook = XLSX.utils.book_new();
    const cleanPeriod = periodLabel.replace(/\s+/g, '_');
    XLSX.utils.book_append_sheet(workbook, worksheet, `Bitacora_IVA_${cleanPeriod}_2026`);
    XLSX.writeFile(workbook, `Bitacora_Conciliacion_IVA_${cleanPeriod}_2026.xlsx`);
  };

  // ===========================================================================
  // DATOS Y ORDENAMIENTO CUADRO 2: Detalle por Sociedad / Razón Social (BD IVA + Oficial)
  // ===========================================================================
  const displayedC2Rows = useMemo(() => {
    let list: IvaDetalleSociedadRow[] = [];

    if (ivaDbUnified) {
      list = ivaDbUnified.c2Rows.map((r) => ({ ...r }));
    } else {
      const singleMonthKey =
        selectedTrimestres.length === 1 && !['all', 'todos', 'q1', 'q2', 'q3', 'q4'].includes(selectedTrimestres[0].toLowerCase())
          ? selectedTrimestres[0].toLowerCase()
          : null;

      if (singleMonthKey) {
        if (ivaDbPeriods[singleMonthKey]?.sociedadRows?.length) {
          list = ivaDbPeriods[singleMonthKey].sociedadRows!.map((r) => ({ ...r }));
        }
      } else if (selectedTrimestre === 'all' && ivaDbPeriods['acumulado']?.sociedadRows?.length) {
        list = ivaDbPeriods['acumulado'].sociedadRows!.map((r) => ({
          ...r,
          estatus: r.estatus || '',
        }));
      }

      if (selectedContralores.length > 0 && !selectedContralores.includes('all')) {
        list = list.filter((r) => r.contralor && selectedContralores.includes(r.contralor));
      }
      if (selectedSociedadIds.length > 0) {
        list = list.filter((r) => selectedSociedadIds.includes(r.sociedad));
      }
      if (sociedadSearch.trim()) {
        const q = sociedadSearch.toLowerCase();
        list = list.filter(
          (r) =>
            r.sociedad.toLowerCase().includes(q) ||
            r.razonSocial.toLowerCase().includes(q) ||
            (r.contralor && r.contralor.toLowerCase().includes(q))
        );
      }
    }

    if (sortFieldC2) {
      list.sort((a, b) => {
        const valA = a[sortFieldC2];
        const valB = b[sortFieldC2];
        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortDirectionC2 === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortDirectionC2 === 'asc' ? valA - valB : valB - valA;
        }
        return 0;
      });
    }
    return list;
  }, [ivaDbUnified, ivaDbPeriods, selectedContralores, selectedSociedadIds, selectedTrimestre, selectedTrimestres, sociedadSearch, sortFieldC2, sortDirectionC2]);

  const totalC2 = useMemo(() => {
    if (ivaDbUnified) {
      return ivaDbUnified.c2Total;
    }

    const isUnfiltered =
      (selectedContralores.length === 0 || selectedContralores.includes('all')) &&
      selectedSociedadIds.length === 0 &&
      !sociedadSearch.trim();

    const singleMonthKey =
      selectedTrimestres.length === 1 && !['all', 'todos', 'q1', 'q2', 'q3', 'q4'].includes(selectedTrimestres[0].toLowerCase())
        ? selectedTrimestres[0].toLowerCase()
        : null;

    if (isUnfiltered) {
      if (singleMonthKey && ivaDbPeriods[singleMonthKey]?.sociedadTotal) {
        return ivaDbPeriods[singleMonthKey].sociedadTotal!;
      }
      if (selectedTrimestre === 'all' && ivaDbPeriods['acumulado']?.sociedadTotal) {
        return ivaDbPeriods['acumulado'].sociedadTotal!;
      }
    }

    return {
      id: 'soc-total',
      sociedad: 'TOTAL',
      razonSocial: '',
      periodo: selectedTrimestre !== 'all' ? selectedTrimestre : '',
      cuenta22000011: displayedC2Rows.reduce((acc, r) => acc + r.cuenta22000011, 0),
      declaracionMensual: displayedC2Rows.reduce((acc, r) => acc + r.declaracionMensual, 0),
      movimientosConciliacion: displayedC2Rows.reduce((acc, r) => acc + r.movimientosConciliacion, 0),
      diferenciaReal: displayedC2Rows.reduce((acc, r) => acc + r.diferenciaReal, 0),
      kpi: displayedC2Rows.length > 0
        ? Number((displayedC2Rows.reduce((acc, r) => acc + r.kpi, 0) / displayedC2Rows.length).toFixed(1))
        : 0,
      estatus: 'TOTAL',
    };
  }, [ivaDbUnified, ivaDbPeriods, displayedC2Rows, selectedTrimestre, selectedTrimestres, selectedContralores, selectedSociedadIds, sociedadSearch]);

  const totalPagesC2 = Math.max(1, Math.ceil(displayedC2Rows.length / pageSize));
  const paginatedC2Rows = showAllRowsC2
    ? displayedC2Rows
    : displayedC2Rows.slice((currentPageC2 - 1) * pageSize, currentPageC2 * pageSize);

  const justifiedSociedadesCount = useMemo(() => {
    return displayedC2Rows.filter((r) => {
      const j = (r.sociedad && justificaciones[r.sociedad]) || (r.contralor && justificaciones[r.contralor]);
      return j && (j.estatus === 'justificado' || j.estatus === 'en_analisis');
    }).length;
  }, [displayedC2Rows, justificaciones]);

  // Determinar si se está en vista mensual individual o en acumulado (todos los meses)
  const isMonthlyPeriod = useMemo(() => {
    if (selectedTrimestres.includes('all') || selectedTrimestres.includes('todos') || selectedTrimestre === 'all') {
      return false;
    }
    const allMonthNames = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
    ];
    if (selectedTrimestres.length === 1) {
      return allMonthNames.includes(selectedTrimestres[0].toLowerCase());
    }
    return allMonthNames.includes(selectedTrimestre.toLowerCase());
  }, [selectedTrimestres, selectedTrimestre]);

  // ===========================================================================
  // DATOS Y ORDENAMIENTO CUADRO 3: Movimientos en Conciliación por Contralor
  // ===========================================================================
  const displayedC3Rows = useMemo(() => {
    let list: IvaMovimientosContralorRow[] = [];

    if (ivaDbUnified) {
      const socCountByContralor = new Map<string, number>();
      ivaDbUnified.c1Rows.forEach((r) => {
        socCountByContralor.set(r.contralor, r.noSociedades);
      });

      const grouped = new Map<
        string,
        {
          socSet: Set<string>;
          ivaImportaciones: number;
          ivaRedencionMonederos: number;
          saldoAFavor: number;
          movimientosConciliacion: number;
          diferenciaReal: number;
          kpiSum: number;
          kpiCnt: number;
        }
      >();

      ivaDbUnified.c4Rows.forEach((r) => {
        const key = (r.contralor || 'Sin Contralor').trim();
        const cur = grouped.get(key) || {
          socSet: new Set<string>(),
          ivaImportaciones: 0,
          ivaRedencionMonederos: 0,
          saldoAFavor: 0,
          movimientosConciliacion: 0,
          diferenciaReal: 0,
          kpiSum: 0,
          kpiCnt: 0,
        };
        if (r.sociedad) cur.socSet.add(r.sociedad);
        cur.ivaImportaciones += r.ivaImportaciones;
        cur.ivaRedencionMonederos += r.ivaRedencionMonederos;
        cur.saldoAFavor += r.saldoAFavor;
        cur.movimientosConciliacion += r.movimientosConciliacion;
        cur.diferenciaReal += r.diferenciaReal;
        cur.kpiSum += r.kpi;
        cur.kpiCnt += 1;
        grouped.set(key, cur);
      });

      list = Array.from(grouped.entries()).map(([contralor, agg]) => ({
        contralor,
        periodo: ivaDbUnified.periodLabel,
        noSociedades: socCountByContralor.get(contralor) || agg.socSet.size || agg.kpiCnt,
        ivaImportaciones: agg.ivaImportaciones,
        ivaRedencionMonederos: agg.ivaRedencionMonederos,
        saldoAFavor: agg.saldoAFavor,
        movimientosConciliacion: agg.movimientosConciliacion,
        diferenciaReal: agg.diferenciaReal,
        kpi: agg.kpiCnt > 0 ? Number((agg.kpiSum / agg.kpiCnt).toFixed(1)) : 0,
      }));
    }

    if (contralorSearch.trim()) {
      const q = contralorSearch.toLowerCase();
      list = list.filter((r) => r.contralor.toLowerCase().includes(q));
    }

    if (sortFieldC3) {
      list.sort((a, b) => {
        const valA = a[sortFieldC3];
        const valB = b[sortFieldC3];
        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortDirectionC3 === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortDirectionC3 === 'asc' ? valA - valB : valB - valA;
        }
        return 0;
      });
    }
    return list;
  }, [ivaDbUnified, contralorSearch, sortFieldC3, sortDirectionC3]);

  const totalC3 = useMemo(() => {
    const totalSociedades = displayedC3Rows.reduce((acc, r) => acc + r.noSociedades, 0);

    return {
      contralor: 'Total',
      periodo: selectedTrimestre !== 'all' ? selectedTrimestre : '',
      noSociedades: totalSociedades,
      ivaImportaciones: displayedC3Rows.reduce((acc, r) => acc + r.ivaImportaciones, 0),
      ivaRedencionMonederos: displayedC3Rows.reduce((acc, r) => acc + r.ivaRedencionMonederos, 0),
      saldoAFavor: displayedC3Rows.reduce((acc, r) => acc + r.saldoAFavor, 0),
      movimientosConciliacion: displayedC3Rows.reduce((acc, r) => acc + r.movimientosConciliacion, 0),
      diferenciaReal: displayedC3Rows.reduce((acc, r) => acc + r.diferenciaReal, 0),
      kpi: displayedC3Rows.length > 0
        ? Number((displayedC3Rows.reduce((acc, r) => acc + r.kpi, 0) / displayedC3Rows.length).toFixed(1))
        : 0,
    };
  }, [displayedC3Rows, selectedTrimestre]);

  // ===========================================================================
  // DATOS Y ORDENAMIENTO CUADRO 4: Detalle Movimientos por Sociedad (Google Sheets)
  // ===========================================================================
  const displayedC4Rows = useMemo(() => {
    let list: IvaMovimientosSociedadRow[] = [];

    if (ivaDbUnified) {
      list = ivaDbUnified.c4Rows.map((r) => ({ ...r }));
    } else {
      const singleMonthKey =
        selectedTrimestres.length === 1 && !['all', 'todos', 'q1', 'q2', 'q3', 'q4'].includes(selectedTrimestres[0].toLowerCase())
          ? selectedTrimestres[0].toLowerCase()
          : null;

      if (singleMonthKey) {
        if (ivaDbPeriods[singleMonthKey]?.movimientosRows?.length) {
          list = ivaDbPeriods[singleMonthKey].movimientosRows!.map((r) => ({ ...r }));
        }
      } else if (ivaDbPeriods['acumulado']?.movimientosRows?.length) {
        list = ivaDbPeriods['acumulado'].movimientosRows!.map((r) => ({ ...r }));
      }

      if (selectedContralores.length > 0 && !selectedContralores.includes('all')) {
        list = list.filter((r) => r.contralor && selectedContralores.includes(r.contralor));
      }
      if (selectedSociedadIds.length > 0) {
        list = list.filter((r) => selectedSociedadIds.includes(r.sociedad));
      }
      if (sociedadSearch.trim()) {
        const q = sociedadSearch.toLowerCase();
        list = list.filter(
          (r) =>
            r.sociedad.toLowerCase().includes(q) ||
            r.razonSocial.toLowerCase().includes(q) ||
            (r.contralor && r.contralor.toLowerCase().includes(q))
        );
      }
    }

    if (sortFieldC4) {
      list.sort((a, b) => {
        const valA = a[sortFieldC4];
        const valB = b[sortFieldC4];
        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortDirectionC4 === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortDirectionC4 === 'asc' ? valA - valB : valB - valA;
        }
        return 0;
      });
    }
    return list;
  }, [ivaDbUnified, ivaDbPeriods, selectedContralores, selectedSociedadIds, selectedTrimestres, sociedadSearch, sortFieldC4, sortDirectionC4]);

  const totalC4 = useMemo(() => {
    if (ivaDbUnified) {
      return ivaDbUnified.c4Total;
    }

    const isUnfiltered =
      (selectedContralores.length === 0 || selectedContralores.includes('all')) &&
      selectedSociedadIds.length === 0 &&
      !sociedadSearch.trim();

    const singleMonthKey =
      selectedTrimestres.length === 1 && !['all', 'todos', 'q1', 'q2', 'q3', 'q4'].includes(selectedTrimestres[0].toLowerCase())
        ? selectedTrimestres[0].toLowerCase()
        : null;

    if (isUnfiltered) {
      if (singleMonthKey && ivaDbPeriods[singleMonthKey]?.movimientosTotal) {
        return ivaDbPeriods[singleMonthKey].movimientosTotal!;
      }
      if (!singleMonthKey && ivaDbPeriods['acumulado']?.movimientosTotal) {
        return ivaDbPeriods['acumulado'].movimientosTotal!;
      }
    }

    return {
      id: 'mov-total',
      sociedad: 'TOTAL',
      razonSocial: '',
      periodo: selectedTrimestre !== 'all' ? selectedTrimestre : '',
      ivaImportaciones: displayedC4Rows.reduce((acc, r) => acc + r.ivaImportaciones, 0),
      ivaRedencionMonederos: displayedC4Rows.reduce((acc, r) => acc + r.ivaRedencionMonederos, 0),
      saldoAFavor: displayedC4Rows.reduce((acc, r) => acc + r.saldoAFavor, 0),
      movimientosConciliacion: displayedC4Rows.reduce((acc, r) => acc + r.movimientosConciliacion, 0),
      diferenciaReal: displayedC4Rows.reduce((acc, r) => acc + r.diferenciaReal, 0),
      kpi: displayedC4Rows.length > 0
        ? Number((displayedC4Rows.reduce((acc, r) => acc + r.kpi, 0) / displayedC4Rows.length).toFixed(1))
        : 0,
    };
  }, [ivaDbUnified, ivaDbPeriods, displayedC4Rows, selectedTrimestre, selectedTrimestres, selectedContralores, selectedSociedadIds, sociedadSearch]);

  const totalPagesC4 = Math.max(1, Math.ceil(displayedC4Rows.length / pageSize));
  const paginatedC4Rows = showAllRowsC4
    ? displayedC4Rows
    : displayedC4Rows.slice((currentPageC4 - 1) * pageSize, currentPageC4 * pageSize);

  // KPI Dinámico para el panel superior
  const displayKpi = useMemo(() => {
    if (selectedSociedadIds.length > 0) {
      return formatKpi(displayedC2Rows.length > 0 ? totalC2.kpi : totalC1.kpi);
    }
    if (selectedContralores.length > 0 && !selectedContralores.includes('all')) {
      return formatKpi(totalC1.kpi);
    }
    return formatKpi(totalC1.kpi);
  }, [selectedSociedadIds, selectedContralores, displayedC2Rows.length, totalC2.kpi, totalC1.kpi]);

  const periodoDisplayLabel = useMemo(() => {
    if (selectedTrimestres.includes('all') || selectedTrimestres.includes('todos') || selectedTrimestres.length === 0) {
      return 'Todos los periodos (acumulado)';
    }
    const monthLabels: Record<string, string> = {
      enero: 'Enero 2026',
      febrero: 'Febrero 2026',
      marzo: 'Marzo 2026',
      abril: 'Abril 2026',
      mayo: 'Mayo 2026',
      junio: 'Junio 2026',
      julio: 'Julio 2026',
      agosto: 'Agosto 2026',
      septiembre: 'Septiembre 2026',
      octubre: 'Octubre 2026',
      noviembre: 'Noviembre 2026',
      diciembre: 'Diciembre 2026',
    };
    if (selectedTrimestres.length === 1) {
      const lower = selectedTrimestres[0].toLowerCase();
      if (monthLabels[lower]) return monthLabels[lower];
      if (lower === 'q1' || selectedTrimestres[0] === 'Q1') return 'Primer Periodo (Q1)';
      if (lower === 'q2' || selectedTrimestres[0] === 'Q2') return 'Segundo Periodo (Q2)';
      if (lower === 'q3' || selectedTrimestres[0] === 'Q3') return 'Tercer Periodo (Q3)';
      if (lower === 'q4' || selectedTrimestres[0] === 'Q4') return 'Cuarto Periodo (Q4)';
      const match = mesesList.find((m) => m.id.toLowerCase() === lower);
      if (match) return `${match.label} 2026`;
      return selectedTrimestres[0];
    }
    if (selectedTrimestres.length > 1) {
      const monthShorts: Record<string, string> = {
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
      return selectedTrimestres
        .map((id) => monthShorts[id.toLowerCase()] || id)
        .join(', ');
    }
    return 'Todos los periodos (acumulado)';
  }, [selectedTrimestres, mesesList]);

  const periodoDisplaySubtext = useMemo(() => {
    if (selectedTrimestres.includes('all')) {
      return activeAcumuladoRangeLabel;
    }
    if (selectedTrimestres.length === 1) {
      const match = mesesList.find((m) => m.id === selectedTrimestres[0]);
      if (match) return match.subtitle;
      return 'Periodo activo';
    }
    return `${selectedTrimestres.length} meses seleccionados`;
  }, [selectedTrimestres, mesesList, activeAcumuladoRangeLabel]);

  const contralorDisplayLabel = useMemo(() => {
    if (selectedContralores.length === 0 || selectedContralores.includes('all')) {
      return 'Todos los Contralores';
    }
    if (selectedContralores.length === 1) {
      return selectedContralores[0];
    }
    return `${selectedContralores.length} Contralores`;
  }, [selectedContralores]);

  const contralorDisplaySubtext = useMemo(() => {
    if (selectedContralores.length === 0 || selectedContralores.includes('all')) {
      return `${contraloresList.length} Contralores a cargo`;
    }
    if (selectedContralores.length === 1) {
      return '1 Contralor seleccionado';
    }
    return selectedContralores.join(', ');
  }, [selectedContralores, contraloresList.length]);

  const anioDisplayLabel = useMemo(() => {
    if (!selectedAnio || selectedAnio === 'all' || selectedAnio === 'todos') {
      return 'Todos los Años';
    }
    return selectedAnio;
  }, [selectedAnio]);

  const antiguedadesList = useMemo(() => [
    { id: 'all', label: 'Todas las Antigüedades' },
    { id: 'corriente', label: 'Corriente (0 - 30 días)' },
    { id: '31-60', label: '31 - 60 días' },
    { id: '61-90', label: '61 - 90 días' },
    { id: '90+', label: 'Más de 90 días (+90 días)' },
  ], []);

  const antiguedadDisplayLabel = useMemo(() => {
    if (!selectedAntiguedad || selectedAntiguedad === 'all') {
      return 'Todas las Antigüedades';
    }
    const match = antiguedadesList.find((a) => a.id === selectedAntiguedad);
    return match ? match.label : selectedAntiguedad;
  }, [selectedAntiguedad, antiguedadesList]);

  const sociedadDisplayLabel = useMemo(() => {
    if (selectedSociedadIds.length === 0 || selectedSociedadIds.includes('all')) {
      return 'Todas las Sociedades';
    }
    if (selectedSociedadIds.length === 1) {
      return `Sociedad ${selectedSociedadIds[0]}`;
    }
    return `${selectedSociedadIds.length} Sociedades`;
  }, [selectedSociedadIds]);

  // Funciones de ordenamiento
  const handleSortC1 = (field: keyof IvaResumenContralorRow) => {
    if (sortFieldC1 === field) {
      if (sortDirectionC1 === 'asc') setSortDirectionC1('desc');
      else { setSortFieldC1(null); setSortDirectionC1('asc'); }
    } else {
      setSortFieldC1(field);
      setSortDirectionC1('asc');
    }
  };

  const handleSortC2 = (field: keyof IvaDetalleSociedadRow) => {
    if (sortFieldC2 === field) {
      if (sortDirectionC2 === 'asc') setSortDirectionC2('desc');
      else { setSortFieldC2(null); setSortDirectionC2('asc'); }
    } else {
      setSortFieldC2(field);
      setSortDirectionC2('asc');
    }
  };

  const handleSortC3 = (field: keyof IvaMovimientosContralorRow) => {
    if (sortFieldC3 === field) {
      if (sortDirectionC3 === 'asc') setSortDirectionC3('desc');
      else { setSortFieldC3(null); setSortDirectionC3('asc'); }
    } else {
      setSortFieldC3(field);
      setSortDirectionC3('asc');
    }
  };

  const handleSortC4 = (field: keyof IvaMovimientosSociedadRow) => {
    if (sortFieldC4 === field) {
      if (sortDirectionC4 === 'asc') setSortDirectionC4('desc');
      else { setSortFieldC4(null); setSortDirectionC4('asc'); }
    } else {
      setSortFieldC4(field);
      setSortDirectionC4('asc');
    }
  };

  const resetAllFilters = () => {
    setSelectedContralores([]);
    setSelectedSociedadIds([]);
    setSelectedTrimestres(['all']);
    setSelectedAnio('2026');
    setContralorSearch('');
    setSociedadSearch('');
    setTopSociedadSearch('');
    setTopContralorSearch('');
    setSortFieldC1(null);
    setSortFieldC2(null);
    setSortFieldC3(null);
    setSortFieldC4(null);
    setCurrentPageC2(1);
    setCurrentPageC4(1);
  };

  const hasActiveFilters =
    (selectedContralores.length > 0 && !selectedContralores.includes('all')) ||
    selectedSociedadIds.length > 0 ||
    (!selectedTrimestres.includes('all') && selectedTrimestres.length > 0) ||
    selectedAnio !== '2026' ||
    contralorSearch.trim() !== '' ||
    sociedadSearch.trim() !== '';

  const handleExportIva = (exportMode: 'complete' | 'c1' | 'c2' | 'c3' = 'complete') => {
    exportIvaPdf({
      mode: exportMode,
      c1Rows: displayedC1Rows,
      c1Total: totalC1,
      c2Rows: displayedC2Rows,
      c2Total: totalC2,
      c3Rows: displayedC4Rows,
      c3Total: totalC4,
      unit,
      periodLabel: c1PeriodLabel,
      anioLabel: selectedAnio,
      contralorFilterLabel:
        selectedContralores.length > 0 && !selectedContralores.includes('all')
          ? selectedContralores.join(', ')
          : undefined,
      sociedadFilterLabel:
        selectedSociedadIds.length > 0 ? selectedSociedadIds.join(', ') : undefined,
    });
  };

  return (
    <div
      id="rubro-iva"
      className={`bg-white rounded-2xl border-2 border-[#8A185B]/30 shadow-md overflow-hidden scroll-mt-24 transition-all ${className}`}
    >
      {/* ===================================================================== */}
      {/* HEADER PRINCIPAL RUBRO 4 (IVA)                                        */}
      {/* ===================================================================== */}
      <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b-2 border-[#E86C1D] shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-[#661144] text-white flex items-center justify-center font-black text-xl shadow-md border-2 border-white/40 shrink-0">
            {rubroNumero}
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-black text-white uppercase tracking-wide drop-shadow-xs">
              KPI IVA (IMPUESTO AL VALOR AGREGADO)
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-end md:self-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black bg-amber-500 text-white border border-amber-400 shadow-2xs">
            <AlertTriangle className="w-3.5 h-3.5 text-white" />
            EN SEGUIMIENTO (KPI {displayKpi})
          </span>

          {(activeIvaDbOverride || hasIvaData) && (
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
                void performIvaSheetsSync();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-[#E86C1D] hover:bg-[#d45f17] text-white border border-amber-300/60 transition-all shadow-2xs cursor-pointer active:scale-95 disabled:opacity-60"
            title="Sincronizar información de IVA directamente desde Google Sheets"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-amber-100 ${isSyncingSheets ? 'animate-spin' : ''}`} />
            <span>{isSyncingSheets ? 'Sincronizando...' : 'Sincronizar Google Sheets'}</span>
          </button>

          {/* Menú de Opciones PDF: Reporte Completo (1, 2 y 3) o por Tablero individual */}
          <div className="relative inline-flex items-center" ref={refPdfMenu}>
            <PdfExportButton
              title="KPI IVA (Impuesto al Valor Agregado)"
              kpiSubtitle={`Seguimiento Contraloría • KPI ${displayKpi}`}
              periodo={c1PeriodLabel}
              filename="Liverpool_KPI_IVA_Reporte_Completo_1_2_3"
              label="PDF IVA (1, 2 y 3)"
              onExport={() => handleExportIva('complete')}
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
                      handleExportIva('complete');
                    }}
                    className="w-full text-left p-2 rounded-xl border border-pink-200 bg-pink-50/80 hover:bg-[#8A185B] hover:text-white transition-all cursor-pointer group flex items-start gap-2"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#8A185B] group-hover:text-white shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-black text-slate-900 group-hover:text-white">
                        Reporte Completo (1, 2 y 3)
                      </div>
                      <div className="text-[10px] text-slate-500 group-hover:text-pink-100">
                        1. Contralor + 2. Sociedad + 3. Movimientos
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPdfMenuOpen(false);
                      handleExportIva('c1');
                    }}
                    className="w-full text-left p-2 rounded-xl border border-slate-200 hover:bg-pink-50 hover:border-pink-300 transition-all cursor-pointer flex items-center gap-2"
                  >
                    <Users className="w-4 h-4 text-[#8A185B] shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-slate-800">1. Detalle por Contralor</div>
                      <div className="text-[10px] text-slate-500">Resumen y KPI por contralor</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPdfMenuOpen(false);
                      handleExportIva('c2');
                    }}
                    className="w-full text-left p-2 rounded-xl border border-slate-200 hover:bg-pink-50 hover:border-pink-300 transition-all cursor-pointer flex items-center gap-2"
                  >
                    <Building2 className="w-4 h-4 text-[#8A185B] shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-slate-800">2. Detalle por sociedad</div>
                      <div className="text-[10px] text-slate-500">Desglose de todas las sociedades</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPdfMenuOpen(false);
                      handleExportIva('c3');
                    }}
                    className="w-full text-left p-2 rounded-xl border border-slate-200 hover:bg-pink-50 hover:border-pink-300 transition-all cursor-pointer flex items-center gap-2"
                  >
                    <FileText className="w-4 h-4 text-[#8A185B] shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-slate-800">3. Movimientos en conciliación</div>
                      <div className="text-[10px] text-slate-500">Importaciones, monederos y saldos</div>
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
      {/* ESTADO DE SINCRONIZACIÓN GOOGLE SHEETS (SIN DATOS MUESTRA)            */}
      {/* ===================================================================== */}
      {!hasIvaData && (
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
                  ? 'Cargando información de 4. IVA desde Google Sheets...'
                  : needsGoogleAuth
                  ? 'Conecta tu cuenta corporativa de Google para cargar 4. IVA'
                  : 'Pendiente de sincronización desde Google Sheets'}
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                {sheetsSyncError ||
                  'Los datos de 4. IVA se obtienen en vivo desde Google Sheets.'}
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
              onClick={() => void performIvaSheetsSync()}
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

            {!selectedTrimestres.includes('all') && selectedTrimestres.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-pink-300 text-[#96004D] font-bold shadow-2xs">
                Periodo ({selectedTrimestres.length}): {selectedTrimestres.join(', ')}
                <button
                  type="button"
                  onClick={handleResetTrimestres}
                  className="hover:text-red-600 cursor-pointer ml-0.5"
                  title="Restablecer periodo"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {selectedContralores.length > 0 && !selectedContralores.includes('all') && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-pink-300 text-[#96004D] font-bold shadow-2xs">
                Contralor ({selectedContralores.length}): {selectedContralores.join(', ')}
                <button
                  type="button"
                  onClick={handleSelectAllContralores}
                  className="hover:text-red-600 cursor-pointer ml-0.5"
                  title="Restablecer contralor"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {selectedSociedadIds.length > 0 && (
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

            {selectedAnio !== '2026' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-pink-300 text-[#96004D] font-bold shadow-2xs">
                Año: {selectedAnio}
                <button
                  type="button"
                  onClick={() => setSelectedAnio('2026')}
                  className="hover:text-red-600 cursor-pointer ml-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {(contralorSearch.trim() || sociedadSearch.trim()) && (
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
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D4006E] hover:text-[#96004D] hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Limpiar todos los filtros
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SELECTOR DE VISTA DE LOS TABLEROS                                     */}
      {/* ===================================================================== */}
      <div className="p-4 sm:p-5 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-pink-50 p-1.5 rounded-xl border border-pink-200">
          <button
            type="button"
            onClick={() => setViewMode('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'all'
                ? 'bg-[#8A185B] text-white shadow-xs'
                : 'text-[#8A185B] hover:bg-pink-100/70'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Todos los Tableros</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('c1')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'c1'
                ? 'bg-[#8A185B] text-white shadow-xs'
                : 'text-[#8A185B] hover:bg-pink-100/70'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>1. Detalle por Contralor</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('c2')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'c2'
                ? 'bg-[#8A185B] text-white shadow-xs'
                : 'text-[#8A185B] hover:bg-pink-100/70'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>2. Detalle por sociedad</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('c3')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'c3'
                ? 'bg-[#8A185B] text-white shadow-xs'
                : 'text-[#8A185B] hover:bg-pink-100/70'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>3. Movimientos en conciliación</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* CUERPO DE LOS TABLEROS                                                */}
      {/* ===================================================================== */}
      <div className="p-4 sm:p-6 space-y-8 bg-slate-50/40">

        {/* =================================================================== */}
        {/* TABLERO: 1. DETALLE POR CONTRALOR                                   */}
        {/* =================================================================== */}
        {(viewMode === 'all' || viewMode === 'c1') && (
        <div className="bg-white rounded-2xl border-2 border-pink-200 shadow-sm p-4 sm:p-5 space-y-3">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 pb-1 border-b border-pink-100">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm sm:text-base font-black text-[#96004D] uppercase tracking-wide flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D4006E]" />
                  <span>1. Detalle por Contralor</span>
                </h4>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-black uppercase bg-pink-100 text-[#96004D] border border-pink-200">
                  <Calendar className="w-3.5 h-3.5 text-[#D4006E]" />
                  {c1PeriodLabel}
                </span>
                {selectedContralores.length > 0 && !selectedContralores.includes('all') && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-pink-100 text-[#96004D] border border-pink-200">
                    <Users className="w-3 h-3" />
                    {selectedContralores.length === 1 ? `Contralor: ${selectedContralores[0]}` : `${selectedContralores.length} Contralores`}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <PdfExportButton
                title="1. Detalle por Contralor"
                label="PDF 1. Contralor"
                variant="subtle"
                size="sm"
                onExport={() => handleExportIva('c1')}
              />
              <CurrencyUnitToggle size="sm" />

              {/* Contador de justificaciones */}
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-pink-50 border border-pink-200 text-[#800040] text-xs font-bold shadow-2xs">
                <FileText className="w-3.5 h-3.5 text-[#96004D]" />
                <span>Justificaciones:</span>
                <span className="px-1.5 py-0.5 rounded-md bg-white border border-pink-200 text-[#96004D] font-mono font-black text-[11px]">
                  {justifiedContraloresCount} / {displayedC1Rows.length}
                </span>
              </div>

              {/* Botón verde descarga bitácora Excel */}
              <button
                type="button"
                onClick={handleDownloadBitacoraExcel}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs hover:shadow-xs transition-all cursor-pointer active:scale-95"
                title="Descargar bitácora de IVA en Excel con correos y trazabilidad"
                aria-label="Descargar bitácora en Excel"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Bitácora Excel</span>
              </button>

              {selectedContralores.length > 0 && !selectedContralores.includes('all') && (
                <button
                  type="button"
                  onClick={handleSelectAllContralores}
                  className="text-xs font-bold text-[#D4006E] hover:text-[#96004D] underline cursor-pointer"
                >
                  ← Mostrar todos los contralores ({contraloresList.length})
                </button>
              )}

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={contralorSearch}
                  onChange={(e) => setContralorSearch(e.target.value)}
                  placeholder="Buscar contralor..."
                  className="pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-pink-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#D4006E] w-48 sm:w-56"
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

              {/* Botón Ver detalle y configurador de liga Drive */}
              <div className="flex items-center gap-1.5">
                <a
                  href={driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black bg-gradient-to-r from-[#D4006E] to-[#B0005B] hover:from-[#B0005B] hover:to-[#96004D] text-white shadow-2xs hover:shadow-md transition-all cursor-pointer group active:scale-98"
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
                  className="p-1.5 rounded-xl border border-pink-300 bg-white hover:bg-pink-50 text-[#D4006E] hover:text-[#96004D] shadow-2xs transition-all cursor-pointer group shrink-0"
                  title="Configurar o cambiar la liga de Google Drive"
                >
                  <Link2 className="w-3.5 h-3.5 group-hover:rotate-45 transition-transform" />
                </button>
              </div>
            </div>
          </div>

          {/* BOTONES OFICIALES CON FORMATO IDÉNTICO A LA IMAGEN (AÑO, PERIODO, SOCIEDAD, CONTRALOR) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 items-stretch py-1.5">
            {/* 1. BOTÓN AÑO */}
            <div className="relative" ref={refTopAnio}>
              <div className="h-full bg-[#8A185B] text-white p-3 rounded-2xl border-t-4 border-[#E86C1D] shadow-md flex flex-col justify-between">
                <div className="text-center font-black uppercase tracking-wider text-white text-xs sm:text-sm py-0.5 font-['Times_New_Roman',Times,serif] drop-shadow-xs select-none">
                  AÑO
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsTopAnioOpen(!isTopAnioOpen);
                    setIsTopTrimestreOpen(false);
                    setIsTopSociedadOpen(false);
                    setIsTopAntiguedadOpen(false);
                    setIsTopContralorOpen(false);
                  }}
                  className="mt-1.5 w-full bg-white border-2 border-slate-900 rounded-xl px-2.5 sm:px-3 py-1.5 flex items-center justify-between shadow-xs hover:border-[#D4006E] transition-all cursor-pointer group"
                >
                  <span className="text-xs sm:text-sm font-bold text-slate-900 truncate pr-1">
                    {anioDisplayLabel}
                  </span>
                  {isTopAnioOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-800 shrink-0 stroke-[2.5]" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-800 shrink-0 stroke-[2.5]" />
                  )}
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
            <div className="relative" ref={refTopTrimestre}>
              <div className="h-full bg-[#8A185B] text-white p-3 rounded-2xl border-t-4 border-[#E86C1D] shadow-md flex flex-col justify-between">
                <div className="text-center font-black uppercase tracking-wider text-white text-xs sm:text-sm py-0.5 font-['Times_New_Roman',Times,serif] drop-shadow-xs select-none">
                  PERIODO
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsTopTrimestreOpen(!isTopTrimestreOpen);
                    setIsTopAnioOpen(false);
                    setIsTopSociedadOpen(false);
                    setIsTopAntiguedadOpen(false);
                    setIsTopContralorOpen(false);
                  }}
                  className="mt-1.5 w-full bg-white border-2 border-slate-900 rounded-xl px-2.5 sm:px-3 py-1.5 flex items-center justify-between shadow-xs hover:border-[#D4006E] transition-all cursor-pointer group"
                >
                  <span className="text-xs sm:text-sm font-bold text-slate-900 truncate pr-1">
                    {periodoDisplayLabel}
                  </span>
                  {isTopTrimestreOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-800 shrink-0 stroke-[2.5]" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-800 shrink-0 stroke-[2.5]" />
                  )}
                </button>
              </div>

              {isTopTrimestreOpen && (
                <div className="absolute left-0 mt-2 w-80 sm:w-96 bg-white border border-pink-200 rounded-3xl shadow-2xl z-50 p-3 sm:p-4 space-y-2.5 text-xs animate-in fade-in zoom-in-95 duration-150">
                  {/* ENCABEZADO: FILTRAR POR PERIODO */}
                  <div className="bg-[#8A185B] text-white font-black text-xs sm:text-sm uppercase tracking-wider py-2.5 px-4 rounded-2xl flex items-center justify-between shadow-xs">
                    <span>FILTRAR POR PERIODO / MES</span>
                    <button
                      type="button"
                      onClick={() => setIsTopTrimestreOpen(false)}
                      className="text-white hover:text-pink-200 transition-colors cursor-pointer p-0.5 rounded-full"
                      title="Cerrar"
                    >
                      <X className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>

                  {/* 1. OPCIÓN ACUMULADA: TODOS LOS PERIODOS */}
                  {(() => {
                    const isTodosSelected =
                      selectedTrimestres.includes('all') ||
                      selectedTrimestres.includes('todos') ||
                      selectedTrimestres.length === 0;

                    return (
                      <button
                        type="button"
                        onClick={() => {
                          handleTogglePeriodo('all');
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
                              {activeAcumuladoRangeLabel}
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
                        !selectedTrimestres.includes('all') &&
                        !selectedTrimestres.includes('todos') &&
                        selectedTrimestres.some((t) => t.toLowerCase() === m.id.toLowerCase());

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
                                  {m.label}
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
                          onClick={() => handleTogglePeriodo(m.id)}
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
                      onClick={() => handleTogglePeriodo('all')}
                      className="text-xs text-slate-600 hover:text-[#8A185B] underline font-semibold cursor-pointer"
                    >
                      Restablecer a Acumulado
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsTopTrimestreOpen(false)}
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
              <div className="h-full bg-[#8A185B] text-white p-3 rounded-2xl border-t-4 border-[#E86C1D] shadow-md flex flex-col justify-between">
                <div className="text-center font-black uppercase tracking-wider text-white text-xs sm:text-sm py-0.5 font-['Times_New_Roman',Times,serif] drop-shadow-xs select-none">
                  SOCIEDAD
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsTopSociedadOpen(!isTopSociedadOpen);
                    setIsTopAnioOpen(false);
                    setIsTopTrimestreOpen(false);
                    setIsTopAntiguedadOpen(false);
                    setIsTopContralorOpen(false);
                  }}
                  className="mt-1.5 w-full bg-white border-2 border-slate-900 rounded-xl px-2.5 sm:px-3 py-1.5 flex items-center justify-between shadow-xs hover:border-[#D4006E] transition-all cursor-pointer group"
                >
                  <span className="text-xs sm:text-sm font-bold text-slate-900 truncate pr-1">
                    {sociedadDisplayLabel}
                  </span>
                  {isTopSociedadOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-800 shrink-0 stroke-[2.5]" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-800 shrink-0 stroke-[2.5]" />
                  )}
                </button>
              </div>

              {isTopSociedadOpen && (
                <div className="absolute left-0 mt-2 w-80 max-h-80 overflow-y-auto bg-white border-2 border-pink-200 rounded-2xl shadow-2xl z-50 p-2.5 space-y-1.5 text-xs animate-in fade-in zoom-in-95 duration-150">
                  <div className="bg-[#8A185B] text-white font-black text-xs uppercase tracking-wider py-1.5 px-3 rounded-xl text-center shadow-xs">
                    FILTRAR POR SOCIEDAD
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={topSociedadSearch}
                      onChange={(e) => setTopSociedadSearch(e.target.value)}
                      placeholder="Buscar por ID o razón social..."
                      className="w-full pl-8 pr-7 py-1.5 text-xs border border-pink-200 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-[#D4006E]"
                      autoFocus
                    />
                    {topSociedadSearch && (
                      <button
                        type="button"
                        onClick={() => setTopSociedadSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleSelectAllSociedades}
                    className={`w-full flex items-center justify-between px-3 py-2 text-left font-semibold cursor-pointer rounded-xl border ${
                      selectedSociedadIds.length === 0
                        ? 'bg-pink-100/70 border-pink-300 text-[#8A185B] font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-pink-50'
                    }`}
                  >
                    <span>Todas las Sociedades ({sociedadesList.length})</span>
                    {selectedSociedadIds.length === 0 && <Check className="w-3.5 h-3.5 text-[#8A185B]" />}
                  </button>

                  <div className="space-y-1 max-h-52 overflow-y-auto pt-1">
                    {sociedadesListWithNames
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
                            className={`w-full flex items-center justify-between px-3 py-1.5 text-left cursor-pointer rounded-lg border transition-colors ${
                              isSel ? 'bg-pink-100/80 border-pink-200 text-[#96004D]' : 'bg-white border-slate-100 text-slate-700 hover:bg-pink-50'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0 pr-2">
                              <input
                                type="checkbox"
                                checked={isSel}
                                readOnly
                                className="accent-[#D4006E] w-3.5 h-3.5 rounded pointer-events-none shrink-0"
                              />
                              <div className="min-w-0">
                                <span className="font-bold">Soc. {s.id}</span>
                                <span className="text-[11px] block truncate opacity-85">{s.name}</span>
                              </div>
                            </div>
                            {isSel && <Check className="w-3.5 h-3.5 text-[#D4006E] shrink-0" />}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>



            {/* 5. BOTÓN CONTRALOR */}
            <div className="relative" ref={refTopContralor}>
              <div className="h-full bg-[#8A185B] text-white p-3 rounded-2xl border-t-4 border-[#E86C1D] shadow-md flex flex-col justify-between">
                <div className="text-center font-black uppercase tracking-wider text-white text-xs sm:text-sm py-0.5 font-['Times_New_Roman',Times,serif] drop-shadow-xs select-none">
                  CONTRALOR
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsTopContralorOpen(!isTopContralorOpen);
                    setIsTopAnioOpen(false);
                    setIsTopTrimestreOpen(false);
                    setIsTopSociedadOpen(false);
                    setIsTopAntiguedadOpen(false);
                  }}
                  className="mt-1.5 w-full bg-white border-2 border-slate-900 rounded-xl px-2.5 sm:px-3 py-1.5 flex items-center justify-between shadow-xs hover:border-[#D4006E] transition-all cursor-pointer group"
                >
                  <span className="text-xs sm:text-sm font-bold text-slate-900 truncate pr-1">
                    {contralorDisplayLabel}
                  </span>
                  {isTopContralorOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-800 shrink-0 stroke-[2.5]" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-800 shrink-0 stroke-[2.5]" />
                  )}
                </button>
              </div>

              {isTopContralorOpen && (
                <div className="absolute right-0 mt-2 w-72 max-h-80 overflow-y-auto bg-white border-2 border-pink-200 rounded-2xl shadow-2xl z-50 p-2.5 space-y-1.5 text-xs animate-in fade-in zoom-in-95 duration-150">
                  <div className="bg-[#8A185B] text-white font-black text-xs uppercase tracking-wider py-1.5 px-3 rounded-xl text-center shadow-xs">
                    FILTRAR POR CONTRALOR
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={topContralorSearch}
                      onChange={(e) => setTopContralorSearch(e.target.value)}
                      placeholder="Buscar contralor..."
                      className="w-full pl-8 pr-7 py-1.5 text-xs border border-pink-200 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-[#D4006E]"
                      autoFocus
                    />
                    {topContralorSearch && (
                      <button
                        type="button"
                        onClick={() => setTopContralorSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleSelectAllContralores}
                    className={`w-full flex items-center justify-between px-3 py-2 text-left font-semibold cursor-pointer rounded-xl border ${
                      selectedContralores.length === 0 || selectedContralores.includes('all')
                        ? 'bg-pink-100/70 border-pink-300 text-[#8A185B] font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-pink-50'
                    }`}
                  >
                    <span>Todos los Contralores ({contraloresList.length})</span>
                    {(selectedContralores.length === 0 || selectedContralores.includes('all')) && (
                      <Check className="w-3.5 h-3.5 text-[#8A185B]" />
                    )}
                  </button>

                  <div className="space-y-1 max-h-52 overflow-y-auto pt-1">
                    {filteredTopContralores.map((c) => {
                      const isSel = selectedContralores.includes(c.name);
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleContralor(c.name);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-1.5 text-left cursor-pointer rounded-lg border transition-colors ${
                            isSel ? 'bg-pink-100/80 border-pink-200 text-[#96004D]' : 'bg-white border-slate-100 text-slate-700 hover:bg-pink-50'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0 pr-2">
                            <input
                              type="checkbox"
                              checked={isSel}
                              readOnly
                              className="accent-[#D4006E] w-3.5 h-3.5 rounded pointer-events-none shrink-0"
                            />
                            <div className="min-w-0">
                              <span className="block truncate font-bold">{c.name}</span>
                              <span className="text-[10px] block opacity-80 font-normal">
                                {c.sociedades} soc. • KPI {c.kpi}
                              </span>
                            </div>
                          </div>
                          {isSel && <Check className="w-3.5 h-3.5 text-[#D4006E] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Tabla de Detalle por Contralor con el formato exacto de la matriz corporativa */}
          <div className="overflow-x-auto overflow-y-auto max-h-[540px] rounded-2xl border-2 border-[#8A185B]/40 shadow-md relative scroll-smooth bg-white isolate">
            <table className="w-full text-left text-xs sm:text-sm border-separate border-spacing-0 font-sans">
              <thead className="sticky top-0 z-30 shadow-md">
                <tr className="bg-[#8A185B] text-white font-black uppercase tracking-wider text-[11px] sm:text-xs select-none">
                  {/* Contralor con dropdown idéntico a la imagen - Inmovilizado a la izquierda */}
                  <th className="py-3 px-3.5 border-r border-white/20 border-b-2 border-[#E86C1D] min-w-[220px] sticky left-0 top-0 z-40 bg-[#8A185B] shadow-[3px_0_6px_-2px_rgba(0,0,0,0.25)]">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleSortC1('contralor')}
                        className="font-black text-white hover:text-pink-200 transition-colors cursor-pointer flex items-center gap-1.5 uppercase tracking-wider"
                        title="Ordenar por Contralor"
                      >
                        <span>CONTRALOR</span>
                        {sortFieldC1 === 'contralor' ? (
                          sortDirectionC1 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-70" />
                        )}
                      </button>

                      {/* Dropdown del encabezado con ícono tipo selector de hoja de cálculo */}
                      <div className="relative inline-block" ref={refContralorC1}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsContralorDropdownOpenC1(!isContralorDropdownOpenC1);
                          }}
                          className={`p-1 rounded-md border transition-all cursor-pointer shadow-2xs ${
                            selectedContralores.length > 0 && !selectedContralores.includes('all')
                              ? 'bg-white text-[#8A185B] border-white font-bold'
                              : 'bg-white/20 hover:bg-white/30 text-white border-white/30'
                          }`}
                          title="Filtrar Contralores"
                        >
                          <ChevronDown className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>

                        {isContralorDropdownOpenC1 && (
                          <div className="absolute left-0 mt-1.5 w-64 max-h-72 overflow-y-auto bg-white border-2 border-pink-300 rounded-xl shadow-xl z-50 py-1.5 text-xs animate-in fade-in zoom-in-95 duration-150 font-normal">
                            <div className="px-3 py-1 text-[10px] font-black uppercase text-pink-700 border-b border-pink-50 flex items-center justify-between">
                              <span>Filtrar Contralor</span>
                              {selectedContralores.length > 0 && (
                                <button
                                  type="button"
                                  onClick={handleSelectAllContralores}
                                  className="text-[#8A185B] hover:underline font-bold cursor-pointer"
                                >
                                  Limpiar
                                </button>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={handleSelectAllContralores}
                              className={`w-full flex items-center justify-between px-3 py-1.5 text-left font-semibold cursor-pointer ${
                                selectedContralores.length === 0 || selectedContralores.includes('all')
                                  ? 'bg-[#8A185B] text-white font-bold'
                                  : 'text-slate-700 hover:bg-pink-50'
                              }`}
                            >
                              <span>Todos ({contraloresList.length})</span>
                              {(selectedContralores.length === 0 || selectedContralores.includes('all')) && (
                                <Check className="w-3.5 h-3.5 text-white" />
                              )}
                            </button>
                            {contraloresList.map((c) => {
                              const isSel = selectedContralores.includes(c);
                              return (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleContralor(c);
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-1.5 text-left font-semibold cursor-pointer transition-colors ${
                                    isSel ? 'bg-pink-100/80 text-[#8A185B]' : 'text-slate-700 hover:bg-pink-50'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={isSel}
                                      readOnly
                                      className="accent-[#8A185B] w-3.5 h-3.5 rounded pointer-events-none"
                                    />
                                    <span>{c}</span>
                                  </div>
                                  {isSel && <Check className="w-3.5 h-3.5 text-[#8A185B] shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </th>

                  {/* No Sociedades a cargo */}
                  <th
                    onClick={() => handleSortC1('noSociedades')}
                    className="py-3 px-3 text-center font-black border-r border-white/20 border-b-2 border-[#E86C1D] bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[150px] sticky top-0 z-30"
                  >
                    <div className="inline-flex items-center justify-center gap-1.5 w-full uppercase tracking-wider">
                      <span>No Sociedades a cargo</span>
                      {sortFieldC1 === 'noSociedades' ? (
                        sortDirectionC1 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* Cuenta 22000011 */}
                  <th
                    onClick={() => handleSortC1('cuenta22000011')}
                    className="py-3 px-3 text-right font-black border-r border-white/20 border-b-2 border-[#E86C1D] bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[150px] sticky top-0 z-30"
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 w-full uppercase tracking-wider">
                      <span>Cuenta 22000011</span>
                      {sortFieldC1 === 'cuenta22000011' ? (
                        sortDirectionC1 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* Declaración mensual */}
                  <th
                    onClick={() => handleSortC1('declaracionMensual')}
                    className="py-3 px-3 text-right font-black border-r border-white/20 border-b-2 border-[#E86C1D] bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[160px] sticky top-0 z-30"
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 w-full uppercase tracking-wider">
                      <span>Declaración mensual</span>
                      {sortFieldC1 === 'declaracionMensual' ? (
                        sortDirectionC1 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* Movimientos en Conciliación */}
                  <th
                    onClick={() => handleSortC1('movimientosConciliacion')}
                    className="py-3 px-3 text-right font-black border-r border-white/20 border-b-2 border-[#E86C1D] bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[170px] sticky top-0 z-30"
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 w-full uppercase tracking-wider">
                      <span>Total Movimientos en Conciliación</span>
                      {sortFieldC1 === 'movimientosConciliacion' ? (
                        sortDirectionC1 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* Diferencia por Conciliar */}
                  <th
                    onClick={() => handleSortC1('diferenciaReal')}
                    className="py-3 px-3 text-right font-black border-r border-white/20 border-b-2 border-[#E86C1D] bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[150px] sticky top-0 z-30"
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 w-full uppercase tracking-wider">
                      <span>Diferencia por Conciliar</span>
                      {sortFieldC1 === 'diferenciaReal' ? (
                        sortDirectionC1 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* KPI */}
                  <th
                    onClick={() => handleSortC1('kpi')}
                    className="py-3 px-3 text-center font-black border-b-2 border-[#E86C1D] bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors min-w-[100px] sticky top-0 z-30"
                  >
                    <div className="inline-flex items-center justify-center gap-1.5 w-full uppercase tracking-wider">
                      <span>PROMEDIO KPI</span>
                      {sortFieldC1 === 'kpi' ? (
                        sortDirectionC1 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>
                </tr>
              </thead>

              <tbody className="bg-white text-slate-800">
                {displayedC1Rows.map((row) => {
                  const isSelected = selectedContralores.includes(row.contralor);
                  return (
                    <tr
                      key={row.contralor}
                      onClick={() => handleToggleContralor(row.contralor)}
                      className={`cursor-pointer transition-colors group ${
                        isSelected ? 'bg-pink-100 font-medium' : 'odd:bg-white even:bg-[#FAFAFC] hover:bg-[#FFF5F8]'
                      }`}
                      title={`${row.contralor} (${row.noSociedades} sociedades) - Clic para ${isSelected ? 'quitar filtro' : 'filtrar tableros de abajo'}`}
                    >
                      {/* Contralor - Inmovilizado a la izquierda con chevron > como en la imagen */}
                      <td className={`py-3 px-3.5 font-bold text-slate-900 border-r border-slate-200/80 border-b border-slate-100 whitespace-nowrap sticky left-0 z-20 min-w-[220px] ${
                        isSelected ? 'bg-pink-100' : 'bg-white group-even:bg-[#FAFAFC] group-hover:bg-[#FFF5F8]'
                      } shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)]`}>
                        <div className="flex items-center gap-2">
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#8A185B] transition-colors shrink-0" />
                          <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-[#8A185B]' : 'bg-pink-400'}`} />
                          <span className={isSelected ? 'text-[#8A185B] font-black' : ''}>{row.contralor}</span>
                        </div>
                      </td>

                      {/* No Sociedades a cargo */}
                      <td className="py-3 px-3 text-center font-bold text-slate-800 border-r border-slate-200/80 border-b border-slate-100">
                        {row.noSociedades}
                      </td>

                      {/* Cuenta 22000011 */}
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-semibold border-r border-slate-200/80 border-b border-slate-100 ${
                          row.cuenta22000011 < 0 ? 'text-red-600 font-bold' : 'text-slate-800'
                        }`}
                      >
                        {formatCurrency(row.cuenta22000011)}
                      </td>

                      {/* Declaración mensual */}
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-semibold border-r border-slate-200/80 border-b border-slate-100 ${
                          row.declaracionMensual < 0 ? 'text-red-600 font-bold' : 'text-slate-800'
                        }`}
                      >
                        {formatCurrency(row.declaracionMensual)}
                      </td>

                      {/* Movimientos en Conciliación */}
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-semibold border-r border-slate-200/80 border-b border-slate-100 ${
                          row.movimientosConciliacion < 0 ? 'text-red-600 font-bold' : 'text-slate-800'
                        }`}
                      >
                        {formatCurrency(row.movimientosConciliacion)}
                      </td>

                      {/* Diferencia Real */}
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-semibold border-r border-slate-200/80 border-b border-slate-100 ${
                          row.diferenciaReal < 0 ? 'text-red-600 font-bold' : 'text-slate-800'
                        }`}
                      >
                        {formatCurrency(row.diferenciaReal)}
                      </td>

                      {/* KPI con fondo suave según la imagen (Verde >= 3.0, Ámbar 2.0-2.9, Rojo < 2.0) */}
                      <td className={`py-3 px-3 text-center font-mono tabular-nums font-bold border-b border-slate-100 ${
                        row.kpi >= 3.0
                          ? 'bg-emerald-50/70 text-emerald-700'
                          : row.kpi >= 2.0
                          ? 'bg-amber-50/80 text-amber-700'
                          : 'bg-rose-50/80 text-rose-700'
                      }`}>
                        {row.kpi.toFixed(1)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              {/* Pie de tabla: TOTAL CONSOLIDADO idéntico a la imagen corporativa */}
              <tfoot className="sticky bottom-0 z-30 shadow-2xl">
                <tr className="bg-[#8A185B] border-t-2 border-[#E86C1D] font-black text-white text-xs sm:text-sm select-none">
                  <td className="py-3 px-3.5 font-black uppercase text-white border-r border-white/20 border-t-2 border-[#E86C1D] sticky left-0 bottom-0 z-40 bg-[#8A185B] min-w-[220px] shadow-[3px_0_6px_-2px_rgba(0,0,0,0.25)]">
                    TOTAL CONSOLIDADO
                  </td>
                  <td className="py-2.5 px-3 text-center border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B]">
                    <div className="inline-flex flex-col items-center justify-center px-4 py-0.5 rounded-full border border-pink-300/40 bg-[#7D1A56]/70 text-white shadow-inner">
                      <span className="text-xs font-black leading-none">{totalC1.noSociedades}</span>
                      <span className="text-[9px] font-semibold opacity-90 leading-tight">Sociedades</span>
                    </div>
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-black border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] ${
                      totalC1.cuenta22000011 < 0 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(totalC1.cuenta22000011)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-black border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] ${
                      totalC1.declaracionMensual < 0 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(totalC1.declaracionMensual)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-black border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] ${
                      totalC1.movimientosConciliacion < 0 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(totalC1.movimientosConciliacion)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-black border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] ${
                      totalC1.diferenciaReal < 0 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(totalC1.diferenciaReal)}
                  </td>
                  <td className="py-3 px-3 text-center font-mono tabular-nums font-black text-white border-t-2 border-[#E86C1D] bg-[#8A185B]">
                    {totalC1.kpi.toFixed(1)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
        )}

        {/* =================================================================== */}
        {/* TABLERO: 2. DETALLE POR SOCIEDAD / RAZÓN SOCIAL                     */}
        {/* =================================================================== */}
        {(viewMode === 'all' || viewMode === 'c2') && (
        <div className="bg-white rounded-2xl border-2 border-[#8A185B]/25 shadow-sm p-4 sm:p-5 space-y-3">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 pb-1 border-b border-pink-100">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm sm:text-base font-black text-[#8A185B] uppercase tracking-wide flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E86C1D]" />
                  <span>2. Detalle por sociedad</span>
                </h4>
                {!selectedTrimestres.includes('all') && selectedTrimestres.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-pink-100 text-[#8A185B] border border-pink-200">
                    <Calendar className="w-3 h-3 text-[#E86C1D]" />
                    Periodo: {selectedTrimestres.join(', ')}
                  </span>
                )}
                {selectedContralores.length > 0 && !selectedContralores.includes('all') && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-pink-100 text-[#8A185B] border border-pink-200">
                    <Users className="w-3 h-3" />
                    {selectedContralores.length === 1 ? `Contralor: ${selectedContralores[0]}` : `${selectedContralores.length} Contralores`}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <PdfExportButton
                title="2. Detalle por sociedad"
                label="PDF 2. Sociedad"
                variant="subtle"
                size="sm"
                onExport={() => handleExportIva('c2')}
              />
              <CurrencyUnitToggle size="sm" />

              {selectedContralores.length > 0 && !selectedContralores.includes('all') && (
                <button
                  type="button"
                  onClick={handleSelectAllContralores}
                  className="text-xs font-bold text-[#8A185B] hover:text-[#7D1A56] underline cursor-pointer"
                >
                  ← Mostrar todos los contralores ({selectedContralores.length})
                </button>
              )}

              {selectedSociedadIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleSelectAllSociedades}
                  className="text-xs font-bold text-[#8A185B] hover:text-[#7D1A56] underline cursor-pointer"
                >
                  ← Mostrar todas las sociedades ({selectedSociedadIds.length})
                </button>
              )}

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={sociedadSearch}
                  onChange={(e) => {
                    setSociedadSearch(e.target.value);
                    setCurrentPageC2(1);
                    setCurrentPageC4(1);
                  }}
                  placeholder="Buscar sociedad o razón social..."
                  className="pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-pink-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#8A185B] w-56 sm:w-64"
                />
                {sociedadSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setSociedadSearch('');
                      setCurrentPageC2(1);
                      setCurrentPageC4(1);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowAllRowsC2(!showAllRowsC2)}
                className="text-xs font-bold px-3 py-1.5 bg-white hover:bg-pink-50 rounded-lg border border-pink-300 text-[#8A185B] transition-colors cursor-pointer shrink-0 shadow-2xs"
              >
                {showAllRowsC2 ? `Paginar (${pageSize})` : `Ver todas (${displayedC2Rows.length})`}
              </button>
            </div>
          </div>

          {/* Contenedor con Inmovilizador y Barra de Navegación Interna (Scroll) */}
          <div className="overflow-x-auto overflow-y-auto max-h-[540px] rounded-2xl border-2 border-[#8A185B]/40 shadow-md relative scroll-smooth bg-white isolate">
            <table className="w-full text-left text-xs sm:text-sm border-separate border-spacing-0 font-sans">
              <thead className="sticky top-0 z-30 shadow-md">
                <tr className="bg-[#8A185B] text-white font-black uppercase tracking-wider text-[11px] sm:text-xs select-none">
                  {/* Sociedad con dropdown - Inmovilizado a la izquierda */}
                  <th className="py-3 px-3.5 border-r border-white/20 border-b-2 border-[#E86C1D] sticky left-0 top-0 z-40 bg-[#8A185B] w-32 min-w-[128px] max-w-[128px] shadow-[3px_0_6px_-2px_rgba(0,0,0,0.25)]">
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => handleSortC2('sociedad')}
                        className="font-black text-white hover:text-pink-200 transition-colors cursor-pointer flex items-center gap-1 uppercase tracking-wider"
                      >
                        <span>SOCIEDAD</span>
                        {sortFieldC2 === 'sociedad' ? (
                          sortDirectionC2 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                        )}
                      </button>

                      <div className="relative inline-block" ref={refSociedadC2}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsSociedadDropdownOpenC2(!isSociedadDropdownOpenC2);
                            setIsRazonSocialDropdownOpenC2(false);
                          }}
                          className={`p-1 rounded-md border transition-all cursor-pointer shadow-2xs ${
                            selectedSociedadIds.length > 0
                              ? 'bg-white text-[#8A185B] border-white font-bold'
                              : 'bg-white/20 hover:bg-white/30 text-white border-white/30'
                          }`}
                        >
                          <ChevronDown className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>

                        {isSociedadDropdownOpenC2 && (
                          <div className="absolute left-0 mt-1.5 w-56 max-h-60 overflow-y-auto bg-white border-2 border-pink-300 rounded-xl shadow-xl z-50 py-1.5 text-xs animate-in fade-in zoom-in-95 duration-150 font-normal">
                            <div className="px-3 py-1 text-[10px] font-black uppercase text-pink-700 border-b border-pink-50 flex items-center justify-between">
                              <span>Filtrar Sociedad</span>
                              {selectedSociedadIds.length > 0 && (
                                <button
                                  type="button"
                                  onClick={handleSelectAllSociedades}
                                  className="text-[#8A185B] hover:underline font-bold cursor-pointer"
                                >
                                  Limpiar ({selectedSociedadIds.length})
                                </button>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={handleSelectAllSociedades}
                              className={`w-full flex items-center justify-between px-3 py-1.5 text-left font-semibold cursor-pointer ${
                                selectedSociedadIds.length === 0 ? 'bg-[#8A185B] text-white font-bold' : 'text-slate-700 hover:bg-pink-50'
                              }`}
                            >
                              <span>Todas ({sociedadesList.length})</span>
                              {selectedSociedadIds.length === 0 && <Check className="w-3.5 h-3.5" />}
                            </button>
                            {sociedadesList.map((s) => {
                              const isSel = selectedSociedadIds.includes(s);
                              return (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleSociedad(s);
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-1.5 text-left font-semibold cursor-pointer transition-colors ${
                                    isSel ? 'bg-pink-100/80 text-[#8A185B]' : 'text-slate-700 hover:bg-pink-50'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={isSel}
                                      readOnly
                                      className="accent-[#8A185B] w-3.5 h-3.5 rounded pointer-events-none"
                                    />
                                    <span>Sociedad {s}</span>
                                  </div>
                                  {isSel && <Check className="w-3.5 h-3.5 text-[#8A185B] shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </th>

                  {/* Razón Social con dropdown - Fluye normalmente detrás de la columna 1 fija */}
                  <th className="py-3 px-3.5 border-r border-white/20 border-b-2 border-[#E86C1D] sticky top-0 z-30 bg-[#8A185B] min-w-[220px]">
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => handleSortC2('razonSocial')}
                        className="font-black text-white hover:text-pink-200 transition-colors cursor-pointer flex items-center gap-1 uppercase tracking-wider"
                      >
                        <span>RAZÓN SOCIAL</span>
                        {sortFieldC2 === 'razonSocial' ? (
                          sortDirectionC2 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                        )}
                      </button>

                      <div className="relative inline-block" ref={refRazonSocialC2}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsRazonSocialDropdownOpenC2(!isRazonSocialDropdownOpenC2);
                            setIsSociedadDropdownOpenC2(false);
                          }}
                          className="p-1 rounded-md border bg-white/20 hover:bg-white/30 text-white border-white/30 transition-all cursor-pointer shadow-2xs"
                        >
                          <ChevronDown className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>

                        {isRazonSocialDropdownOpenC2 && (
                          <div className="absolute left-0 mt-1.5 w-64 max-h-64 overflow-y-auto bg-white border-2 border-pink-300 rounded-xl shadow-xl z-50 py-1.5 text-xs font-normal">
                            <div className="px-3 py-1 text-[10px] font-black uppercase text-pink-700 border-b border-pink-50">
                              Razones Sociales ({razonesSocialesList.length})
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setSociedadSearch('');
                                setIsRazonSocialDropdownOpenC2(false);
                                setCurrentPageC2(1);
                              }}
                              className="w-full text-left px-3 py-1.5 font-bold text-slate-700 hover:bg-pink-50"
                            >
                              Todas las razones sociales
                            </button>
                            {razonesSocialesList.map((rs) => (
                              <button
                                key={rs}
                                type="button"
                                onClick={() => {
                                  setSociedadSearch(rs);
                                  setIsRazonSocialDropdownOpenC2(false);
                                  setCurrentPageC2(1);
                                }}
                                className="w-full text-left px-3 py-1.5 text-slate-700 hover:bg-pink-50 truncate"
                              >
                                {rs}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </th>

                  {/* Cuenta 22000011 */}
                  <th
                    onClick={() => handleSortC2('cuenta22000011')}
                    className="py-3 px-3 text-right font-black border-r border-white/20 border-b-2 border-[#E86C1D] sticky top-0 z-30 bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[150px]"
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 w-full uppercase tracking-wider">
                      <span>Cuenta 22000011</span>
                      {sortFieldC2 === 'cuenta22000011' ? (
                        sortDirectionC2 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* Declaración mensual */}
                  <th
                    onClick={() => handleSortC2('declaracionMensual')}
                    className="py-3 px-3 text-right font-black border-r border-white/20 border-b-2 border-[#E86C1D] sticky top-0 z-30 bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[160px]"
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 w-full uppercase tracking-wider">
                      <span>Declaración mensual</span>
                      {sortFieldC2 === 'declaracionMensual' ? (
                        sortDirectionC2 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* Total Movimientos en Conciliación */}
                  <th
                    onClick={() => handleSortC2('movimientosConciliacion')}
                    className="py-3 px-3 text-right font-black border-r border-white/20 border-b-2 border-[#E86C1D] sticky top-0 z-30 bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[170px]"
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 w-full uppercase tracking-wider">
                      <span>Total Movimientos en Conciliación</span>
                      {sortFieldC2 === 'movimientosConciliacion' ? (
                        sortDirectionC2 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* Diferencia por Conciliar */}
                  <th
                    onClick={() => handleSortC2('diferenciaReal')}
                    className="py-3 px-3 text-right font-black border-r border-white/20 border-b-2 border-[#E86C1D] sticky top-0 z-30 bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[150px]"
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 w-full uppercase tracking-wider">
                      <span>Diferencia por Conciliar</span>
                      {sortFieldC2 === 'diferenciaReal' ? (
                        sortDirectionC2 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* KPI */}
                  <th
                    onClick={() => handleSortC2('kpi')}
                    className="py-3 px-3 text-center font-black border-r border-white/20 border-b-2 border-[#E86C1D] sticky top-0 z-30 bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap w-24 min-w-[90px]"
                  >
                    <div className="inline-flex items-center justify-center gap-1.5 w-full uppercase tracking-wider">
                      <span>PROMEDIO KPI</span>
                      {sortFieldC2 === 'kpi' ? (
                        sortDirectionC2 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* Estatus */}
                  <th
                    onClick={() => isMonthlyPeriod && handleSortC2('estatus')}
                    className={`py-3 px-3 text-left font-black border-r border-white/20 border-b-2 border-[#E86C1D] sticky top-0 z-30 bg-[#8A185B] transition-colors whitespace-nowrap min-w-[160px] uppercase tracking-wider ${
                      isMonthlyPeriod ? 'cursor-pointer hover:bg-[#7D1A56]' : 'cursor-default'
                    }`}
                  >
                    <div className="inline-flex items-center justify-start gap-1.5 w-full">
                      <span>Estatus</span>
                      {isMonthlyPeriod && sortFieldC2 === 'estatus' && (
                        sortDirectionC2 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      )}
                    </div>
                  </th>

                  {/* Bitácora */}
                  <th
                    scope="col"
                    className="py-3 px-3 text-center font-black text-white w-32 max-w-[130px] border-b-2 border-[#E86C1D] bg-[#8A185B] sticky top-0 z-30 whitespace-nowrap uppercase tracking-wider"
                  >
                    Bitácora
                  </th>
                </tr>
              </thead>

              <tbody className="bg-white text-slate-800">
                {paginatedC2Rows.map((row, idx) => {
                  const isSelected = selectedSociedadIds.includes(row.sociedad);
                  return (
                    <tr
                      key={`${row.id}-${row.sociedad}-${idx}`}
                      onClick={() => {
                        if (row.sociedad) {
                          handleToggleSociedad(row.sociedad);
                        }
                      }}
                      className={`cursor-pointer transition-colors group ${
                        isSelected ? 'bg-pink-100 font-medium' : 'odd:bg-white even:bg-[#FAFAFC] hover:bg-[#FFF5F8]'
                      }`}
                      title={`Sociedad ${row.sociedad} (${row.contralor || ''}) - Clic para ${isSelected ? 'quitar filtro' : 'filtrar'}`}
                    >
                      {/* Sociedad - Inmovilizado a la izquierda con chevron > como en la imagen */}
                      <td className={`py-3 px-3.5 font-bold text-slate-900 border-r border-slate-200/80 border-b border-slate-100 whitespace-nowrap sticky left-0 z-20 w-32 min-w-[128px] max-w-[128px] ${
                        isSelected ? 'bg-pink-100' : 'bg-white group-even:bg-[#FAFAFC] group-hover:bg-[#FFF5F8]'
                      } shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)]`}>
                        {row.sociedad ? (
                          <div className="flex items-center gap-1.5">
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#8A185B] transition-colors shrink-0" />
                            <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-[#8A185B]' : 'bg-pink-400'}`} />
                            <span className={isSelected ? 'text-[#8A185B] font-black' : ''}>{row.sociedad}</span>
                          </div>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>

                      {/* Razón Social - Fluye detrás sin sobreponerse */}
                      <td className="py-3 px-3.5 font-semibold text-slate-900 border-r border-slate-200/80 border-b border-slate-100 min-w-[220px]">
                        <div className="flex flex-col">
                          <span className="font-bold">{row.razonSocial}</span>
                          {row.contralor && (
                            <span className="text-[10px] text-[#8A185B] font-medium">Contralor: {row.contralor}</span>
                          )}
                        </div>
                      </td>

                      {/* Cuenta 22000011 */}
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-semibold border-r border-slate-200/80 border-b border-slate-100 ${
                          row.cuenta22000011 < 0 ? 'text-red-600 font-bold' : 'text-slate-800'
                        }`}
                      >
                        {formatCurrency(row.cuenta22000011)}
                      </td>

                      {/* Declaración Mensual */}
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-semibold border-r border-slate-200/80 border-b border-slate-100 ${
                          row.declaracionMensual < 0 ? 'text-red-600 font-bold' : 'text-slate-800'
                        }`}
                      >
                        {formatCurrency(row.declaracionMensual)}
                      </td>

                      {/* Movimientos en Conciliación */}
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-semibold border-r border-slate-200/80 border-b border-slate-100 ${
                          row.movimientosConciliacion < 0 ? 'text-red-600 font-bold' : 'text-slate-800'
                        }`}
                      >
                        {formatCurrency(row.movimientosConciliacion, true)}
                      </td>

                      {/* Diferencia Real */}
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-semibold border-r border-slate-200/80 border-b border-slate-100 ${
                          row.diferenciaReal < 0 ? 'text-red-600 font-bold' : 'text-slate-800'
                        }`}
                      >
                        {formatCurrency(row.diferenciaReal, true)}
                      </td>

                      {/* KPI con celda suave según la imagen (Verde >= 3.0, Ámbar 2.0-2.9, Rojo < 2.0) */}
                      <td className={`py-3 px-3 text-center font-mono tabular-nums font-bold border-r border-slate-200/80 border-b border-slate-100 ${
                        row.kpi >= 3.0
                          ? 'bg-emerald-50/70 text-emerald-700'
                          : row.kpi >= 2.0
                          ? 'bg-amber-50/80 text-amber-700'
                          : 'bg-rose-50/80 text-rose-700'
                      }`}>
                        {row.kpi.toFixed(1)}
                      </td>

                      {/* Estatus */}
                      <td className="py-3 px-3 text-left whitespace-nowrap border-r border-slate-200/80 border-b border-slate-100">
                        {isMonthlyPeriod && row.estatus ? (
                          (() => {
                            const norm = row.estatus.toLowerCase().trim();
                            const isSinDif = norm.includes('sin diferencia');
                            const isPostPago = norm.includes('posterior');
                            const isSinConciliar = norm.includes('sin conciliar');

                            const badgeCls = isSinDif
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : isPostPago
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : isSinConciliar
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200';

                            const dotCls = isSinDif
                              ? 'bg-emerald-500'
                              : isPostPago
                              ? 'bg-sky-500'
                              : isSinConciliar
                              ? 'bg-rose-500'
                              : 'bg-amber-500';

                            return (
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeCls}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${dotCls}`} />
                                {row.estatus}
                              </span>
                            );
                          })()
                        ) : (
                          <span className="text-slate-400 text-xs">-</span>
                        )}
                      </td>

                      {/* Bitácora */}
                      <td
                        className="py-3 px-3 text-center whitespace-nowrap border-b border-slate-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {(() => {
                          const justif = (row.sociedad && justificaciones[row.sociedad]) ||
                            (row.contralor && justificaciones[row.contralor]);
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
                                onClick={() => handleOpenJustificacionSociedad(row)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all shadow-2xs hover:scale-105 active:scale-95 cursor-pointer ${
                                  estatusColors[justif.estatus] || estatusColors.en_analisis
                                }`}
                                title={`Ver o editar bitácora de Soc. ${row.sociedad}`}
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
                              onClick={() => handleOpenJustificacionSociedad(row)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-[#8A185B] bg-pink-50 hover:bg-pink-100/90 border border-pink-200 transition-all shadow-2xs hover:scale-105 active:scale-95 cursor-pointer"
                              title={`Escribir justificación en bitácora para Soc. ${row.sociedad}`}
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

              {/* Total con inmovilizador y formato institucional idéntico a la matriz */}
              <tfoot className="sticky bottom-0 z-30 shadow-2xl">
                <tr className="bg-[#8A185B] border-t-2 border-[#E86C1D] font-black text-white text-xs sm:text-sm select-none">
                  <td className="py-3 px-3.5 font-black uppercase text-white border-r border-white/20 border-t-2 border-[#E86C1D] sticky left-0 bottom-0 z-40 bg-[#8A185B] w-32 min-w-[128px] max-w-[128px] shadow-[3px_0_6px_-2px_rgba(0,0,0,0.25)]">
                    TOTAL CONSOLIDADO
                  </td>
                  <td className="py-2.5 px-3 border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] min-w-[220px]">
                    <div className="inline-flex flex-col items-center justify-center px-4 py-0.5 rounded-full border border-pink-300/40 bg-[#7D1A56]/70 text-white shadow-inner">
                      <span className="text-xs font-black leading-none">{displayedC2Rows.length}</span>
                      <span className="text-[9px] font-semibold opacity-90 leading-tight">Sociedades</span>
                    </div>
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-black border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] ${
                      totalC2.cuenta22000011 < 0 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(totalC2.cuenta22000011)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-black border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] ${
                      totalC2.declaracionMensual < 0 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(totalC2.declaracionMensual)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-black border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] ${
                      totalC2.movimientosConciliacion < 0 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(totalC2.movimientosConciliacion)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-black border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] ${
                      totalC2.diferenciaReal < 0 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(totalC2.diferenciaReal)}
                  </td>
                  <td className="py-3 px-3 text-center font-mono tabular-nums font-black text-white border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B]">
                    {totalC2.kpi.toFixed(1)}
                  </td>
                  <td className="py-3 px-3 text-left font-bold text-pink-200 border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B]">
                    -
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold text-xs border-t-2 border-[#E86C1D] bg-[#8A185B]">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-black border border-white/30 shadow-2xs">
                      <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                      <span>{justifiedSociedadesCount} Justificados</span>
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {!showAllRowsC2 && totalPagesC2 > 1 && (
            <div className="p-3 bg-pink-50/50 border border-pink-200 rounded-xl flex items-center justify-between text-xs text-slate-600">
              <span>
                Mostrando <strong>{(currentPageC2 - 1) * pageSize + 1}</strong> a{' '}
                <strong>{Math.min(currentPageC2 * pageSize, displayedC2Rows.length)}</strong> de{' '}
                <strong>{displayedC2Rows.length}</strong> registros
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPageC2 <= 1}
                  onClick={() => setCurrentPageC2((p) => Math.max(1, p - 1))}
                  className="p-1 rounded border border-pink-200 bg-white hover:bg-pink-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 text-[#96004D]" />
                </button>
                <span className="px-2 font-bold text-[#96004D]">
                  Página {currentPageC2} de {totalPagesC2}
                </span>
                <button
                  type="button"
                  disabled={currentPageC2 >= totalPagesC2}
                  onClick={() => setCurrentPageC2((p) => Math.min(totalPagesC2, p + 1))}
                  className="p-1 rounded border border-pink-200 bg-white hover:bg-pink-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4 text-[#96004D]" />
                </button>
              </div>
            </div>
          )}
        </div>
        )}

        {/* =================================================================== */}
        {/* TABLERO: 3. MOVIMIENTOS EN CONCILIACIÓN                             */}
        {/* =================================================================== */}
        {(viewMode === 'all' || viewMode === 'c3') && (
        <div className="bg-white rounded-2xl border-2 border-[#8A185B]/25 shadow-sm p-4 sm:p-5 space-y-3">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 pb-1 border-b border-pink-100">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm sm:text-base font-black text-[#8A185B] uppercase tracking-wide flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E86C1D]" />
                  <span>3. Movimientos en conciliación</span>
                </h4>
                {!selectedTrimestres.includes('all') && selectedTrimestres.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-pink-100 text-[#8A185B] border border-pink-200">
                    <Calendar className="w-3 h-3 text-[#E86C1D]" />
                    Periodo: {selectedTrimestres.join(', ')}
                  </span>
                )}
                {selectedContralores.length > 0 && !selectedContralores.includes('all') && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-pink-100 text-[#8A185B] border border-pink-200">
                    <Users className="w-3 h-3" />
                    {selectedContralores.length === 1 ? `Contralor: ${selectedContralores[0]}` : `${selectedContralores.length} Contralores`}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <PdfExportButton
                title="3. Movimientos en conciliación"
                label="PDF 3. Movimientos"
                variant="subtle"
                size="sm"
                onExport={() => handleExportIva('c3')}
              />
              <CurrencyUnitToggle size="sm" />

              {selectedContralores.length > 0 && !selectedContralores.includes('all') && (
                <button
                  type="button"
                  onClick={handleSelectAllContralores}
                  className="text-xs font-bold text-[#8A185B] hover:text-[#7D1A56] underline cursor-pointer"
                >
                  ← Mostrar todos los contralores ({selectedContralores.length})
                </button>
              )}

              {selectedSociedadIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleSelectAllSociedades}
                  className="text-xs font-bold text-[#8A185B] hover:text-[#7D1A56] underline cursor-pointer"
                >
                  ← Mostrar todas las sociedades ({selectedSociedadIds.length})
                </button>
              )}

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={sociedadSearch}
                  onChange={(e) => {
                    setSociedadSearch(e.target.value);
                    setCurrentPageC2(1);
                    setCurrentPageC4(1);
                  }}
                  placeholder="Buscar sociedad o razón social..."
                  className="pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-pink-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#8A185B] w-56 sm:w-64"
                />
                {sociedadSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setSociedadSearch('');
                      setCurrentPageC2(1);
                      setCurrentPageC4(1);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowAllRowsC4(!showAllRowsC4)}
                className="text-xs font-bold px-3 py-1.5 bg-white hover:bg-pink-50 rounded-lg border border-pink-300 text-[#8A185B] transition-colors cursor-pointer shrink-0 shadow-2xs"
              >
                {showAllRowsC4 ? `Paginar (${pageSize})` : `Ver todas (${displayedC4Rows.length})`}
              </button>
            </div>
          </div>

          {/* Contenedor con Inmovilizador y Barra de Navegación Interna (Scroll) */}
          <div className="overflow-x-auto overflow-y-auto max-h-[540px] rounded-2xl border-2 border-[#8A185B]/40 shadow-md relative scroll-smooth bg-white isolate">
            <table className="w-full text-left text-xs sm:text-sm border-separate border-spacing-0 font-sans">
              <thead className="sticky top-0 z-30 shadow-md bg-[#8A185B] text-white font-black uppercase tracking-wider text-[11px] sm:text-xs select-none border-b-2 border-[#E86C1D]">
                <tr className="bg-[#8A185B] text-white border-b-2 border-[#E86C1D] font-black select-none">
                  {/* Sociedad con dropdown - Inmovilizado a la izquierda */}
                  <th className="py-3 px-3.5 border-r border-white/20 border-b-2 border-[#E86C1D] sticky left-0 top-0 z-50 bg-[#8A185B] text-white font-black uppercase tracking-wider text-xs w-32 min-w-[128px] max-w-[128px] shadow-[3px_0_6px_-2px_rgba(0,0,0,0.25)]">
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => handleSortC4('sociedad')}
                        className="font-black text-white hover:text-pink-200 transition-colors cursor-pointer flex items-center gap-1 uppercase tracking-wider"
                      >
                        <span>Sociedad</span>
                        {sortFieldC4 === 'sociedad' ? (
                          sortDirectionC4 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                        )}
                      </button>

                      <div className="relative inline-block" ref={refSociedadC4}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsSociedadDropdownOpenC4(!isSociedadDropdownOpenC4);
                            setIsRazonSocialDropdownOpenC4(false);
                          }}
                          className={`p-1 rounded border transition-all cursor-pointer ${
                            selectedSociedadIds.length > 0
                              ? 'bg-[#E86C1D] text-white border-[#E86C1D]'
                              : 'bg-white/20 hover:bg-white/30 text-white border-white/30'
                          }`}
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>

                        {isSociedadDropdownOpenC4 && (
                          <div className="absolute left-0 mt-1.5 w-56 max-h-60 overflow-y-auto bg-white border-2 border-[#8A185B] rounded-xl shadow-xl z-50 py-1.5 text-xs animate-in fade-in zoom-in-95 duration-150 normal-case font-normal text-slate-800">
                            <div className="px-3 py-1 text-[10px] font-black uppercase text-[#8A185B] border-b border-pink-100 flex items-center justify-between">
                              <span>Filtrar Sociedad</span>
                              {selectedSociedadIds.length > 0 && (
                                <button
                                  type="button"
                                  onClick={handleSelectAllSociedades}
                                  className="text-[#8A185B] hover:underline font-bold cursor-pointer"
                                >
                                  Limpiar ({selectedSociedadIds.length})
                                </button>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={handleSelectAllSociedades}
                              className={`w-full flex items-center justify-between px-3 py-1.5 text-left font-semibold cursor-pointer ${
                                selectedSociedadIds.length === 0 ? 'bg-[#8A185B] text-white font-bold' : 'text-slate-700 hover:bg-pink-50'
                              }`}
                            >
                              <span>Todas ({sociedadesList.length})</span>
                              {selectedSociedadIds.length === 0 && <Check className="w-3.5 h-3.5" />}
                            </button>
                            {sociedadesList.map((s) => {
                              const isSel = selectedSociedadIds.includes(s);
                              return (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleSociedad(s);
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-1.5 text-left font-semibold cursor-pointer transition-colors ${
                                    isSel ? 'bg-pink-100/80 text-[#8A185B]' : 'text-slate-700 hover:bg-pink-50'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={isSel}
                                      readOnly
                                      className="accent-[#8A185B] w-3.5 h-3.5 rounded pointer-events-none"
                                    />
                                    <span>Sociedad {s}</span>
                                  </div>
                                  {isSel && <Check className="w-3.5 h-3.5 text-[#8A185B] shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </th>

                  {/* Razón Social con dropdown */}
                  <th className="py-3 px-3.5 border-r border-white/20 border-b-2 border-[#E86C1D] sticky top-0 z-30 bg-[#8A185B] text-white font-black uppercase tracking-wider text-xs min-w-[220px]">
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => handleSortC4('razonSocial')}
                        className="font-black text-white hover:text-pink-200 transition-colors cursor-pointer flex items-center gap-1 uppercase tracking-wider"
                      >
                        <span>Razón Social</span>
                        {sortFieldC4 === 'razonSocial' ? (
                          sortDirectionC4 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                        )}
                      </button>

                      <div className="relative inline-block" ref={refRazonSocialC4}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsRazonSocialDropdownOpenC4(!isRazonSocialDropdownOpenC4);
                            setIsSociedadDropdownOpenC4(false);
                          }}
                          className="p-1 rounded border bg-white/20 hover:bg-white/30 text-white border-white/30 transition-all cursor-pointer"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>

                        {isRazonSocialDropdownOpenC4 && (
                          <div className="absolute left-0 mt-1.5 w-64 max-h-64 overflow-y-auto bg-white border-2 border-[#8A185B] rounded-xl shadow-xl z-50 py-1.5 text-xs normal-case font-normal text-slate-800">
                            <div className="px-3 py-1 text-[10px] font-black uppercase text-[#8A185B] border-b border-pink-100">
                              Razones Sociales ({razonesSocialesList.length})
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setSociedadSearch('');
                                setIsRazonSocialDropdownOpenC4(false);
                                setCurrentPageC4(1);
                              }}
                              className="w-full text-left px-3 py-1.5 font-bold text-slate-700 hover:bg-pink-50"
                            >
                              Todas las razones sociales
                            </button>
                            {razonesSocialesList.map((rs) => (
                              <button
                                key={rs}
                                type="button"
                                onClick={() => {
                                  setSociedadSearch(rs);
                                  setIsRazonSocialDropdownOpenC4(false);
                                  setCurrentPageC4(1);
                                }}
                                className="w-full text-left px-3 py-1.5 text-slate-700 hover:bg-pink-50 truncate"
                              >
                                {rs}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </th>

                  {/* IVA importaciones */}
                  <th
                    onClick={() => handleSortC4('ivaImportaciones')}
                    className="py-3 px-3 text-right font-black border-r border-white/20 border-b-2 border-[#E86C1D] sticky top-0 z-30 bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[150px]"
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 w-full uppercase tracking-wider">
                      <span>IVA importaciones</span>
                      {sortFieldC4 === 'ivaImportaciones' ? (
                        sortDirectionC4 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* IVA redención monederos */}
                  <th
                    onClick={() => handleSortC4('ivaRedencionMonederos')}
                    className="py-3 px-3 text-right font-black border-r border-white/20 border-b-2 border-[#E86C1D] sticky top-0 z-30 bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[160px]"
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 w-full uppercase tracking-wider">
                      <span>IVA redención monederos</span>
                      {sortFieldC4 === 'ivaRedencionMonederos' ? (
                        sortDirectionC4 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* Saldo a favor */}
                  <th
                    onClick={() => handleSortC4('saldoAFavor')}
                    className="py-3 px-3 text-right font-black border-r border-white/20 border-b-2 border-[#E86C1D] sticky top-0 z-30 bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[150px]"
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 w-full uppercase tracking-wider">
                      <span>Saldo a favor</span>
                      {sortFieldC4 === 'saldoAFavor' ? (
                        sortDirectionC4 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* Movimientos en Conciliación */}
                  <th
                    onClick={() => handleSortC4('movimientosConciliacion')}
                    className="py-3 px-3 text-right font-black border-r border-white/20 border-b-2 border-[#E86C1D] sticky top-0 z-30 bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[170px]"
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 w-full uppercase tracking-wider">
                      <span>Total Movimientos en Conciliación</span>
                      {sortFieldC4 === 'movimientosConciliacion' ? (
                        sortDirectionC4 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>

                  {/* Diferencia por Conciliar */}
                  <th
                    onClick={() => handleSortC4('diferenciaReal')}
                    className="py-3 px-3 text-right font-black border-b-2 border-[#E86C1D] sticky top-0 z-30 bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[150px]"
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 w-full uppercase tracking-wider">
                      <span>Diferencia por Conciliar</span>
                      {sortFieldC4 === 'diferenciaReal' ? (
                        sortDirectionC4 === 'asc' ? <ArrowUpIcon className="w-3.5 h-3.5 text-pink-200" /> : <ArrowDown className="w-3.5 h-3.5 text-pink-200" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-pink-200/60 opacity-60" />
                      )}
                    </div>
                  </th>
                </tr>
              </thead>

              <tbody className="bg-white text-slate-800">
                {paginatedC4Rows.map((row, idx) => {
                  const isSelected = selectedSociedadIds.includes(row.sociedad);
                  return (
                  <tr
                    key={`${row.id}-${row.sociedad}-${idx}`}
                    onClick={() => {
                      if (row.sociedad) {
                        handleToggleSociedad(row.sociedad);
                      }
                    }}
                    className={`cursor-pointer transition-colors group ${
                      isSelected ? 'bg-pink-100 font-medium' : 'odd:bg-white even:bg-[#FAFAFC] hover:bg-[#FFF5F8]'
                    }`}
                    title={`Sociedad ${row.sociedad} (${row.contralor || ''}) - Clic para ${isSelected ? 'quitar filtro' : 'filtrar'}`}
                  >
                    {/* Sociedad - Inmovilizado a la izquierda con chevron > como en la imagen */}
                    <td className={`py-3 px-3.5 font-bold text-slate-900 border-r border-slate-200/80 border-b border-slate-100 whitespace-nowrap sticky left-0 z-20 w-32 min-w-[128px] max-w-[128px] ${
                      isSelected ? 'bg-pink-100' : 'bg-white group-even:bg-[#FAFAFC] group-hover:bg-[#FFF5F8]'
                    } shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)]`}>
                      {row.sociedad ? (
                        <div className="flex items-center gap-1.5">
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#8A185B] transition-colors shrink-0" />
                          <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-[#8A185B]' : 'bg-pink-400'}`} />
                          <span className={isSelected ? 'text-[#8A185B] font-black' : ''}>{row.sociedad}</span>
                        </div>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>

                    {/* Razón Social */}
                    <td className="py-3 px-3.5 font-semibold text-slate-900 border-r border-slate-200/80 border-b border-slate-100 min-w-[220px]">
                      <div className="flex flex-col">
                        <span className="font-bold">{row.razonSocial}</span>
                        {row.contralor && (
                          <span className="text-[10px] text-[#8A185B] font-medium">Contralor: {row.contralor}</span>
                        )}
                      </div>
                    </td>

                    {/* IVA importaciones */}
                    <td
                      className={`py-3 px-3 text-right font-mono tabular-nums font-semibold border-r border-slate-200/80 border-b border-slate-100 ${
                        row.ivaImportaciones < 0 ? 'text-red-600 font-bold' : 'text-slate-800'
                      }`}
                    >
                      {formatCurrency(row.ivaImportaciones)}
                    </td>

                    {/* IVA redención monederos */}
                    <td
                      className={`py-3 px-3 text-right font-mono tabular-nums font-semibold border-r border-slate-200/80 border-b border-slate-100 ${
                        row.ivaRedencionMonederos < 0 ? 'text-red-600 font-bold' : 'text-slate-800'
                      }`}
                    >
                      {formatCurrency(row.ivaRedencionMonederos)}
                    </td>

                    {/* Saldo a favor */}
                    <td
                      className={`py-3 px-3 text-right font-mono tabular-nums font-semibold border-r border-slate-200/80 border-b border-slate-100 ${
                        row.saldoAFavor < 0 ? 'text-red-600 font-bold' : 'text-slate-800'
                      }`}
                    >
                      {formatCurrency(row.saldoAFavor)}
                    </td>

                    {/* Movimientos en Conciliación */}
                    <td
                      className={`py-3 px-3 text-right font-mono tabular-nums font-semibold border-r border-slate-200/80 border-b border-slate-100 ${
                        row.movimientosConciliacion < 0 ? 'text-red-600 font-bold' : 'text-slate-800'
                      }`}
                    >
                      {formatCurrency(row.movimientosConciliacion, true)}
                    </td>

                    {/* Diferencia Real */}
                    <td
                      className={`py-3 px-3 text-right font-mono tabular-nums font-semibold border-b border-slate-100 ${
                        row.diferenciaReal < 0 ? 'text-red-600 font-bold' : 'text-slate-800'
                      }`}
                    >
                      {formatCurrency(row.diferenciaReal, true)}
                    </td>
                  </tr>
                  );
                })}
              </tbody>

              {/* Total con inmovilizador y formato institucional idéntico a la matriz */}
              <tfoot className="sticky bottom-0 z-30 shadow-2xl">
                <tr className="bg-[#8A185B] border-t-2 border-[#E86C1D] font-black text-white text-xs sm:text-sm select-none">
                  <td className="py-3 px-3.5 font-black uppercase text-white border-r border-white/20 border-t-2 border-[#E86C1D] sticky left-0 bottom-0 z-40 bg-[#8A185B] w-32 min-w-[128px] max-w-[128px] shadow-[3px_0_6px_-2px_rgba(0,0,0,0.25)]">
                    TOTAL CONSOLIDADO
                  </td>
                  <td className="py-2.5 px-3 border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] min-w-[220px]">
                    <div className="inline-flex flex-col items-center justify-center px-4 py-0.5 rounded-full border border-pink-300/40 bg-[#7D1A56]/70 text-white shadow-inner">
                      <span className="text-xs font-black leading-none">{displayedC4Rows.length}</span>
                      <span className="text-[9px] font-semibold opacity-90 leading-tight">Sociedades</span>
                    </div>
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-black border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] ${
                      totalC4.ivaImportaciones < 0 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(totalC4.ivaImportaciones)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-black border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] ${
                      totalC4.ivaRedencionMonederos < 0 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(totalC4.ivaRedencionMonederos)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-black border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] ${
                      totalC4.saldoAFavor < 0 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(totalC4.saldoAFavor)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-black border-r border-white/20 border-t-2 border-[#E86C1D] bg-[#8A185B] ${
                      totalC4.movimientosConciliacion < 0 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(totalC4.movimientosConciliacion)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-black border-t-2 border-[#E86C1D] bg-[#8A185B] ${
                      totalC4.diferenciaReal < 0 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(totalC4.diferenciaReal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {!showAllRowsC4 && totalPagesC4 > 1 && (
            <div className="p-3 bg-pink-50/50 border border-pink-200 rounded-xl flex items-center justify-between text-xs text-slate-600">
              <span>
                Mostrando <strong>{(currentPageC4 - 1) * pageSize + 1}</strong> a{' '}
                <strong>{Math.min(currentPageC4 * pageSize, displayedC4Rows.length)}</strong> de{' '}
                <strong>{displayedC4Rows.length}</strong> registros
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPageC4 <= 1}
                  onClick={() => setCurrentPageC4((p) => Math.max(1, p - 1))}
                  className="p-1 rounded border border-pink-200 bg-white hover:bg-pink-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 text-[#8A185B]" />
                </button>
                <span className="px-2 font-bold text-[#8A185B]">
                  Página {currentPageC4} de {totalPagesC4}
                </span>
                <button
                  type="button"
                  disabled={currentPageC4 >= totalPagesC4}
                  onClick={() => setCurrentPageC4((p) => Math.min(totalPagesC4, p + 1))}
                  className="p-1 rounded border border-pink-200 bg-white hover:bg-pink-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4 text-[#8A185B]" />
                </button>
              </div>
            </div>
          )}
        </div>
        )}
      </div>

      {/* MODAL PARA CONFIGURAR LA LIGA DE GOOGLE DRIVE */}
      {isDriveModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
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
                  <p className="text-xs text-slate-500">Destino del botón «Ver detalle» en Rubro 5 (IVA)</p>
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
                  URL de Google Drive (Carpeta, Hoja o Archivo):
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
                  Pega aquí el enlace de la carpeta o archivo de conciliación fiscal en Google Drive que desees consultar.
                </p>
              </div>

              {driveSaveSuccess && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>¡Liga de Google Drive guardada y vinculada correctamente!</span>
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
      {/* MODAL DE JUSTIFICACIÓN / BITÁCORA DE CONCILIACIÓN IVA                */}
      {/* =================================================================== */}
      {isJustificacionModalOpen && selectedContralorForJustificacion && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto"
          onClick={() => setIsJustificacionModalOpen(false)}
        >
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
                      Bitácora de Justificación IVA
                    </span>
                    <span className="text-xs text-pink-200 font-medium">Periodo: {c1PeriodLabel}</span>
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

            {/* Ficha Resumen de Cifras Clave */}
            <div className="bg-pink-50/60 p-4 border-b border-pink-200/80">
              <div className="text-[11px] font-black text-[#96004D] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                <span>Cifras de Conciliación en Revisión</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-2.5 rounded-xl bg-white border border-pink-200/80 shadow-2xs">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Sociedades</div>
                  <div className="text-base font-black font-mono text-slate-900 mt-0.5">
                    {selectedContralorForJustificacion.sociedadesACargo ?? '-'}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-pink-200/80 shadow-2xs">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Movimientos Concil.</div>
                  <div className={`text-xs sm:text-sm font-black font-mono mt-0.5 truncate ${
                    selectedContralorForJustificacion.movimientosConciliacion < 0
                      ? 'text-red-600'
                      : 'text-slate-900'
                  }`}>
                    {formatCurrency(selectedContralorForJustificacion.movimientosConciliacion)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-pink-200/80 shadow-2xs">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Diferencia por Conciliar</div>
                  <div className={`text-xs sm:text-sm font-black font-mono mt-0.5 truncate ${
                    selectedContralorForJustificacion.diferenciaReal < 0
                      ? 'text-red-600'
                      : selectedContralorForJustificacion.diferenciaReal > 0
                      ? 'text-slate-900 font-medium'
                      : 'text-slate-500'
                  }`}>
                    {formatCurrency(selectedContralorForJustificacion.diferenciaReal)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-pink-200/80 shadow-2xs flex flex-col justify-between">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Calificación KPI</div>
                  <div className="mt-0.5">
                    {(() => {
                      const sem = getContralorKpiSemaforo(selectedContralorForJustificacion.kpi);
                      return (
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md font-mono font-black text-xs border ${sem.bg} ${sem.text} ${sem.border}`}>
                          {selectedContralorForJustificacion.kpi.toFixed(1)}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>

            {/* Formulario de Justificación */}
            <form onSubmit={handleSaveJustificacion} className="p-4 sm:p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              {/* Correo Electrónico y Fecha de Acceso */}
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
                    <span>Fecha y Hora de Registro / Modificación</span>
                  </label>
                  <div className="px-3 py-1.5 text-xs font-mono font-bold text-slate-800 bg-white border border-pink-200 rounded-lg flex items-center justify-between">
                    <span>{justificacionForm.updatedAt || 'Pendiente (se fijará al guardar)'}</span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    Registro automático para trazabilidad y auditoría
                  </p>
                </div>
              </div>

              {/* 1. Justificación de Movimientos en Conciliación */}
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
                  placeholder="Detalla aquí las partidas temporales, IVA en aduanas, redención de monederos o movimientos pendientes de conciliar entre cuenta 22000011 y declaraciones..."
                  className="w-full px-3.5 py-2.5 text-xs border border-pink-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D4006E] text-slate-800 font-normal leading-relaxed resize-y"
                  required
                />
              </div>

              {/* 2. Justificación de Diferencia por Conciliar */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-black text-slate-800 uppercase tracking-wide">
                    2. Justificación de Diferencia por Conciliar <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {justificacionForm.justificacionDiferencia.length} car.
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={justificacionForm.justificacionDiferencia}
                  onChange={(e) => setJustificacionForm({ ...justificacionForm, justificacionDiferencia: e.target.value })}
                  placeholder="Explica la naturaleza de la diferencia por conciliar neta resultante y su impacto en la conciliación de IVA..."
                  className="w-full px-3.5 py-2.5 text-xs border border-pink-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D4006E] text-slate-800 font-normal leading-relaxed resize-y"
                  required
                />
              </div>

              {/* 3. Plan de Acción y Depuración */}
              <div>
                <label className="block text-xs font-black text-slate-800 uppercase tracking-wide mb-1">
                  3. Plan de Acción y Compromiso de Depuración
                </label>
                <input
                  type="text"
                  value={justificacionForm.planAccion || ''}
                  onChange={(e) => setJustificacionForm({ ...justificacionForm, planAccion: e.target.value })}
                  placeholder="Ej. Revisión mensual de pedimentos aduanales y depuración de saldos a favor..."
                  className="w-full px-3.5 py-2 text-xs border border-pink-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#D4006E] text-slate-800 font-medium"
                />
              </div>

              {/* 4. Fecha Compromiso y Revisor */}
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

              {/* 5. Estatus de la Justificación */}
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
                  {selectedContralorForJustificacion &&
                    ((selectedContralorForJustificacion.sociedad && justificaciones[selectedContralorForJustificacion.sociedad]) ||
                      justificaciones[selectedContralorForJustificacion.contralor]) && (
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
                    title="Descargar bitácora de IVA en Excel"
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
