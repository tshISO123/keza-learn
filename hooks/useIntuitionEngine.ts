
import { useState, useRef, useEffect } from 'react';
import { useStore } from '../services/store';
import { useEvent } from './useEvent';
import { actionExecutor } from '../services/ai/actionExecutor';
import { geminiService } from '../services/gemini';
import { getSubjectConfig } from '../registry/index';
import { socketService } from '../services/socket';
import { getTutorAgentCtor } from './getTutorAgent';

/**
 * useIntuitionEngine
 * 
 * Dedicated AI orchestrator for the Intuition Lab.
 * Focuses on generating visual scenes, animations, and conceptual explanations.
 */
export const useIntuitionEngine = () => {
    const { currentUser, labSession, setLabSession, updateLabSession } = useStore();
    const { emit, useEventListener } = useEvent();
    
    const [status, setStatus] = useState<'idle' | 'thinking' | 'acting' | 'error'>('idle');
    const agentRef = useRef<any | null>(null);
    const subjectConfig = getSubjectConfig('intuition-lab');

    // 1. Initialization: Setup Intuition Session
    useEffect(() => {
        const userId = currentUser?.id || 'guest';
        const requiredSessionId = `intuition-lab-${userId}`;

        if (labSession.sessionId !== requiredSessionId) {
            console.log("[IntuitionEngine] Booting visual core:", requiredSessionId);
            setLabSession(requiredSessionId, [], { mode: 'intuition', data: {} });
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
                const initialState = labSession.canvasState || { mode: 'intuition', data: {} };
                try {
                    const AgentCtor = await getTutorAgentCtor();
                    agentRef.current = new AgentCtor({
                        ai: geminiService,
                        executor: actionExecutor,
                        context: { 
                            subject: 'intuition-lab',
                            topic: 'Visual Intuition Laboratory', 
                            studentName: currentUser?.name 
                        },
                        sessionId: labSession.sessionId,
                        config: subjectConfig,
                        initialCanvasState: initialState
                    }, labSession.messages);
                } catch (e) {
                    console.warn('[IntuitionEngine] Agent load failed:', e);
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

    const handleSendMessage = async (text: string) => {
        if (!labSession.sessionId) return;
        if (!agentRef.current) { console.error("[IntuitionEngine] Agent not ready"); return; }
        
        if (status === 'error') setStatus('idle');

        emit('PROMPT_SUBMITTED', { 
            text, 
            sessionId: labSession.sessionId, 
            agent: agentRef.current 
        });
    };

    return { 
        messages: labSession.messages || [], 
        status, 
        handleSendMessage, 
        canvasState: labSession.canvasState || { mode: 'intuition', data: {} },
        sessionId: labSession.sessionId
    };
};
