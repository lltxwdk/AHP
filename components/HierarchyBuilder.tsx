import React, { useState } from 'react';
import { Criterion, Indicator } from '../types';

interface HierarchyBuilderProps {
  goal: string;
  onGoalChange: (val: string) => void;
  criteria: Criterion[];
  onAddCriterion: () => void;
  onRemoveCriterion: (id: string) => void;
  onCriterionNameChange: (id: string, name: string) => void;
  onAddIndicator: (criterionId: string) => void;
  onRemoveIndicator: (criterionId: string, indicatorId: string) => void;
  onIndicatorNameChange: (criterionId: string, indicatorId: string, name: string) => void;
  onImportStructure: (goal: string | null, criteriaData: { name: string, indicators: string[] }[]) => void;
}

export const HierarchyBuilder: React.FC<HierarchyBuilderProps> = ({
  goal,
  onGoalChange,
  criteria,
  onAddCriterion,
  onRemoveCriterion,
  onCriterionNameChange,
  onAddIndicator,
  onRemoveIndicator,
  onIndicatorNameChange,
  onImportStructure
}) => {
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');

  const parseAndImport = () => {
    const lines = importText.split('\n').filter(l => l.trim());
    if (lines.length === 0) return;

    // Helper to determine indentation level (tabs or spaces)
    const getLevel = (line: string) => {
        const leadingSpaces = line.search(/\S/);
        return leadingSpaces === -1 ? 0 : leadingSpaces;
    };

    // Normalize indentation to hierarchical tree
    interface TreeNode {
        name: string;
        children: TreeNode[];
        level: number;
    }

    const roots: TreeNode[] = [];
    const stack: TreeNode[] = [];
    
    lines.forEach(rawLine => {
        const level = getLevel(rawLine);
        const name = rawLine.trim();
        const node: TreeNode = { name, children: [], level };

        if (stack.length === 0) {
            roots.push(node);
            stack.push(node);
        } else {
            while (stack.length > 0 && stack[stack.length - 1].level >= level) {
                stack.pop();
            }

            if (stack.length === 0) {
                roots.push(node);
            } else {
                stack[stack.length - 1].children.push(node);
            }
            stack.push(node);
        }
    });

    let newGoal: string | null = null;
    let newCriteriaData: { name: string, indicators: string[] }[] = [];

    // Check Case 1: One root that acts as Goal
    if (roots.length === 1 && (roots[0].children.length > 0)) {
        newGoal = roots[0].name;
        newCriteriaData = roots[0].children.map(c => ({
            name: c.name,
            indicators: c.children.map(ind => ind.name)
        }));
    } else {
        // Case 2: List of criteria
        newCriteriaData = roots.map(c => ({
            name: c.name,
            indicators: c.children.map(ind => ind.name)
        }));
    }

    if (newCriteriaData.length === 0 && roots.length > 0 && !newGoal) {
         newCriteriaData = roots.map(r => ({ name: r.name, indicators: [] }));
    }

    if (newCriteriaData.length > 0) {
        onImportStructure(newGoal, newCriteriaData);
        setShowImport(false);
        setImportText('');
    } else {
        alert("无法识别有效结构，请确保使用了缩进（Tab或空格）来表示层级关系。");
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg border border-indigo-100 overflow-hidden mb-8 transition-all">
      <div className="bg-gradient-to-r from-brand-600 to-indigo-600 px-6 py-4 flex justify-between items-center">
        <div>
           <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            层次结构模型构建器
           </h2>
           <p className="text-indigo-100 text-xs mt-1">请在此定义 目标层 -> 准则层 -> 指标层 的完整结构</p>
        </div>
        <button
            onClick={() => setShowImport(!showImport)}
            className="text-xs bg-white/20 hover:bg-white/30 text-white border border-white/40 px-3 py-1.5 rounded-lg font-medium backdrop-blur-sm transition-colors flex items-center gap-2"
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            {showImport ? '关闭粘贴' : '粘贴结构数据'}
        </button>
      </div>

      {showImport && (
        <div className="bg-slate-50 p-6 border-b border-indigo-100 animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="flex justify-between items-start mb-2">
                <label className="block text-sm font-bold text-slate-700">
                    智能识别结构数据 (支持 Word/Excel/文本缩进)
                </label>
                <span className="text-xs text-slate-500 bg-slate-200 px-2 py-1 rounded">
                    格式提示：使用缩进 (Tab 或空格) 表示层级
                </span>
            </div>
            <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={8}
                className="w-full p-4 text-sm font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none shadow-sm mb-4"
                placeholder={`示例 1 (包含目标):\n选择最优项目\n  自然环境\n    水质\n    空气\n  社会环境\n    人口\n\n示例 2 (仅准则):\n技术可行性\n  成熟度\n  创新性\n经济合理性\n  成本\n  收益`}
            />
            <div className="flex justify-end gap-3">
                <button 
                    onClick={() => setShowImport(false)}
                    className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800"
                >
                    取消
                </button>
                <button 
                    onClick={parseAndImport}
                    disabled={!importText.trim()}
                    className="px-4 py-2 text-sm bg-brand-600 text-white rounded-lg hover:bg-brand-700 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    识别并应用
                </button>
            </div>
        </div>
      )}

      {!showImport && (
      <div className="p-6 space-y-8 bg-slate-50/30">
        
        {/* Goal Layer */}
        <div className="bg-brand-50/50 rounded-xl p-6 border border-brand-100 relative overflow-hidden group hover:border-brand-200 transition-colors">
             <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-32 w-32 text-brand-900" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
             </div>
             
             <div className="flex items-center gap-2 mb-3">
                 <span className="inline-block px-2 py-0.5 bg-brand-100 text-brand-700 text-[10px] font-bold uppercase tracking-wider rounded border border-brand-200">
                    第 1 层：目标层 (Level 1)
                 </span>
             </div>

             <div className="flex items-center gap-4 relative z-10">
                <div className="p-3 bg-brand-500 text-white rounded-xl shadow-sm shrink-0">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                </div>
                <div className="flex-grow">
                    <label className="block text-xs font-bold text-slate-500 mb-1 ml-1">最终决策目标 (Goal)</label>
                    <input
                        type="text"
                        value={goal}
                        onChange={(e) => onGoalChange(e.target.value)}
                        className="w-full text-xl font-bold text-slate-800 bg-white border border-slate-200 rounded-lg px-4 py-3 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all placeholder-slate-300 shadow-sm"
                        placeholder="请输入最终决策目标..."
                    />
                </div>
             </div>
        </div>

        {/* Criteria & Indicators */}
        <div className="space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                <span className="inline-block px-2 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded border border-indigo-100">
                    第 2 & 3 层：准则与指标 (Levels 2 & 3)
                </span>
                <button
                    onClick={onAddCriterion}
                    className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg font-semibold hover:bg-indigo-700 shadow-sm transition-all flex items-center gap-1 active:scale-95"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                    </svg>
                    添加准则卡片
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {criteria.map((criterion, idx) => (
                    <div key={criterion.id} className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col h-full group">
                        
                        {/* Criterion Header */}
                        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col gap-2 rounded-t-xl relative">
                            <div className="flex justify-between items-start">
                                <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider bg-slate-200/50 px-1.5 py-0.5 rounded">
                                    准则 {idx + 1}
                                </span>
                                {criteria.length > 2 && (
                                    <button 
                                        onClick={() => onRemoveCriterion(criterion.id)}
                                        className="text-slate-300 hover:text-red-500 transition-colors p-1 -mr-2 -mt-2"
                                        title="删除此准则"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                )}
                            </div>
                            <input
                                type="text"
                                value={criterion.name}
                                onChange={(e) => onCriterionNameChange(criterion.id, e.target.value)}
                                className="w-full text-lg font-bold text-slate-700 bg-transparent border-b-2 border-transparent hover:border-slate-300 focus:border-brand-500 focus:bg-white px-1 -mx-1 rounded-sm outline-none transition-all placeholder-slate-400"
                                placeholder="输入准则名称"
                            />
                        </div>

                        {/* Indicator List */}
                        <div className="p-4 flex-grow bg-white rounded-b-xl flex flex-col">
                            <div className="flex justify-between items-center mb-3">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                    <span className="w-1 h-1 bg-slate-400 rounded-full"></span>
                                    下级指标 (Indicators)
                                </label>
                                <button 
                                    onClick={() => onAddIndicator(criterion.id)}
                                    className="text-[10px] bg-brand-50 text-brand-600 font-bold px-2 py-1 rounded hover:bg-brand-100 transition-colors border border-brand-100"
                                >
                                    + 添加指标
                                </button>
                            </h4>
                            
                            <div className="space-y-3 flex-grow">
                                {criterion.indicators.length === 0 ? (
                                    <div className="h-full flex items-center justify-center min-h-[60px] border-2 border-dashed border-slate-100 rounded-lg bg-slate-50/50">
                                        <span className="text-xs text-slate-400 italic">暂无指标，请添加</span>
                                    </div>
                                ) : (
                                    criterion.indicators.map((indicator, iIdx) => (
                                        <div key={indicator.id} className="flex items-center gap-2 group/ind relative">
                                            <div className="w-1.5 h-1.5 rounded-full bg-indigo-300 flex-shrink-0 mt-0.5"></div>
                                            <div className="flex-grow relative">
                                                <input 
                                                    type="text"
                                                    value={indicator.name}
                                                    onChange={(e) => onIndicatorNameChange(criterion.id, indicator.id, e.target.value)}
                                                    className="w-full text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded px-3 py-2 focus:bg-white focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all placeholder-slate-400"
                                                    placeholder={`输入指标 ${iIdx+1}`}
                                                />
                                            </div>
                                            <button 
                                                onClick={() => onRemoveIndicator(criterion.id, indicator.id)}
                                                className="text-slate-300 hover:text-red-400 opacity-0 group-hover/ind:opacity-100 transition-all p-1.5 hover:bg-red-50 rounded"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                                </svg>
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
      )}
    </div>
  );
};
