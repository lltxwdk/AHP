import React, { useMemo } from 'react';
import { Criterion } from '../types';
import { calculateAhpWeights } from '../utils/ahp';

interface HierarchyVisualizerProps {
  goal: string;
  criteria: Criterion[];
  matrices: {
      main: number[][];
      indicators: { [key: string]: number[][] };
  };
}

const HierarchyVisualizer: React.FC<HierarchyVisualizerProps> = ({ goal, criteria, matrices }) => {
  const totalRows = criteria.reduce((sum, c) => sum + Math.max(c.indicators.length, 1), 0);

  // Calculate Global Weights and Ranking
  const rankingData = useMemo(() => {
      if (!matrices.main || matrices.main.length === 0) return [];
      
      const mainResult = calculateAhpWeights(matrices.main);
      const criteriaWeights = mainResult.weights;
      
      let data: Array<{
          criterion: string;
          cWeight: number;
          indicator: string;
          globalWeight: number;
      }> = [];

      // Generate data in Criteria Order (Top-Down)
      criteria.forEach((c, i) => {
          const cWeight = criteriaWeights[i] || 0;
          const indMatrix = matrices.indicators[c.id];
          
          if (c.indicators.length > 0 && indMatrix && indMatrix.length === c.indicators.length) {
              const indResult = calculateAhpWeights(indMatrix);
              c.indicators.forEach((ind, j) => {
                  const iWeight = indResult.weights[j] || 0;
                  data.push({
                      criterion: c.name,
                      cWeight: cWeight,
                      indicator: ind.name,
                      globalWeight: cWeight * iWeight
                  });
              });
          } else {
             // If a criterion has no indicators, it acts as a leaf node itself. 
             if (c.indicators.length === 0) {
                 data.push({
                     criterion: c.name,
                     cWeight: cWeight,
                     indicator: "-",
                     globalWeight: cWeight
                 });
             }
          }
      });

      // Calculate Rank based on magnitude (descending global weight)
      // Create a sorted copy to determine rank, but return the original 'data' (Criteria Order)
      const sortedByWeight = [...data].sort((a, b) => b.globalWeight - a.globalWeight);

      return data.map((item) => ({
          ...item,
          rank: sortedByWeight.indexOf(item) + 1
      }));
  }, [criteria, matrices]);

  // Determine the maximum weight for bar chart scaling
  const maxGlobalWeight = useMemo(() => {
      if (rankingData.length === 0) return 1;
      return Math.max(...rankingData.map(d => d.globalWeight));
  }, [rankingData]);

  const handleExportExcel = () => {
    let tableHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8"></head>
      <body>
      <table>
        <thead><tr><th>目标层 (Goal)</th><th>准则层 (Criteria)</th><th>指标层 (Indicators)</th></tr></thead>
        <tbody>
    `;
    criteria.forEach((criterion, cIdx) => {
      const rowCount = Math.max(criterion.indicators.length, 1);
      tableHtml += '<tr>';
      if (cIdx === 0) tableHtml += `<td rowspan="${totalRows}">${goal}</td>`;
      tableHtml += `<td rowspan="${rowCount}">${criterion.name}</td>`;
      const firstInd = criterion.indicators.length > 0 ? criterion.indicators[0].name : "";
      tableHtml += `<td>${firstInd}</td></tr>`;
      for (let i = 1; i < criterion.indicators.length; i++) {
         tableHtml += `<tr><td>${criterion.indicators[i].name}</td></tr>`;
      }
    });
    tableHtml += `</tbody></table></body></html>`;

    const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AHP_Structure_${new Date().toISOString().slice(0,10)}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleExportRankingExcel = () => {
       let html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8"></head>
      <body>
      <h2>风险要素权重排序表 (Risk Factor Weight Ranking)</h2>
      <table border="1">
        <thead>
            <tr>
                <th>排序 (Rank)</th>
                <th>准则层 (Criteria)</th>
                <th>准则权重 (Criteria Weight)</th>
                <th>指标层 (Indicator)</th>
                <th>综合权重 (Composite Weight)</th>
            </tr>
        </thead>
        <tbody>
          ${rankingData.map(row => `
            <tr>
              <td>${row.rank}</td>
              <td>${row.criterion}</td>
              <td>${row.cWeight.toFixed(6)}</td>
              <td>${row.indicator}</td>
              <td><b>${row.globalWeight.toFixed(6)}</b></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      </body></html>
    `;
    const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Risk_Factor_Ranking_${new Date().toISOString().slice(0,10)}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-8">
        
        {/* Risk Factor Ranking Table */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden animate-in fade-in duration-500">
             <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <div>
                    <h3 className="text-lg font-bold text-slate-800">分险要素权重排序</h3>
                    <p className="text-xs text-slate-500 mt-1">
                        基于综合权重 (准则权重 × 指标权重) 的全局统计表 (按准则顺序排列)
                    </p>
                </div>
                <button 
                    onClick={handleExportRankingExcel}
                    className="px-4 py-2 text-sm bg-brand-600 text-white rounded-lg hover:bg-brand-700 shadow-sm flex items-center gap-2 font-medium"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    导出排序表
                </button>
            </div>
            <div className="overflow-x-auto">
                 <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">排序 (Rank)</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">准则层</th>
                            <th className="px-6 py-3 text-right text-xs font-bold text-slate-500 uppercase tracking-wider">准则权重</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">指标层</th>
                            <th className="px-6 py-3 text-right text-xs font-bold text-slate-500 uppercase tracking-wider">综合权重</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">占比条</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-100">
                        {rankingData.map((row) => (
                            <tr key={`${row.criterion}-${row.indicator}-${row.rank}`} className="hover:bg-slate-50">
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-slate-700">
                                    <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs
                                        ${row.rank <= 3 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}
                                    `}>
                                        {row.rank}
                                    </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">{row.criterion}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-500 font-mono">{row.cWeight.toFixed(4)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-800">{row.indicator}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-bold text-brand-600 font-mono">{row.globalWeight.toFixed(4)}</td>
                                <td className="px-6 py-4 whitespace-nowrap align-middle w-32">
                                    <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                                        <div 
                                            className="h-full bg-brand-500 rounded-full" 
                                            style={{ width: `${(row.globalWeight / maxGlobalWeight) * 100}%` }}
                                        ></div>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                 </table>
            </div>
        </div>

        {/* Hierarchy Overview */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
            <div>
                <h3 className="text-lg font-bold text-slate-800">决策模型总览</h3>
                <p className="text-xs text-slate-500 mt-1">完整的层次结构与指标体系</p>
            </div>
            <button 
                onClick={handleExportExcel}
                className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 shadow-sm shadow-green-600/20 flex items-center gap-2 transition-all hover:scale-105 active:scale-95 font-medium"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                导出结构表
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-center divide-y divide-slate-200">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider border-r border-slate-200 w-1/4">目标层 (Goal)</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider border-r border-slate-200 w-1/4">准则层 (Criteria)</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider w-1/2">指标层 (Indicators)</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-100 text-sm">
                {criteria.map((criterion, cIdx) => {
                  const rowCount = Math.max(criterion.indicators.length, 1);
                  
                  return (
                    <React.Fragment key={criterion.id}>
                      <tr className="group hover:bg-slate-50/50 transition-colors">
                        {/* Goal Cell */}
                        {cIdx === 0 && (
                          <td 
                            className="px-6 py-4 bg-brand-50/30 text-brand-800 font-bold border-r border-slate-200 align-middle"
                            rowSpan={totalRows}
                          >
                            <div className="flex flex-col items-center gap-2">
                                 <div className="p-2 bg-brand-100 rounded-lg text-brand-600">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                    </svg>
                                 </div>
                                 {goal}
                            </div>
                          </td>
                        )}
                        
                        {/* Criterion Cell */}
                        <td 
                            className="px-6 py-4 font-semibold text-slate-700 border-r border-slate-200 bg-white align-middle"
                            rowSpan={rowCount}
                        >
                            {criterion.name}
                        </td>

                        {/* Indicator Cell (First) */}
                        <td className="px-6 py-3 text-slate-600 text-left pl-8 relative border-l-4 border-l-transparent group-hover:border-l-brand-300 transition-colors">
                            {criterion.indicators.length > 0 ? (
                                <div className="flex items-center gap-3">
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                                    {criterion.indicators[0].name}
                                </div>
                            ) : (
                                <span className="text-slate-300 text-xs italic pl-2">- 暂无指标 -</span>
                            )}
                        </td>
                      </tr>

                      {/* Remaining Indicators */}
                      {criterion.indicators.slice(1).map((indicator) => (
                        <tr key={indicator.id} className="hover:bg-slate-50/50 transition-colors">
                           <td className="px-6 py-3 text-slate-600 text-left pl-8 relative border-t border-slate-100 border-l-4 border-l-transparent hover:border-l-brand-300 transition-colors">
                                <div className="flex items-center gap-3">
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                                    {indicator.name}
                                </div>
                           </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
    </div>
  );
};

export default HierarchyVisualizer;