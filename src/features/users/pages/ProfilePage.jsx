import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Loader } from '../../../shared/components/Loader.jsx';
import { getInitials } from '../../../shared/utils/formatters.js';
import { PasswordForm } from '../components/PasswordForm.jsx';
import { ProfileForm } from '../components/ProfileForm.jsx';
import { useProfile } from '../hooks/useProfile.js';

export function ProfilePage() {
  const { profile, isLoading, error, refetch, saveProfile, changePassword } =
    useProfile();

  if (isLoading && !profile) {
    return <Loader label="Loading profile…" />;
  }

  const displayName = profile?.full_name || profile?.name || 'Account';
  const totalReviews =
    typeof profile?.total_reviews === 'number' ? profile.total_reviews : null;

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-5 border-b border-[#262B36] pb-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#262B36] bg-[#171A21] text-lg font-bold text-[#E5A93B]">
          {getInitials(displayName)}
        </div>

        <div>
          <h1 className="text-2xl font-bold text-[#F3F1EC]">{displayName}</h1>
          {profile?.email && (
            <p className="text-sm text-[#9AA3B2]">{profile.email}</p>
          )}
          {totalReviews !== null && (
            <p className="mt-1 text-xs text-[#9AA3B2]">
              {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'} posted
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
          key={`${profile?.id ?? 'profile'}-${profile?.full_name ?? ''}-${profile?.email ?? ''}`}
          profile={profile}
          onSave={saveProfile}
        />
        <PasswordForm onChangePassword={changePassword} />
      </div>
    </section>
  );
}
