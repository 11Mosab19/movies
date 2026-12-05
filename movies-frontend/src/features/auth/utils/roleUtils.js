export function isAdminUser(auth) {
  if (!auth || auth.isInitializing || !auth.isAuthenticated || !auth.user) {
    return false;
  }
  return (
    typeof auth.user.role === 'string' &&
    auth.user.role.trim().toLowerCase() === 'admin'
  );
}
