import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Loader } from '../../../shared/components/Loader.jsx';
import {
  formatDate,
  getInitials,
  isSafeHttpUrl,
} from '../../../shared/utils/formatters.js';
import { PasswordForm } from '../components/PasswordForm.jsx';
import { ProfileForm } from '../components/ProfileForm.jsx';
import { useProfile } from '../hooks/useProfile.js';

export function ProfilePage() {
  const { profile, isLoading, error, refetch, saveProfile, changePassword } =
    useProfile();

  if (isLoading && !profile) {
    return <Loader label="Loading profile…" />;
  }

  const safeAvatar = isSafeHttpUrl(profile?.avatarUrl)
    ? profile.avatarUrl
    : null;
  const joinedAt = formatDate(profile?.createdAt);

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-5 border-b border-[#262B36] pb-6">
        {safeAvatar ? (
          <img
            src={safeAvatar}
            alt={profile?.name || 'User avatar'}
            className="h-16 w-16 rounded-full border border-[#262B36] object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#262B36] bg-[#171A21] text-lg font-bold text-[#E5A93B]">
            {getInitials(profile?.name)}
          </div>
        )}

        <div>
          <h1 className="text-2xl font-bold text-[#F3F1EC]">
            {profile?.name || 'Account'}
          </h1>
          <p className="text-sm text-[#9AA3B2]">{profile?.email}</p>
          {joinedAt && (
            <p className="mt-1 text-xs text-[#9AA3B2]">
              Member since {joinedAt}
            </p>
          )}
        </div>
      </div>

      {error && (
        <ErrorMessage
          title="Could not refresh profile"
          message={error}
          onRetry={refetch}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ProfileForm
          key={profile?.id ?? profile?._id ?? 'profile-form'}
          profile={profile}
          onSave={saveProfile}
        />
        <PasswordForm onChangePassword={changePassword} />
      </div>
    </section>
  );
}
