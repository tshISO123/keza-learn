
import { Content, GenerateContentResponse } from "@google/genai";
import { IAiService, IActionExecutor } from "../../../core/interfaces";
import { TutorMessage, TutorBlock, CanvasState } from "../../../types";
import { eventBus } from "../../../core/events/bus";
import { cleanAndParseJSON } from "../../../services/ai/utils";
import { SubjectConfig, ACTION_PROPOSAL_SCHEMA } from "../../../registry/index";
import { policyEngine, ActionProposal } from "../../../core/intelligence/PolicyEngine";
import { api } from "../../../services/api";
import { z } from "zod";

// Visual Security Guardrail Schema
const VisualSchema = z.object({
    mode: z.enum(['whiteboard', 'graph', 'ledger', 'trace', 'geometry', 'none', 'multi']),
    data: z.any()
});

export class TutorAgent {
    private history: Content[] = [];
    private messages: TutorMessage[] = [];
    private aiService: IAiService;
    private executor: IActionExecutor;
    private sessionId: string;
    private subjectConfig: SubjectConfig;
    private studentContext: any;
    private currentCanvas: CanvasState = { mode: 'none', data: {} };
    private currentTurnId: string | null = null;
    
    constructor(
        config: { 
            ai: IAiService; 
            executor: IActionExecutor; 
            context: any; 
            sessionId: string;
            config: SubjectConfig;
            initialCanvasState?: CanvasState;
        }, 
        initialMessages: TutorMessage[] = []
    ) {
        this.aiService = config.ai;
        this.executor = config.executor;
        this.messages = initialMessages;
        this.sessionId = config.sessionId;
        this.subjectConfig = config.config;
        this.studentContext = config.context;
        this.currentCanvas = config.initialCanvasState || { mode: 'none', data: {} };
        this.rebuildHistoryFromMessages(initialMessages);
    }

    private rebuildHistoryFromMessages(messages: TutorMessage[]) {
        this.history = messages
            .map(msg => {
                // FALLBACK: If main text is empty, try to construct it from blocks
                let contentText = msg.text || "";
                
                if (!contentText.trim() && msg.blocks && msg.blocks.length > 0) {
                    const explanations = msg.blocks
                        .filter(b => b.type === 'explanation' || b.type === 'question')
                        .map(b => b.content)
                        .join('\n');
                    contentText = explanations;
                }

                if (!contentText.trim() && msg.role === 'model') {
                    contentText = "[Visual/Action Performed]";
                }

                const parts: any[] = [{ text: contentText }];
                
                if (msg.role === 'user' && msg.image && msg.image.startsWith('data:')) {
                    try {
                        const [header, base64Data] = msg.image.split(',');
                        const mimeType = header.split(':')[1].split(';')[0];
                        if (base64Data && mimeType) {
                            parts.push({
                                inlineData: {
                                    mimeType,
                                    data: base64Data
                                }
                            });
                        }
                    } catch (e) {
                        console.warn("[TutorAgent] Failed to reconstruct image from history", e);
                    }
                }
                
                return {
                    role: msg.role === 'user' ? 'user' : 'model',
                    parts
                };
            })
            .filter(h => h.parts.some(p => p.text?.trim() || p.inlineData));
    }

    public setCanvasState(state: CanvasState) {
        this.currentCanvas = state;
    }

    private getToolDescriptions(): string {
        if (!this.subjectConfig.tools || this.subjectConfig.tools.length === 0) return "";
        
        return this.subjectConfig.tools.map(t => {
            if (!t || !t.name) return "";
            return `- Tool: "${t.name}"\n  Description: ${t.description || "No description provided."}\n  Parameters: ${JSON.stringify(t.parameters)}`;
        }).join('\n\n');
    }

    public getSessionId() { return this.sessionId; }

