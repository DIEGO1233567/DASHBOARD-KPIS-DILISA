export interface MatrizCreditoRowGlobal {
  id: string;
  concepto: string;
  promedioGlobal: number | null | '-';
  factor5Pct: number | string | null | '-';
  rango: number | null | '-';
  promedio1Q: number | null | '-';
  promedio2Q: number | null | '-';
  rowType: 'sistema_credito' | 'partidas_header' | 'detail' | 'divider' | 'total_sistema' | 'tarjeta_garantizada' | 'saldo_sap' | 'diferencia';
}

export const MATRIZ_CREDITO_ROWS_GLOBAL: MatrizCreditoRowGlobal[] = [
  // 1. SALDO DE CRÉDITO
  {
    id: 'saldo-de-credito-global',
    concepto: 'SALDO DE CREDITO',
    promedioGlobal: 73200982405,
    factor5Pct: null,
    rango: null,
    promedio1Q: null,
    promedio2Q: null,
    rowType: 'sistema_credito',
  },

  // 2. PARTIDAS EN CONCILIACIÓN (Fila de agrupación / resumen)
  {
    id: 'partidas-conciliacion-global',
    concepto: 'PARTIDAS EN CONCILIACIÓN',
    promedioGlobal: -17044487,
    factor5Pct: -852224,
    rango: -17896711,
    promedio1Q: -14362157,
    promedio2Q: -19726818,
    rowType: 'partidas_header',
  },

  // 3. TOTAL REJECT RE-ENTRY R-15
  {
    id: 'reject-reentry-r15-global',
    concepto: 'TOTAL REJECT RE-ENTRY R-15',
    promedioGlobal: -19837347,
    factor5Pct: -991867,
    rango: -20829214,
    promedio1Q: -19208548,
    promedio2Q: -20466145,
    rowType: 'detail',
  },

  // 4. REJECT RE-ENTRY BATCHES ASMW Y GENERADOS R15
  {
    id: 'reject-batches-asmw-global',
    concepto: 'REJECT RE-ENTRY BATCHES ASMW Y GENERADOS R15',
    promedioGlobal: 869363,
    factor5Pct: 43468,
    rango: 912831,
    promedio1Q: 1014642,
    promedio2Q: 724085,
    rowType: 'detail',
  },

  // 5. TOTAL WAREHOUSED TRANSACTIONS R-33
  {
    id: 'warehoused-transactions-global',
    concepto: 'TOTAL WAREHOUSED TRANSACTIONS R-33',
    promedioGlobal: 928272,
    factor5Pct: 46414,
    rango: 974685,
    promedio1Q: 2637144,
    promedio2Q: -780601,
    rowType: 'detail',
  },

  // 6. R-15 ASMW Y GENERADOS
  {
    id: 'r15-asmw-global',
    concepto: 'R-15 ASMW Y GENERADOS',
    promedioGlobal: '-',
    factor5Pct: '-',
    rango: '-',
    promedio1Q: '-',
    promedio2Q: '-',
    rowType: 'detail',
  },

  // 7. ASMW RECHAZADO
  {
    id: 'asmw-rechazado-global',
    concepto: 'ASMW RECHAZADO',
    promedioGlobal: '-',
    factor5Pct: '-',
    rango: '-',
    promedio1Q: '-',
    promedio2Q: '-',
    rowType: 'detail',
  },

  // 8. ESTACIONAMIENTOS
  {
    id: 'estacionamientos-global',
    concepto: 'ESTACIONAMIENTOS',
    promedioGlobal: 21865,
    factor5Pct: 1093,
    rango: 22958,
    promedio1Q: 21474,
    promedio2Q: 22256,
    rowType: 'detail',
  },

  // 9. CORRECCIÓN A CUENTAS CLIENTES POR DIF EN BOLETAS LIBERADAS WB
  {
    id: 'correccion-cuentas-global',
    concepto: 'CORRECCIÓN A CUENTAS CLIENTES POR DIF EN BOLETAS LIBERADAS WB',
    promedioGlobal: '-',
    factor5Pct: '-',
    rango: '-',
    promedio1Q: '-',
    promedio2Q: '-',
    rowType: 'detail',
  },

  // 10. ENTRADAS Y SALIDAS WB (PDM)
  {
    id: 'entradas-salidas-wb-global',
    concepto: 'ENTRADAS Y SALIDAS WB (PDM)',
    promedioGlobal: 1006148,
    factor5Pct: 50307,
    rango: 1056455,
    promedio1Q: 1174476,
    promedio2Q: 837819,
    rowType: 'detail',
  },

  // 11. PARTIDAS EN CONCILIACIÓN CONTROL DE INGRESOS
  {
    id: 'control-ingresos-global',
    concepto: 'PARTIDAS EN CONCILIACIÓN CONTROL DE INGRESOS',
    promedioGlobal: -32788,
    factor5Pct: -1639,
    rango: -34427,
    promedio1Q: -1344,
    promedio2Q: -64231,
    rowType: 'detail',
  },

  // 12. Renglón divisor
  {
    id: 'divider-global',
    concepto: '',
    promedioGlobal: '-',
    factor5Pct: '-',
    rango: '-',
    promedio1Q: '-',
    promedio2Q: '-',
    rowType: 'divider',
  },

  // 13. TOTAL SISTEMA CRÉDITO
  {
    id: 'total-sistema-credito-global',
    concepto: 'TOTAL SISTEMA CREDITO',
    promedioGlobal: 73044100753,
    factor5Pct: '-0.22%',
    rango: null,
    promedio1Q: null,
    promedio2Q: null,
    rowType: 'total_sistema',
  },

  // TARJETA GARANTIZADA
  {
    id: 'tarjeta-garantizada-global',
    concepto: 'TARJETA GARANTIZADA',
    promedioGlobal: -139837165,
    factor5Pct: null,
    rango: null,
    promedio1Q: -139345796,
    promedio2Q: -140479514,
    rowType: 'tarjeta_garantizada',
  },

  // 14. SALDO CONTABILIDAD (SAP)
  {
    id: 'saldo-contabilidad-sap-global',
    concepto: 'SALDO CONTABILIDAD (SAP)',
    promedioGlobal: 73044100753,
    factor5Pct: null,
    rango: null,
    promedio1Q: null,
    promedio2Q: null,
    rowType: 'saldo_sap',
  },

  // 15. DIFERENCIA
  {
    id: 'diferencia-global',
    concepto: 'DIFERENCIA',
    promedioGlobal: '-',
    factor5Pct: null,
    rango: null,
    promedio1Q: null,
    promedio2Q: null,
    rowType: 'diferencia',
  },
];

export function formatGlobalValue(
  val: number | string | null | undefined,
  unit: 'miles' | 'exactos' = 'miles'
): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'string') {
    const isParens = val.startsWith('(') && val.endsWith(')');
    const isMinus = val.startsWith('-');
    if (isParens || isMinus) {
      const clean = val.replace(/[()]/g, '').replace(/^-/, '').trim();
      return `(${clean})`;
    }
    return val;
  }
  if (val === 0) return '-';

  const isNegative = val < 0;
  const abs = Math.abs(val);
  const scaled = unit === 'miles' ? abs / 1000 : abs;
  const rounded = Math.round(scaled);
  const formatted = rounded.toLocaleString('en-US');
  if (isNegative) {
    return `(${formatted})`;
  }
  return formatted;
}
