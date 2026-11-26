import { useState } from 'react';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Input } from '../../../shared/components/Input.jsx';
import {
  extractErrorMessage,
  isSafeHttpUrl,
} from '../../../shared/utils/formatters.js';

export function ProfileForm({ profile, onSave }) {
  const [name, setName] = useState(profile?.name || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [fieldError, setFieldError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFieldError('');
    setSubmitError('');
    setSuccessMessage('');

    if (!name.trim()) {
      setFieldError('Display name is required.');
      return;
    }

    if (avatarUrl.trim() && !isSafeHttpUrl(avatarUrl.trim())) {
      setFieldError('Avatar URL must start with http:// or https://.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        name: name.trim(),
        bio: bio.trim(),
        avatarUrl: avatarUrl.trim(),
      });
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
      className="flex flex-col gap-4 rounded-xl border border-[#262B36] bg-[#171A21] p-6"
    >
      <h2 className="text-lg font-semibold text-[#F3F1EC]">Profile details</h2>

      {submitError && (
        <ErrorMessage title="Update failed" message={submitError} />
      )}

      {successMessage && (
        <p
          role="status"
          className="rounded-lg border border-[#4CAF7D]/40 bg-[#4CAF7D]/10 px-3.5 py-2 text-sm text-[#89D9AE]"
        >
          {successMessage}
        </p>
      )}

      <Input
        label="Display name"
        type="text"
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={fieldError && !avatarUrl.trim() ? fieldError : ''}
      />

      <Input
        label="Email"
        type="email"
        value={profile?.email || ''}
        disabled
        hint="Email address cannot be changed here."
      />

      <Input
        label="Avatar URL"
        type="url"
        placeholder="https://example.com/avatar.jpg"
        value={avatarUrl}
        onChange={(event) => setAvatarUrl(event.target.value)}
        error={
          fieldError && avatarUrl.trim() && !isSafeHttpUrl(avatarUrl.trim())
            ? fieldError
            : ''
        }
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="profile-bio" className="text-sm font-medium text-[#F3F1EC]">
          Bio
        </label>
        <textarea
          id="profile-bio"
          rows={3}
          maxLength={400}
          placeholder="Favorite directors, genres, or cinema notes…"
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          className="w-full rounded-lg border border-[#262B36] bg-[#11141A] p-3 text-sm text-[#F3F1EC] placeholder:text-[#687182] focus:border-[#E5A93B] focus:outline-none"
        />
      </div>

      <div className="flex justify-end">
        <Button type="submit" isLoading={isSaving}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
