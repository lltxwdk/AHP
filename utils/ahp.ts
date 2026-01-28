import { AhpResult } from '../types';

// Random Consistency Index (RI) table for n=1 to 10
const RI_DICT: { [key: number]: number } = {
  1: 0,
  2: 0,
  3: 0.52,
  4: 0.89,
  5: 1.12,
  6: 1.26,
  7: 1.36,
  8: 1.41,
  9: 1.46,
  10: 1.49
};

// Calculate Geometric Mean of multiple matrices (Group AHP)
export const aggregateMatrices = (matrices: number[][][]): number[][] => {
  if (matrices.length === 0) return [];
  const n = matrices[0].length;
  const aggregated = Array(n).fill(0).map(() => Array(n).fill(0));
  
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let product = 1;
      for (const matrix of matrices) {
        product *= matrix[i][j];
      }
      // Geometric mean: nth root of the product
      aggregated[i][j] = Math.pow(product, 1 / matrices.length);
    }
  }
  return aggregated;
};

export const calculateAhpWeights = (matrix: number[][]): AhpResult => {
  const n = matrix.length;
  
  if (n === 0) {
    return {
      weights: [],
      lambdaMax: 0,
      consistencyIndex: 0,
      consistencyRatio: 0,
      isConsistent: true
    };
  }

  // 1. Column Normalization
  const colSums = new Array(n).fill(0);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      colSums[j] += matrix[i][j];
    }
  }

  // Create normalized matrix
  const normalizedMatrix = matrix.map(row => 
    row.map((val, colIndex) => val / colSums[colIndex])
  );

  // 2. Row Sum & Average (Weights)
  const weights = normalizedMatrix.map(row => {
    const rowSum = row.reduce((sum, val) => sum + val, 0);
    return rowSum / n;
  });

  // 3. Calculate Lambda Max
  const Aw = matrix.map(row => {
    return row.reduce((sum, val, colIndex) => sum + (val * weights[colIndex]), 0);
  });

  let lambdaMaxSum = 0;
  for (let i = 0; i < n; i++) {
    if (weights[i] !== 0) {
        lambdaMaxSum += Aw[i] / (n * weights[i]);
    }
  }
  const lambdaMax = lambdaMaxSum;

  // 4. Consistency Check
  const ci = (lambdaMax - n) / (Math.max(n - 1, 1)); 
  const ri = RI_DICT[n] !== undefined ? RI_DICT[n] : 1.49;
  
  const cr = ri !== 0 ? ci / ri : 0;

  return {
    weights,
    lambdaMax,
    consistencyIndex: ci,
    consistencyRatio: cr,
    isConsistent: cr < 0.1
  };
};

// Helper to format fractional inputs or decimals
export const formatNumber = (num: number): string => {
  if (Math.abs(num - Math.round(num)) < 0.0001) return Math.round(num).toString();
  if (Math.abs(num - 0.5) < 0.0001) return "1/2";
  if (Math.abs(num - 0.3333) < 0.0001) return "1/3";
  if (Math.abs(num - 0.25) < 0.0001) return "1/4";
  if (Math.abs(num - 0.2) < 0.0001) return "1/5";
  if (Math.abs(num - 0.1666) < 0.0001) return "1/6";
  if (Math.abs(num - 0.1428) < 0.0001) return "1/7";
  if (Math.abs(num - 0.125) < 0.0001) return "1/8";
  if (Math.abs(num - 0.1111) < 0.0001) return "1/9";
  // Support up to 4 decimal places, removing unnecessary trailing zeros
  return parseFloat(num.toFixed(4)).toString();
};

export const parseInput = (input: string): number => {
  // Replace Chinese punctuation if user types them by accident
  const normalized = input.replace('，', ',').replace('。', '.').replace('／', '/');
  
  if (normalized.includes('/')) {
    const [num, den] = normalized.split('/');
    return parseFloat(num) / parseFloat(den);
  }
  return parseFloat(normalized);
};