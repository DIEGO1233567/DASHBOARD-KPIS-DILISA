export interface PeriodoData {
  creditoLiverpool: number | null | '-';
  visaLiverpool: number | null | '-';
  visaSbb: number | null | '-';
  creditoSbb: number | null | '-';
  minipagos: number | null | '-';
  total: number | null | '-';
}

export interface MatrizCreditoRow {
  id: string;
  concepto: string;
  enero: PeriodoData;
  febrero: PeriodoData;
  marzo: PeriodoData;
  promedioQ1?: number | null | '-';
  // Campos retrocompatibles por defecto referenciando ENERO
  creditoLiverpool?: number | null | '-';
  visaLiverpool?: number | null | '-';
  visaSbb?: number | null | '-';
  creditoSbb?: number | null | '-';
  minipagos?: number | null | '-';
  total?: number | null | '-';
  rowType?: 'sistema_credito' | 'partidas_header' | 'detail' | 'total_sistema' | 'tarjeta_garantizada' | 'saldo_sap' | 'diferencia';
}

export const MATRIZ_CREDITO_ROWS: MatrizCreditoRow[] = [
  // 1. SALDO DE CREDITO (Fila destacada en rosa claro)
  {
    id: 'saldo-de-credito',
    concepto: 'SALDO DE CREDITO',
    enero: {
      creditoLiverpool: 54841000726.13,
      visaLiverpool: 17111452708.58,
      visaSbb: 948550231.55,
      creditoSbb: 4091419304.93,
      minipagos: 135465793.75,
      total: 77127888764.94,
    },
    febrero: {
      creditoLiverpool: 50502463459.81,
      visaLiverpool: 16374995329.03,
      visaSbb: 930111933.20,
      creditoSbb: 3826425578.40,
      minipagos: 133842565.05,
      total: 71767838865.49,
    },
    marzo: {
      creditoLiverpool: 48119589562.04,
      visaLiverpool: 16033827423.02,
      visaSbb: 926182484.51,
      creditoSbb: 3631258222.20,
      minipagos: 132825779.11,
      total: 68843683470.88,
    },
    promedioQ1: 72579803700.44,
    creditoLiverpool: 54841000726.13,
    visaLiverpool: 17111452708.58,
    visaSbb: 948550231.55,
    creditoSbb: 4091419304.93,
    minipagos: 135465793.75,
    total: 77127888764.94,
    rowType: 'sistema_credito'
  },
  // 2. PARTIDAS EN CONCILIACIÓN (Fila de agrupación / resumen)
  {
    id: 'partidas-conciliacion',
    concepto: 'PARTIDAS EN CONCILIACIÓN',
    enero: {
      creditoLiverpool: -7865747.11,
      visaLiverpool: -2433886.62,
      visaSbb: -66607.12,
      creditoSbb: -2433444.26,
      minipagos: -32001.96,
      total: -12831687.07,
    },
    febrero: {
      creditoLiverpool: -12632685.34,
      visaLiverpool: -2378316.03,
      visaSbb: -160899.32,
      creditoSbb: -2991098.80,
      minipagos: -7440.08,
      total: -18170439.57,
    },
    marzo: {
      creditoLiverpool: -7290781.66,
      visaLiverpool: -2370443.32,
      visaSbb: -68323.65,
      creditoSbb: -2323514.23,
      minipagos: -31281.64,
      total: -12084344.50,
    },
    promedioQ1: -14362157,
    creditoLiverpool: -7865747.11,
    visaLiverpool: -2433886.62,
    visaSbb: -66607.12,
    creditoSbb: -2433444.26,
    minipagos: -32001.96,
    total: -12831687.07,
    rowType: 'partidas_header'
  },
  // --- RENGLONES DE DETALLE (AGRUPABLES / DESAGRUPABLES) ---
  {
    id: 'total-reject-reentry-r15',
    concepto: 'TOTAL REJECT RE-ENTRY R-15',
    enero: {
      creditoLiverpool: -11668021.30,
      visaLiverpool: -3203997.07,
      visaSbb: -80278.37,
      creditoSbb: -2509463.55,
      minipagos: -23076.33,
      total: -17484836.62,
    },
    febrero: {
      creditoLiverpool: -16691554.04,
      visaLiverpool: -4119341.77,
      visaSbb: -209534.88,
      creditoSbb: -2849342.76,
      minipagos: -26532.10,
      total: -23896305.55,
    },
    marzo: {
      creditoLiverpool: -11064782.10,
      visaLiverpool: -2704345.11,
      visaSbb: -90578.48,
      creditoSbb: -2350976.47,
      minipagos: -33821.06,
      total: -16244503.22,
    },
    promedioQ1: -19208548.46,
    creditoLiverpool: -11668021.30,
    visaLiverpool: -3203997.07,
    visaSbb: -80278.37,
    creditoSbb: -2509463.55,
    minipagos: -23076.33,
    total: -17484836.62,
    rowType: 'detail'
  },
  {
    id: 'reject-reentry-batches',
    concepto: 'REJECT RE-ENTRY BATCHES ASMW Y GENERADOS R15',
    enero: {
      creditoLiverpool: 299786.96,
      visaLiverpool: 765727.45,
      visaSbb: 13671.25,
      creditoSbb: 10102.91,
      minipagos: 7366.00,
      total: 1096654.57,
    },
    febrero: {
      creditoLiverpool: 254777.23,
      visaLiverpool: 1039398.29,
      visaSbb: 38189.51,
      creditoSbb: 3594.10,
      minipagos: 7256.84,
      total: 1343215.97,
    },
    marzo: {
      creditoLiverpool: 243264.95,
      visaLiverpool: 330199.39,
      visaSbb: 22254.83,
      creditoSbb: 768.41,
      minipagos: 7567.00,
      total: 604054.58,
    },
    promedioQ1: 1014642,
    creditoLiverpool: 299786.96,
    visaLiverpool: 765727.45,
    visaSbb: 13671.25,
    creditoSbb: 10102.91,
    minipagos: 7366.00,
    total: 1096654.57,
    rowType: 'detail'
  },
  {
    id: 'total-warehoused-transactions',
    concepto: 'TOTAL WAREHOUSED TRANSACTIONS R-33',
    enero: {
      creditoLiverpool: 2324892.15,
      visaLiverpool: '-',
      visaSbb: '-',
      creditoSbb: 58287.29,
      minipagos: -16291.63,
      total: 2366887.81,
    },
    febrero: {
      creditoLiverpool: 2590494.66,
      visaLiverpool: 696088.45,
      visaSbb: 10446.05,
      creditoSbb: -143496.12,
      minipagos: 11835.18,
      total: 3165368.22,
    },
    marzo: {
      creditoLiverpool: 2344174.96,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: 40029.15,
      minipagos: -5027.48,
      total: 2379176.63,
    },
    promedioQ1: 2637144,
    creditoLiverpool: 2324892.15,
    visaLiverpool: '-',
    visaSbb: '-',
    creditoSbb: 58287.29,
    minipagos: -16291.63,
    total: 2366887.81,
    rowType: 'detail'
  },
  {
    id: 'r15-asmw-generados',
    concepto: 'R-15 ASMW Y GENERADOS',
    enero: {
      creditoLiverpool: null,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: '-',
    },
    febrero: {
      creditoLiverpool: null,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    marzo: {
      creditoLiverpool: null,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    promedioQ1: '-',
    creditoLiverpool: null,
    visaLiverpool: null,
    visaSbb: null,
    creditoSbb: null,
    minipagos: null,
    total: '-',
    rowType: 'detail'
  },
  {
    id: 'asmw-rechazado',
    concepto: 'ASMW RECHAZADO',
    enero: {
      creditoLiverpool: null,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: '-',
    },
    febrero: {
      creditoLiverpool: null,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    marzo: {
      creditoLiverpool: null,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    promedioQ1: '-',
    creditoLiverpool: null,
    visaLiverpool: null,
    visaSbb: null,
    creditoSbb: null,
    minipagos: null,
    total: '-',
    rowType: 'detail'
  },
  {
    id: 'estacionamientos',
    concepto: 'ESTACIONAMIENTOS',
    enero: {
      creditoLiverpool: 19337.00,
      visaLiverpool: 4088.00,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 23425.00,
    },
    febrero: {
      creditoLiverpool: 19598.00,
      visaLiverpool: 5244.00,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 24842.00,
    },
    marzo: {
      creditoLiverpool: 13409.00,
      visaLiverpool: 2745.00,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 16154.00,
    },
    promedioQ1: 21474,
    creditoLiverpool: 19337.00,
    visaLiverpool: 4088.00,
    visaSbb: null,
    creditoSbb: null,
    minipagos: null,
    total: 23425.00,
    rowType: 'detail'
  },
  {
    id: 'correccion-cuentas-clientes',
    concepto: 'CORRECCIÓN A CUENTAS CLIENTES POR DIF EN BOLETA',
    enero: {
      creditoLiverpool: '-',
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: null,
    },
    febrero: {
      creditoLiverpool: 0.00,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    marzo: {
      creditoLiverpool: 0.00,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    promedioQ1: '-',
    creditoLiverpool: '-',
    visaLiverpool: null,
    visaSbb: null,
    creditoSbb: null,
    minipagos: null,
    total: null,
    rowType: 'detail'
  },
  {
    id: 'entradas-salidas-wb',
    concepto: 'ENTRADAS Y SALIDAS WB  (PDM)',
    enero: {
      creditoLiverpool: 1155855.08,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 1155855.08,
    },
    febrero: {
      creditoLiverpool: 1193998.81,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 1193998.81,
    },
    marzo: {
      creditoLiverpool: 1173573.86,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 1173573.86,
    },
    promedioQ1: 1174476,
    creditoLiverpool: 1155855.08,
    visaLiverpool: null,
    visaSbb: null,
    creditoSbb: null,
    minipagos: null,
    total: 1155855.08,
    rowType: 'detail'
  },
  {
    id: 'partidas-control-ingresos',
    concepto: 'PARTIDAS EN CONCILIACIÓN CONTROL DE INGRESOS',
    enero: {
      creditoLiverpool: 2403.00,
      visaLiverpool: 295.00,
      visaSbb: '-',
      creditoSbb: 7629.09,
      minipagos: '-',
      total: 10327.09,
    },
    febrero: {
      creditoLiverpool: 0.00,
      visaLiverpool: 295.00,
      visaSbb: 0.00,
      creditoSbb: -1854.02,
      minipagos: 0.00,
      total: -1559.02,
    },
    marzo: {
      creditoLiverpool: -422.33,
      visaLiverpool: 957.40,
      visaSbb: 0.00,
      creditoSbb: -13335.32,
      minipagos: -0.10,
      total: -12800.35,
    },
    promedioQ1: -1344,
    creditoLiverpool: 2403.00,
    visaLiverpool: 295.00,
    visaSbb: '-',
    creditoSbb: 7629.09,
    minipagos: '-',
    total: 10327.09,
    rowType: 'detail'
  },
  // --- CIERRE DE CONCILIACIÓN ---
  {
    id: 'total-sistema-credito',
    concepto: 'TOTAL SISTEMA CRÉDITO',
    enero: {
      creditoLiverpool: 54692342984.05,
      visaLiverpool: 17109018821.96,
      visaSbb: 948483624.43,
      creditoSbb: 4088985860.67,
      minipagos: 135433791.79,
      total: 76974265082.90,
    },
    febrero: {
      creditoLiverpool: 50349569115.50,
      visaLiverpool: 16372617013.00,
      visaSbb: 929951033.88,
      creditoSbb: 3823434479.60,
      minipagos: 133835124.97,
      total: 71609406766.95,
    },
    marzo: {
      creditoLiverpool: 47972952984.38,
      visaLiverpool: 16031456979.70,
      visaSbb: 926114160.86,
      creditoSbb: 3628934707.97,
      minipagos: 132794497.47,
      total: 68692253330.38,
    },
    promedioQ1: 72425308393.41,
    creditoLiverpool: 54692342984.05,
    visaLiverpool: 17109018821.96,
    visaSbb: 948483624.43,
    creditoSbb: 4088985860.67,
    minipagos: 135433791.79,
    total: 76974265082.90,
    rowType: 'total_sistema'
  },
  {
    id: 'tarjeta-garantizada',
    concepto: 'TARJETA GARANTIZADA',
    enero: {
      creditoLiverpool: -140791994.97,
      visaLiverpool: 0.00,
      visaSbb: 0.00,
      creditoSbb: 0.00,
      minipagos: 0.00,
      total: -140791994.97,
    },
    febrero: {
      creditoLiverpool: -140261658.97,
      visaLiverpool: 0.00,
      visaSbb: 0.00,
      creditoSbb: 0.00,
      minipagos: 0.00,
      total: -140261658.97,
    },
    marzo: {
      creditoLiverpool: -139345796.00,
      visaLiverpool: 0.00,
      visaSbb: 0.00,
      creditoSbb: 0.00,
      minipagos: 0.00,
      total: -139345796.00,
    },
    promedioQ1: -139345796.00,
    creditoLiverpool: -140791994.97,
    visaLiverpool: 0.00,
    visaSbb: 0.00,
    creditoSbb: 0.00,
    minipagos: 0.00,
    total: -140791994.97,
    rowType: 'tarjeta_garantizada'
  },
  {
    id: 'saldo-contabilidad-sap',
    concepto: 'SALDO CONTABILIDAD (SAP)',
    enero: {
      creditoLiverpool: 54692342984.05,
      visaLiverpool: 17109018821.96,
      visaSbb: 948483624.43,
      creditoSbb: 4088985860.67,
      minipagos: 135433791.79,
      total: 76974265082.90,
    },
    febrero: {
      creditoLiverpool: 50349569115.50,
      visaLiverpool: 16372617013.00,
      visaSbb: 929951033.88,
      creditoSbb: 3823434479.60,
      minipagos: 133835124.97,
      total: 71609406766.95,
    },
    marzo: {
      creditoLiverpool: 47972952984.38,
      visaLiverpool: 16031456979.70,
      visaSbb: 926114160.86,
      creditoSbb: 3628934707.97,
      minipagos: 132794497.47,
      total: 68692253330.38,
    },
    promedioQ1: 72425308393.41,
    creditoLiverpool: 54692342984.05,
    visaLiverpool: 17109018821.96,
    visaSbb: 948483624.43,
    creditoSbb: 4088985860.67,
    minipagos: 135433791.79,
    total: 76974265082.90,
    rowType: 'saldo_sap'
  },
  {
    id: 'diferencia',
    concepto: 'DIFERENCIA',
    enero: {
      creditoLiverpool: 0.00,
      visaLiverpool: 0.00,
      visaSbb: 0.00,
      creditoSbb: 0.00,
      minipagos: 0.00,
      total: 0.00,
    },
    febrero: {
      creditoLiverpool: 0.00,
      visaLiverpool: 0.00,
      visaSbb: 0.00,
      creditoSbb: 0.00,
      minipagos: 0.00,
      total: 0.00,
    },
    marzo: {
      creditoLiverpool: 0.00,
      visaLiverpool: 0.00,
      visaSbb: 0.00,
      creditoSbb: 0.00,
      minipagos: 0.00,
      total: 0.00,
    },
    promedioQ1: 0.00,
    creditoLiverpool: 0.00,
    visaLiverpool: 0.00,
    visaSbb: 0.00,
    creditoSbb: 0.00,
    minipagos: 0.00,
    total: 0.00,
    rowType: 'diferencia'
  }
];

export const formatCurrency2Dec = (
  val: number | null | '-' | undefined,
  unit: 'miles' | 'exactos' = 'miles'
): string => {
  if (val === null || val === undefined) return '';
  if (val === '-') return '-';
  if (val === 0) return '0.00';
  const isNegative = val < 0;
  const abs = Math.abs(val);
  const scaled = unit === 'miles' ? abs / 1000 : abs;
  const formattedAbs = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(scaled);
  return isNegative ? `(${formattedAbs})` : formattedAbs;
};

export const formatPromedioValue = (
  val: number | null | '-' | undefined,
  unit: 'miles' | 'exactos' = 'miles'
): string => {
  if (val === null || val === undefined || val === '-') return '-';
  if (val === 0) return '0.00';
  const isNegative = val < 0;
  const abs = Math.abs(val);
  const scaled = unit === 'miles' ? abs / 1000 : abs;
  const rounded = Math.round(scaled);
  const formattedAbs = rounded.toLocaleString('en-US');
  if (isNegative) {
    return `(${formattedAbs})`;
  }
  return formattedAbs;
};
