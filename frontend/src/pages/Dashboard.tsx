import { useState, useEffect } from 'react';
import { api } from '../lib/api';
import AutomationList from '../components/AutomationList';
import CreateAutomation from '../components/CreateAutomation';
import ActivityLog from '../components/ActivityLog';
import Stats from '../components/Stats';

interface DashboardProps {
  user: any;
  setUser: (user: any) => void;
}

function Dashboard({ user, setUser }: DashboardProps) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
      setUser(null);
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const handleAutomationCreated = () => {
    setShowCreateModal(false);
    setRefreshKey(prev => prev + 1);
  };

  return (
    <div>
      <nav className="navbar">
        <div className="navbar-content">
          <div className="navbar-brand">Threads Automation</div>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <span style={{ color: '#666' }}>@{user.username}</span>
            <button onClick={handleLogout} className="button button-secondary">
              Logout
            </button>
          </div>
        </div>
      </nav>

      <div className="container">
        <Stats key={refreshKey} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2>Automations</h2>
          <button
            onClick={() => setShowCreateModal(true)}
            className="button button-primary"
          >
            + Create Automation
          </button>
        </div>

        <AutomationList key={refreshKey} onUpdate={() => setRefreshKey(prev => prev + 1)} />

        <h2 style={{ marginTop: '32px', marginBottom: '16px' }}>Activity Log</h2>
        <ActivityLog key={refreshKey} />
      </div>

      {showCreateModal && (
        <CreateAutomation
          onClose={() => setShowCreateModal(false)}
          onCreated={handleAutomationCreated}
        />
      )}
    </div>
  );
}

export default Dashboard;
