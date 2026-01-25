
import React, { useState, useEffect } from 'react';
import { useGraphingEngine } from '../../hooks/useGraphingEngine';
import { Viewport } from '../tutor/board/Viewport';
import { Icons } from '../common/Icons';
import { motion, AnimatePresence } from 'framer-motion';
import { BlockRenderer } from '../tutor/TutorRenderers';
import { useStore, useStudentStore } from '../../services/store';
import { LatexRenderer } from '../common/Renderers';

interface GraphingTutorProps {
    onBack: () => void;
    // Optional props for standalone usage
    data?: any; 
}

const EXAMPLE_FUNCTIONS = [
    'x^2', 'tan(x)', '1/x', 'sin(x)', 'log(x)'
];

const MATH_HELPERS = [
    { label: 'sin', insert: 'sin(' },
    { label: 'cos', insert: 'cos(' },
    { label: 'tan', insert: 'tan(' },
    { label: 'log', insert: 'log(' },
    { label: 'ln', insert: 'ln(' },
    { label: '√', insert: 'sqrt(' },
    { label: '^', insert: '^' },
    { label: 'π', insert: 'pi' },
    { label: '(', insert: '(' },
    { label: ')', insert: ')' },
];

const formatForLatex = (input: string) => {
    if (!input) return '';
    let tex = input;
    // Basic function mapping
    tex = tex.replace(/\b(sin|cos|tan|sec|csc|cot|log|ln)\b/g, '\\$1');
    tex = tex.replace(/\bsqrt\b/g, '\\sqrt');
    tex = tex.replace(/\bpi\b/g, '\\pi');
    tex = tex.replace(/\*/g, ' \\cdot ');
    return tex;
};

