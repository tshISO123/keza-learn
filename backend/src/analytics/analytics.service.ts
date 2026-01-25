import { Injectable, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../prisma/prisma.service';
import { SessionStartDto, TutorFeedbackDto } from './dto/analytics.dto';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class AnalyticsService {
  constructor(
    private prisma: PrismaService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    @InjectQueue('analytics') private analyticsQueue: Queue,
  ) {}

  // --- Background Jobs ---

  async triggerSchoolReportGeneration(data: any) {
    const job = await this.analyticsQueue.add('generate_school_report', data);
    return { jobId: job.id, status: 'queued', message: 'Report generation started in background' };
  }

  async analyzeSessionDeeply(sessionId: string) {
      // Trigger advanced async analysis (e.g., sentiment, engagement scoring)
      await this.analyticsQueue.add('analyze_session_deep', { sessionId });
  }

  // --- Student Metrics ---

  async getStudentImprovementHistory(userId: string) {
    // FIX: Cast prisma to any to access 'lessonCompletion' property
    const history = await (this.prisma as any).lessonCompletion.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50, 
      select: {
        score: true,
        createdAt: true,
        topicId: true,
      }
    });

    return history.reverse().map(h => ({
      date: h.createdAt,
      score: h.score * 100,
      topic: h.topicId
    }));
  }

  async getLearningTimeDistribution(userId: string) {
    // FIX: Cast prisma to any to access 'learningSession' property
    const sessions = await (this.prisma as any).learningSession.groupBy({
      by: ['topicId'],
      where: { userId, endTime: { not: null } },
      _sum: { duration: true }
    });

    return sessions.map(s => ({
      topic: s.topicId || 'General',
      minutes: Math.round((s._sum.duration || 0) / 60)
    }));
  }

  // --- Class/Admin Metrics ---

  async getClassInsights(grade: string) {
    const cacheKey = `class_insights_${grade}`;
    const cached = await this.cacheManager.get(cacheKey);
    if (cached) return cached;

    // FIX: Cast prisma to any to access 'user' property
    const students = await (this.prisma as any).user.findMany({
      where: { role: 'STUDENT', grade },
      select: { id: true, name: true }
    });
    
    const studentIds = students.map(s => s.id);
    if (studentIds.length === 0) {
        const emptyResult = { topicDifficulty: [], commonMisconceptions: [], strugglingStudents: [] };
        await this.cacheManager.set(cacheKey, emptyResult, 300000);
        return emptyResult;
    }

    // FIX: Cast prisma to any to access 'topicMastery' property
    const masteryStats = await (this.prisma as any).topicMastery.groupBy({
      by: ['topicId'],
      where: { userId: { in: studentIds } },
      _avg: { score: true },
    });

    // FIX: Cast prisma to any to access 'studentMisconception' property
    const topMisconceptions = await (this.prisma as any).studentMisconception.groupBy({
      by: ['concept'],
      where: { userId: { in: studentIds } },
      _count: { concept: true },
      orderBy: { _count: { concept: 'desc' } },
      take: 5
    });

    // FIX: Cast prisma to any to access 'topicMastery' property
    const strugglingStats = await (this.prisma as any).topicMastery.groupBy({
        by: ['userId'],
        where: { userId: { in: studentIds } },
        _avg: { score: true },
        having: { score: { _avg: { lt: 0.5 } } }
    });

    const strugglingStudents = strugglingStats.map(stat => {
        const student = students.find(s => s.id === stat.userId);
        return { name: student?.name || 'Unknown', average: stat._avg.score || 0 };
    });

    const result = {
      topicDifficulty: masteryStats.map(m => ({ 
        topic: m.topicId, 
        avgScore: Math.round((m._avg.score || 0) * 100) 
      })),
      commonMisconceptions: topMisconceptions.map(m => ({
        concept: m.concept,
        count: m._count.concept
      })),
      strugglingStudents
    };

    await this.cacheManager.set(cacheKey, result, 300000);

    return result;
  }

  async getTutorQualityStats() {
    const key = 'tutor_quality_stats';
    const cached = await this.cacheManager.get(key);
    if (cached) return cached;

    // FIX: Cast prisma to any to access 'tutorFeedback' property
    const ratings = await (this.prisma as any).tutorFeedback.aggregate({
        _avg: { rating: true },
        _count: true
    });

    // FIX: Cast prisma to any to access 'tutorFeedback' property
    const negativeFeedback = await (this.prisma as any).tutorFeedback.findMany({
        where: { rating: { lte: 3 } },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { message: true } 
    });

    const result = {
        averageRating: ratings._avg.rating || 0,
        totalFeedbackCount: ratings._count,
        recentIssues: negativeFeedback.map(f => ({
            rating: f.rating,
            comment: f.comment,
            botResponse: f.message?.content
        }))
    };

    await this.cacheManager.set(key, result, 600000); 
    return result;
  }

  // --- Session Tracking ---

  async startSession(userId: string, dto: SessionStartDto) {
    // FIX: Cast prisma to any to access 'learningSession' property
    return (this.prisma as any).learningSession.create({
      data: {
        userId,
        topicId: dto.topicId,
        startTime: new Date()
      }
    });
  }

  async endSession(sessionId: string) {
    // FIX: Cast prisma to any to access 'learningSession' property
    const session = await (this.prisma as any).learningSession.findUnique({ where: { id: sessionId } });
    if (!session) return null;

    const endTime = new Date();
    const duration = Math.floor((endTime.getTime() - new Date(session.startTime).getTime()) / 1000);

    // FIX: Cast prisma to any to access 'learningSession' property
    const updated = await (this.prisma as any).learningSession.update({
      where: { id: sessionId },
      data: {
        endTime,
        duration
      }
    });

    // Trigger async processing
    this.analyzeSessionDeeply(sessionId);
    
    return updated;
  }

  async logTutorFeedback(userId: string, dto: TutorFeedbackDto) {
    // FIX: Cast prisma to any to access 'tutorFeedback' property
    return (this.prisma as any).tutorFeedback.create({
        data: {
            userId,
            tutorMessageId: dto.tutorMessageId,
            rating: dto.rating,
            helpful: dto.helpful ?? true,
            comment: dto.comment
        }
    });
  }
}