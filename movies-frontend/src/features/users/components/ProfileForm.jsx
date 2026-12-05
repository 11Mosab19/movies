import { useState } from 'react';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Input } from '../../../shared/components/Input.jsx';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';

export function ProfileForm({ profile, onSave }) {
  const initialFullName = profile?.full_name || profile?.name || '';
  const initialEmail = profile?.email || '';

  const [fullName, setFullName] = useState(initialFullName);
  const [email, setEmail] = useState(initialEmail);
  const [fieldError, setFieldError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFieldError('');
    setSubmitError('');
    setSuccessMessage('');

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setFieldError('Full name is required.');
      return;
    }

    const payload = {};
    if (trimmedName !== initialFullName) {
      payload.full_name = trimmedName;
    }
    if (trimmedEmail && trimmedEmail !== initialEmail) {
      payload.email = trimmedEmail;
    }
    if (Object.keys(payload).length === 0) {
      payload.full_name = trimmedName;
    }

    setIsSaving(true);
    try {
      await onSave(payload);
      setSuccessMessage('Profile updated.');
    } catch (err) {
      setSubmitError(extractErrorMessage(err, 'Could not update profile.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface p-6"
    >
      <h2 className="text-lg font-semibold text-ink-primary">Profile details</h2>

      {submitError && (
        <ErrorMessage title="Update failed" message={submitError} />
      )}

      {successMessage && (
        <p
          role="status"
          className="rounded-lg border border-success/40 bg-success/10 px-3.5 py-2 text-sm text-success-ink"
        >
          {successMessage}
        </p>
      )}

      <Input
        label="Full name"
        type="text"
        value={fullName}
        onChange={(event) => setFullName(event.target.value)}
        error={fieldError}
      />

      <Input
        label="Email"
        type="email"
        placeholder="you@example.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        hint={
          initialEmail
            ? 'Leave unchanged to keep your current email.'
            : 'Optional: enter a new email to update.'
        }
      />

      <div className="flex justify-end">
        <Button type="submit" isLoading={isSaving}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
