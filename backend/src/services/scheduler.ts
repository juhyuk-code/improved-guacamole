import cron from 'node-cron';
import { prisma } from '../lib/prisma';
import { automationEngine } from './automation-engine';

export function startAutomationScheduler() {
  console.log('Starting automation scheduler...');

  // Run every 5 minutes
  cron.schedule('*/5 * * * *', async () => {
    console.log('Running scheduled automation check...');

    try {
      // Get all active automations
      const automations = await prisma.automation.findMany({
        where: { status: 'ACTIVE' }
      });

      console.log(`Found ${automations.length} active automations`);

      // Process each automation
      for (const automation of automations) {
        await automationEngine.processAutomation(automation);
      }
    } catch (error) {
      console.error('Scheduler error:', error);
    }
  });

  console.log('Automation scheduler started (runs every 5 minutes)');
}
