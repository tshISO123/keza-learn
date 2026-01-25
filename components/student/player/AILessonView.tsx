
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Icons } from '../../common/Icons';
import { RichTextRenderer } from '../../common/Renderers';
import { useStore, useStudentStore } from '../../../services/store';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from '../../../services/toast';
import DOMPurify from 'dompurify';
import { logger } from '../../../services/logger';
import { useTutorEngine } from '../../../hooks/useTutorEngine';
import { Viewport } from '../../tutor/board/Viewport';
import { BlockRenderer } from '../../tutor/TutorRenderers';

interface AILessonViewProps {
    data: string;
    onBack: () => void;
}

export const AILessonView = ({ data, onBack }: AILessonViewProps) => {
    const { logEngagement, currentUser } = useStore();
    const { commitSessionData } = useStudentStore();
    
    // --- ARCHITECTURAL FIX: Safe Data Derivation ---
    // We use useMemo to ensure 'lesson' and 'slides' are ALWAYS valid objects
    // This happens BEFORE any effects or renders.
    const lesson = useMemo(() => {
        try {
            if (!data) throw new Error("Empty data");
            const parsed = JSON.parse(data);
            return {
                title: parsed.title || "Lesson",
                description: parsed.description || "",
                subject: parsed.subject || "General",
                // Guaranteed Array
                slides: Array.isArray(parsed.slides) ? parsed.slides : [{ title: "Overview", content: parsed.content || "Content unavailable", visualType: 'none' }],
                sessionId: parsed.sessionId,
                isInteractive: !!parsed.isInteractive
            };
        } catch (e) {
            // Fallback object so UI never crashes
            return {
                title: "Lesson Note",
                description: "View content",
                subject: "General",
                slides: [{ title: "Note", content: data, visualType: 'none' }],
                sessionId: undefined,
                isInteractive: false
            };
        }
    }, [data]);

    const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
    const [viewMode, setViewMode] = useState<'visual' | 'notes'>('visual');
    const [chatInput, setChatInput] = useState('');
    const startTimeRef = useRef(Date.now());
    
    // Safe derived values
    const slides = lesson.slides;
    const currentSlide = slides[currentSlideIndex];
    const slidesCount = slides.length; // Always safe now

    const isInteractive = lesson.isInteractive;
    
    const { messages, status, handleSendMessage, canvasState } = useTutorEngine(
        isInteractive ? { 
            subject: lesson.subject, 
            topic: lesson.title,
            grade: currentUser?.grade || '10'
        } : null,
        lesson.sessionId
    );

    useEffect(() => {
        return () => {
            if (currentUser) {
                const duration = (Date.now() - startTimeRef.current) / 1000;
                logEngagement(currentUser.id, duration, 'lesson');
                commitSessionData();
            }
        };
    }, [currentUser, logEngagement, commitSessionData]);

    const handleChatSubmit = () => {
        if (!chatInput.trim() || status !== 'idle') return;
        handleSendMessage(chatInput);
        setChatInput('');
    };
    
    const handleBack = () => {
        commitSessionData();
        onBack();
    };

    const renderVisual = (slide: any) => {
        if (isInteractive) {
            return (
                <div className="w-full h-full p-4 md:p-8">
                    <Viewport 
                        payload={{ 
                            mode: (canvasState.mode !== 'none' ? canvasState.mode : 'scientific') as any, 
                            data: canvasState.data || canvasState, 
                            title: canvasState.title || "Graphing Lab", 
                            incremental: true,
                            theme: 'slate'
                        }} 
                        subject={lesson.subject === 'graphing-lab' ? 'Graphing Lab' : 'Mathematics'} 
                    />
                </div>
            );
        }

        if (!slide) return null;
        try {
            if (slide.visualType === 'image' && slide.visualData) {
                return (
                    <div className="w-full h-full flex items-center justify-center p-4">
                        <img src={slide.visualData} alt={slide.title} className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl border border-white/10" />
                    </div>
                );
            }
            if ((slide.visualType === 'svg' || slide.visualType === 'diagram') && typeof slide.visualData === 'string' && slide.visualData.length > 20) {
                let cleanData = slide.visualData.replace(/^```(xml|svg)?/, '').replace(/```$/, '').trim();
                if (!cleanData.includes('xmlns')) cleanData = cleanData.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
                return (
                    <div className="w-full h-full p-8 md:p-16 flex items-center justify-center">
                        <div 
                            className="w-full h-full max-w-full max-h-full drop-shadow-2xl flex items-center justify-center [&>svg]:w-full [&>svg]:h-auto [&>svg]:max-h-full" 
                            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(cleanData, { USE_PROFILES: { svg: true, svgFilters: true } }) }} 
                        />
                    </div>
                );
            }
        } catch (err: any) { }
        
        return (
            <div className="w-full h-full flex flex-col items-center justify-center text-center p-12 bg-keza-dark-surface/50 relative overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-500/10 via-transparent to-transparent"></div>
                <div className="w-24 h-24 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-3xl flex items-center justify-center text-white text-4xl shadow-glow mb-8 animate-pulse-slow">
                    <Icons.Lightbulb />
                </div>
                <h3 className="text-3xl font-display font-black text-white leading-tight max-w-sm">{slide?.title || "Concept"}</h3>
            </div>
        );
    };

    return (
        <div className="fixed inset-0 z-50 bg-[#FAF9F6] dark:bg-keza-dark-bg flex flex-col animate-in fade-in duration-500 overflow-hidden font-sans">
            {/* Header */}
            <div className="px-6 py-5 bg-white/80 dark:bg-keza-dark-surface/90 backdrop-blur-xl border-b border-gray-200 dark:border-white/5 z-40 flex items-center justify-between shrink-0 shadow-sm">
                <div className="flex items-center gap-5">
                    <button onClick={handleBack} className="p-2.5 bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 rounded-full transition-all text-gray-500 dark:text-gray-400 hover:scale-110"><Icons.ArrowLeft /></button>
                    <div>
                        <h1 className="text-lg font-display font-black text-gray-900 dark:text-white truncate max-w-[200px] md:max-w-md leading-none uppercase tracking-tight">{lesson.title}</h1>
                        <div className="flex items-center gap-3 mt-1.5">
                            <div className="w-24 md:w-40 h-1.5 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
                                <motion.div 
                                    className="h-full bg-gradient-to-r from-keza-primary-500 to-indigo-500" 
                                    initial={{ width: 0 }}
                                    animate={{ width: `${((currentSlideIndex + 1) / slidesCount) * 100}%` }}
                                    transition={{ duration: 0.8, ease: "circOut" }}
                                />
                            </div>
                            <span className="text-[10px] font-black text-gray-400 font-mono tracking-widest">{currentSlideIndex + 1} OF {slidesCount}</span>
                        </div>
                    </div>
                </div>
                
                <div className="flex bg-gray-100 dark:bg-black/40 p-1.5 rounded-2xl border border-gray-200 dark:border-white/10 gap-1">
                    <button onClick={() => setViewMode('visual')} className={`px-5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${viewMode === 'visual' ? 'bg-white dark:bg-keza-primary-500 text-keza-primary-600 dark:text-white shadow-lg' : 'text-gray-400 hover:text-gray-600'}`}>
                        <Icons.Layout /> {isInteractive ? 'Workspace' : 'Visuals'}
                    </button>
                    <button onClick={() => setViewMode('notes')} className={`px-5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${viewMode === 'notes' ? 'bg-white dark:bg-keza-primary-500 text-keza-primary-600 dark:text-white shadow-lg' : 'text-gray-400 hover:text-gray-600'}`}>
                        <Icons.FileText /> {isInteractive ? 'Review' : 'Content'}
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-hidden relative">
                <AnimatePresence mode="wait">
                    {viewMode === 'visual' ? (
                        <motion.div 
                            key="visual" 
                            initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
                            className="w-full h-full flex flex-col md:flex-row overflow-hidden bg-white dark:bg-keza-dark-bg"
                        >
                            {/* Left Pane */}
                            <div className="w-full md:w-[60%] h-[40vh] md:h-full relative bg-gray-50 dark:bg-black/20 shrink-0 border-b md:border-b-0 md:border-r border-gray-200 dark:border-white/5">
                                <div className="absolute inset-0 bg-mesh-light dark:bg-mesh-dark opacity-40 pointer-events-none"></div>
                                <AnimatePresence mode="wait">
                                    <motion.div 
                                        key={isInteractive ? 'interactive-board' : currentSlideIndex}
                                        initial={{ opacity: 0, scale: 0.98 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 1.02 }}
                                        transition={{ duration: 0.4 }}
                                        className="w-full h-full"
                                    >
                                        {renderVisual(currentSlide)}
                                    </motion.div>
                                </AnimatePresence>
                            </div>

                            {/* Right Pane */}
                            <div className="flex-1 h-full bg-white dark:bg-[#0B1120] relative flex flex-col shadow-2xl z-10 md:rounded-l-[40px] md:border-l border-gray-100 dark:border-white/5">
                                <div className="flex-1 overflow-y-auto p-6 md:p-8 custom-scrollbar scroll-smooth">
                                    <div className="max-w-xl mx-auto pb-10">
                                        {/* Static content from the current slide */}
                                        {!isInteractive && (
                                            <AnimatePresence mode="wait">
                                                <motion.div 
                                                    key={currentSlideIndex}
                                                    initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }}
                                                    transition={{ duration: 0.3 }}
                                                >
                                                    <div className="flex items-center gap-3 mb-6">
                                                        <span className="w-12 h-12 bg-indigo-500 rounded-full flex items-center justify-center text-white"><Icons.FileText /></span>
                                                        <div>
                                                             <span className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.2em] block">Part {currentSlideIndex + 1}</span>
                                                             <h2 className="text-3xl md:text-4xl font-display font-black text-gray-900 dark:text-white leading-[1.1] tracking-tight">{currentSlide?.title || "Loading..."}</h2>
                                                        </div>
                                                    </div>
                                                    <div className="prose prose-lg dark:prose-invert font-sans">
                                                        <RichTextRenderer content={currentSlide?.content || ""} />
                                                    </div>
                                                </motion.div>
                                            </AnimatePresence>
                                        )}

                                        {/* Interactive Messages */}
                                        {isInteractive && (
                                            <div className="space-y-6">
                                                {messages.map((msg, i) => (
                                                    <motion.div 
                                                        key={msg.id || i} 
                                                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                                                        className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                                                    >
                                                        <div className={`p-4 rounded-2xl max-w-[90%] text-sm shadow-sm ${
                                                            msg.role === 'user' 
                                                                ? 'bg-indigo-600 text-white rounded-br-none' 
                                                                : 'bg-gray-100 dark:bg-white/5 dark:text-gray-100 rounded-bl-none border border-gray-200 dark:border-white/10'
                                                        }`}>
                                                            {msg.blocks.map((block, bi) => (
                                                                <BlockRenderer key={bi} block={block} onAction={(_, l) => handleSendMessage(l)} />
                                                            ))}
                                                        </div>
                                                    </motion.div>
                                                ))}
                                                <div className="h-4" />
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Interactive Input */}
                                {isInteractive && (
                                    <div className="p-4 bg-gray-50/50 dark:bg-black/40 backdrop-blur-md border-t border-gray-200 dark:border-white/5">
                                        <div className="max-w-xl mx-auto flex gap-2 bg-white dark:bg-gray-800 p-1.5 rounded-2xl border border-gray-200 dark:border-white/10 shadow-lg focus-within:ring-2 focus-within:ring-indigo-500/20">
                                            <input 
                                                value={chatInput}
                                                onChange={e => setChatInput(e.target.value)}
                                                onKeyDown={e => e.key === 'Enter' && handleChatSubmit()}
                                                disabled={status !== 'idle'}
                                                placeholder="Ask a question..."
                                                className="flex-1 bg-transparent border-none px-4 py-2 text-sm focus:ring-0 outline-none dark:text-white placeholder-gray-400"
                                            />
                                            <button onClick={handleChatSubmit} disabled={!chatInput.trim() || status !== 'idle'} className="p-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-md"><Icons.PaperPlaneRight /></button>
                                        </div>
                                    </div>
                                )}

                                {/* Bottom Nav for non-interactive content */}
                                {!isInteractive && (
                                    <div className="hidden md:flex p-6 border-t border-gray-100 dark:border-white/5 bg-gray-50/30 dark:bg-black/20 backdrop-blur-md justify-between items-center px-12">
                                        <button onClick={() => setCurrentSlideIndex(v => Math.max(0, v - 1))} disabled={currentSlideIndex === 0} className="px-8 py-3.5 rounded-2xl font-black text-sm text-gray-400 hover:text-gray-900 dark:hover:text-white disabled:opacity-20 transition-all"><Icons.ArrowLeft className="inline mr-2" /> Previous</button>
                                        <button onClick={() => currentSlideIndex < slides.length - 1 ? setCurrentSlideIndex(v => v + 1) : handleBack()} className="px-10 py-4 bg-keza-primary-600 hover:bg-keza-primary-700 text-white rounded-[24px] font-black text-sm shadow-glow flex items-center gap-3 transition-all">
                                            {currentSlideIndex === slides.length - 1 ? "Complete Lesson" : "Next Concept"} <Icons.CaretRight className="text-lg" />
                                        </button>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    ) : (
                        <motion.div 
                            key="notes" 
                            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
                            className="h-full overflow-y-auto bg-[#FAF9F6] dark:bg-[#020617] p-4 md:p-12 custom-scrollbar overscroll-contain"
                        >
                            <div className="max-w-4xl mx-auto bg-white dark:bg-[#0F172A] shadow-2xl rounded-[48px] p-8 md:p-20 border border-gray-100 dark:border-white/5 relative shadow-indigo-500/5 paper-texture dark:bg-none">
                                <div className="absolute top-0 inset-x-0 h-3 bg-gradient-to-r from-keza-primary-500 via-indigo-600 to-purple-700 rounded-t-[48px]"></div>
                                <div className="text-center mb-20">
                                    <h1 className="text-5xl md:text-7xl font-display font-black text-gray-900 dark:text-white leading-[1.05] tracking-tight mb-8 drop-shadow-sm">{lesson.title}</h1>
                                    <p className="text-gray-500 dark:text-gray-400 text-xl font-medium max-w-2xl mx-auto leading-relaxed">{lesson.description}</p>
                                </div>
                                
                                {slides.map((slide: any, idx: number) => (
                                    <div key={idx} className="mb-24 last:mb-0 relative group">
                                        <h3 className="text-3xl md:text-4xl font-display font-black text-gray-900 dark:text-white tracking-tight mb-6">{slide.title}</h3>
                                        <div className="prose prose-lg md:prose-xl dark:prose-invert font-serif">
                                            <RichTextRenderer content={slide.content || ''} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};
