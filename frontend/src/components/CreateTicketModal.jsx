import { useState } from 'react';

const INITIAL = { subject: '', description: '', customerEmail: '', priority: '' };

function validate(form) {
  const errors = {};
  if (!form.subject.trim() || form.subject.trim().length < 3)
    errors.subject = 'Subject must be at least 3 characters';
  if (!form.description.trim() || form.description.trim().length < 10)
    errors.description = 'Description must be at least 10 characters';
  if (!form.customerEmail.trim() || !/^\S+@\S+\.\S+$/.test(form.customerEmail))
    errors.customerEmail = 'Enter a valid email address';
  if (!form.priority)
    errors.priority = 'Please select a priority';
  return errors;
}

export default function CreateTicketModal({ onClose, onCreate, addToast }) {
  const [form, setForm]       = useState(INITIAL);
  const [errors, setErrors]   = useState({});
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    // Clear error on change
    if (errors[name]) setErrors(e => ({ ...e, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setLoading(true);
    try {
      await onCreate(form);
      onClose();
    } catch (err) {
      // Server-side field errors
      if (err.fields) {
        setErrors(err.fields);
      } else {
        addToast(err.error || 'Failed to create ticket', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  // Close on overlay click
  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick} role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title" id="modal-title">Create New Ticket</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close modal">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M2 2l12 12M14 2L2 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">

            {/* Subject */}
            <div className="form-group">
              <label className="form-label" htmlFor="subject">Subject <span>*</span></label>
              <input
                id="subject" name="subject" type="text"
                className={`form-input ${errors.subject ? 'error' : ''}`}
                placeholder="Brief description of the issue"
                value={form.subject} onChange={handleChange}
                autoFocus
              />
              {errors.subject && (
                <span className="form-error">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <circle cx="6" cy="6" r="5" stroke="#ef4444" strokeWidth="1.2"/>
                    <path d="M6 4v2.5M6 8h.01" stroke="#ef4444" strokeWidth="1.2" strokeLinecap="round"/>
                  </svg>
                  {errors.subject}
                </span>
              )}
            </div>

            {/* Description */}
            <div className="form-group">
              <label className="form-label" htmlFor="description">Description <span>*</span></label>
              <textarea
                id="description" name="description"
                className={`form-textarea ${errors.description ? 'error' : ''}`}
                placeholder="Detailed explanation of the issue…"
                value={form.description} onChange={handleChange}
              />
              {errors.description && (
                <span className="form-error">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <circle cx="6" cy="6" r="5" stroke="#ef4444" strokeWidth="1.2"/>
                    <path d="M6 4v2.5M6 8h.01" stroke="#ef4444" strokeWidth="1.2" strokeLinecap="round"/>
                  </svg>
                  {errors.description}
                </span>
              )}
            </div>

            {/* Customer Email */}
            <div className="form-group">
              <label className="form-label" htmlFor="customerEmail">Customer Email <span>*</span></label>
              <input
                id="customerEmail" name="customerEmail" type="email"
                className={`form-input ${errors.customerEmail ? 'error' : ''}`}
                placeholder="customer@example.com"
                value={form.customerEmail} onChange={handleChange}
              />
              {errors.customerEmail && (
                <span className="form-error">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <circle cx="6" cy="6" r="5" stroke="#ef4444" strokeWidth="1.2"/>
                    <path d="M6 4v2.5M6 8h.01" stroke="#ef4444" strokeWidth="1.2" strokeLinecap="round"/>
                  </svg>
                  {errors.customerEmail}
                </span>
              )}
            </div>

            {/* Priority */}
            <div className="form-group">
              <label className="form-label" htmlFor="priority">Priority <span>*</span></label>
              <select
                id="priority" name="priority"
                className={`form-select ${errors.priority ? 'error' : ''}`}
                value={form.priority} onChange={handleChange}
              >
                <option value="">— Select priority —</option>
                <option value="low">🟢 Low (SLA: 72h)</option>
                <option value="medium">🟡 Medium (SLA: 24h)</option>
                <option value="high">🟠 High (SLA: 4h)</option>
                <option value="urgent">🔴 Urgent (SLA: 1h)</option>
              </select>
              {errors.priority && (
                <span className="form-error">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <circle cx="6" cy="6" r="5" stroke="#ef4444" strokeWidth="1.2"/>
                    <path d="M6 4v2.5M6 8h.01" stroke="#ef4444" strokeWidth="1.2" strokeLinecap="round"/>
                  </svg>
                  {errors.priority}
                </span>
              )}
            </div>

          </div>

          <div className="modal-footer">
            <button type="button" className="btn-cancel" onClick={onClose}>Cancel</button>
            <button id="submit-ticket-btn" type="submit" className="btn-submit" disabled={loading}>
              {loading ? (
                <>
                  <div className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />
                  Creating…
                </>
              ) : (
                <>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                  </svg>
                  Create Ticket
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
