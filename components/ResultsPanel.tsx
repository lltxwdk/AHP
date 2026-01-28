import React, { useMemo } from 'react';
import { AhpResult, Item, AiStatus } from '../types';
import { ResponsiveContainer, Tooltip as RechartsTooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Cell } from 'recharts';

interface ResultsPanelProps {
  result: AhpResult;
  items: Item[]; // Changed from criteria to items
  aiAnalysis: { text: string; status: AiStatus };
  contextTitle: string; 
  onRunAi: () => void;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#f97316', '#ef4444', '#8b5cf6', '#ec4899', '#6366f1'];

const ResultsPanel: React.FC<ResultsPanelProps> = ({ result, items, aiAnalysis, contextTitle, onRunAi }) => {
  
  const chartData = useMemo(() => {
    return result.weights.map((w, i) => ({
      name: items[i]?.name || `Item ${i+1}`,
      value: w,
      percentage: (w * 100).toFixed(2)
    }));
  }, [result.weights, items]);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
            <h3 className="text-lg font-bold text-slate-900">{contextTitle}</h3>
            <p className="text-xs text-slate-500 mt-1">权重计算与一致性检验报告</p>
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-bold border ${result.isConsistent ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
            {result.isConsistent ? 'Verified' : 'Review Needed'}
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 gap-4">
        <div className={`p-5 rounded-2xl border flex flex-col justify-between transition-colors
            ${result.isConsistent ? 'bg-green-50/50 border-green-100' : 'bg-red-50/50 border-red-100'}`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">一致性比率 (CR)</span>
            {result.isConsistent ? (
                <svg className="w-4 h-4 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
            ) : (
                <svg className="w-4 h-4 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
            )}
          </div>
          <div className={`text-3xl font-bold tracking-tight ${result.isConsistent ? 'text-green-700' : 'text-red-700'}`}>
            {result.consistencyRatio.toFixed(4)}
          </div>
          <div className={`text-xs font-medium mt-2 ${result.isConsistent ? 'text-green-600' : 'text-red-600'}`}>
            阈值 &lt; 0.10
          </div>
        </div>

        <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col justify-between">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">最大特征值 (λmax)</div>
          <div className="text-3xl font-bold text-slate-800 tracking-tight">
            {result.lambdaMax.toFixed(4)}
          </div>
          <div className="text-xs font-medium text-slate-400 mt-2">
             理想值 ≈ {items.length}
          </div>
        </div>
      </div>

      {/* Chart */}
      <div>
        <h4 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
            <svg className="w-4 h-4 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
            权重分布可视化
        </h4>
        <div className="h-48 w-full bg-slate-50/50 rounded-xl border border-slate-100 p-2">
           <ResponsiveContainer width="100%" height="100%">
             <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{fontSize: 10, fill: '#64748b'}} interval={0} tickLine={false} axisLine={false} />
                <YAxis hide />
                <RechartsTooltip 
                  cursor={{fill: '#f1f5f9'}}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '12px' }}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                   {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
             </BarChart>
           </ResponsiveContainer>
        </div>
      </div>

      {/* Detailed Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">因素项</th>
              <th className="px-4 py-2 text-right text-[10px] font-bold text-slate-500 uppercase tracking-wider">权重值</th>
              <th className="px-4 py-2 text-right text-[10px] font-bold text-slate-500 uppercase tracking-wider">占比</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-100">
            {chartData.map((d, i) => (
              <tr key={i} className="hover:bg-slate-50/80 transition-colors">
                <td className="px-4 py-2.5 whitespace-nowrap text-xs font-semibold text-slate-700">{d.name}</td>
                <td className="px-4 py-2.5 whitespace-nowrap text-xs text-right text-slate-500 font-mono">{d.value.toFixed(4)}</td>
                <td className="px-4 py-2.5 whitespace-nowrap text-xs text-right font-bold text-brand-600">{d.percentage}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      {/* AI Analysis Card */}
      <div className="relative group">
        <div className="absolute -inset-0.5 bg-gradient-to-r from-pink-500 to-violet-600 rounded-2xl opacity-20 group-hover:opacity-40 transition duration-500 blur"></div>
        <div className="relative bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
            <div className="flex justify-between items-start mb-4">
                <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <span className="flex h-2 w-2 relative">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-violet-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-violet-500"></span>
                        </span>
                        AI 智能决策顾问
                    </h3>
                    <p className="text-[10px] text-slate-500 mt-1">基于 Google Gemini 模型的深度洞察</p>
                </div>
                <button 
                    onClick={onRunAi}
                    disabled={aiAnalysis.status === AiStatus.LOADING}
                    className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-all flex items-center gap-2
                    ${aiAnalysis.status === AiStatus.LOADING 
                        ? 'bg-slate-100 text-slate-400 cursor-wait' 
                        : 'bg-violet-50 text-violet-700 hover:bg-violet-100 border border-violet-100'
                    }`}
                >
                    {aiAnalysis.status === AiStatus.LOADING ? (
                        <>
                           <svg className="animate-spin h-3 w-3 text-violet-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                           思考中...
                        </>
                    ) : '生成分析报告'}
                </button>
            </div>
            
            {aiAnalysis.status !== AiStatus.IDLE && (
                <div className={`text-xs leading-relaxed p-4 bg-slate-50 rounded-lg border border-slate-100 font-medium ${aiAnalysis.status === AiStatus.ERROR ? 'text-red-500' : 'text-slate-700'}`}>
                     {aiAnalysis.status === AiStatus.LOADING ? (
                         <div className="space-y-2">
                             <div className="h-2 bg-slate-200 rounded w-3/4 animate-pulse"></div>
                             <div className="h-2 bg-slate-200 rounded w-1/2 animate-pulse"></div>
                             <div className="h-2 bg-slate-200 rounded w-5/6 animate-pulse"></div>
                         </div>
                     ) : (
                         aiAnalysis.text.split('\n').map((line, i) => <p key={i} className="mb-2 last:mb-0">{line}</p>)
                     )}
                </div>
            )}
        </div>
      </div>

    </div>
  );
};

export default ResultsPanel;