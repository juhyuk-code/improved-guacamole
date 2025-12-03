import express from 'express';
import { threadsAuth } from '../services/threads-api';
import { prisma } from '../lib/prisma';

const router = express.Router();

// Initiate Threads OAuth flow
router.get('/login', (req, res) => {
  const authUrl = threadsAuth.getAuthUrl();
  res.json({ authUrl });
});

// OAuth callback
router.get('/callback', async (req, res) => {
  const { code } = req.query;

  if (!code || typeof code !== 'string') {
    return res.status(400).json({ error: 'No authorization code provided' });
  }

  try {
    // Exchange code for access token
    const tokenData = await threadsAuth.getAccessToken(code);

    // Get user profile
    const profile = await threadsAuth.getUserProfile(tokenData.access_token);

    // Save or update user in database
    const user = await prisma.user.upsert({
      where: { threadsUserId: profile.id },
      update: {
        username: profile.username,
        accessToken: tokenData.access_token,
        tokenExpiry: tokenData.expires_in
          ? new Date(Date.now() + tokenData.expires_in * 1000)
          : null
      },
      create: {
        threadsUserId: profile.id,
        username: profile.username,
        accessToken: tokenData.access_token,
        tokenExpiry: tokenData.expires_in
          ? new Date(Date.now() + tokenData.expires_in * 1000)
          : null
      }
    });

    // Set session
    req.session.userId = user.id;

    // Redirect to frontend
    res.redirect(`${process.env.FRONTEND_URL}/dashboard?auth=success`);
  } catch (error) {
    console.error('Auth callback error:', error);
    res.redirect(`${process.env.FRONTEND_URL}?auth=failed`);
  }
});

// Get current user
router.get('/me', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      select: {
        id: true,
        username: true,
        threadsUserId: true,
        createdAt: true
      }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// Logout
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to logout' });
    }
    res.json({ success: true });
  });
});

export default router;