    private async callAiWithRetry(contents: Content[], retries = 3, initialDelay = 2000): Promise<GenerateContentResponse> {
        let lastError: any;
        
        const toolPrompt = this.getToolDescriptions();
        const enhancedSystemInstruction = `${this.subjectConfig.systemInstruction}\n\n
# PLANNING PROTOCOL
Before generating a response, you MUST populate the 'subgoals' array in your output.
1. Break down the user's request into 3-5 logical steps.
2. Ensure each step is a concise action item.
3. Use this plan to structure your final messageContent.

# AVAILABLE TOOLS (Use in 'toolRequests')
${toolPrompt}

IMPORTANT: When using tools, 'parameters' must be a JSON string.`;

        for (let i = 0; i < retries; i++) {
            try {
                return await this.aiService.generateContent(
                    'gemini-3-flash-preview',
                    contents,
                    {
                        systemInstruction: enhancedSystemInstruction,
                        responseMimeType: "application/json",
                        responseSchema: ACTION_PROPOSAL_SCHEMA,
                        temperature: 0.7,
                        maxOutputTokens: 4096
                    }
                );
            } catch (error: any) {
                lastError = error;
                const errorStr = JSON.stringify(error);
                const isRateLimit = errorStr.includes('429') || errorStr.includes('RESOURCE_EXHAUSTED');
                
                if (isRateLimit && i < retries - 1) {
                    const delay = initialDelay * Math.pow(2, i);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    continue;
                }
                throw error;
            }
        }
        throw lastError;
    }

    /**
     * Executes a turn. 
     * @param externalHistory - If provided, the agent rebuilds its memory from this array before generation. 
     * This allows the React Store to be the Single Source of Truth, preventing context loss on re-renders.
     */
    public async sendMessage(text: string, mediaBase64?: string, externalHistory?: TutorMessage[]) {
        const turnId = Math.random().toString(36).substring(7);
        this.currentTurnId = turnId;
        
        let useOptimisticInjection = true;

        // 1. SYNC STATE (The Fix for Context Loss)
        if (externalHistory && externalHistory.length > 0) {
            this.messages = externalHistory;
            this.rebuildHistoryFromMessages(externalHistory);
            
            // If the last message in history IS the user's text, don't inject it again.
            // The UI optimistic update likely already added it.
            const lastMsg = externalHistory[externalHistory.length - 1];
            if (lastMsg.role === 'user' && lastMsg.text === text) {
                useOptimisticInjection = false;
            }
        }

        // 2. OPTIMISTIC UPDATE (If not provided externally)
        if (useOptimisticInjection) {
            const userMsg: TutorMessage = {
                id: `user-${Date.now()}`,
                sender: 'user', role: 'user', text: text || "Input",
                blocks: [{ type: 'explanation', content: text || "Image Attached" }],
                timestamp: Date.now(),
                image: mediaBase64 && mediaBase64.startsWith('data:image') ? mediaBase64 : undefined
            };
            this.messages = [...this.messages, userMsg];
            // Also update history for the call
            this.history.push({ 
                role: 'user', 
                parts: [{ text: text }, ...(mediaBase64 ? [{ inlineData: { mimeType: 'image/jpeg', data: mediaBase64.split(',')[1] } }] : [])] 
            });
        }
        
        // Notify UI we are processing
        eventBus.emit('VISUAL_UPDATE_REQUIRED', { messages: this.messages, sessionId: this.sessionId }, { status: 'thinking' });
        
        await this.systemCycle(text, turnId, mediaBase64, useOptimisticInjection);
    }

