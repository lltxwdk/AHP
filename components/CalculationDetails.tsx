import React, { useMemo } from 'react';
import { AhpResult, Item } from '../types';

interface CalculationDetailsProps {
  matrix: number[][];
  items: Item[]; // Changed from criteria to items
  result: AhpResult;
}

const CalculationDetails: React.FC<CalculationDetailsProps> = ({ matrix, items, result }) => {
  // Calculations logic duplicated for display purposes
  const colSums = useMemo(() => {
      if (!matrix || matrix.length === 0) return [];
      return matrix[0].map((_, colIndex) => matrix.reduce((sum, row) => sum + row[colIndex], 0));
  }, [matrix]);

  const normalizedMatrix = useMemo(() => {
      if (!matrix || matrix.length === 0) return [];
      return matrix.map(row => row.map((val, colIndex) => val / (colSums[colIndex] || 1)));
  }, [matrix, colSums]);
  
  const normRowSums = useMemo(() => {
      return normalizedMatrix.map(row => row.reduce((a, b) => a + b, 0));
  }, [normalizedMatrix]);

  // Calculate Aw vector and ratios for Lambda Max display
  const lambdaDetails = useMemo(() => {
      if (!matrix || matrix.length === 0 || result.weights.length === 0) return [];
      
      const Aw = matrix.map(row => 
        row.reduce((sum, val, j) => sum + val * result.weights[j], 0)
      );

      const ratios = Aw.map((val, i) => result.weights[i] !== 0 ? val / result.weights[i] : 0);
      
      return Aw.map((val, i) => ({
          aw: val,
          ratio: ratios[i]
      }));
  }, [matrix, result.weights]);

  if (!matrix || matrix.length === 0) return null;

  const handleExportExcel = () => {
    let html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8"></head>
      <body>
      <h2>AHP 计算过程详细报表</h2>
      
      <h3>1. 原始判断矩阵 (Original Matrix)</h3>
      <table border="1">
        <thead><tr><th>因素</th>${items.map(c => `<th>${c.name}</th>`).join('')}</tr></thead>
        <tbody>
          ${matrix.map((row, i) => `
            <tr>
              <td><b>${items[i]?.name}</b></td>
              ${row.map(val => `<td>${val.toFixed(4)}</td>`).join('')}
            </tr>
          `).join('')}
          <tr>
            <td><b>列总和 (Sum)</b></td>
            ${colSums.map(sum => `<td><b>${sum.toFixed(4)}</b></td>`).join('')}
          </tr>
        </tbody>
      </table>

      <h3>2. 列向量归一化 (Column Normalization)</h3>
      <p>公式: b_ij = a_ij / Sum(a_kj)</p>
      <table border="1">
        <thead><tr><th>因素</th>${items.map(c => `<th>${c.name}</th>`).join('')}</tr></thead>
        <tbody>
          ${normalizedMatrix.map((row, i) => `
            <tr>
              <td>${items[i]?.name}</td>
              ${row.map(val => `<td>${val.toFixed(4)}</td>`).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>

      <h3>3. 权重向量计算 (Weight Vector)</h3>
      <p>公式: w_i = Sum(b_ij) / n</p>
      <table border="1">
        <thead><tr><th>因素</th><th>行和 (Row Sum)</th><th>权重 (Weight)</th></tr></thead>
        <tbody>
          ${normRowSums.map((sum, i) => `
            <tr>
              <td>${items[i]?.name}</td>
              <td>${sum.toFixed(4)}</td>
              <td><b>${(sum / items.length).toFixed(4)}</b></td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <h3>4. 最大特征值计算过程 (Max Eigenvalue Calculation)</h3>
      <p>公式: Aw_i = Sum(a_ij * w_j), Lambda_max = (1/n) * Sum(Aw_i / w_i)</p>
      <table border="1">
        <thead><tr><th>因素</th><th>权重 (w_i)</th><th>Aw_i</th><th>Aw_i / w_i</th></tr></thead>
        <tbody>
          ${lambdaDetails.map((d, i) => `
            <tr>
              <td>${items[i]?.name}</td>
              <td>${result.weights[i].toFixed(4)}</td>
              <td>${d.aw.toFixed(4)}</td>
              <td>${d.ratio.toFixed(4)}</td>
            </tr>
          `).join('')}
           <tr>
              <td colspan="3" align="right"><b>Sum (Aw_i / w_i)</b></td>
              <td><b>${lambdaDetails.reduce((a, b) => a + b.ratio, 0).toFixed(4)}</b></td>
           </tr>
           <tr>
              <td colspan="3" align="right"><b>Lambda Max (Average)</b></td>
              <td><b>${result.lambdaMax.toFixed(4)}</b></td>
           </tr>
        </tbody>
      </table>

      <h3>5. 一致性检验结果 (Consistency Check)</h3>
      <ul>
        <li>CI (Consistency Index) = ${result.consistencyIndex.toFixed(5)}</li>
        <li>RI (Random Index) = ${items.length <= 10 ? (result.consistencyIndex / (result.consistencyRatio || 1)).toFixed(2) : 'N/A'}</li>
        <li>CR (Consistency Ratio) = <b>${result.consistencyRatio.toFixed(4)}</b> (${result.isConsistent ? 'PASS' : 'FAIL'})</li>
      </ul>

      </body></html>
    `;

    const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AHP_Calculation_Detail_${new Date().toISOString().slice(0,10)}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
            <div>
                <h3 className="text-lg font-bold text-slate-800">计算过程详解</h3>
                <p className="text-xs text-slate-500 mt-1">从原始矩阵到权重向量的完整推导过程</p>
            </div>
            <button 
                onClick={handleExportExcel}
                className="px-3 py-1.5 text-xs bg-white text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-brand-600 transition-colors shadow-sm flex items-center gap-2 font-medium"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                导出计算明细
            </button>
        </div>
        
        <div className="p-6 grid grid-cols-1 xl:grid-cols-2 gap-8">
            {/* Left Column: Matrix Operations */}
            <div className="space-y-8">
                 {/* Step 1 */}
                <div className="space-y-3">
                    <h4 className="text-sm font-bold text-brand-700 flex items-center gap-2">
                        <span className="w-6 h-6 rounded bg-brand-100 text-brand-600 flex items-center justify-center text-xs">1</span>
                        列向量归一化 (Column Normalization)
                    </h4>
                    <div className="bg-slate-100 p-2 rounded text-[10px] font-mono text-slate-600 border border-slate-200 ml-8 overflow-x-auto">
                        $$ b_{'{'}ij{'}'} = \frac{'{'}a_{'{'}ij{'}'}{'}'}{'{'}\sum_{'{'}k=1{'}'}^{'{'}n{'}'} a_{'{'}kj{'}'}{'}'} $$
                    </div>
                    <div className="overflow-x-auto rounded-lg border border-slate-200 ml-8">
                         <table className="min-w-full divide-y divide-slate-200 text-center">
                            <thead className="bg-slate-50">
                                <tr>
                                    <th className="px-2 py-2 text-[10px] font-bold text-slate-500">Item</th>
                                    {items.map((c, i) => <th key={i} className="px-2 py-2 text-[10px] font-bold text-slate-500">{`I${i+1}`}</th>)}
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-slate-100">
                                {normalizedMatrix.map((row, i) => (
                                    <tr key={i} className="hover:bg-slate-50">
                                        <td className="px-2 py-1.5 text-[10px] font-bold text-slate-500 bg-slate-50 border-r border-slate-100">{`I${i+1}`}</td>
                                        {row.map((val, j) => (
                                            <td key={j} className="px-2 py-1.5 text-[10px] font-mono text-slate-600">{val.toFixed(3)}</td>
                                        ))}
                                    </tr>
                                ))}
                                <tr className="bg-brand-50/30 font-semibold">
                                    <td className="px-2 py-1.5 text-[10px] text-brand-600 border-r border-brand-100">Σ</td>
                                    {colSums.map((sum, j) => (
                                        <td key={j} className="px-2 py-1.5 text-[10px] text-brand-600">{sum.toFixed(3)}</td>
                                    ))}
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Step 2 */}
                <div className="space-y-3">
                    <h4 className="text-sm font-bold text-brand-700 flex items-center gap-2">
                        <span className="w-6 h-6 rounded bg-brand-100 text-brand-600 flex items-center justify-center text-xs">2</span>
                        权重向量计算 (Weight Vector)
                    </h4>
                    <div className="bg-slate-100 p-2 rounded text-[10px] font-mono text-slate-600 border border-slate-200 ml-8 overflow-x-auto">
                        $$ w_i = \frac{'{'}\sum_{'{'}j=1{'}'}^{'{'}n{'}'} b_{'{'}ij{'}'}{'}'}{'{'}n{'}'} $$
                    </div>
                    <div className="overflow-x-auto rounded-lg border border-slate-200 ml-8">
                        <table className="min-w-full divide-y divide-slate-200">
                            <thead className="bg-slate-50">
                                <tr>
                                    <th className="px-3 py-2 text-left text-[10px] font-bold text-slate-500">因素</th>
                                    <th className="px-3 py-2 text-right text-[10px] font-bold text-slate-500">行和 (Row Sum)</th>
                                    <th className="px-3 py-2 text-right text-[10px] font-bold text-brand-600">最终权重 ($w_i$)</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-slate-100">
                                {normRowSums.map((sum, i) => (
                                    <tr key={i} className="hover:bg-slate-50">
                                        <td className="px-3 py-2 text-[10px] font-medium text-slate-700">{items[i]?.name}</td>
                                        <td className="px-3 py-2 text-right text-[10px] font-mono text-slate-500">{sum.toFixed(4)}</td>
                                        <td className="px-3 py-2 text-right text-[10px] font-mono font-bold text-brand-600">{(sum / items.length).toFixed(4)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Right Column: Lambda Max & Consistency */}
            <div className="space-y-8">
                 {/* Step 3 */}
                 <div className="space-y-3">
                    <h4 className="text-sm font-bold text-brand-700 flex items-center gap-2">
                         <span className="w-6 h-6 rounded bg-brand-100 text-brand-600 flex items-center justify-center text-xs">3</span>
                        最大特征值计算 ($\lambda_{'{'}max{'}'}$)
                    </h4>
                    <div className="bg-slate-100 p-2 rounded text-[10px] font-mono text-slate-600 border border-slate-200 ml-8 overflow-x-auto space-y-1">
                        <div>$$ (Aw)_i = \sum_{'{'}j=1{'}'}^{'{'}n{'}'} a_{'{'}ij{'}'} w_j $$</div>
                        <div>$$ \lambda_{'{'}max{'}'} \approx \frac{'{'}1{'}'}{'{'}n{'}'} \sum_{'{'}i=1{'}'}^{'{'}n{'}'} \frac{'{'}(Aw)_i{'}'}{'{'}w_i{'}'} $$</div>
                    </div>
                    <div className="overflow-x-auto rounded-lg border border-slate-200 ml-8">
                         <table className="min-w-full divide-y divide-slate-200">
                            <thead className="bg-slate-50">
                                <tr>
                                    <th className="px-2 py-2 text-left text-[10px] font-bold text-slate-500">向量维度</th>
                                    <th className="px-2 py-2 text-right text-[10px] font-bold text-slate-500">$Aw_i$</th>
                                    <th className="px-2 py-2 text-right text-[10px] font-bold text-brand-600">$Aw_i / w_i$</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-slate-100">
                                {lambdaDetails.map((d, i) => (
                                    <tr key={i} className="hover:bg-slate-50">
                                        <td className="px-2 py-1.5 text-[10px] font-medium text-slate-700">Row {i+1}</td>
                                        <td className="px-2 py-1.5 text-right text-[10px] font-mono text-slate-500">{d.aw.toFixed(4)}</td>
                                        <td className="px-2 py-1.5 text-right text-[10px] font-mono font-bold text-brand-600">{d.ratio.toFixed(4)}</td>
                                    </tr>
                                ))}
                                <tr className="bg-slate-50 font-semibold border-t border-slate-200">
                                    <td className="px-2 py-2 text-[10px] text-slate-700" colSpan={2} align="right">Avg ($\lambda_{'{'}max{'}'}$)</td>
                                    <td className="px-2 py-2 text-right text-[10px] text-brand-700 font-bold">{result.lambdaMax.toFixed(4)}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                 </div>

                {/* Step 4 */}
                <div className="space-y-3">
                    <h4 className="text-sm font-bold text-brand-700 flex items-center gap-2">
                         <span className="w-6 h-6 rounded bg-brand-100 text-brand-600 flex items-center justify-center text-xs">4</span>
                        一致性检验 (Consistency Check)
                    </h4>
                     <div className="bg-slate-100 p-2 rounded text-[10px] font-mono text-slate-600 border border-slate-200 ml-8 overflow-x-auto space-y-1">
                        <div>$$ CI = \frac{'{'}\lambda_{'{'}max{'}'} - n{'}'}{'{'}n - 1{'}'}, \quad CR = \frac{'{'}CI{'}'}{'{'}RI{'}'} $$</div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 ml-8">
                        <div className="bg-slate-50 p-3 rounded border border-slate-200">
                             <div className="text-[10px] font-bold text-slate-400 uppercase">Max Eigenvalue ($\lambda_{'{'}max{'}'}$)</div>
                             <div className="text-sm font-mono font-semibold text-slate-700 mt-1">{result.lambdaMax.toFixed(5)}</div>
                        </div>
                         <div className="bg-slate-50 p-3 rounded border border-slate-200">
                             <div className="text-[10px] font-bold text-slate-400 uppercase">Consistency Index (CI)</div>
                             <div className="text-sm font-mono font-semibold text-slate-700 mt-1">{result.consistencyIndex.toFixed(5)}</div>
                        </div>
                        <div className="bg-slate-50 p-3 rounded border border-slate-200">
                             <div className="text-[10px] font-bold text-slate-400 uppercase">Random Index (RI)</div>
                             <div className="text-sm font-mono font-semibold text-slate-700 mt-1">
                                {items.length <= 10 ? (result.consistencyIndex / (result.consistencyRatio || 1)).toFixed(2) : 'N/A'}
                             </div>
                             <div className="text-[9px] text-slate-400 mt-0.5">n={items.length} 查表所得</div>
                        </div>
                        <div className={`p-3 rounded border ${result.isConsistent ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                             <div className={`text-[10px] font-bold uppercase ${result.isConsistent ? 'text-green-600' : 'text-red-600'}`}>Consistency Ratio (CR)</div>
                             <div className={`text-lg font-mono font-bold mt-1 ${result.isConsistent ? 'text-green-700' : 'text-red-700'}`}>{result.consistencyRatio.toFixed(4)}</div>
                             <div className={`text-[9px] font-bold flex items-center gap-1 ${result.isConsistent ? 'text-green-600' : 'text-red-600'}`}>
                                 {result.isConsistent ? (
                                     <>
                                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                        Pass
                                     </>
                                 ) : (
                                     <>
                                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
                                        Fail
                                     </>
                                 )}
                             </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
  );
};

export default CalculationDetails;