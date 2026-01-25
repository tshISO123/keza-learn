
import { useState, useRef, useEffect } from 'react';
import { useStore } from '../services/store';
import { useEvent } from './useEvent';
import { actionExecutor } from '../services/ai/actionExecutor';
import { geminiService } from '../services/gemini';
import { getSubjectConfig } from '../registry/index';
import { socketService } from '../services/socket';
import { CanvasState } from '../types';
import { getTutorAgentCtor } from './getTutorAgent';

/**
 * useGraphingEngine
 * 
 * Specialized AI orchestrator for the Graphing Calculator.
 * Handles mathematical plotting, function analysis, and scientific data.
 */
export const useGraphingEngine = () => {
    const { currentUser, labSession, setLabSession, updateLabSession } = useStore();
    const { emit, useEventListener } = useEvent();
    
    const [status, setStatus] = useState<'idle' | 'thinking' | 'acting' | 'error'>('idle');
    const agentRef = useRef<any | null>(null);
    const subjectConfig = getSubjectConfig('graphing-lab');

    // 1. Initialization: Setup Graphing Session
    useEffect(() => {
        const userId = currentUser?.id || 'guest';
        const requiredSessionId = `graphing-lab-${userId}`;

        if (labSession.sessionId !== requiredSessionId) {
            console.log("[GraphingEngine] Booting scientific core:", requiredSessionId);
            setLabSession(requiredSessionId, [], { mode: 'scientific', data: {} });
            socketService.joinSession(requiredSessionId);
        } else if (!agentRef.current) {
            socketService.joinSession(requiredSessionId);
        }
    }, [currentUser?.id, labSession.sessionId, setLabSession]);

    // 2. Agent Binding
    useEffect(() => {
        if (!labSession.sessionId) return;
        
        if (!agentRef.current || (typeof agentRef.current.getSessionId === 'function' && agentRef.current.getSessionId() !== labSession.sessionId)) {
            (async () => {
                const initialState = labSession.canvasState || { mode: 'scientific', data: {} };
                try {
                    const AgentCtor = await getTutorAgentCtor();
                    agentRef.current = new AgentCtor({
                        ai: geminiService,
                        executor: actionExecutor,
                        context: { 
                            subject: 'graphing-lab',
                            topic: 'Graphing Laboratory', 
                            studentName: currentUser?.name 
                        },
                        sessionId: labSession.sessionId,
                        config: subjectConfig,
                        initialCanvasState: initialState
                    }, labSession.messages);
                } catch (e) {
                    console.warn('[GraphingEngine] Agent load failed:', e);
                    agentRef.current = null;
                }
            })();
        }
    }, [labSession.sessionId, currentUser, subjectConfig]);

    // 3. Event Handling
    useEventListener('VISUAL_UPDATE_REQUIRED', (event) => {
        if (event.payload.sessionId !== labSession.sessionId) return;

        if (event.metadata?.status) {
            setStatus(event.metadata.status);
        } else if (event.payload?.messages && status === 'thinking') {
             setStatus('idle');
        }

        const { messages, canvasState } = event.payload;
        if (messages || canvasState) {
            updateLabSession(messages, canvasState);
        }
    });

    useEventListener('SYSTEM_ERROR', (event) => {
        if (event.metadata?.sessionId && event.metadata.sessionId !== labSession.sessionId) return;
        setStatus('error');
    });

    // 4. Send Message Handler
    const handleSendMessage = async (text: string) => {
        if (!labSession.sessionId) return;
        if (!agentRef.current) { console.error("[GraphingEngine] Agent not ready"); return; }
        
        if (status === 'error') setStatus('idle');

        emit('PROMPT_SUBMITTED', { 
            text, 
            sessionId: labSession.sessionId, 
            agent: agentRef.current 
        });
    };

    // 5. Manual Plot Handler
    const plotFunction = (formula: string) => {
        if (!formula.trim()) return;
        const newCanvasState: CanvasState = {
            mode: 'scientific',
            title: `Plot: ${formula}`,
            data: {
                commands: [{ type: 'plot', formula: formula, color: '#6366f1', label: formula }],
                isGraph: true
            }
        };
        updateLabSession(undefined, newCanvasState);
        if (agentRef.current) agentRef.current.setCanvasState(newCanvasState);
    };

    return { 
        messages: labSession.messages || [], 
        status, 
        handleSendMessage,
        plotFunction, 
        canvasState: labSession.canvasState || { mode: 'scientific', data: {} },
        sessionId: labSession.sessionId
    };
};
