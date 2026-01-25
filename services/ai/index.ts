
import { IAIProvider } from "../../core/ai/interface";
import { GeminiProvider } from "./providers/gemini.provider";
import { LocalProvider } from "./providers/local.provider";
import { PROMPTS } from "./prompts";
import * as SCHEMAS from "./schemas";
import { CoreMessage } from "../../core/ai/types";
import { ChatWidgetPrompts } from "./prompts/chatWidget";

class AIManager {
    private currentProvider: IAIProvider;
    private providers: Record<string, IAIProvider>;
    
    // Live Session State
    private liveSession: any = null;

    constructor() {
        this.providers = {
            'gemini': new GeminiProvider(),
            'local': new LocalProvider()
        };
        
        // Default to Gemini, fallback to Local if API key missing
        this.currentProvider = process.env.API_KEY ? this.providers['gemini'] : this.providers['local'];
    }

    public getProvider(): IAIProvider {
        return this.currentProvider;
    }

    public switchProvider(providerId: string) {
        if (this.providers[providerId]) {
            console.log(`[AI Manager] Switching to ${this.providers[providerId].name}`);
            this.currentProvider = this.providers[providerId];
        } else {
            console.warn(`[AI Manager] Provider ${providerId} not found.`);
        }
    }

    public registerProvider(provider: IAIProvider) {
        this.providers[provider.id] = provider;
    }

    // --- Convenience Proxy Methods ---
    
    async chatStream(history: any[], message: string, systemInstruction: string, tools: any, image?: string) {
        const coreMessages: CoreMessage[] = [
            { role: 'system', content: systemInstruction },
            ...history.map(h => ({ role: h.role === 'model' ? 'assistant' : 'user', content: h.parts[0].text } as CoreMessage)),
            { role: 'user', content: message, images: image ? [image] : undefined }
        ];

        const coreTools = tools?.[0]?.functionDeclarations.map((t: any) => ({
            name: t.name,
            description: t.description,
            parameters: t.parameters
        }));

        return this.currentProvider.stream(coreMessages, {}, coreTools);
    }
    
    // --- CURRICULUM ---
    async generateCurriculumFromMaterial(text: string, context: { subject: string, grade: string, standard: string }) {
        const prompt = PROMPTS.curriculumDesigner(context, text);
        return this.currentProvider.generateStructured(
            [{ role: 'user', content: prompt }],
            SCHEMAS.CurriculumZodSchema,
            { jsonSchema: SCHEMAS.CurriculumGeminiSchema }
        );
    }

    // --- CHAT WIDGET ---
    async chatWidgetHelper(history: any[], message: string, userContext: any, appContext: any) {
        const system = ChatWidgetPrompts.systemInstruction(userContext, appContext);
        
        const messages: CoreMessage[] = [
            { role: 'system', content: system },
            ...history.map(h => ({ role: h.role === 'model' ? 'assistant' : 'user', content: h.parts?.[0]?.text || h.text } as CoreMessage)),
            { role: 'user', content: message }
        ];
        
        const response = await this.currentProvider.generate(messages, {}, [
            { 
                name: 'controlApp', 
                description: 'Navigates the app', 
                parameters: { type: 'OBJECT', properties: { action: {type:'STRING'}, target: {type:'STRING'}, details: {type:'OBJECT'} } } 
            }
        ]);
        
        return {
            text: response.text,
            functionCalls: response.toolCalls ? response.toolCalls.map(tc => ({ name: tc.name, args: tc.args })) : []
        };
    }

    // --- LIVE MULTIMODAL ---
    async startLiveSession(onAudioData: (data: any) => void, onVideoId: (id: string) => void, onClose: () => void) {
        if (this.currentProvider.connectLive) {
            this.liveSession = await this.currentProvider.connectLive(onAudioData, onClose);
        } else {
            console.warn("Live session not supported by current provider");
        }
    }

    async stopLiveSession() {
        if (this.liveSession) {
            // this.liveSession.close(); // Assuming close method exists if provider returned it
            this.liveSession = null;
        }
    }

