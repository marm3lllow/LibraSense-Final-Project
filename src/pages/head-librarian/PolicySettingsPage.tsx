import { useState } from 'react';
import type { User } from '../../types/user';

interface PolicySettingsPageProps {
  user: User;
}

export default function PolicySettingsPage({ user }: PolicySettingsPageProps) {
  const [loanDays, setLoanDays] = useState(14);
  const [maxActiveLoans, setMaxActiveLoans] = useState(3);
  const [dailyFine, setDailyFine] = useState(10);
  const [savedMessage, setSavedMessage] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMessage('Policy settings updated for this session.');
  };

  return (
    <section className="ls-card">
      <h2>Policy Settings</h2>
      <p>Configure circulation and penalty rules as {user.fullName}.</p>

      <form onSubmit={handleSave}>
        <div>
          <label htmlFor="loanDays">Default Loan Duration (days)</label>
          <input
            id="loanDays"
            type="number"
            min={1}
            value={loanDays}
            onChange={(e) => setLoanDays(Number(e.target.value))}
          />
        </div>

        <div>
          <label htmlFor="maxActiveLoans">Max Active Loans per Member</label>
          <input
            id="maxActiveLoans"
            type="number"
            min={1}
            value={maxActiveLoans}
            onChange={(e) => setMaxActiveLoans(Number(e.target.value))}
          />
        </div>

        <div>
          <label htmlFor="dailyFine">Overdue Fine per Day</label>
          <input
            id="dailyFine"
            type="number"
            min={0}
            value={dailyFine}
            onChange={(e) => setDailyFine(Number(e.target.value))}
          />
        </div>

        <button type="submit">Save Policies</button>
      </form>

      {savedMessage && <p>{savedMessage}</p>}
    </section>
  );
}