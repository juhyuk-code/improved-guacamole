import { useState, useEffect } from 'react';
import { api } from '../lib/api';

interface AutomationListProps {
  onUpdate: () => void;
}

function AutomationList({ onUpdate }: AutomationListProps) {
  const [automations, setAutomations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAutomations();
  }, []);

  const loadAutomations = async () => {
    try {
      const response = await api.get('/automation');
      setAutomations(response.data);
    } catch (error) {
      console.error('Failed to load automations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
      await api.patch(`/automation/${id}`, { status: newStatus });
      loadAutomations();
      onUpdate();
    } catch (error) {
      console.error('Failed to update automation:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this automation?')) {
      return;
    }

    try {
      await api.delete(`/automation/${id}`);
      loadAutomations();
      onUpdate();
    } catch (error) {
      console.error('Failed to delete automation:', error);
    }
  };

  if (loading) {
    return <div className="loading">Loading automations...</div>;
  }

  if (automations.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
        No automations yet. Create your first automation to get started!
      </div>
    );
  }

  return (
    <div className="card">
      <table className="table">
        <thead>
          <tr>
            <th>Type</th>
            <th>Target</th>
            <th>Status</th>
            <th>Usage</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {automations.map(automation => (
            <tr key={automation.id}>
              <td>
                <strong>{automation.type === 'AUTO_REPLY' ? 'Auto Reply' : 'Auto DM'}</strong>
              </td>
              <td>
                <div>
                  <span className="badge" style={{ backgroundColor: '#e3f2fd', color: '#1976d2', marginRight: '8px' }}>
                    {automation.targetType === 'ACCOUNT' ? 'Account' : 'Topic'}
                  </span>
                  {automation.targetValue}
                </div>
                <div style={{ fontSize: '12px', color: '#666', marginTop: '4px' }}>
                  {automation.type === 'AUTO_REPLY' && automation.replyMessage && (
                    <div>Reply: "{automation.replyMessage.substring(0, 50)}..."</div>
                  )}
                  {automation.type === 'AUTO_DM' && automation.dmMessage && (
                    <div>DM: "{automation.dmMessage.substring(0, 50)}..."</div>
                  )}
                </div>
              </td>
              <td>
                <span className={`badge badge-${automation.status.toLowerCase()}`}>
                  {automation.status}
                </span>
              </td>
              <td>
                {automation.usedToday} / {automation.maxPerDay}
              </td>
              <td>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={() => handleToggleStatus(automation.id, automation.status)}
                    className="button button-secondary"
                    style={{ padding: '6px 12px', fontSize: '12px' }}
                  >
                    {automation.status === 'ACTIVE' ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    onClick={() => handleDelete(automation.id)}
                    className="button button-danger"
                    style={{ padding: '6px 12px', fontSize: '12px' }}
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default AutomationList;
