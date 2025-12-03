import { useState, useEffect } from 'react';
import { api } from '../lib/api';

function Stats() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const response = await api.get('/user/stats');
      setStats(response.data);
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading stats...</div>;
  }

  return (
    <div className="stats-grid">
      <div className="stat-card">
        <div className="stat-value">{stats?.totalAutomations || 0}</div>
        <div className="stat-label">Total Automations</div>
      </div>
      <div className="stat-card">
        <div className="stat-value">{stats?.activeAutomations || 0}</div>
        <div className="stat-label">Active Automations</div>
      </div>
      <div className="stat-card">
        <div className="stat-value">{stats?.todayActions || 0}</div>
        <div className="stat-label">Actions Today</div>
      </div>
    </div>
  );
}

export default Stats;
