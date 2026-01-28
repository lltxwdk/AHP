import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { calculateAhpWeights, aggregateMatrices } from './utils/ahp';
import { AhpResult, Criterion, AiStatus, Expert, Indicator, Item } from './types';
import MatrixGrid from './components/MatrixGrid';
import ResultsPanel from './components/ResultsPanel';
import { HierarchyBuilder } from './components/HierarchyBuilder';
import HierarchyVisualizer from './components/HierarchyVisualizer';
import CalculationDetails from './components/CalculationDetails';
import { generateAhpAnalysis } from './services/geminiService';

// Initial constants
const INITIAL_NAMES = ['自然环境', '社会环境', '管理因素', '经济因素', '技术因素', '法律政策'];

// Standard identity matrix generator
const createIdentityMatrix = (n: number) => Array(n).fill(0).map((_, i) => Array(n).fill(0).map((_, j) => (i === j ? 1 : 1)));

const App: React.FC = () => {
  // --- State Configuration ---
  
  // Criteria State (with Indicators)
  const [criteria, setCriteria] = useState<Criterion[]>(
    INITIAL_NAMES.map((name, i) => ({ 
        id: `c-${i}`, 
        name, 
        indicators: [] // Default empty indicators
    }))
  );
  
  const [goal, setGoal] = useState<string>("选择最优项目方案");
  
  // Initial Helper
  const createExpert = (id: string, name: string, criteriaList: Criterion[]) => {
      const expert: Expert = {
          id,
          name,
          matrix: createIdentityMatrix(criteriaList.length),
          indicatorMatrices: {},
          enabled: true
      };

      // Initialize indicator matrices
      criteriaList.forEach(c => {
          if (c.indicators.length > 0) {
              expert.indicatorMatrices[c.id] = createIdentityMatrix(c.indicators.length);
          }
      });

      return expert;
  };

  // Experts State
  const [experts, setExperts] = useState<Expert[]>([
     // Initial expert uses current criteria state, but since initial criteria have no indicators, map is empty
     { id: 'exp-1', name: '专家 1', matrix: createIdentityMatrix(INITIAL_NAMES.length), indicatorMatrices: {}, enabled: true }
  ]);
  
  const [activeExpertId, setActiveExpertId] = useState<string>('exp-1'); // 'GROUP' for aggregated view
  const [isGroupView, setIsGroupView] = useState<boolean>(false);
  
  // 'null' means we are editing the Criteria Layer (Main). 
  // 'string' (criterionId) means we are editing the Indicator Layer for that criterion.
  const [activeLayerId, setActiveLayerId] = useState<string | null>(null);

  // Analysis State
  const [aiAnalysis, setAiAnalysis] = useState<{ text: string; status: AiStatus }>({ 
    text: '', 
    status: AiStatus.IDLE 
  });

  // --- Hierarchy Builder Handlers ---

  const handleAddCriterion = () => {
      const newId = `c-${Date.now()}`;
      const newCriteria = [
          ...criteria, 
          { id: newId, name: `新准则 ${criteria.length + 1}`, indicators: [] }
      ];
      updateStructure(newCriteria);
  };

  const handleRemoveCriterion = (id: string) => {
      if (criteria.length <= 2) {
          alert("至少需要保留两个准则进行比较。");
          return;
      }
      const newCriteria = criteria.filter(c => c.id !== id);
      updateStructure(newCriteria);
  };

  const handleCriterionNameChange = (id: string, name: string) => {
      setCriteria(criteria.map(c => c.id === id ? { ...c, name } : c));
  };

  const handleAddIndicator = (criterionId: string) => {
      setCriteria(criteria.map(c => {
          if (c.id === criterionId) {
              return {
                  ...c,
                  indicators: [...c.indicators, { id: `ind-${Date.now()}`, name: `指标 ${c.indicators.length + 1}` }]
              };
          }
          return c;
      }));
      // Need to resize matrix for this criterion in separate step or useEffect, 
      // but updateStructure handles resizing logic best.
      // We need to call updateStructure with the NEW criteria state, so let's reconstruct:
      const updatedCriteria = criteria.map(c => {
        if (c.id === criterionId) {
            return {
                ...c,
                indicators: [...c.indicators, { id: `ind-${Date.now()}`, name: `指标 ${c.indicators.length + 1}` }]
            };
        }
        return c;
      });
      updateStructure(updatedCriteria);
  };

  const handleRemoveIndicator = (criterionId: string, indicatorId: string) => {
      const updatedCriteria = criteria.map(c => {
          if (c.id === criterionId) {
              return {
                  ...c,
                  indicators: c.indicators.filter(i => i.id !== indicatorId)
              };
          }
          return c;
      });
      updateStructure(updatedCriteria);
  };

  const handleIndicatorNameChange = (criterionId: string, indicatorId: string, name: string) => {
    setCriteria(criteria.map(c => {
        if (c.id === criterionId) {
            return {
                ...c,
                indicators: c.indicators.map(i => i.id === indicatorId ? { ...i, name } : i)
            };
        }
        return c;
    }));
  };

  // Helper to resize a matrix while preserving existing data (top-left aligned)
  const getResizedMatrix = (oldMatrix: number[][] | undefined, newSize: number) => {
      const newMatrix = createIdentityMatrix(newSize);
      if (!oldMatrix) return newMatrix;

      const copyLimit = Math.min(newSize, oldMatrix.length);
      for(let i=0; i<copyLimit; i++) {
          for(let j=0; j<copyLimit; j++) {
              if (i < oldMatrix.length && j < oldMatrix[i].length) {
                  newMatrix[i][j] = oldMatrix[i][j];
              }
          }
      }
      return newMatrix;
  };

  // Update matrices for ALL experts when structure changes
  const updateStructure = (newCriteriaList: Criterion[]) => {
      const newExperts = experts.map(exp => {
         // 1. Resize Main Matrix
         const newMainMatrix = getResizedMatrix(exp.matrix, newCriteriaList.length);
         
         // 2. Resize/Create Indicator Matrices
         const newIndicatorMatrices: { [key: string]: number[][] } = {};
         
         newCriteriaList.forEach(c => {
             const oldIndMatrix = exp.indicatorMatrices[c.id];
             if (c.indicators.length > 0) {
                 newIndicatorMatrices[c.id] = getResizedMatrix(oldIndMatrix, c.indicators.length);
             }
         });

         return { ...exp, matrix: newMainMatrix, indicatorMatrices: newIndicatorMatrices };
      });
      
      setExperts(newExperts);
      setCriteria(newCriteriaList);
      
      // Safety check: if activeLayerId is a criterion that was deleted, reset to main layer
      if (activeLayerId && !newCriteriaList.find(c => c.id === activeLayerId)) {
          setActiveLayerId(null);
      }
  };

  const handleImportStructure = (newGoal: string | null, importedCriteria: { name: string, indicators: string[] }[]) => {
      if (newGoal) setGoal(newGoal);

      const newCriteriaList: Criterion[] = importedCriteria.map((c, i) => ({
          id: `c-${Date.now()}-${i}`,
          name: c.name,
          indicators: c.indicators.map((indName, j) => ({
              id: `ind-${Date.now()}-${i}-${j}`,
              name: indName
          }))
      }));

      updateStructure(newCriteriaList);
  };

  // --- Calculations ---

  // Determine which matrix to show/calculate based on Active Layer
  const activeMatrix = useMemo(() => {
    if (activeLayerId === null) {
        // Criteria Layer
        if (isGroupView) {
            return aggregateMatrices(experts.map(e => e.matrix));
        } else {
            const exp = experts.find(e => e.id === activeExpertId);
            return exp ? exp.matrix : createIdentityMatrix(criteria.length);
        }
    } else {
        // Indicator Layer for specific criterion
        const criterion = criteria.find(c => c.id === activeLayerId);
        if (!criterion) return []; // Should not happen
        
        if (isGroupView) {
            const matrices = experts
                .map(e => e.indicatorMatrices[activeLayerId])
                .filter(m => m !== undefined && m.length === criterion.indicators.length);
            
            if (matrices.length === 0) return createIdentityMatrix(criterion.indicators.length);
            return aggregateMatrices(matrices);
        } else {
            const exp = experts.find(e => e.id === activeExpertId);
            const mat = exp?.indicatorMatrices[activeLayerId];
            return mat || createIdentityMatrix(criterion.indicators.length);
        }
    }
  }, [experts, activeExpertId, isGroupView, activeLayerId, criteria]);

  // ADDED: Prepare matrices for the comprehensive report (all layers)
  const reportMatrices = useMemo(() => {
    if (isGroupView) {
        // Aggregate all experts
        const main = aggregateMatrices(experts.map(e => e.matrix));
        const indicators: { [key: string]: number[][] } = {};
        criteria.forEach(c => {
            const subMatrices = experts
                .map(e => e.indicatorMatrices[c.id])
                .filter(m => m && m.length > 0);
            
            if (subMatrices.length > 0) {
                indicators[c.id] = aggregateMatrices(subMatrices);
            } else {
                indicators[c.id] = [];
            }
        });
        return { main, indicators };
    } else {
        // Active Expert
        const expert = experts.find(e => e.id === activeExpertId);
        return {
            main: expert?.matrix || [],
            indicators: expert?.indicatorMatrices || {}
        };
    }
  }, [isGroupView, experts, activeExpertId, criteria]);

  // Determine items to display (Criteria list or Indicators list)
  const activeItems: Item[] = useMemo(() => {
      if (activeLayerId === null) return criteria;
      return criteria.find(c => c.id === activeLayerId)?.indicators || [];
  }, [activeLayerId, criteria]);

  const result: AhpResult = useMemo(() => {
    return calculateAhpWeights(activeMatrix);
  }, [activeMatrix]);

  // --- Expert & AI Handlers ---

  const handleExpertsCountChange = (count: number) => {
      if (count < 1 || count > 10) return;
      const currentCount = experts.length;
      
      if (count > currentCount) {
          const toAdd = count - currentCount;
          const newExperts = [...experts];
          for(let i=0; i<toAdd; i++) {
              newExperts.push(createExpert(`exp-${Date.now()}-${i}`, `专家 ${currentCount + i + 1}`, criteria));
          }
          setExperts(newExperts);
      } else if (count < currentCount) {
          const newExperts = experts.slice(0, count);
          setExperts(newExperts);
          if (!newExperts.find(e => e.id === activeExpertId)) {
              setActiveExpertId(newExperts[0].id);
              setIsGroupView(false);
          }
      }
  };

  const updateExpertName = (id: string, newName: string) => {
      setExperts(experts.map(e => e.id === id ? { ...e, name: newName } : e));
  };

  const updateExpertMatrix = (newMatrix: number[][]) => {
      if (isGroupView) return;
      
      setExperts(experts.map(e => {
          if (e.id === activeExpertId) {
              if (activeLayerId === null) {
                  return { ...e, matrix: newMatrix };
              } else {
                  return {
                      ...e,
                      indicatorMatrices: {
                          ...e.indicatorMatrices,
                          [activeLayerId]: newMatrix
                      }
                  };
              }
          }
          return e;
      }));
  };
  
  // Generic handler for renaming items in the grid
  const handleItemNameChange = (id: string, name: string) => {
      if (activeLayerId === null) {
          // Renaming a criterion
          handleCriterionNameChange(id, name);
      } else {
          // Renaming an indicator
          handleIndicatorNameChange(activeLayerId, id, name);
      }
  };

  const handleResetMatrix = () => {
    if (isGroupView) return;
    if(!window.confirm("确定要重置当前矩阵数据吗？")) return;
    updateExpertMatrix(createIdentityMatrix(activeItems.length));
  };

  const handleRunAi = useCallback(async () => {
    setAiAnalysis({ text: '', status: AiStatus.LOADING });
    const activeExpertName = isGroupView ? "综合群决策" : experts.find(e => e.id === activeExpertId)?.name;
    
    // Custom context string
    const contextStr = activeLayerId === null 
        ? "准则层 (Criteria Layer)" 
        : `指标层: ${criteria.find(c => c.id === activeLayerId)?.name} (Risk Indicators)`;

    const response = await generateAhpAnalysis(
      activeItems.map(c => c.name),
      result.weights,
      result.consistencyRatio,
      goal,
      `${activeExpertName} - ${contextStr}`
    );
    setAiAnalysis(response);
  }, [activeItems, result, goal, isGroupView, activeExpertId, experts, activeLayerId, criteria]);

  useEffect(() => {
    if (aiAnalysis.status === AiStatus.SUCCESS) {
        setAiAnalysis(prev => ({ ...prev, status: AiStatus.IDLE, text: '' }));
    }
  }, [activeMatrix]);

  // --- UI Components ---

  const SectionHeader = ({ step, title, desc }: { step: string, title: string, desc: string }) => (
      <div className="flex items-start gap-4 mb-6">
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-brand-600 text-white font-bold text-sm shadow-md flex-shrink-0 mt-0.5">
              {step}
          </div>
          <div>
              <h2 className="text-xl font-bold text-slate-800 tracking-tight">{title}</h2>
              <p className="text-sm text-slate-500 mt-1">{desc}</p>
          </div>
      </div>
  );

  return (
    <div className="min-h-screen bg-slate-50/50 pb-20 font-sans selection:bg-brand-100">
      
      {/* Navbar */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-50 transition-all duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-3">
              <div className="bg-gradient-to-br from-brand-500 to-brand-700 p-2 rounded-lg text-white shadow-lg shadow-brand-500/20">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-none">AHP Decision Master</h1>
                <p className="text-[10px] font-semibold text-brand-600 uppercase tracking-widest mt-0.5">Pro Edition</p>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-16">
        
        {/* Step 1: Structure */}
        <section>
            <SectionHeader 
                step="1" 
                title="构建决策模型" 
                desc="定义目标层、准则层及详细指标，构建完整的层次分析结构。" 
            />
            <HierarchyBuilder 
                goal={goal}
                onGoalChange={setGoal}
                criteria={criteria}
                onAddCriterion={handleAddCriterion}
                onRemoveCriterion={handleRemoveCriterion}
                onCriterionNameChange={handleCriterionNameChange}
                onAddIndicator={handleAddIndicator}
                onRemoveIndicator={handleRemoveIndicator}
                onIndicatorNameChange={handleIndicatorNameChange}
                onImportStructure={handleImportStructure}
            />
        </section>

        {/* Step 2: Expert Input */}
        <section>
             <SectionHeader 
                step="2" 
                title="专家评分 & 矩阵录入" 
                desc="邀请专家进行两两比较打分（包括准则层和风险指标层），系统自动进行一致性检验。" 
            />
            
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
                
                {/* Top Toolbar: Expert Management */}
                <div className="bg-slate-50/80 border-b border-slate-200 p-4 flex flex-col md:flex-row justify-between items-center gap-4">
                     <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-slate-700 bg-white border border-slate-200 px-3 py-1.5 rounded-lg shadow-sm">
                            专家配置
                        </span>
                        <div className="flex items-center bg-white border border-slate-200 rounded-lg p-1">
                            <button 
                                className="w-8 h-8 flex items-center justify-center text-slate-500 hover:bg-slate-100 rounded-md transition-colors"
                                onClick={() => handleExpertsCountChange(experts.length - 1)}
                            >-</button>
                            <span className="w-12 text-center text-sm font-semibold text-slate-800">{experts.length} 人</span>
                            <button 
                                className="w-8 h-8 flex items-center justify-center text-slate-500 hover:bg-slate-100 rounded-md transition-colors"
                                onClick={() => handleExpertsCountChange(experts.length + 1)}
                            >+</button>
                        </div>
                     </div>

                     {/* Expert Tabs */}
                     <div className="flex bg-slate-200/50 p-1 rounded-xl overflow-x-auto max-w-full">
                        {experts.map((expert) => (
                            <button
                                key={expert.id}
                                onClick={() => { setActiveExpertId(expert.id); setIsGroupView(false); }}
                                className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap
                                    ${!isGroupView && activeExpertId === expert.id 
                                        ? 'bg-white text-brand-700 shadow-sm' 
                                        : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
                                    }`}
                            >
                                {expert.name}
                            </button>
                        ))}
                        <button
                            onClick={() => setIsGroupView(true)}
                            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ml-2
                                ${isGroupView 
                                    ? 'bg-brand-600 text-white shadow-md shadow-brand-500/30' 
                                    : 'text-slate-600 hover:text-brand-600 bg-white/50 border border-transparent hover:border-brand-200'
                                }`}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                            群决策结果
                        </button>
                     </div>
                </div>

                <div className="flex flex-col lg:flex-row flex-grow min-h-[500px]">
                    
                    {/* Sidebar: Layer Selection */}
                    <div className="w-full lg:w-64 bg-slate-50 border-r border-slate-200 p-4 shrink-0">
                        <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 px-2">选择判断矩阵层级</div>
                        <div className="space-y-1">
                            <button
                                onClick={() => setActiveLayerId(null)}
                                className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2
                                    ${activeLayerId === null 
                                        ? 'bg-brand-50 text-brand-700 border border-brand-100 shadow-sm' 
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent'
                                    }`}
                            >
                                <span className={`w-2 h-2 rounded-full ${activeLayerId === null ? 'bg-brand-500' : 'bg-slate-300'}`}></span>
                                准则层 (Criteria)
                            </button>
                            
                            <div className="my-2 border-t border-slate-200"></div>
                            
                            {criteria.map(c => {
                                const hasIndicators = c.indicators.length > 0;
                                return (
                                    <button
                                        key={c.id}
                                        onClick={() => setActiveLayerId(c.id)}
                                        disabled={!hasIndicators}
                                        className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center justify-between group
                                            ${activeLayerId === c.id 
                                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-100 shadow-sm' 
                                                : hasIndicators ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900' : 'text-slate-300 cursor-not-allowed'
                                            }`}
                                    >
                                        <div className="flex items-center gap-2 truncate">
                                            <span className={`w-2 h-2 rounded-full ${activeLayerId === c.id ? 'bg-indigo-500' : 'bg-transparent border border-slate-300'}`}></span>
                                            <span className="truncate">{c.name}</span>
                                        </div>
                                        {hasIndicators ? (
                                            <span className="text-[10px] bg-slate-200 px-1.5 rounded text-slate-500 group-hover:bg-white">{c.indicators.length}</span>
                                        ) : (
                                            <span className="text-[10px] text-slate-300">无指标</span>
                                        )}
                                    </button>
                                )
                            })}
                        </div>
                    </div>

                    {/* Main Content Area */}
                    <div className="flex-grow grid grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-slate-200">
                        
                        {/* Matrix Input */}
                        <div className="bg-slate-50/30 p-6 flex flex-col">
                             {!isGroupView && (
                                 <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-2">
                                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">当前专家</label>
                                        <input 
                                            type="text" 
                                            value={experts.find(e => e.id === activeExpertId)?.name || ''}
                                            onChange={(e) => updateExpertName(activeExpertId, e.target.value)}
                                            className="bg-transparent border-b border-dashed border-slate-300 focus:border-brand-500 outline-none text-slate-800 font-bold text-lg w-32 px-1 hover:border-slate-400 transition-colors"
                                        />
                                    </div>
                                    <button 
                                        onClick={handleResetMatrix}
                                        className="text-xs text-slate-400 hover:text-red-600 transition-colors flex items-center gap-1"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                                        </svg>
                                        重置矩阵
                                    </button>
                                 </div>
                            )}

                            {activeItems.length < 2 ? (
                                <div className="flex-grow flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50 p-8 text-center">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                    </svg>
                                    <p className="font-semibold">当前层级不足2个因素</p>
                                    <p className="text-sm mt-1">无需进行矩阵对比（权重默认100%），请返回步骤1添加更多指标。</p>
                                </div>
                            ) : (
                                <MatrixGrid 
                                  matrix={activeMatrix}
                                  items={activeItems}
                                  expertName={isGroupView ? "综合群决策" : (experts.find(e => e.id === activeExpertId)?.name || '')}
                                  layerName={activeLayerId === null ? "准则层" : (criteria.find(c => c.id === activeLayerId)?.name + "指标层")}
                                  isReadOnly={isGroupView}
                                  onMatrixChange={updateExpertMatrix}
                                  onItemNameChange={handleItemNameChange}
                                />
                            )}
                        </div>

                        {/* Results */}
                        <div className="bg-white p-6 flex flex-col">
                            {activeItems.length >= 2 && result && (
                                <ResultsPanel 
                                  result={result} 
                                  items={activeItems}
                                  aiAnalysis={aiAnalysis}
                                  contextTitle={
                                      (isGroupView ? "群决策" : (experts.find(e => e.id === activeExpertId)?.name || '专家')) + 
                                      (activeLayerId === null ? " - 准则层权重" : ` - ${criteria.find(c => c.id === activeLayerId)?.name} 局部权重`)
                                  }
                                  onRunAi={handleRunAi}
                                />
                              )}
                        </div>
                    </div>
                </div>
            </div>
        </section>

        {/* Step 3: Reporting */}
        <section>
             <SectionHeader 
                step="3" 
                title="报告与可视化" 
                desc="查看完整的层次结构图表以及当前选中层级的详细计算过程。" 
            />
             <div className="space-y-8">
                 {activeItems.length >= 2 ? (
                     <CalculationDetails matrix={activeMatrix} items={activeItems} result={result} />
                 ) : (
                     <div className="p-8 bg-white border border-slate-200 rounded-2xl text-center text-slate-500">
                         请先在上方选择一个包含多个因素的层级以查看计算详情。
                     </div>
                 )}
                 <HierarchyVisualizer goal={goal} criteria={criteria} matrices={reportMatrices} />
             </div>
        </section>

      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-20 py-12">
          <div className="max-w-7xl mx-auto px-4 text-center">
              <p className="text-slate-500 text-sm">© 2024 AHP Decision Master Pro. All rights reserved.</p>
          </div>
      </footer>
    </div>
  );
};

export default App;