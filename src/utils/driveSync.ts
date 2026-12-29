import { DriveSyncConfig, KpiRecord } from '../types';
import {
  parseExcelBuffer,
  parseRawRowsToKpiRecords,
  parseCsvTextToRawRows,
  ParseExcelResult,
} from './excelParser';
import { requestGoogleAccessToken } from './googleAuth';

const STORAGE_KEY = 'kpi_dashboard_drive_config';
export const DRIVE_AUTH_CHANGE_EVENT = 'kpi-google-auth-changed';

export const LEGACY_DEFAULT_FILE_ID = '1Xv3Bf8-lfCXVWoqy2iPP2R5AOEs84BHbO_m2Sb-PrpM';
export const DEFAULT_SHEET_URL = 'https://docs.google.com/spreadsheets/d/1qIUZrnRo5vvtq7GffKro4d98bthxh0xpS8nmazifUZY/edit?usp=sharing';
export const DEFAULT_FILE_ID = '1qIUZrnRo5vvtq7GffKro4d98bthxh0xpS8nmazifUZY';
export const DEFAULT_SHEET_GID = '';

export const DEFAULT_DRIVE_CONFIG: DriveSyncConfig = {
  fileUrl: DEFAULT_SHEET_URL,
  fileId: DEFAULT_FILE_ID,
  fileName: "BASE KPI'S 2026 FINAL VF",
  fileType: 'sheets',
  autoSyncEnabled: true,
  syncIntervalMinutes: 5, // Default to 5 minutes
  lastSyncTime: null,
  lastSyncStatus: 'idle',
  lastSyncError: null,
  lastRecordCount: 107444,
  accessToken: '',
  authMethod: 'public',
};

/**
 * Extracts Google Drive File ID or Google Sheet ID from any valid URL or string
 */
export function extractDriveFileId(input: string): string {
  if (!input) return '';
  const trimmed = input.trim();

  // Pattern 1: /file/d/FILE_ID/view or /file/u/0/d/FILE_ID
  const fileDMatch = trimmed.match(/\/file(?:\/u\/\d+)?\/d\/([a-zA-Z0-9_-]+)/);
  if (fileDMatch && fileDMatch[1]) return fileDMatch[1];

  // Pattern 2: /spreadsheets/d/FILE_ID/edit
  const sheetsDMatch = trimmed.match(/\/spreadsheets(?:\/u\/\d+)?\/d\/([a-zA-Z0-9_-]+)/);
  if (sheetsDMatch && sheetsDMatch[1]) return sheetsDMatch[1];

  // Pattern 3: id=FILE_ID in query params (e.g. uc?id=... or open?id=...)
  const queryIdMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (queryIdMatch && queryIdMatch[1]) return queryIdMatch[1];

  // Pattern 4: /folders/FOLDER_ID or /drive/folders/
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch && folderMatch[1]) return folderMatch[1];

  // Pattern 5: Raw ID string (typically 25 to 60 alphanumeric chars, underscores, hyphens)
  if (/^[a-zA-Z0-9_-]{20,70}$/.test(trimmed)) {
    return trimmed;
  }

  return trimmed;
}

export function extractSheetGid(input: string): string {
  if (!input) return '';
  const match = input.match(/[#?&]gid=([0-9]+)/);
  if (match && match[1]) return match[1];
  const fileId = extractDriveFileId(input);
  if (fileId === DEFAULT_FILE_ID && DEFAULT_SHEET_GID) return DEFAULT_SHEET_GID;
  return '';
}

/**
 * Saves Drive Sync configuration in localStorage and broadcasts to all mounted dashboards
 */
export function saveDriveConfig(config: Partial<DriveSyncConfig>): DriveSyncConfig {
  try {
    const existing = loadDriveConfig();
    const updated: DriveSyncConfig = {
      ...existing,
      ...config,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent<DriveSyncConfig>(DRIVE_AUTH_CHANGE_EVENT, { detail: updated }));
    }
    return updated;
  } catch (err) {
    console.error('Error saving Drive config to localStorage', err);
    return { ...DEFAULT_DRIVE_CONFIG, ...config };
  }
}

/**
 * Loads Drive Sync configuration from localStorage
 */
export function loadDriveConfig(): DriveSyncConfig {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return DEFAULT_DRIVE_CONFIG;
    const parsed = JSON.parse(stored);
    const isLegacyDefault =
      parsed.fileId === LEGACY_DEFAULT_FILE_ID ||
      String(parsed.fileUrl || '').includes(LEGACY_DEFAULT_FILE_ID);

    const config: DriveSyncConfig = {
      ...DEFAULT_DRIVE_CONFIG,
      ...parsed,
      fileUrl: isLegacyDefault ? DEFAULT_SHEET_URL : parsed.fileUrl || DEFAULT_SHEET_URL,
      fileId: isLegacyDefault ? DEFAULT_FILE_ID : parsed.fileId || DEFAULT_FILE_ID,
      fileName: isLegacyDefault
        ? DEFAULT_DRIVE_CONFIG.fileName
        : parsed.fileName || "BASE KPI'S 2026 FINAL VF",
      fileType: 'sheets',
      ...(isLegacyDefault
        ? {
            lastSyncTime: null,
            lastSyncStatus: 'idle' as const,
            lastSyncError: null,
          }
        : {}),
    };

    if (isLegacyDefault) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    }

    return config;
  } catch (err) {
    console.error('Error reading Drive config from localStorage', err);
    return DEFAULT_DRIVE_CONFIG;
  }
}

