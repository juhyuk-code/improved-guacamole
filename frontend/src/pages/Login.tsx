import { useState, useEffect } from 'react';
import { api } from '../lib/api';

function Login() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const auth = params.get('auth');

    if (auth === 'success') {
      window.location.href = '/dashboard';
    } else if (auth === 'failed') {
      setError('Authentication failed. Please try again.');
    }
  }, []);

  const handleLogin = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await api.get('/auth/login');
      window.location.href = response.data.authUrl;
    } catch (err) {
      setError('Failed to initiate login. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
      <div className="card" style={{ maxWidth: '400px', width: '90%', textAlign: 'center' }}>
        <h1 style={{ fontSize: '32px', marginBottom: '16px' }}>Threads Marketing Automation</h1>
        <p style={{ color: '#666', marginBottom: '32px' }}>
          Automate your Threads marketing activities with smart automation
        </p>

        {error && (
          <div className="error" style={{ marginBottom: '16px' }}>
            {error}
          </div>
        )}

        <button
          onClick={handleLogin}
          disabled={loading}
          className="button button-primary"
          style={{ width: '100%', padding: '14px' }}
        >
          {loading ? 'Loading...' : 'Login with Threads'}
        </button>

        <div style={{ marginTop: '24px', fontSize: '14px', color: '#666' }}>
          <p>Features:</p>
          <ul style={{ textAlign: 'left', marginTop: '12px', paddingLeft: '20px' }}>
            <li>Auto-reply to target accounts and topics</li>
            <li>Automated direct messaging</li>
            <li>Activity tracking and analytics</li>
            <li>Smart rate limiting</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default Login;
