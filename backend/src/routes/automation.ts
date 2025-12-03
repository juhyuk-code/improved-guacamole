import express from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';

const router = express.Router();

// All routes require authentication
router.use(requireAuth);

// Get all automations for current user
router.get('/', async (req, res) => {
  try {
    const automations = await prisma.automation.findMany({
      where: { userId: req.session.userId! },
      orderBy: { createdAt: 'desc' }
    });

    res.json(automations);
  } catch (error) {
    console.error('Get automations error:', error);
    res.status(500).json({ error: 'Failed to get automations' });
  }
});

// Create new automation
router.post('/', async (req, res) => {
  const {
    type,
    targetType,
    targetValue,
    replyMessage,
    replyDelay,
    dmMessage,
    maxPerDay
  } = req.body;

  // Validation
  if (!type || !targetType || !targetValue) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  if (type === 'AUTO_REPLY' && !replyMessage) {
    return res.status(400).json({ error: 'Reply message is required for auto-reply' });
  }

  if (type === 'AUTO_DM' && !dmMessage) {
    return res.status(400).json({ error: 'DM message is required for auto-DM' });
  }

  try {
    const automation = await prisma.automation.create({
      data: {
        userId: req.session.userId!,
        type,
        targetType,
        targetValue,
        replyMessage,
        replyDelay: replyDelay || 0,
        dmMessage,
        maxPerDay: maxPerDay || 50
      }
    });

    res.json(automation);
  } catch (error) {
    console.error('Create automation error:', error);
    res.status(500).json({ error: 'Failed to create automation' });
  }
});

// Update automation
router.patch('/:id', async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  try {
    // Verify ownership
    const automation = await prisma.automation.findFirst({
      where: { id, userId: req.session.userId! }
    });

    if (!automation) {
      return res.status(404).json({ error: 'Automation not found' });
    }

    const updated = await prisma.automation.update({
      where: { id },
      data: updates
    });

    res.json(updated);
  } catch (error) {
    console.error('Update automation error:', error);
    res.status(500).json({ error: 'Failed to update automation' });
  }
});

// Delete automation
router.delete('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    // Verify ownership
    const automation = await prisma.automation.findFirst({
      where: { id, userId: req.session.userId! }
    });

    if (!automation) {
      return res.status(404).json({ error: 'Automation not found' });
    }

    await prisma.automation.delete({ where: { id } });

    res.json({ success: true });
  } catch (error) {
    console.error('Delete automation error:', error);
    res.status(500).json({ error: 'Failed to delete automation' });
  }
});

export default router;