export const GraphingTutor = ({ data, onBack }: GraphingTutorProps) => {
    const { currentUser, logEngagement } = useStore();
    const { commitSessionData } = useStudentStore();
    
    // Switch to isolated Graphing Engine. It self-initializes the session.
    const { messages, status, handleSendMessage, plotFunction, canvasState } = useGraphingEngine();

    const [functionInput, setFunctionInput] = useState('');
    const [chatInput, setChatInput] = useState('');
    const [hasInitialized, setHasInitialized] = useState(false);

    // Logging
    useEffect(() => {
        const start = Date.now();
        return () => {
            if (currentUser) {
                logEngagement(currentUser.id, (Date.now() - start) / 1000, 'graphing-lab');
                commitSessionData(); // Flush on unmount
            }
        };
    }, [currentUser, logEngagement, commitSessionData]);

    // ATTRACT MODE: Auto-plot a demo function on first load if empty
    useEffect(() => {
        if (!hasInitialized && (!canvasState.data?.commands || canvasState.data.commands.length === 0)) {
            const timer = setTimeout(() => {
                plotFunction('sin(x) * x'); // A visually interesting default
                setFunctionInput('sin(x) * x');
            }, 800);
            setHasInitialized(true);
            return () => clearTimeout(timer);
        }
    }, [hasInitialized, canvasState, plotFunction]);

    const handlePlot = () => {
        if (!functionInput.trim()) return;
        plotFunction(functionInput);
    };

    const insertHelper = (text: string) => {
        setFunctionInput(prev => prev + text);
        const inputEl = document.getElementById('formula-input');
        if(inputEl) inputEl.focus();
    };

    const handleBack = () => {
        commitSessionData();
        onBack();
    };

    return (
        <div className="fixed inset-0 z-50 bg-[#F8FAFC] text-slate-900 font-sans flex flex-col animate-in fade-in duration-500">
            {/* Professional Header - Light Mode */}
            <div className="h-16 border-b border-slate-200 flex items-center justify-between px-6 bg-white shrink-0 shadow-sm z-30">
                <div className="flex items-center gap-4">
                    <button onClick={handleBack} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-500 hover:text-slate-900">
                        <Icons.ArrowLeft />
                    </button>
                    <div>
                        <h1 className="text-sm font-bold uppercase tracking-widest text-slate-900 flex items-center gap-2">
                            <Icons.Graph className="text-indigo-600" /> 
                            Graphing Tool
                        </h1>
                        <div className="flex items-center gap-2">
                            <span className={`w-1.5 h-1.5 rounded-full ${status === 'thinking' ? 'bg-amber-500 animate-ping' : 'bg-emerald-500'}`}></span>
                            <span className="text-[9px] font-mono text-slate-500 font-medium">
                                {status === 'thinking' ? 'PROCESSING...' : 'READY'}
                            </span>
                        </div>
                    </div>
                </div>
                <div className="px-3 py-1 bg-indigo-50 border border-indigo-100 rounded-lg text-[10px] font-bold text-indigo-600 uppercase tracking-widest">
                    Scientific Mode
                </div>
            </div>

            <div className="flex-1 flex overflow-hidden">
                {/* Primary Stage: The Graph (70%) - Light Background */}
                <div className="flex-1 bg-[#F1F5F9] relative border-r border-slate-200 p-4 md:p-6">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white via-transparent to-transparent pointer-events-none"></div>
                    
                    {/* Viewport passing direct canvasState with Paper Theme */}
                    <Viewport 
                        payload={{
                            mode: 'scientific', 
                            data: canvasState.data || canvasState, // Robust fallback
                            title: canvasState.title || "Coordinate Plane",
                            theme: 'paper', // Light theme active
                            incremental: true
                        }}
                        subject="Graphing"
                    />

                    {/* Loading Overlay inside the graph area */}
                    <AnimatePresence>
                        {status === 'thinking' && (
                            <motion.div 
                                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                                className="absolute top-6 right-6 bg-white/90 backdrop-blur-md px-4 py-2.5 rounded-xl border border-slate-200 shadow-lg flex items-center gap-3 z-20"
                            >
                                <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                                <span className="text-[10px] font-mono font-bold text-slate-700">Calculating...</span>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Side Panel: The Expert Chat (30%) - Light Mode */}
                <div className="w-[350px] md:w-[400px] flex flex-col bg-white border-l border-slate-200 relative z-20 shadow-xl">
                    
                    {/* User Plotting Control */}
                    <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col gap-3">
                        <div className="flex justify-between items-center">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Function Plotter</p>
                            <span className="text-[9px] text-indigo-500 font-mono font-bold">f(x)</span>
                        </div>

                        {/* Math Helpers Toolbar */}
                        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                            {MATH_HELPERS.map((h, i) => (
                                <button 
                                    key={i}
                                    onClick={() => insertHelper(h.insert)}
                                    className="px-2 py-1.5 bg-white hover:bg-indigo-50 rounded-md text-[10px] font-mono text-slate-600 border border-slate-200 hover:border-indigo-200 transition-colors min-w-[32px] font-medium shadow-sm"
                                >
                                    {h.label}
                                </button>
                            ))}
                        </div>

                        <div className="relative">
                            <div className="flex gap-2 relative z-10">
                                <div className="flex-1 flex items-center bg-white border border-slate-200 rounded-xl px-3 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/10 transition-all h-12 shadow-sm">
                                    <span className="text-slate-400 font-serif italic mr-2 text-sm">y =</span>
                                    <input 
                                        id="formula-input"
                                        value={functionInput}
                                        onChange={(e) => setFunctionInput(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && handlePlot()}
                                        placeholder="e.g. x^2 + 1"
                                        className="flex-1 bg-transparent border-none outline-none text-slate-900 text-sm h-full font-mono placeholder-slate-300"
                                        autoComplete="off"
                                    />
                                </div>
                                <button 
                                    onClick={handlePlot}
                                    className="px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider shadow-md hover:shadow-lg transition-all active:scale-95 h-12"
                                >
                                    Plot
                                </button>
                            </div>

                            {/* Live KaTeX Preview - Light Mode */}
                            <AnimatePresence>
                                {functionInput && (
                                    <motion.div 
                                        initial={{ opacity: 0, y: -10 }} 
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -5 }}
                                        className="absolute top-14 left-0 right-0 p-3 bg-white/95 backdrop-blur-xl border border-slate-200 rounded-xl shadow-xl z-50 pointer-events-none"
                                    >
                                        <div className="flex items-center gap-2 text-indigo-500 text-xs font-bold mb-1">
                                            <Icons.Sparkle className="text-[10px]" /> Preview
                                        </div>
                                        <div className="text-lg text-slate-800">
                                            <LatexRenderer content={`y = ${formatForLatex(functionInput)}`} />
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                        
                        {/* Quick Examples */}
                        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 mt-1">
                            {EXAMPLE_FUNCTIONS.map(f => (
                                <button 
                                    key={f} 
                                    onClick={() => { setFunctionInput(f); plotFunction(f); }}
                                    className="px-3 py-1.5 bg-slate-100 hover:bg-indigo-50 rounded-lg text-[10px] font-mono text-slate-500 hover:text-indigo-600 transition-colors whitespace-nowrap border border-transparent hover:border-indigo-100"
                                >
                                    {f}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Chat History - Light Mode */}
                    <div className="flex-1 overflow-y-auto p-4 custom-scrollbar space-y-4 bg-white">
                        {messages.length === 0 && (
                            <div className="text-center py-10 opacity-40">
                                <Icons.Terminal className="text-4xl mx-auto mb-2 text-slate-300" />
                                <p className="text-xs uppercase tracking-widest text-slate-400">System Ready</p>
                                <p className="text-[10px] mt-1 text-slate-400">Plot a function above, then ask questions about it.</p>
                            </div>
                        )}
                        
                        {messages.map((msg, i) => (
                            <motion.div 
                                key={msg.id || i}
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                            >
                                <div className={`max-w-[90%] p-3 rounded-2xl text-xs font-medium leading-relaxed shadow-sm ${
                                    msg.role === 'user' 
                                        ? 'bg-indigo-600 text-white rounded-br-none' 
                                        : 'bg-slate-100 border border-slate-200 text-slate-700 rounded-bl-none'
                                }`}>
                                    {msg.blocks.map((block, bi) => (
                                        <BlockRenderer key={bi} block={block} onAction={(_, l) => handleSendMessage(l)} />
                                    ))}
                                </div>
                            </motion.div>
                        ))}

                        {status === 'thinking' && (
                            <div className="flex justify-start">
                                <div className="bg-slate-100 px-4 py-2 rounded-full flex gap-1 items-center border border-slate-200">
                                    <span className="w-1 h-1 bg-indigo-500 rounded-full animate-bounce"></span>
                                    <span className="w-1 h-1 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></span>
                                    <span className="w-1 h-1 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Chat Input - Light Mode */}
                    <div className="p-4 bg-slate-50 border-t border-slate-200">
                        <div className="flex gap-2 items-end bg-white p-2 rounded-xl border border-slate-200 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/10 transition-all shadow-sm">
                            <textarea 
                                value={chatInput}
                                onChange={e => setChatInput(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSendMessage(chatInput), setChatInput(''))}
                                placeholder="Ask about the graph..."
                                className="flex-1 bg-transparent border-none outline-none text-sm text-slate-900 placeholder-slate-400 resize-none h-10 py-2.5 px-2 font-sans"
                                disabled={status !== 'idle'}
                            />
                            <button 
                                onClick={() => { handleSendMessage(chatInput); setChatInput(''); }}
                                disabled={!chatInput.trim() || status !== 'idle'}
                                className="p-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:bg-slate-200 shadow-sm"
                            >
                                <Icons.PaperPlaneRight />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
