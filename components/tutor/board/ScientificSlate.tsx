
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BoardPayload } from './BoardRegistry';
import { GeometryEngine, Point } from '../../../core/math/geometry';
import { Icons } from '../../common/Icons';
import { WorkerRequest, WorkerResponse, GraphFeatures } from '../../../core/math/math.types';
import { MATH_WORKER_CODE } from '../../../core/math/math.worker.blob';
import { useUiStore } from '../../../services/store';

const GRAPH_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#a855f7', '#ec4899', '#06b6d4', '#84cc16'];

// Throttle Utility for Phase 2 Optimization
function throttle(func: Function, limit: number) {
    let inThrottle: boolean;
    let timer: any = null;
    const wrapped = function(this: any, ...args: any[]) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            timer = setTimeout(() => { inThrottle = false; timer = null; }, limit);
        }
    };
    (wrapped as any).cancel = () => { if (timer) { clearTimeout(timer); timer = null; } inThrottle = false; };
    return wrapped as any;
}

export const ScientificSlate: React.FC<{ payload: BoardPayload }> = ({ payload }) => {
    const { liteMode } = useUiStore();
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const workerRef = useRef<Worker | null>(null);
    const requestRef = useRef<number>(0);

    const [hoverPos, setHoverPos] = useState<Point | null>(null);
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const [showGrid, setShowGrid] = useState(true);
    
    // Theme Logic
    const isPaper = payload.theme === 'paper';
    const bgClass = isPaper ? 'bg-white' : 'bg-[#050B18]';
    
    // Interaction State
    const isDragging = useRef(false);
    const lastMousePos = useRef<{ x: number, y: number } | null>(null);

    // --- STABILITY FIX: Ref for bounds to prevent frequent throttler recreation ---
    const [bounds, setBounds] = useState({ minX: -10, maxX: 10, minY: -10, maxY: 10 });
    const boundsRef = useRef(bounds);
    useEffect(() => { boundsRef.current = bounds; }, [bounds]);

    // Plot Data Cache
    const plotDataRef = useRef<Record<string, Float32Array>>({});
    const featureDataRef = useRef<Record<string, GraphFeatures>>({});

    // Robust Data Extraction
    const rawData = payload.data || {};
    const effectiveData = rawData.data || rawData; 
    
    const rawCommands = effectiveData.commands || effectiveData.geometryData?.commands || [];
    const defaultFormula = effectiveData.logicPayload?.formula || effectiveData.formula || "";
    
    const commands = useMemo(() => {
        const cmds = [...(Array.isArray(rawCommands) ? rawCommands : [])];
        if (cmds.length === 0 && defaultFormula) {
            cmds.push({ type: 'plot', formula: defaultFormula });
        }
        return cmds;
    }, [rawCommands, defaultFormula]);

    const isGraph = effectiveData.isGraph ?? effectiveData.geometryData?.isGraph ?? true;

    // Trig Detection
    const isTrig = useMemo(() => {
        const checkStr = (str: string) => {
            if (!str) return false;
            const s = String(str).toLowerCase();
            return s.includes('sin') || s.includes('cos') || s.includes('tan') || s.includes('sec') || s.includes('cot') || s.includes('pi');
        };
        return commands.some((c: any) => c.type === 'plot' && checkStr(c.formula));
    }, [commands]);
    
    // Initial Bounds
    const initialBounds = useMemo(() => {
        if (!isGraph) return { minX: 0, maxX: 100, minY: 0, maxY: 100 };
        if (isTrig) return { minX: -Math.PI * 2.2, maxX: Math.PI * 2.2, minY: -3.5, maxY: 3.5 };
        return { minX: -10, maxX: 10, minY: -10, maxY: 10 };
    }, [isGraph, isTrig]);

    useEffect(() => {
        setBounds(initialBounds);
    }, [JSON.stringify(initialBounds)]);

    // Initialize Worker via Blob
    useEffect(() => {
        let blobUrl: string;
        try {
            const blob = new Blob([MATH_WORKER_CODE], { type: 'application/javascript' });
            blobUrl = URL.createObjectURL(blob);
            workerRef.current = new Worker(blobUrl);
            
            workerRef.current.onmessage = (e: MessageEvent<WorkerResponse>) => {
                const { requestId, results, features } = e.data;
                if (requestId === requestRef.current) {
                    plotDataRef.current = results;
                    featureDataRef.current = features || {};
                    draw(); // Trigger immediate redraw with new data
                }
            };
        } catch (e) {
            console.error("Worker initialization failed:", e);
        }

        return () => {
            workerRef.current?.terminate();
            if (blobUrl) URL.revokeObjectURL(blobUrl);
        };
    }, []);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const observer = new ResizeObserver((entries) => {
            for (const entry of entries) {
                const { width, height } = entry.contentRect;
                if (width > 0 && height > 0) {
                    setDimensions({ width, height });
                }
            }
        });

        observer.observe(container);
        return () => observer.disconnect();
    }, []);

    // --- WORKER DISPATCH ---
    useEffect(() => {
        if (!workerRef.current || dimensions.width === 0) return;

        const plotCommands = commands.filter((c: any) => c.type === 'plot' && c.formula);
        if (plotCommands.length === 0) {
            draw(); 
            return;
        }

        const formulas = plotCommands.map((c: any) => c.formula);
        requestRef.current++; // Increment ID

        // OPTIMIZATION: Reduce resolution request in Lite Mode
        const req: WorkerRequest = {
            requestId: requestRef.current,
            width: liteMode ? dimensions.width / 2 : dimensions.width, // Half-resolution calc for performance
            bounds: { minX: bounds.minX, maxX: bounds.maxX },
            formulas
        };

        workerRef.current.postMessage(req);
        
        draw(); 
    }, [bounds, commands, dimensions.width, showGrid, isPaper, payload.highlightedId, liteMode]);


    // --- DRAW LOGIC ---
    const draw = () => {
        const canvas = canvasRef.current;
        if (!canvas || dimensions.width === 0 || dimensions.height === 0) return;
        
        const ctx = canvas.getContext('2d', { alpha: true });
        if (!ctx) return;
        
        // OPTIMIZATION: Use 1.0 DPR in Lite Mode, else device DPR
        const dpr = liteMode ? 1 : (window.devicePixelRatio || 1);
        const w = dimensions.width;
        const h = dimensions.height;

        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
            canvas.width = w * dpr;
            canvas.height = h * dpr;
            ctx.scale(dpr, dpr);
        }
        
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); 
        ctx.clearRect(0, 0, w, h);

        const engine = new GeometryEngine(w, h, bounds);

        // Theme colors
        const gridColor = isPaper ? 'rgba(0,0,0,0.06)' : 'rgba(255, 255, 255, 0.08)';
        const axisColor = isPaper ? 'rgba(0,0,0,0.3)' : 'rgba(255, 255, 255, 0.3)';
        
        // --- GRID RENDERING ---
        if (isGraph && showGrid) {
            ctx.strokeStyle = gridColor;
            ctx.lineWidth = 1;
            
            const rangeX = bounds.maxX - bounds.minX;
            let stepX = 1;
            if (isTrig) stepX = Math.PI / 2;
            else if (rangeX > 100) stepX = 10;
            else if (rangeX > 50) stepX = 5;
            else if (rangeX > 20) stepX = 2;
            else if (rangeX < 5) stepX = 0.5;

            const rangeY = bounds.maxY - bounds.minY;
            let stepY = 1;
            if (rangeY > 100) stepY = 10;
            else if (rangeY > 50) stepY = 5;
            else if (rangeY < 5) stepY = 0.5;

            // Vertical Lines
            const startX = Math.floor(bounds.minX / stepX) * stepX;
            for (let x = startX; x <= bounds.maxX + 0.1; x += stepX) {
                const p = engine.toPixels(x, 0);
                ctx.beginPath(); 
                ctx.strokeStyle = Math.abs(x) < 0.01 ? axisColor : gridColor;
                ctx.lineWidth = Math.abs(x) < 0.01 ? 2 : 1;
                ctx.moveTo(p.x, 0); ctx.lineTo(p.x, h); ctx.stroke();
            }
            
            // Horizontal Lines
            const startY = Math.floor(bounds.minY / stepY) * stepY;
            for (let y = startY; y <= bounds.maxY + 0.1; y += stepY) {
                const p = engine.toPixels(0, y);
                ctx.beginPath(); 
                ctx.strokeStyle = Math.abs(y) < 0.01 ? axisColor : gridColor;
                ctx.lineWidth = Math.abs(y) < 0.01 ? 2 : 1;
                ctx.moveTo(0, p.y); ctx.lineTo(w, p.y); ctx.stroke();
            }
        }

        // --- PLOTTING ---
        let plotIndex = 0;
        commands.forEach((cmd: any) => {
            ctx.save();
            ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();

            const isHighlighted = payload.highlightedId && (
                payload.highlightedId === cmd.label || 
                payload.highlightedId === cmd.formula ||
                payload.highlightedId === cmd.name
            );

            const color = cmd.color || GRAPH_COLORS[plotIndex % GRAPH_COLORS.length];
            
            if (cmd.type === 'plot' && cmd.formula) {
                const yValues = plotDataRef.current[cmd.formula];
                
                if (yValues) {
                    // Skip halo in lite mode for performance
                    if (isHighlighted && !liteMode) {
                        ctx.strokeStyle = color;
                        ctx.lineWidth = 12;
                        ctx.globalAlpha = 0.2;
                        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
                        ctx.beginPath();
                        const len = yValues.length;
                        const stepX = (bounds.maxX - bounds.minX) / (liteMode ? dimensions.width / 2 : w);
                        let started = false;
                        for (let i = 0; i < len; i++) {
                            const y = yValues[i];
                            if (isNaN(y) || !Number.isFinite(y)) { started = false; continue; }
                            const p = engine.toPixels(bounds.minX + i * stepX, y);
                            if (!started) { ctx.moveTo(p.x, p.y); started = true; } else { ctx.lineTo(p.x, p.y); }
                        }
                        ctx.stroke();
                        ctx.globalAlpha = 1.0;
                    }

                    // Main Curve
                    ctx.strokeStyle = color;
                    ctx.lineWidth = cmd.width || (isHighlighted ? 4 : 3);
                    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
                    ctx.setLineDash(cmd.isDashed ? [5, 5] : []);
                    
                    ctx.beginPath();
                    let started = false;
                    const len = yValues.length;
                    const stepX = (bounds.maxX - bounds.minX) / (liteMode ? dimensions.width / 2 : w);
                    for (let i = 0; i < len; i++) {
                        const y = yValues[i];
                        if (isNaN(y) || !Number.isFinite(y)) { started = false; continue; }
                        const p = engine.toPixels(bounds.minX + i * stepX, y);
                        if (!started) { ctx.moveTo(p.x, p.y); started = true; } else { ctx.lineTo(p.x, p.y); }
                    }
                    ctx.stroke();
                }
                plotIndex++;
            }
            
            if (cmd.type === 'point' && cmd.coords) {
                const p = engine.toPixels(cmd.coords[0], cmd.coords[1]);
                
                if (isHighlighted && !liteMode) {
                    ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); 
                    ctx.fillStyle = color; ctx.globalAlpha = 0.3; ctx.fill(); ctx.globalAlpha = 1;
                }

                ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
                ctx.fillStyle = 'white'; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
                
                if (cmd.label) {
                    ctx.fillStyle = isPaper ? '#1e293b' : 'white'; 
                    ctx.font = isHighlighted ? 'bold 16px Inter' : 'bold 12px Inter';
                    ctx.fillText(cmd.label, p.x + 12, p.y - 12);
                }
            }

            ctx.restore();
        });
    };

    // --- INTERACTION HANDLERS ---
    
    // Click Detection for Visual-to-Text
    const handleCanvasClick = (e: React.MouseEvent) => {
        if (isDragging.current) return;
        if (!payload.onObjectClick) return;

        const rect = canvasRef.current!.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const engine = new GeometryEngine(dimensions.width, dimensions.height, bounds);

        for (const cmd of commands) {
            if (cmd.type === 'point' && cmd.coords) {
                const p = engine.toPixels(cmd.coords[0], cmd.coords[1]);
                const dist = Math.sqrt(Math.pow(p.x - mouseX, 2) + Math.pow(p.y - mouseY, 2));
                if (dist < 15) { 
                    payload.onObjectClick(cmd.label || cmd.name || 'Point', 'point');
                    return;
                }
            }
        }
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        isDragging.current = true;
        lastMousePos.current = { x: e.clientX, y: e.clientY };
    };

    // FIX: Removed illegal nested hook. Using a ref for bounds to maintain stability across renders for throttle.
    const handleMouseMoveInteraction = useMemo(() => throttle((e: React.MouseEvent) => {
        if (!isDragging.current || !lastMousePos.current) return;
        const dx = e.clientX - lastMousePos.current.x;
        const dy = e.clientY - lastMousePos.current.y;
        
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
            const currentBounds = boundsRef.current;
            const rangeX = currentBounds.maxX - currentBounds.minX;
            const rangeY = currentBounds.maxY - currentBounds.minY;
            // Use 80 as approximate padding used in engine
            const logicalDx = (dx / (dimensions.width - 80)) * rangeX; 
            const logicalDy = (dy / (dimensions.height - 80)) * rangeY;

            setBounds(prev => ({
                minX: prev.minX - logicalDx, maxX: prev.maxX - logicalDx,
                minY: prev.minY + logicalDy, maxY: prev.maxY + logicalDy
            }));
        }
        lastMousePos.current = { x: e.clientX, y: e.clientY };
    }, liteMode ? 60 : 30), [dimensions, liteMode]); // removed bounds from dependency to keep throttle stable

    // Cleanup throttling on unmount
    useEffect(() => {
        return () => {
             if ((handleMouseMoveInteraction as any).cancel) {
                 (handleMouseMoveInteraction as any).cancel();
             }
        };
    }, [handleMouseMoveInteraction]);

    const handleMouseUp = () => {
        setTimeout(() => { isDragging.current = false; }, 50); 
        lastMousePos.current = null;
    };

    const handleWheel = (e: React.WheelEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const rect = canvasRef.current!.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        // Smoother zoom in normal mode
        const zoomFactor = e.deltaY < 0 ? (liteMode ? 0.8 : 0.9) : (liteMode ? 1.2 : 1.1);
        handleZoomAtPoint(cx, cy, zoomFactor);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        const panStepX = (bounds.maxX - bounds.minX) * 0.1;
        const panStepY = (bounds.maxY - bounds.minY) * 0.1;

        switch (e.key) {
            case 'ArrowLeft':
                setBounds(prev => ({ ...prev, minX: prev.minX - panStepX, maxX: prev.maxX - panStepX }));
                break;
            case 'ArrowRight':
                setBounds(prev => ({ ...prev, minX: prev.minX + panStepX, maxX: prev.maxX + panStepX }));
                break;
            case 'ArrowUp':
                setBounds(prev => ({ ...prev, minY: prev.minY + panStepY, maxY: prev.maxY + panStepY }));
                break;
            case 'ArrowDown':
                setBounds(prev => ({ ...prev, minY: prev.minY - panStepY, maxY: prev.maxY - panStepY }));
                break;
            case '+':
            case '=':
                handleZoomAtPoint(dimensions.width / 2, dimensions.height / 2, 0.9);
                break;
            case '-':
            case '_':
                handleZoomAtPoint(dimensions.width / 2, dimensions.height / 2, 1.1);
                break;
        }
    };

    const handleZoomAtPoint = (clientX: number, clientY: number, zoomFactor: number) => {
        const rangeX = bounds.maxX - bounds.minX;
        const rangeY = bounds.maxY - bounds.minY;
        const newRangeX = rangeX * zoomFactor;
        const newRangeY = rangeY * zoomFactor;
        const center = { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 };
        
        setBounds({
            minX: center.x - newRangeX / 2,
            maxX: center.x + newRangeX / 2,
            minY: center.y - newRangeY / 2,
            maxY: center.y + newRangeY / 2
        });
    };

    return (
        <div ref={containerRef} className={`relative w-full h-full flex items-center justify-center group/slate overflow-hidden ${bgClass}`}>
            <div className={`absolute inset-0 pointer-events-none ${isPaper ? 'bg-gradient-to-tr from-indigo-50/50 to-white' : 'bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-500/10 via-transparent to-transparent'}`}></div>
            
            <canvas 
                ref={canvasRef} 
                tabIndex={0}
                aria-label="Interactive Graphing Board. Use arrow keys to pan, plus and minus to zoom."
                onClick={handleCanvasClick}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMoveInteraction} 
                onMouseUp={handleMouseUp}
                onMouseLeave={() => { setHoverPos(null); handleMouseUp(); }}
                onWheel={handleWheel}
                onKeyDown={handleKeyDown}
                className="w-full h-full cursor-grab active:cursor-grabbing z-10 block outline-none focus:ring-2 focus:ring-indigo-500/50" 
                style={{ touchAction: 'none' }}
            />
            
            <div className="absolute top-6 right-6 z-30 flex flex-col gap-2">
                <button onClick={() => setShowGrid(!showGrid)} className="p-2 bg-white/10 rounded-xl hover:bg-white/20 text-white" aria-label="Toggle Grid"><Icons.Grid /></button>
                <button onClick={() => setBounds(initialBounds)} className="p-2 bg-white/10 rounded-xl hover:bg-white/20 text-white" aria-label="Reset View"><Icons.Target /></button>
            </div>
        </div>
    );
};
