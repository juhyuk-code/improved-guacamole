import { useState } from 'react';
import { api } from '../lib/api';

interface CreateAutomationProps {
  onClose: () => void;
  onCreated: () => void;
}

function CreateAutomation({ onClose, onCreated }: CreateAutomationProps) {
  const [formData, setFormData] = useState({
    type: 'AUTO_REPLY',
    targetType: 'ACCOUNT',
    targetValue: '',
    replyMessage: '',
    replyDelay: 0,
    dmMessage: '',
    maxPerDay: 50
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await api.post('/automation', formData);
      onCreated();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create automation');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'replyDelay' || name === 'maxPerDay' ? parseInt(value) || 0 : value
    }));
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Create New Automation</h2>
          <button onClick={onClose} className="close-button">&times;</button>
        </div>

        {error && <div className="error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Automation Type</label>
            <select
              name="type"
              value={formData.type}
              onChange={handleChange}
              className="select"
              required
            >
              <option value="AUTO_REPLY">Auto Reply</option>
              <option value="AUTO_DM">Auto DM</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Target Type</label>
            <select
              name="targetType"
              value={formData.targetType}
              onChange={handleChange}
              className="select"
              required
            >
              <option value="ACCOUNT">Specific Account</option>
              <option value="TOPIC">Topic/Hashtag</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">
              {formData.targetType === 'ACCOUNT' ? 'Username (without @)' : 'Topic/Hashtag'}
            </label>
            <input
              type="text"
              name="targetValue"
              value={formData.targetValue}
              onChange={handleChange}
              placeholder={formData.targetType === 'ACCOUNT' ? 'username' : '#hashtag or keyword'}
              className="input"
              required
            />
          </div>

          {formData.type === 'AUTO_REPLY' && (
            <>
              <div className="form-group">
                <label className="form-label">Reply Message</label>
                <textarea
                  name="replyMessage"
                  value={formData.replyMessage}
                  onChange={handleChange}
                  placeholder="Enter your reply message..."
                  className="textarea"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Reply Delay (seconds)</label>
                <input
                  type="number"
                  name="replyDelay"
                  value={formData.replyDelay}
                  onChange={handleChange}
                  min="0"
                  className="input"
                />
              </div>
            </>
          )}

          {formData.type === 'AUTO_DM' && (
            <div className="form-group">
              <label className="form-label">DM Message</label>
              <textarea
                name="dmMessage"
                value={formData.dmMessage}
                onChange={handleChange}
                placeholder="Enter your DM message..."
                className="textarea"
                required
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Max Actions Per Day</label>
            <input
              type="number"
              name="maxPerDay"
              value={formData.maxPerDay}
              onChange={handleChange}
              min="1"
              max="100"
              className="input"
              required
            />
            <small style={{ color: '#666', fontSize: '12px' }}>
              Recommended: 50 or less to avoid rate limits
            </small>
          </div>

          <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
            <button
              type="submit"
              disabled={loading}
              className="button button-primary"
              style={{ flex: 1 }}
            >
              {loading ? 'Creating...' : 'Create Automation'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="button button-secondary"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateAutomation;
