import React, { useCallback, useState } from 'react';
import { Item } from '../types';
import { formatNumber, parseInput } from '../utils/ahp';

interface MatrixGridProps {
  matrix: number[][];
  items: Item[]; // Changed from criteria to generic items
  expertName: string;
  layerName: string; // Added to display which layer is being edited
  isReadOnly?: boolean;
  onMatrixChange: (newMatrix: number[][]) => void;
  onItemNameChange: (id: string, name: string) => void; // Generic name change handler
}

const MatrixGrid: React.FC<MatrixGridProps> = ({ 
  matrix, 
  items, 
  expertName,
  layerName,
  isReadOnly = false,
  onMatrixChange,
  onItemNameChange 
}) => {
  const [showBulkInput, setShowBulkInput] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Local state to handle input focusing and smooth typing
  const [editingCell, setEditingCell] = useState<{row: number, col: number, text: string} | null>(null);

  const handleCellChange = useCallback((row: number, col: number, value: string) => {
    let numVal = parseInput(value);
    
    if (isNaN(numVal) || numVal <= 0) return; 

    const newMatrix = matrix.map(r => [...r]);
    newMatrix[row][col] = numVal;
    
    if (row !== col) {
      newMatrix[col][row] = 1 / numVal;
    }
    
    onMatrixChange(newMatrix);
  }, [matrix, onMatrixChange]);

  const onCellFocus = (row: number, col: number, currentVal: number) => {
    setEditingCell({
        row, 
        col, 
        text: currentVal === 1 && row === col ? "1" : formatNumber(currentVal)
    });
  };

  const onCellChange = (row: number, col: number, newVal: string) => {
    setEditingCell({ row, col, text: newVal });
    handleCellChange(row, col, newVal);
  };

  const onCellBlur = () => {
    setEditingCell(null);
  };

  const handleBulkApply = () => {
    if (!bulkText.trim()) return;

    try {
      const rows = bulkText.trim().split(/\r?\n/);
      const parsedMatrix: number[][] = [];

      for (const rowStr of rows) {
        const cols = rowStr.trim().split(/[\t,， ]+/);
        const parsedRow = cols.map(val => parseInput(val));
        const validCols = parsedRow.filter(n => !isNaN(n));
        
        if (validCols.length > 0) {
            parsedMatrix.push(validCols);
        }
      }

      const currentSize = matrix.length;
      if (parsedMatrix.length !== currentSize) {
        throw new Error(`行数不匹配。需要 ${currentSize} 行，实际检测到 ${parsedMatrix.length} 行。`);
      }

      for (let i = 0; i < parsedMatrix.length; i++) {
        if (parsedMatrix[i].length !== currentSize) {
          throw new Error(`第 ${i + 1} 行列数不匹配。需要 ${currentSize} 列。`);
        }
      }

      for (let i = 0; i < currentSize; i++) {
        if (Math.abs(parsedMatrix[i][i] - 1) > 0.001) {
             parsedMatrix[i][i] = 1;
        }
      }

      const newMatrix = Array(currentSize).fill(0).map(() => Array(currentSize).fill(0));
      for(let i=0; i<currentSize; i++) {
          for(let j=0; j<currentSize; j++) {
              if (i === j) {
                  newMatrix[i][j] = 1;
              } else if (i > j) {
                  newMatrix[i][j] = parsedMatrix[i][j];
                  newMatrix[j][i] = 1 / parsedMatrix[i][j];
              }
          }
      }

      onMatrixChange(newMatrix);
      setShowBulkInput(false);
      setBulkText("");
      setError(null);
    } catch (e: any) {
      setError(e.message || "矩阵格式无效");
    }
  };

  return (
    <div className="overflow-x-auto p-6 bg-white rounded-xl shadow-lg border border-slate-200 relative">
      <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
        <div>
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <span className="p-1.5 bg-brand-100 rounded text-brand-600">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                </span>
                {isReadOnly ? `综合判断矩阵 (几何平均)` : `${expertName} - ${layerName}判断矩阵`}
            </h3>
            <p className="text-xs text-slate-400 mt-1 pl-9">
                {isReadOnly ? "该矩阵为所有专家的群决策结果" : "请在下方白色网格中输入两两比较的重要性数值 (支持4位小数)"}
            </p>
        </div>
        {!isReadOnly && (
            <button
                onClick={() => setShowBulkInput(!showBulkInput)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all
                    ${showBulkInput 
                        ? 'bg-slate-100 text-slate-600 border-slate-300' 
                        : 'bg-white text-brand-600 border-brand-200 hover:bg-brand-50 hover:border-brand-300 shadow-sm'
                    }`}
            >
                {showBulkInput ? "取消粘贴" : "粘贴矩阵数据"}
            </button>
        )}
      </div>

      {showBulkInput ? (
        <div className="bg-slate-50 p-6 rounded-lg border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
            <label className="block text-sm font-bold text-slate-700 mb-2">
                粘贴矩阵数据 (Excel / CSV / 文本)
            </label>
            <textarea
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                rows={items.length + 2}
                className="w-full font-mono text-sm p-4 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none shadow-sm"
                placeholder={`1\t0.5\t3\n2\t1\t4\n...`}
            />
            {error && <p className="text-red-600 text-xs mt-2 font-medium bg-red-50 p-2 rounded">{error}</p>}
            <div className="mt-4 flex justify-end gap-3">
                <button 
                    onClick={() => setShowBulkInput(false)}
                    className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800"
                >
                    取消
                </button>
                <button 
                    onClick={handleBulkApply}
                    className="px-4 py-2 text-sm bg-brand-600 text-white rounded-lg hover:bg-brand-700 shadow-sm font-medium"
                >
                    应用数据
                </button>
            </div>
            <p className="text-xs text-slate-400 mt-3 border-t border-slate-200 pt-2">
                * 提示：支持制表符、空格或逗号分隔。只需提供 {items.length}x{items.length} 的数值矩阵（优先使用下三角数据）。
            </p>
        </div>
      ) : (
        <div className="inline-block min-w-full align-middle">
            <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm">
                
                {/* Header Row */}
                <div className="flex bg-slate-50 border-b border-slate-200">
                    <div className="w-32 flex-shrink-0 p-3 bg-slate-100 border-r border-slate-200 text-center text-[10px] font-bold text-slate-400 uppercase flex items-center justify-center tracking-wider">
                        因素对比
                    </div>
                    {/* Column Headers */}
                    {items.map((c, i) => (
                        <div key={`col-header-${c.id}`} className="w-24 flex-shrink-0 p-3 text-center text-xs font-bold text-slate-600 border-r border-slate-200 last:border-r-0 truncate bg-slate-50/80" title={c.name}>
                            {c.name || `F${i+1}`}
                        </div>
                    ))}
                </div>

                {/* Matrix Rows */}
                {matrix.map((row, i) => (
                <div key={`row-${i}`} className="flex border-b border-slate-100 last:border-b-0 hover:bg-slate-50/50 transition-colors">
                    {/* Row Label */}
                    <div className="w-32 flex-shrink-0 p-2 bg-slate-50 border-r border-slate-200 flex items-center justify-end">
                        <input 
                            type="text"
                            value={items[i].name}
                            onChange={(e) => onItemNameChange(items[i].id, e.target.value)}
                            className="w-full text-xs font-bold text-slate-700 bg-transparent text-right outline-none hover:text-brand-600 focus:text-brand-600 truncate placeholder-slate-300 cursor-pointer"
                            placeholder={`因素 ${i+1}`}
                            title="点击修改名称"
                        />
                    </div>

                    {/* Matrix Inputs */}
                    {row.map((val, j) => {
                    const isDiagonal = i === j;
                    const isLowerTriangle = i > j;
                    const isUpperTriangle = i < j;
                    
                    const isEditable = isLowerTriangle && !isReadOnly;
                    
                    const isEditingThisCell = editingCell && editingCell.row === i && editingCell.col === j;
                    const displayValue = isEditingThisCell 
                        ? editingCell.text 
                        : (isDiagonal ? "1" : formatNumber(val));

                    return (
                        <div key={`${i}-${j}`} className="w-24 flex-shrink-0 p-1 border-r border-slate-100 last:border-r-0 relative group">
                        <input
                            type="text"
                            disabled={!isEditable}
                            value={displayValue}
                            onFocus={() => isEditable && onCellFocus(i, j, val)}
                            onChange={(e) => isEditable && onCellChange(i, j, e.target.value)}
                            onBlur={onCellBlur}
                            className={`w-full h-10 text-center text-sm font-medium rounded transition-all outline-none
                            ${isDiagonal 
                                ? 'bg-slate-100 text-slate-400 font-mono cursor-default' 
                                : isUpperTriangle 
                                ? 'bg-slate-50/50 text-slate-400 cursor-default'
                                : isEditable
                                    ? 'bg-white border-2 border-brand-100 text-brand-700 shadow-sm hover:border-brand-300 focus:border-brand-500 focus:ring-4 focus:ring-brand-50 z-10 relative'
                                    : 'bg-white text-slate-800 cursor-default border border-transparent'
                            }`}
                        />
                        {isUpperTriangle && (
                             <div className="absolute inset-0 bg-transparent" title={`自动计算: 1 / ${formatNumber(matrix[j][i])}`}></div>
                        )}
                        </div>
                    );
                    })}
                </div>
                ))}
            </div>
            
            {!isReadOnly && (
                <div className="mt-4 flex items-center gap-2 text-xs text-slate-500 bg-blue-50/50 p-2 rounded border border-blue-100 inline-block mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                    </svg>
                    <span>操作提示：请在白色边框高亮区域（下半三角）输入数值 (>0)，支持4位小数。</span>
                </div>
            )}
            
            <div className="mt-2 border-t border-slate-100 pt-4">
              <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                 </svg>
                 标度数值含义参考 (Satty Scale)
              </h4>
               {/* AHP Scale table remains same */}
              <div className="overflow-hidden rounded-lg border border-slate-200 text-xs shadow-sm">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-2 text-left font-semibold text-slate-600 w-1/4">标度数值 (Rij 赋值)</th>
                      <th className="px-4 py-2 text-left font-semibold text-slate-600">表示的含义</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-100">
                    <tr className="hover:bg-slate-50/50">
                      <td className="px-4 py-2 font-mono text-brand-600 font-bold bg-slate-50/30">1</td>
                      <td className="px-4 py-2 text-slate-600">两个因素相比，具有同样重要性</td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="px-4 py-2 font-mono text-brand-600 font-bold bg-slate-50/30">3</td>
                      <td className="px-4 py-2 text-slate-600">因素 i 比因素 j <span className="font-semibold text-slate-800">稍微重要</span></td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="px-4 py-2 font-mono text-brand-600 font-bold bg-slate-50/30">5</td>
                      <td className="px-4 py-2 text-slate-600">因素 i 比因素 j <span className="font-semibold text-slate-800">明显重要</span></td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="px-4 py-2 font-mono text-brand-600 font-bold bg-slate-50/30">7</td>
                      <td className="px-4 py-2 text-slate-600">因素 i 比因素 j <span className="font-semibold text-slate-800">强烈重要</span></td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="px-4 py-2 font-mono text-brand-600 font-bold bg-slate-50/30">9</td>
                      <td className="px-4 py-2 text-slate-600">因素 i 比因素 j <span className="font-semibold text-slate-800">极端重要</span></td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="px-4 py-2 font-mono text-slate-500 font-medium bg-slate-50/30">2, 4, 6, 8</td>
                      <td className="px-4 py-2 text-slate-600">上述两相邻判断的中值</td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="px-4 py-2 font-mono text-slate-500 font-medium bg-slate-50/30">倒数</td>
                      <td className="px-4 py-2 text-slate-600">i 和 j 相比如果标度为 n，那么 j 和 i 相比就是 1/n</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default MatrixGrid;