    private async systemCycle(userInput: string, turnId: string, mediaBase64?: string, injectUserMsg: boolean = true) {
        try {
            // STATE INJECTION
            let contextInjection = "";
            if (this.currentCanvas && this.currentCanvas.mode !== 'none') {
                const stateSnapshot = { 
                    mode: this.currentCanvas.mode,
                    data: (this.currentCanvas.data && this.currentCanvas.data.geometryData) 
                        ? { ...this.currentCanvas.data.geometryData } 
                        : (this.currentCanvas.data || {})
                };
                contextInjection = `\n\n[SYSTEM CONTEXT - CURRENT VISUAL STATE]:\n${JSON.stringify(stateSnapshot).substring(0, 1500)}`;
            }

            let contents: Content[];

            if (injectUserMsg) {
                 // Classic mode: History + New Message
                 const parts: any[] = [{ text: `[LEARNER]: ${userInput}${contextInjection}` }];
                 if (mediaBase64 && mediaBase64.startsWith('data:image')) {
                     parts.push({ inlineData: { mimeType: mediaBase64.split(';')[0].split(':')[1], data: mediaBase64.split(',')[1] } });
                 }
                 contents = [...this.history.slice(0, -1), { role: 'user', parts }]; // Slice -1 because sendMessage pushed it already if inject=true
            } else {
                 // Stateless mode: History ALREADY contains the user message at the end
                 // We just need to inject the system context into the last message
                 contents = [...this.history];
                 const lastIdx = contents.length - 1;
                 if (lastIdx >= 0 && contents[lastIdx].role === 'user') {
                     const lastParts = contents[lastIdx].parts;
                     if (lastParts[0] && lastParts[0].text) {
                         lastParts[0].text += contextInjection;
                     }
                 }
            }

            const response = await this.callAiWithRetry(contents);
            
            if (this.currentTurnId !== turnId) return;

            let proposals: ActionProposal[] = [];
            try {
                const text = response.text;
                if (text) {
                    const parsed = cleanAndParseJSON(text);
                    if (parsed && Array.isArray(parsed.proposals)) proposals = parsed.proposals;
                }
            } catch (e) {
                console.warn("[TutorAgent] JSON Parse Warning:", e);
            }

            if (proposals.length === 0) {
                proposals.push({
                    strategy: "Fallback",
                    reasoning: "Generation failure",
                    confidence: 1,
                    messageContent: "I'm having a little trouble thinking clearly right now. Could you rephrase that?"
                });
            }

            const decision = policyEngine.select(proposals, this.studentContext, this.messages);
            
            let finalMessageContent = decision.selectedAction.messageContent;
            let blocks = [...decision.blocks];
            let finalCanvasState: any = undefined;

            const requests = decision.selectedAction.toolRequests || 
                           (decision.selectedAction.toolRequest ? [decision.selectedAction.toolRequest] : []);

            for (const tool of requests) {
                let toolArgs = tool.parameters;
                if (typeof toolArgs === 'string') {
                    try { toolArgs = cleanAndParseJSON(toolArgs); } catch (e) { toolArgs = {}; }
                }

                if (tool.toolName === 'updateCanvas') {
                    const verification = VisualSchema.safeParse(toolArgs);
                    if (!verification.success) continue;
                }

                const result = await this.executor.execute(tool.toolName, toolArgs, this.currentCanvas);
                
                if (result.visualBlock) {
                    blocks.push(result.visualBlock);
                    finalCanvasState = { ...result.visualBlock.content, _ts: Date.now() };
                    this.currentCanvas = finalCanvasState;
                }
                
                if (tool.toolName === 'assessCompetency') {
                    eventBus.emit('COMPETENCY_UPDATED', { ...toolArgs, sessionId: this.sessionId });
                }
            }

            const aiMsg: TutorMessage = { 
                id: `ai-${Date.now()}`, 
                sender: 'ai', role: 'model', 
                text: finalMessageContent,
                blocks: blocks, 
                timestamp: Date.now()
            };

            this.messages = [...this.messages, aiMsg];
            
            // Sync internal history just in case
            this.history.push({ role: 'model', parts: [{ text: finalMessageContent }] });

            eventBus.emit('VISUAL_UPDATE_REQUIRED', { 
                messages: this.messages,
                sessionId: this.sessionId,
                canvasState: finalCanvasState || this.currentCanvas
            }, { status: 'idle' });

        } catch (error: any) {
            console.error("[TutorAgent] Critical Error:", error);
            if (this.currentTurnId === turnId) {
                eventBus.emit('SYSTEM_ERROR', { 
                    error: error.message, 
                    context: 'TUTOR_AGENT' 
                });
                eventBus.emit('VISUAL_UPDATE_REQUIRED', { sessionId: this.sessionId }, { status: 'error' });
            }
        }
    }

    public getState() { return { messages: this.messages, history: this.history }; }
}
