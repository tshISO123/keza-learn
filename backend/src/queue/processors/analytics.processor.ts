
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';
import { AiService } from '../../ai/ai.service';

@Processor('analytics')
export class AnalyticsProcessor extends WorkerHost {
  private readonly logger = new Logger(AnalyticsProcessor.name);

  constructor(private aiService: AiService) {
      super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    this.logger.log(`Processing job ${job.id} of type ${job.name}`);

    switch (job.name) {
      case 'generate_school_report':
        return this.handleSchoolReport(job.data);
      case 'analyze_session_deep':
        return this.handleSessionAnalysis(job.data);
      default:
        throw new Error(`Unknown job name: ${job.name}`);
    }
  }

  private async handleSchoolReport(data: any) {
    const model = 'gemini-3-pro-preview';
    const prompt = `You are an AI assistant for a School Principal.
    Here is the aggregate performance data: ${JSON.stringify(data)}.
    Provide a strategic executive summary (bullet points) identifying high-level trends, teacher performance notes, and curriculum gaps.
    Keep it professional and concise.`;

    try {
        // Now using AiService to benefit from the new SHA-256 caching layer
        // Fix: Added missing 'admin_agent' as userId to satisfy the generateSafeResponse signature (6-7 arguments required)
        const response = await this.aiService.generateSafeResponse(
            'org_admin',
            'admin_agent',
            model,
            { systemInstruction: 'You are an elite school administrator.' },
            [],
            prompt
        );
        
        return response.text;
    } catch (error: any) {
        this.logger.error(`Failed to generate report: ${error.message}`);
        throw error;
    }
  }

  private async handleSessionAnalysis(data: { sessionId: string }) {
      this.logger.log(`Performing deep analysis for session ${data.sessionId}`);
      // Simulated heavy calculation
      await new Promise(r => setTimeout(r, 1000)); 
      this.logger.log(`Analysis complete for session ${data.sessionId}`);
      return { sentiment: 'positive', engagementScore: 85 };
  }
}
