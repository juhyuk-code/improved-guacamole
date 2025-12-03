# Threads Marketing Automation

A full-stack web application for automating marketing activities on Threads (Meta's social platform). The app allows users to log in with their Threads account and set up automated actions like auto-replies and DMs based on target accounts or topics.

## Features

- **Threads OAuth Authentication**: Secure login with Threads account
- **Auto-Reply Automation**: Automatically reply to posts from specific accounts or topics
- **DM Automation**: Send automated direct messages to target accounts
- **Smart Rate Limiting**: Configurable daily limits to avoid platform restrictions
- **Activity Tracking**: Monitor all automation activities with detailed logs
- **Real-time Stats**: Track active automations and daily actions
- **User-friendly Dashboard**: Modern React interface for managing automations

## Tech Stack

### Backend
- **Node.js** with **TypeScript**
- **Express.js** for REST API
- **PostgreSQL** database
- **Prisma ORM** for database management
- **node-cron** for scheduling automations

### Frontend
- **React** with **TypeScript**
- **Vite** for fast development
- **React Router** for navigation
- **Axios** for API requests

## Project Structure

```
threads-marketing-automation/
├── backend/
│   ├── src/
│   │   ├── routes/         # API routes
│   │   ├── services/       # Business logic
│   │   ├── middleware/     # Express middleware
│   │   ├── lib/           # Utilities
│   │   └── index.ts       # Entry point
│   ├── prisma/
│   │   └── schema.prisma  # Database schema
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── pages/         # Page components
│   │   ├── lib/          # Utilities
│   │   └── App.tsx       # Main app component
│   └── package.json
└── package.json          # Root workspace config
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL database
- Threads API credentials (Meta Developer account)

### 1. Clone the Repository

```bash
git clone <repository-url>
cd improved-guacamole
```

### 2. Set Up Environment Variables

Create a `.env` file in the root directory:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/threads_automation"

# Server
PORT=3000
NODE_ENV=development

# Session Secret (generate a random string)
SESSION_SECRET=your-secret-key-here

# Threads API Credentials
THREADS_APP_ID=your-app-id
THREADS_APP_SECRET=your-app-secret
THREADS_REDIRECT_URI=http://localhost:3000/api/auth/callback

# Frontend URL
FRONTEND_URL=http://localhost:5173
```

### 3. Get Threads API Credentials

1. Go to [Meta for Developers](https://developers.facebook.com/)
2. Create a new app
3. Add "Threads" product to your app
4. Configure OAuth redirect URI: `http://localhost:3000/api/auth/callback`
5. Request the following permissions:
   - `threads_basic`
   - `threads_content_publish`
   - `threads_manage_replies`
   - `threads_read_replies`
6. Copy your App ID and App Secret to `.env`

### 4. Install Dependencies

```bash
npm install
```

### 5. Set Up the Database

```bash
cd backend
npx prisma migrate dev
npx prisma generate
cd ..
```

### 6. Start the Application

Development mode (runs both backend and frontend):

```bash
npm run dev
```

Or run separately:

```bash
# Terminal 1 - Backend
npm run dev:backend

# Terminal 2 - Frontend
npm run dev:frontend
```

The application will be available at:
- Frontend: http://localhost:5173
- Backend API: http://localhost:3000

## Usage

### 1. Login

- Click "Login with Threads" on the home page
- Authorize the app with your Threads account
- You'll be redirected to the dashboard

### 2. Create an Automation

1. Click "+ Create Automation" in the dashboard
2. Choose automation type:
   - **Auto Reply**: Automatically reply to posts
   - **Auto DM**: Send direct messages
3. Select target type:
   - **Specific Account**: Target a specific user
   - **Topic/Hashtag**: Target posts with keywords or hashtags
4. Configure your message and settings
5. Set daily limit (recommended: 50 or less)
6. Click "Create Automation"

### 3. Manage Automations

- **Pause/Activate**: Toggle automations on or off
- **Delete**: Remove automations
- **Monitor**: View real-time stats and activity logs

## API Endpoints

### Authentication
- `GET /api/auth/login` - Get Threads OAuth URL
- `GET /api/auth/callback` - OAuth callback handler
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout user

### Automations
- `GET /api/automation` - List all automations
- `POST /api/automation` - Create new automation
- `PATCH /api/automation/:id` - Update automation
- `DELETE /api/automation/:id` - Delete automation

### User
- `GET /api/user/stats` - Get user statistics
- `GET /api/user/activity` - Get activity logs

## Database Schema

### User
- Stores Threads user information and access tokens

### Automation
- Configuration for each automation rule
- Tracks usage and limits

### ActivityLog
- Records all automation actions
- Tracks success/failure status

## Automation Logic

The app runs a scheduler every 5 minutes that:

1. Fetches all active automations
2. Checks daily limits
3. Searches for target posts/users
4. Executes actions (replies or DMs)
5. Logs all activities
6. Updates usage counters

## Rate Limiting

- Default max: 50 actions per automation per day
- Configurable per automation
- Automatic daily reset at midnight
- Prevents API rate limit violations

## Security Features

- Secure session management
- HTTP-only cookies
- CORS protection
- Environment variable for secrets
- Token encryption in database

## Development

### Database Commands

```bash
# Create migration
npm run prisma:migrate --workspace=backend

# Generate Prisma client
npm run prisma:generate --workspace=backend

# Open Prisma Studio
npm run prisma:studio --workspace=backend
```

### Build for Production

```bash
npm run build
```

### Start Production Server

```bash
npm start
```

## Important Notes

### Threads API Limitations

- The Threads API is currently in beta and may have limitations
- Some endpoints (like search and DM) may not be fully available yet
- Rate limits apply based on your app's access level
- Test thoroughly with a limited number of actions

### Best Practices

1. **Start Small**: Begin with low daily limits (10-20) and increase gradually
2. **Monitor Activity**: Regularly check logs for errors or issues
3. **Respect Users**: Don't spam or send unsolicited messages
4. **Follow Guidelines**: Adhere to Threads/Meta's platform policies
5. **Error Handling**: The app logs errors but you should monitor them

### Compliance

- Follow Threads Terms of Service
- Respect user privacy
- Don't engage in spam or abusive behavior
- Obtain proper consent for automated interactions

## Troubleshooting

### "Authentication failed"
- Verify your Threads API credentials in `.env`
- Check redirect URI matches in Meta Developer Console
- Ensure your app has proper permissions

### "Database connection error"
- Verify PostgreSQL is running
- Check DATABASE_URL in `.env`
- Run `npx prisma migrate dev` to set up database

### Automations not running
- Check that automations are set to ACTIVE status
- Verify the scheduler is running (check server logs)
- Check if daily limits have been reached
- Review activity logs for errors

## Future Enhancements

- [ ] Advanced scheduling (specific times/days)
- [ ] Template messages with variables
- [ ] Analytics dashboard with charts
- [ ] Webhook integrations
- [ ] Multi-account management
- [ ] A/B testing for messages
- [ ] AI-powered reply generation

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and questions:
- Check existing issues on GitHub
- Review the Threads API documentation
- Contact Meta Developer Support for API-related issues

## Disclaimer

This tool is for educational and legitimate marketing purposes only. Users are responsible for ensuring their use complies with Threads/Meta's Terms of Service and applicable laws. The developers are not responsible for any misuse of this application.
