import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ensureValidGoogleToken,
  invalidateExpiredGoogleToken,
  isDriveTokenValid,
  loadDriveConfig,
  saveDriveConfig,
  subscribeDriveAuthChange,
} from '../../utils/driveSync';
import { requestGoogleAccessToken } from '../../utils/googleAuth';
import {
  loadCachedCredito,
  loadCachedInventario,
  loadCachedLigado,
  loadCachedMercaderias,
  loadCachedProveedores,
  saveCachedOperativosBundle,
  subscribeLinkedSheetsCache,
} from '../../utils/linkedSheetsCache';
import {
  OperativosSheetsAuthRequiredError,
  syncOperativosFromGoogleSheets,
  type CarteraCreditoSheetData,
  type InventarioCtoVtasSheetData,
  type LigadoSheetData,
  type MercaderiasSheetData,
  type ProveedoresSheetData,
} from '../utils/rubrosSheetsSync';

export interface OperativosSheetsState {
  credito: CarteraCreditoSheetData | null;
  inventario: InventarioCtoVtasSheetData | null;
  proveedores: ProveedoresSheetData | null;
  ligado: LigadoSheetData | null;
  mercaderias: MercaderiasSheetData | null;
  isSyncing: boolean;
  syncError: string | null;
  needsAuth: boolean;
  lastSyncedAt: string | null;
  refreshFromSheets: (explicitToken?: string) => Promise<void>;
  connectGoogleAndSync: () => Promise<void>;
}

export function useOperativosSheets(autoSyncIfMissing = false): OperativosSheetsState {
  const [credito, setCredito] = useState<CarteraCreditoSheetData | null>(null);
  const [inventario, setInventario] = useState<InventarioCtoVtasSheetData | null>(null);
  const [proveedores, setProveedores] = useState<ProveedoresSheetData | null>(null);
  const [ligado, setLigado] = useState<LigadoSheetData | null>(null);
  const [mercaderias, setMercaderias] = useState<MercaderiasSheetData | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const lastSyncedTokenRef = useRef<string>('');
  const hasAnyCachedRef = useRef<boolean>(false);

  const hydrateFromCache = useCallback(async () => {
    const [c, inv, p, l, m] = await Promise.all([
      loadCachedCredito(),
      loadCachedInventario(),
      loadCachedProveedores(),
      loadCachedLigado(),
      loadCachedMercaderias(),
    ]);
    if (c?.data) setCredito(c.data);
    if (inv?.data) setInventario(inv.data);
    if (p?.data) setProveedores(p.data);
    if (l?.data) setLigado(l.data);
    if (m?.data) setMercaderias(m.data);

    const latestSync = c?.syncedAt || inv?.syncedAt || p?.syncedAt || l?.syncedAt || m?.syncedAt || null;
    if (latestSync) setLastSyncedAt(latestSync);

    const hasAll = Boolean(c?.data && inv?.data && p?.data && l?.data && m?.data);
    hasAnyCachedRef.current = Boolean(c?.data || inv?.data || p?.data || l?.data || m?.data);
    return hasAll;
  }, []);

  const refreshFromSheets = useCallback(async (explicitToken?: string) => {
    setIsSyncing(true);
    setSyncError(null);
    try {
      let tokenToUse = explicitToken;
      if (tokenToUse === undefined) {
        const valid = await ensureValidGoogleToken({ allowInteractive: false });
        tokenToUse = valid?.accessToken || '';
      }

      try {
        const bundle = await syncOperativosFromGoogleSheets(tokenToUse || undefined);
        lastSyncedTokenRef.current = tokenToUse || '';
        await saveCachedOperativosBundle(bundle);
        if (bundle.credito) setCredito(bundle.credito);
        if (bundle.inventario) setInventario(bundle.inventario);
        if (bundle.proveedores) setProveedores(bundle.proveedores);
        if (bundle.ligado) setLigado(bundle.ligado);
        if (bundle.mercaderias) setMercaderias(bundle.mercaderias);
        setLastSyncedAt(bundle.syncedAt);
        setNeedsAuth(false);
        if (bundle.warnings.length > 0) {
          setSyncError(bundle.warnings.join(' · '));
        }
      } catch (firstErr: unknown) {
        if (
          firstErr instanceof OperativosSheetsAuthRequiredError &&
          firstErr.reason === 'token_expired'
        ) {
          invalidateExpiredGoogleToken();
        }
        throw firstErr;
      }
    } catch (err: unknown) {
      if (err instanceof OperativosSheetsAuthRequiredError) {
        setNeedsAuth(err.reason !== 'permission_denied');
        setSyncError(err.message);
      } else {
        setSyncError(
          err instanceof Error
            ? err.message
            : 'No se pudo cargar la información desde Google Sheets.'
        );
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const connectGoogleAndSync = useCallback(async () => {
    setIsSyncing(true);
    setSyncError(null);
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
        await refreshFromSheets(authRes.accessToken);
      } else {
        setIsSyncing(false);
      }
    } catch (err: unknown) {
      setIsSyncing(false);
      const msg = err instanceof Error ? err.message : String(err || '');
      if (msg !== 'POPUP_CLOSED') {
        setSyncError(msg || 'No se pudo autenticar con Google.');
      }
    }
  }, [refreshFromSheets]);

  useEffect(() => {
    let active = true;
    (async () => {
      const hasAll = await hydrateFromCache();
      if (!active) return;
      if (autoSyncIfMissing && !hasAll) {
        void refreshFromSheets();
      }
    })();

    const unsubs = [
      subscribeLinkedSheetsCache('credito', () => {
        void hydrateFromCache();
      }),
      subscribeLinkedSheetsCache('inventario', () => {
        void hydrateFromCache();
      }),
      subscribeLinkedSheetsCache('proveedores', () => {
        void hydrateFromCache();
      }),
      subscribeLinkedSheetsCache('ligado', () => {
        void hydrateFromCache();
      }),
      subscribeLinkedSheetsCache('mercaderias', () => {
        void hydrateFromCache();
      }),
    ];

    return () => {
      active = false;
      unsubs.forEach((u) => u());
    };
  }, [hydrateFromCache, autoSyncIfMissing, refreshFromSheets]);

  useEffect(() => {
    return subscribeDriveAuthChange((cfg) => {
      const validToken = isDriveTokenValid(cfg) ? cfg.accessToken.trim() : '';
      if (validToken && (!hasAnyCachedRef.current || validToken !== lastSyncedTokenRef.current)) {
        void refreshFromSheets(validToken);
      }
    });
  }, [refreshFromSheets]);

  return {
    credito,
    inventario,
    proveedores,
    ligado,
    mercaderias,
    isSyncing,
    syncError,
    needsAuth,
    lastSyncedAt,
    refreshFromSheets,
    connectGoogleAndSync,
  };
}