/**
 * Subscribes a component to shared Google Drive / Sheets auth & config updates
 */
export function subscribeDriveAuthChange(listener: (config: DriveSyncConfig) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = (e: Event) => {
    const custom = e as CustomEvent<DriveSyncConfig>;
    listener(custom.detail || loadDriveConfig());
  };
  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      listener(loadDriveConfig());
    }
  };
  window.addEventListener(DRIVE_AUTH_CHANGE_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(DRIVE_AUTH_CHANGE_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}

/**
 * Checks whether the currently stored Google OAuth token is present and unexpired
 */
export function isDriveTokenValid(config?: DriveSyncConfig): boolean {
  const cfg = config || loadDriveConfig();
  if (!cfg.accessToken || cfg.accessToken.trim() === '') return false;
  if (typeof cfg.tokenExpiresAt === 'number' && cfg.tokenExpiresAt > 0) {
    return Date.now() < cfg.tokenExpiresAt - 60_000;
  }
  return true;
}

/**
 * Clears an expired/invalid access token while notifying all mounted dashboards
 */
export function invalidateExpiredGoogleToken(): DriveSyncConfig {
  return saveDriveConfig({
    accessToken: '',
    tokenExpiresAt: undefined,
    authMethod: 'public',
  });
}

/**
 * Ensures a valid shared Google OAuth access token across all dashboards.
 * - Reuses the active token from the Main Dashboard session if valid.
 * - Clears expired tokens cleanly when allowInteractive is false (never triggers blocked popups).
 * - Opens interactive Google login only when allowInteractive is true (from a user click).
 */
export async function ensureValidGoogleToken(options?: {
  allowInteractive?: boolean;
  forceRefresh?: boolean;
}): Promise<{ accessToken: string; email: string | null } | null> {
  const cfg = loadDriveConfig();
  const hintEmail = cfg.googleUser?.email || undefined;

  if (!options?.forceRefresh && isDriveTokenValid(cfg)) {
    return {
      accessToken: cfg.accessToken.trim(),
      email: hintEmail || null,
    };
  }

  if (options?.allowInteractive) {
    const authRes = await requestGoogleAccessToken(cfg.googleClientId || undefined, hintEmail);
    if (authRes.accessToken) {
      const updated = saveDriveConfig({
        accessToken: authRes.accessToken,
        tokenExpiresAt: Date.now() + (authRes.expiresIn || 3599) * 1000,
        googleUser: authRes.userInfo || cfg.googleUser,
        authMethod: 'oauth',
      });
      return {
        accessToken: updated.accessToken,
        email: updated.googleUser?.email || null,
      };
    }
  }

  // Clear expired token without attempting a background popup
  if (cfg.accessToken && (!isDriveTokenValid(cfg) || options?.forceRefresh)) {
    invalidateExpiredGoogleToken();
  }

  return null;
}

export interface DriveFetchResult {
  records: KpiRecord[];
  fileName: string;
  fileSize?: number;
  mimeType?: string;
  source: string;
  totalRows: number;
}

/**
 * Robustly fetches and parses a file from Google Drive.
 * 
 * IMPORTANT: Fixes the 'exportSizeLimitExceeded' (403 "This file is too large to be exported") error:
 * - Uses `files.get?alt=media` for raw binary files (.xlsx / .xls / .csv) which has NO export limit.
 * - Falls back to direct download link / proxy / chunked Sheets if needed.
 */
export async function syncFromGoogleDrive(
  fileUrlOrId: string,
  accessToken?: string,
  onProgress?: (progress: number, message: string) => void
): Promise<DriveFetchResult> {
  const fileId = extractDriveFileId(fileUrlOrId);
  const targetGid = extractSheetGid(fileUrlOrId);

  if (!fileId) {
    throw new Error('Por favor ingresa una URL válida de Google Drive o el ID del archivo.');
  }

  onProgress?.(10, 'Iniciando conexión con Google Drive...');

  let fileName = "BASE KPI'S 2026 FINAL VF";
  let arrayBuffer: ArrayBuffer | null = null;

  const authHeaders: Record<string, string> = {};
  if (accessToken && accessToken.trim() !== '') {
    authHeaders['Authorization'] = `Bearer ${accessToken.trim()}`;
  }

  let proxyStatus = 0;
  const nowTs = Date.now();

  // 1. Direct Google Sheets API JSON path (no server-side Excel rebuild)
  if (accessToken && accessToken.trim() !== '') {
    try {
      onProgress?.(25, 'Leyendo estructura directamente desde Google Sheets...');
      const inspectRes = await fetch(`/api/sheets/inspect?fileId=${encodeURIComponent(fileId)}&_t=${nowTs}`, {
        headers: {
          ...authHeaders,
          'Cache-Control': 'no-cache, no-store',
          Pragma: 'no-cache',
        },
        cache: 'no-store',
      });

      proxyStatus = inspectRes.status;
      if (inspectRes.ok) {
        const inspectData = await inspectRes.json();
        if (inspectData?.title) {
          fileName = inspectData.title;
        }
        if (inspectData?.kind === 'spreadsheet' && Array.isArray(inspectData.sheets) && inspectData.sheets.length > 0) {
          const sheets = inspectData.sheets as Array<{
            sheetId: number;
            title: string;
            hidden?: boolean;
            rowCount?: number;
            columnCount?: number;
            previewRows?: any[][];
          }>;

          // Match gid if present, otherwise rank tabs by BASE/KPI headers
          let selectedTab = targetGid
            ? sheets.find((s) => String(s.sheetId) === String(targetGid))
            : undefined;

          if (!selectedTab) {
            selectedTab = [...sheets].sort((a, b) => {
              const scoreTab = (s: typeof a) => {
                let score = 0;
                const upperName = String(s.title || '').toUpperCase();
                if (upperName === 'BASE') score += 8;
                else if (upperName.includes('BASE')) score += 5;
                const headers = ((s.previewRows && s.previewRows[0]) || []).map((c: any) => String(c).toUpperCase());
                if (headers.some((h) => h.includes('KPI'))) score += 3;
                if (headers.some((h) => h.includes('PERIODO') || h.includes('MES'))) score += 2;
                if (headers.some((h) => h.includes('CONCAT') || h.includes('SOCIEDAD'))) score += 2;
                if (headers.some((h) => h.includes('AREA') || h.includes('RESPONSABLE'))) score += 2;
                if (headers.some((h) => h.includes('CONTRALOR'))) score += 2;
                if (!s.hidden) score += 0.5;
                return score * 10000 + Math.min(s.rowCount || 0, 5000);
              };
              return scoreTab(b) - scoreTab(a);
            })[0];
          }

          if (selectedTab) {
            onProgress?.(50, `Descargando pestaña "${selectedTab.title}" desde Google Sheets...`);
            const tabRes = await fetch(
              `/api/sheets/tab-values?fileId=${encodeURIComponent(fileId)}&title=${encodeURIComponent(selectedTab.title)}&sheetId=${encodeURIComponent(String(selectedTab.sheetId ?? ''))}&rowCount=${encodeURIComponent(String(selectedTab.rowCount || 0))}&columnCount=${encodeURIComponent(String(selectedTab.columnCount || 0))}&_t=${Date.now()}`,
              {
                headers: {
                  ...authHeaders,
                  'Cache-Control': 'no-cache, no-store',
                  Pragma: 'no-cache',
                },
                cache: 'no-store',
              }
            );

            proxyStatus = tabRes.status;
            if (tabRes.ok) {
              const tabJson = await tabRes.json();
              const rawRows: any[][] = Array.isArray(tabJson?.values)
                ? tabJson.values
                : typeof tabJson?.csv === 'string'
                ? parseCsvTextToRawRows(tabJson.csv)
                : [];

              if (rawRows.length > 0) {
                onProgress?.(75, 'Procesando y validando matriz de KPI\'s...');
                const parseResult = parseRawRowsToKpiRecords(
                  rawRows,
                  selectedTab.title,
                  sheets.map((s) => s.title),
                  undefined,
                  (pct, msg) => onProgress?.(75 + Math.round(pct * 0.2), msg)
                );
                if (parseResult.records.length > 0) {
                  onProgress?.(
                    100,
                    `¡Sincronización completada! ${parseResult.records.length.toLocaleString('es-MX')} registros.`
                  );
                  return {
                    records: parseResult.records,
                    fileName,
                    totalRows: parseResult.records.length,
                    source: `Google Sheets (${fileId.slice(0, 8)}...)`,
                  };
                }
              }
            }
          }
        }
      }
    } catch (sheetsErr) {
      console.warn('Direct Google Sheets path skipped, trying binary Drive download:', sheetsErr);
    }
  }

  // 2. Binary / Public Fallback Strategy via /api/drive/download proxy
  try {
    onProgress?.(30, 'Descargando datos en vivo desde Google Drive / Google Sheets...');
    const proxyHeaders: Record<string, string> = {
      'Cache-Control': 'no-cache, no-store',
      'Pragma': 'no-cache',
    };
    if (accessToken && accessToken.trim() !== '') {
      proxyHeaders['Authorization'] = accessToken.trim();
    }

    const proxyRes = await fetch(
      `/api/drive/download?fileId=${fileId}${targetGid ? `&gid=${encodeURIComponent(targetGid)}` : ''}&_t=${nowTs}`,
      {
        headers: proxyHeaders,
        cache: 'no-store',
      }
    );

    proxyStatus = proxyRes.status;
    if (proxyRes.ok) {
      arrayBuffer = await proxyRes.arrayBuffer();
    } else {
      const errJson = await proxyRes.json().catch(() => null);
      console.warn('Backend proxy download returned error:', errJson);
    }
  } catch (proxyErr) {
    console.warn('Backend proxy fetch failed, trying direct browser fallbacks:', proxyErr);
  }

  // 2. Direct browser fallbacks if backend proxy was unavailable
  if (!arrayBuffer) {
    onProgress?.(45, 'Intentando conexión alternativa...');
    const directUrls: { url: string; useAuth: boolean }[] = [];
    if (accessToken) {
      if (targetGid) {
        directUrls.push({
          url: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=csv&gid=${encodeURIComponent(targetGid)}&id=${fileId}&_t=${nowTs}`,
          useAuth: true,
        });
      }
      directUrls.push({
        url: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=xlsx&_t=${nowTs}`,
        useAuth: true,
      });
      directUrls.push({
        url: `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&_t=${nowTs}`,
        useAuth: true,
      });
    }

    if (targetGid) {
      directUrls.push({
        url: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=csv&gid=${encodeURIComponent(targetGid)}&id=${fileId}&_t=${nowTs}`,
        useAuth: false,
      });
    }
    directUrls.push({
      url: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=xlsx&_t=${nowTs}`,
      useAuth: false,
    });
    directUrls.push({
      url: `https://drive.google.com/uc?export=download&id=${fileId}&_t=${nowTs}`,
      useAuth: false,
    });
    if (!accessToken) {
      directUrls.push({
        url: `https://docs.google.com/spreadsheets/d/${fileId}/gviz/tq?tqx=out:csv&_t=${nowTs}`,
        useAuth: false,
      });
    }

    for (const item of directUrls) {
      try {
        const res = await fetch(item.url, {
          headers: item.useAuth ? authHeaders : { 'Cache-Control': 'no-cache' },
          cache: 'no-store',
        });
        if (res.ok) {
          const buf = await res.arrayBuffer();
          if (buf.byteLength > 200) {
            arrayBuffer = buf;
            break;
          }
        }
      } catch (e) {
        // continue
      }
    }
  }

  if (!arrayBuffer) {
    if (proxyStatus === 401 && accessToken) {
      throw new Error(
        'La sesión de Google expiró (HTTP 401). Vuelve a iniciar sesión con tu cuenta corporativa.'
      );
    }
    throw new Error(
      'No se pudo sincronizar el archivo de Google Drive / Google Sheets. Verifica que hayas iniciado sesión con tu cuenta de Google o que el archivo tenga permisos de lectura.'
    );
  }

  onProgress?.(70, 'Procesando y validando matriz de KPI\'s...');

  const parseResult: ParseExcelResult = await parseExcelBuffer(
    arrayBuffer,
    undefined,
    undefined,
    (pct, msg) => onProgress?.(70 + Math.round(pct * 0.25), msg)
  );

  if (!parseResult.records || parseResult.records.length === 0) {
    throw new Error('El archivo descargado no contiene registros válidos de KPI\'s.');
  }

  onProgress?.(100, `¡Sincronización completada! ${parseResult.records.length.toLocaleString('es-MX')} registros.`);

  return {
    records: parseResult.records,
    fileName,
    totalRows: parseResult.records.length,
    source: `Google Drive (${fileId.slice(0, 8)}...)`,
  };
}
