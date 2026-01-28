
export interface AhpResult {
  weights: number[];
  lambdaMax: number;
  consistencyIndex: number;
  consistencyRatio: number;
  isConsistent: boolean;
}

export interface Item {
  id: string;
  name: string;
}

export interface Indicator extends Item {
  // Indicator specific props if any
}

export interface Criterion extends Item {
  indicators: Indicator[];
}

export interface Expert {
  id: string;
  name: string;
  matrix: number[][]; // Main Criteria Layer Matrix
  indicatorMatrices: { [criterionId: string]: number[][] }; // Risk Indicator Layer Matrices keyed by Criterion ID
  enabled: boolean;
}

export enum AiStatus {
  IDLE = 'IDLE',
  LOADING = 'LOADING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR'
}
