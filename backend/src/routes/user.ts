import express from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';

const router = express.Router();

router.use(requireAuth);

// Get activity logs
router.get('/activity', async (req, res) => {
  const { limit = 50, offset = 0 } = req.query;

  try {
    const logs = await prisma.activityLog.findMany({
      where: { userId: req.session.userId! },
      orderBy: { createdAt: 'desc' },
      take: Number(limit),
      skip: Number(offset)
    });

    const total = await prisma.activityLog.count({
      where: { userId: req.session.userId! }
    });

    res.json({ logs, total });
  } catch (error) {
    console.error('Get activity logs error:', error);
    res.status(500).json({ error: 'Failed to get activity logs' });
  }
});

// Get stats
router.get('/stats', async (req, res) => {
  try {
    const userId = req.session.userId!;

    const [
      totalAutomations,
      activeAutomations,
      todayLogs
    ] = await Promise.all([
      prisma.automation.count({ where: { userId } }),
      prisma.automation.count({ where: { userId, status: 'ACTIVE' } }),
      prisma.activityLog.count({
        where: {
          userId,
          createdAt: {
            gte: new Date(new Date().setHours(0, 0, 0, 0))
          }
        }
      })
    ]);

    res.json({
      totalAutomations,
      activeAutomations,
      todayActions: todayLogs
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

export default router;
