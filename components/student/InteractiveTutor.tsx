import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Icons } from '../common/Icons';
import { useTutorEngine } from '../../hooks/useTutorEngine';
import { BlockRenderer } from '../tutor/TutorRenderers';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, useContentStore, useStudentStore } from '../../services/store';
import { MathToolbar } from '../tutor/MathToolbar';

// --- Sub-Component: Teacher Asset Library Picker ---
const AssetPicker = ({ onSelect, onClose, subject }: { onSelect: (url: string) => void, onClose: () => void, subject?: string }) => {
    const { courses } = useContentStore();
    
    // Extract images uploaded by teachers in the relevant courses
    const teacherAssets = useMemo(() => {
        const assets: { url: string, title: string, source: string }[] = [];
        courses.forEach(c => {
            // Filter by subject if provided, otherwise show all
            if (subject && !c.subject.toLowerCase().includes(subject.toLowerCase())) return;
            
            // Safe access to modules
            if (c.modules && Array.isArray(c.modules)) {
                c.modules.forEach(m => {
                    // Safe access to items
                    if (m.items && Array.isArray(m.items)) {
                        m.items.forEach(item => {
                            if (item.type === 'file' && (item.title.toLowerCase().includes('png') || item.title.toLowerCase().includes('jpg') || item.title.toLowerCase().includes('diagram'))) {
                                assets.push({ url: item.content || '', title: item.title, source: m.title });
                            }
                            if (item.type === 'ai_lesson') {
                                try {
                                    const parsed = JSON.parse(item.content || '{}');
                                    if (parsed.slides && Array.isArray(parsed.slides)) {
                                        parsed.slides.forEach((slide: any) => {
                                            if (slide.visualType === 'image' && slide.visualData) {
                                                assets.push({ url: slide.visualData, title: slide.title, source: item.title });
                                            }
                                        });
                                    }
                                } catch(e) {}
                            }
                        });
                    }
                });
            }
        });
        return assets;
    }, [courses, subject]);

    return (
        <div className="absolute bottom-16 left-4 right-4 bg-white dark:bg-[#1E293B] rounded-2xl shadow-xl border border-gray-200 dark:border-white/10 p-4 max-h-60 overflow-y-auto z-50 animate-in slide-in-from-bottom-2">
            <div className="flex justify-between items-center mb-3">
                <h4 className="text-xs font-bold text-gray-500 uppercase">Library Assets</h4>
                <button onClick={onClose}><Icons.X className="text-gray-400" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
                {teacherAssets.map((asset, i) => (
                    <button key={i} onClick={() => onSelect(asset.url)} className="relative aspect-square rounded-lg overflow-hidden border border-gray-200 dark:border-white/10 group">
                        <img src={asset.url} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <span className="text-[9px] text-white font-bold truncate px-1">{asset.title}</span>
                        </div>
                    </button>
                ))}
                {teacherAssets.length === 0 && <p className="text-xs text-gray-400 col-span-3 text-center py-4">No assets found for {subject}</p>}
            </div>
        </div>
    );
};

export const InteractiveTutor = ({ onBack, context }: { onBack?: () => void, context: { subject: string, topic: string, grade: string } }) => {
    const { messages, status, handleSendMessage, resetChat } = useTutorEngine(context);
    const [input, setInput] = useState('');
    const [showMath, setShowMath] = useState(false);
    const [showAssets, setShowAssets] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, [messages, status]);

    const handleSubmit = () => {
        if (!input.trim()) return;
        handleSendMessage(input);
        setInput('');
        setShowMath(false);
        setShowAssets(false);
    };

    const handleInsertMath = (latex: string) => {
        setInput(prev => prev + latex);
    };

    return (
        <div className="flex flex-col h-full bg-[#F8FAFC] dark:bg-[#020617] relative">
            {/* Header */}
            <div className="h-16 flex items-center justify-between px-6 border-b border-gray-200 dark:border-white/5 bg-white dark:bg-[#0B1120] shrink-0">
                <div className="flex items-center gap-4">
                    {onBack && (
                        <button onClick={onBack} className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full text-gray-500">
                            <Icons.ArrowLeft />
                        </button>
                    )}
                    <div>
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">{context.topic}</h2>
                        <p className="text-[10px] text-slate-500 dark:text-gray-400 font-medium">Thandi • {context.subject}</p>
                    </div>
                </div>
                <button onClick={resetChat} className="text-xs text-gray-400 hover:text-red-500 transition-colors">Reset Session</button>
            </div>

            {/* Chat Area */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6" ref={scrollRef}>
                {messages.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-full opacity-30 text-center">
                        <Icons.Sparkle className="text-6xl mb-4" />
                        <p className="text-sm font-bold">Ask me anything about {context.topic}.</p>
                    </div>
                )}
                {messages.map((msg, i) => (
                    <motion.div 
                        key={msg.id || i}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                    >
                        <div className={`max-w-[85%] rounded-2xl p-4 text-sm shadow-sm ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white dark:bg-[#1E293B] border border-gray-200 dark:border-white/10 text-gray-800 dark:text-gray-200 rounded-bl-none'}`}>
                            {msg.image && (
                                <img src={msg.image} className="max-w-full rounded-lg mb-3 border border-white/20" alt="User upload" />
                            )}
                            {msg.blocks.map((b, idx) => (
                                <BlockRenderer key={idx} block={b} onAction={(a, l) => handleSendMessage(l)} />
                            ))}
                        </div>
                    </motion.div>
                ))}
                {status === 'thinking' && (
                    <div className="flex items-center gap-2 text-gray-400 text-xs ml-4">
                        <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce delay-75"></div>
                        <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce delay-150"></div>
                    </div>
                )}
            </div>

            {/* Input Area */}
            <div className="p-4 bg-white dark:bg-[#0B1120] border-t border-gray-200 dark:border-white/5 relative">
                <AnimatePresence>
                    {showAssets && <AssetPicker subject={context.subject} onSelect={(url) => { handleSendMessage("Analyze this image", url); setShowAssets(false); }} onClose={() => setShowAssets(false)} />}
                </AnimatePresence>
                
                <MathToolbar isVisible={showMath} onInsert={handleInsertMath} />
                
                <div className="flex items-center gap-2 mt-2">
                    <button onClick={() => setShowAssets(!showAssets)} className={`p-3 rounded-xl transition-colors ${showAssets ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 dark:bg-white/5 text-gray-500'}`}>
                        <Icons.FileImage />
                    </button>
                    <button onClick={() => setShowMath(!showMath)} className={`p-3 rounded-xl transition-colors ${showMath ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 dark:bg-white/5 text-gray-500'}`}>
                        <Icons.Calculator />
                    </button>
                    <div className="flex-1 bg-gray-100 dark:bg-white/5 rounded-xl flex items-center px-4">
                        <input 
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                            placeholder="Type a message..."
                            className="w-full bg-transparent border-none outline-none py-3 text-sm text-slate-900 dark:text-white placeholder-gray-400"
                            disabled={status === 'thinking'}
                        />
                    </div>
                    <button 
                        onClick={handleSubmit} 
                        disabled={!input.trim() || status === 'thinking'}
                        className="p-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-lg"
                    >
                        <Icons.PaperPlaneRight />
                    </button>
                </div>
            </div>
        </div>
    );
};