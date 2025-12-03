import { prisma } from '../lib/prisma';
import { threadsAuth } from './threads-api';
import { Automation, AutomationType, TargetType } from '@prisma/client';

export class AutomationEngine {
  async processAutomation(automation: Automation): Promise<void> {
    try {
      // Get user with access token
      const user = await prisma.user.findUnique({
        where: { id: automation.userId }
      });

      if (!user) {
        console.error(`User not found for automation ${automation.id}`);
        return;
      }

      // Check daily limit
      await this.checkAndResetDailyLimit(automation);

      if (automation.usedToday >= automation.maxPerDay) {
        console.log(`Daily limit reached for automation ${automation.id}`);
        return;
      }

      // Process based on type
      if (automation.type === 'AUTO_REPLY') {
        await this.processAutoReply(automation, user.accessToken, user.threadsUserId);
      } else if (automation.type === 'AUTO_DM') {
        await this.processAutoDM(automation, user.accessToken, user.threadsUserId);
      }
    } catch (error) {
      console.error(`Error processing automation ${automation.id}:`, error);

      // Log error
      await prisma.activityLog.create({
        data: {
          userId: automation.userId,
          automationId: automation.id,
          action: 'ERROR',
          status: 'FAILED',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }

  private async processAutoReply(
    automation: Automation,
    accessToken: string,
    userId: string
  ): Promise<void> {
    let threads: any[] = [];

    // Get threads based on target type
    if (automation.targetType === 'ACCOUNT') {
      // Search for threads from specific account
      threads = await threadsAuth.searchThreads(accessToken, `from:${automation.targetValue}`);
    } else if (automation.targetType === 'TOPIC') {
      // Search for threads with hashtag or keyword
      threads = await threadsAuth.searchThreads(accessToken, automation.targetValue);
    }

    // Filter threads we haven't replied to yet
    const unrepliedThreads = await this.filterUnrepliedThreads(automation.userId, threads);

    for (const thread of unrepliedThreads) {
      if (automation.usedToday >= automation.maxPerDay) {
        break;
      }

      try {
        // Apply delay if configured
        if (automation.replyDelay && automation.replyDelay > 0) {
          await this.delay(automation.replyDelay * 1000);
        }

        // Send reply
        await threadsAuth.replyToThread(
          accessToken,
          userId,
          thread.id,
          automation.replyMessage || ''
        );

        // Log activity
        await prisma.activityLog.create({
          data: {
            userId: automation.userId,
            automationId: automation.id,
            action: 'AUTO_REPLY',
            targetUser: thread.username,
            targetPost: thread.id,
            status: 'SUCCESS',
            message: `Replied to ${thread.username}'s thread`
          }
        });

        // Increment counter
        await prisma.automation.update({
          where: { id: automation.id },
          data: { usedToday: { increment: 1 } }
        });

        automation.usedToday++;
      } catch (error) {
        console.error(`Failed to reply to thread ${thread.id}:`, error);

        await prisma.activityLog.create({
          data: {
            userId: automation.userId,
            automationId: automation.id,
            action: 'AUTO_REPLY',
            targetUser: thread.username,
            targetPost: thread.id,
            status: 'FAILED',
            message: error instanceof Error ? error.message : 'Failed to send reply'
          }
        });
      }
    }
  }

  private async processAutoDM(
    automation: Automation,
    accessToken: string,
    userId: string
  ): Promise<void> {
    // For DM automation with ACCOUNT target
    if (automation.targetType === 'ACCOUNT') {
      try {
        // Get the target user's threads to find their user ID
        const threads = await threadsAuth.searchThreads(accessToken, `from:${automation.targetValue}`);

        if (threads.length === 0) {
          console.log(`No threads found for user ${automation.targetValue}`);
          return;
        }

        // Check if we've already sent a DM today
        const existingLog = await prisma.activityLog.findFirst({
          where: {
            userId: automation.userId,
            automationId: automation.id,
            action: 'AUTO_DM',
            targetUser: automation.targetValue,
            status: 'SUCCESS',
            createdAt: {
              gte: new Date(new Date().setHours(0, 0, 0, 0))
            }
          }
        });

        if (existingLog) {
          console.log(`Already sent DM to ${automation.targetValue} today`);
          return;
        }

        if (automation.usedToday >= automation.maxPerDay) {
          return;
        }

        // Send DM (Note: recipient ID extraction may vary based on API)
        await threadsAuth.sendDirectMessage(
          accessToken,
          userId,
          threads[0].id, // This might need adjustment based on actual API
          automation.dmMessage || ''
        );

        // Log activity
        await prisma.activityLog.create({
          data: {
            userId: automation.userId,
            automationId: automation.id,
            action: 'AUTO_DM',
            targetUser: automation.targetValue,
            status: 'SUCCESS',
            message: `Sent DM to ${automation.targetValue}`
          }
        });

        // Increment counter
        await prisma.automation.update({
          where: { id: automation.id },
          data: { usedToday: { increment: 1 } }
        });
      } catch (error) {
        console.error(`Failed to send DM to ${automation.targetValue}:`, error);

        await prisma.activityLog.create({
          data: {
            userId: automation.userId,
            automationId: automation.id,
            action: 'AUTO_DM',
            targetUser: automation.targetValue,
            status: 'FAILED',
            message: error instanceof Error ? error.message : 'Failed to send DM'
          }
        });
      }
    }
  }

  private async filterUnrepliedThreads(userId: string, threads: any[]): Promise<any[]> {
    // Get thread IDs we've already replied to
    const repliedThreadIds = await prisma.activityLog.findMany({
      where: {
        userId,
        action: 'AUTO_REPLY',
        status: 'SUCCESS',
        targetPost: { in: threads.map(t => t.id) }
      },
      select: { targetPost: true }
    });

    const repliedSet = new Set(repliedThreadIds.map(log => log.targetPost));
    return threads.filter(thread => !repliedSet.has(thread.id));
  }

  private async checkAndResetDailyLimit(automation: Automation): Promise<void> {
    const now = new Date();
    const lastReset = new Date(automation.lastReset);

    // Reset if it's a new day
    if (now.toDateString() !== lastReset.toDateString()) {
      await prisma.automation.update({
        where: { id: automation.id },
        data: {
          usedToday: 0,
          lastReset: now
        }
      });
      automation.usedToday = 0;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export const automationEngine = new AutomationEngine();
