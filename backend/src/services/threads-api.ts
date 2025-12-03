import axios from 'axios';

const THREADS_API_BASE = 'https://graph.threads.net';
const THREADS_AUTH_BASE = 'https://threads.net/oauth';

interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in?: number;
}

interface UserProfile {
  id: string;
  username: string;
  name?: string;
  threads_profile_picture_url?: string;
}

interface Thread {
  id: string;
  text: string;
  username: string;
  timestamp: string;
  media_type?: string;
  media_url?: string;
}

class ThreadsAuthService {
  private appId: string;
  private appSecret: string;
  private redirectUri: string;

  constructor() {
    this.appId = process.env.THREADS_APP_ID || '';
    this.appSecret = process.env.THREADS_APP_SECRET || '';
    this.redirectUri = process.env.THREADS_REDIRECT_URI || '';
  }

  getAuthUrl(): string {
    const params = new URLSearchParams({
      client_id: this.appId,
      redirect_uri: this.redirectUri,
      scope: 'threads_basic,threads_content_publish,threads_manage_replies,threads_read_replies',
      response_type: 'code'
    });

    return `${THREADS_AUTH_BASE}/authorize?${params.toString()}`;
  }

  async getAccessToken(code: string): Promise<TokenResponse> {
    const response = await axios.post(`${THREADS_AUTH_BASE}/access_token`, {
      client_id: this.appId,
      client_secret: this.appSecret,
      grant_type: 'authorization_code',
      redirect_uri: this.redirectUri,
      code
    });

    return response.data;
  }

  async getUserProfile(accessToken: string): Promise<UserProfile> {
    const response = await axios.get(`${THREADS_API_BASE}/v1.0/me`, {
      params: {
        fields: 'id,username,name,threads_profile_picture_url',
        access_token: accessToken
      }
    });

    return response.data;
  }

  async getUserThreads(accessToken: string, userId: string, limit = 25): Promise<Thread[]> {
    const response = await axios.get(`${THREADS_API_BASE}/v1.0/${userId}/threads`, {
      params: {
        fields: 'id,text,username,timestamp,media_type,media_url',
        limit,
        access_token: accessToken
      }
    });

    return response.data.data || [];
  }

  async searchThreads(accessToken: string, query: string): Promise<Thread[]> {
    // Note: Threads API search functionality may be limited
    // This is a placeholder for when the API supports it
    const response = await axios.get(`${THREADS_API_BASE}/v1.0/threads/search`, {
      params: {
        q: query,
        fields: 'id,text,username,timestamp',
        access_token: accessToken
      }
    });

    return response.data.data || [];
  }

  async replyToThread(accessToken: string, userId: string, threadId: string, message: string): Promise<any> {
    // Create a reply
    const response = await axios.post(`${THREADS_API_BASE}/v1.0/${userId}/threads`, {
      media_type: 'TEXT',
      text: message,
      reply_to_id: threadId,
      access_token: accessToken
    });

    return response.data;
  }

  async sendDirectMessage(accessToken: string, userId: string, recipientId: string, message: string): Promise<any> {
    // Note: DM API may have different endpoints or limitations
    const response = await axios.post(`${THREADS_API_BASE}/v1.0/${userId}/messages`, {
      recipient: recipientId,
      message: {
        text: message
      },
      access_token: accessToken
    });

    return response.data;
  }

  async getThreadReplies(accessToken: string, threadId: string): Promise<Thread[]> {
    const response = await axios.get(`${THREADS_API_BASE}/v1.0/${threadId}/replies`, {
      params: {
        fields: 'id,text,username,timestamp',
        access_token: accessToken
      }
    });

    return response.data.data || [];
  }
}

export const threadsAuth = new ThreadsAuthService();
