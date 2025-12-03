import { useState, useEffect } from 'react';
import { api } from '../lib/api';

function ActivityLog() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    try {
      const response = await api.get('/user/activity', {
        params: { limit: 20 }
      });
      setLogs(response.data.logs);
    } catch (error) {
      console.error('Failed to load activity logs:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading activity...</div>;
  }

  if (logs.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
        No activity yet. Your automations will appear here once they start running.
      </div>
    );
  }

  return (
    <div className="card">
      <table className="table">
        <thead>
          <tr>
            <th>Time</th>
            <th>Action</th>
            <th>Target</th>
            <th>Status</th>
            <th>Message</th>
          </tr>
        </thead>
        <tbody>
          {logs.map(log => (
            <tr key={log.id}>
              <td style={{ fontSize: '12px', color: '#666' }}>
                {new Date(log.createdAt).toLocaleString()}
              </td>
              <td>
                <strong>{log.action.replace('_', ' ')}</strong>
              </td>
              <td>
                {log.targetUser && <div>@{log.targetUser}</div>}
                {log.targetPost && (
                  <div style={{ fontSize: '12px', color: '#666' }}>
                    Post: {log.targetPost.substring(0, 8)}...
                  </div>
                )}
              </td>
              <td>
                <span className={`badge ${log.status === 'SUCCESS' ? 'badge-active' : 'badge-disabled'}`}>
                  {log.status}
                </span>
              </td>
              <td style={{ fontSize: '12px', color: '#666' }}>
                {log.message}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ActivityLog;