    getAudioLevels() {
        return { input: 0, output: 0 };
    }

    async generateSpeech(text: string, voice: string) {
        console.log("Generating speech:", text);
    }

    // --- REPORTS & ANALYTICS ---
    async getDetailedParentReport(name: string, grade: string, stats: any) {
        const prompt = PROMPTS.parentReporter(name, grade, stats);
        return this.currentProvider.generate(
            [{ role: 'user', content: prompt }]
        ).then(r => ({ summary: r.text, strengths: [], areasForImprovement: [] }));
    }

    async getSchoolSummary(summaryData: any) {
        const prompt = PROMPTS.schoolAnalyzer(summaryData);
        const res = await this.currentProvider.generateStructured(
            [{ role: 'user', content: prompt }],
            SCHEMAS.SchoolSummaryZodSchema,
            { jsonSchema: SCHEMAS.SchoolSummaryGeminiSchema }
        ) as { summary: string } | null;
        return res?.summary || "";
    }

    async getStudentInterventionReport(name: string, grade: string, riskData: any) {
        const prompt = PROMPTS.interventionPlanner(name, grade, riskData);
        const res = await this.currentProvider.generateStructured(
            [{ role: 'user', content: prompt }],
            SCHEMAS.InterventionZodSchema,
            { jsonSchema: SCHEMAS.InterventionGeminiSchema }
        ) as { report: string } | null;
        return res?.report || "";
    }

    // --- ASSESSMENT ---
    async evaluateAssessment(courseTitle: string, grade: string, questions: any[], answers: any) {
        const prompt = PROMPTS.markerPersona(grade, courseTitle, questions, answers);
        return this.currentProvider.generateStructured(
            [{ role: 'user', content: prompt }],
            SCHEMAS.AssessmentZodSchema,
            { jsonSchema: SCHEMAS.AssessmentGeminiSchema }
        );
    }

    async generateQuiz(topic: string, grade: string) {
        const prompt = PROMPTS.quizGenerator(topic, grade);
        return this.currentProvider.generateStructured(
            [{ role: 'user', content: prompt }],
            SCHEMAS.QuizZodSchema,
            { jsonSchema: SCHEMAS.QuizGeminiSchema }
        );
    }

    // --- LESSON GENERATION ---
    async generateLessonAssetPlan(topic: string, grade: string, guidelines: string) {
        const prompt = PROMPTS.assetPlan(topic, grade, guidelines);
        return this.currentProvider.generateStructured(
            [{ role: 'user', content: prompt }],
            SCHEMAS.LessonAssetPlanZodSchema,
            { jsonSchema: SCHEMAS.LessonAssetPlanGeminiSchema }
        );
    }

    async generateLessonOutline(topic: string, grade: string, guidelines: string) {
        const prompt = PROMPTS.lessonOutline(topic, grade, guidelines);
        return this.currentProvider.generateStructured(
            [{ role: 'user', content: prompt }],
            SCHEMAS.LessonOutlineZodSchema,
            { jsonSchema: SCHEMAS.LessonOutlineGeminiSchema }
        );
    }

    async generateComprehensiveLesson(topic: string, guidelines: string, grade: string, assets: any, outline: any) {
        let prompt;
        if (outline) {
            prompt = PROMPTS.lessonFromOutline(outline, grade);
        } else {
            prompt = PROMPTS.comprehensiveLesson(topic, grade, guidelines);
        }
        
        return this.currentProvider.generateStructured(
            [{ role: 'user', content: prompt }],
            SCHEMAS.LessonZodSchema, 
            { jsonSchema: SCHEMAS.LessonGeminiSchema }
        );
    }
    
    // Proxy for legacy direct client access if needed
    getClient() { return (this.currentProvider as any).client; }
}

export const aiManager = new AIManager();
// Exporting as 'geminiService' alias temporarily for backward compatibility
export const geminiService = aiManager;
