import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';
import { createLogoutConfirmationController } from '../src/features/auth/hooks/useLogoutConfirmation.js';

function createStateHarness(logout, onSuccess) {
  let state = { isOpen: false, isLoggingOut: false, error: '' };
  const controller = createLogoutConfirmationController({
    getState: () => state,
    setState: (updater) => {
      state = typeof updater === 'function' ? updater(state) : updater;
    },
    logout,
    onSuccess,
  });

  return {
    get state() {
      return state;
    },
    ...controller,
  };
}

test('LogoutConfirmModal renders required copy, Matte Gray primary Sign Out button, Cancel, loading, and error states', async () => {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [{ LogoutConfirmModal }, { Navbar }, { AuthContext }, { ThemeProvider }] =
      await Promise.all([
        vite.ssrLoadModule(
          '/src/features/auth/components/LogoutConfirmModal.jsx'
        ),
        vite.ssrLoadModule('/src/layouts/Navbar.jsx'),
        vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
        vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
      ]);

    // 1. Closed modal renders nothing
    const closedHtml = renderToStaticMarkup(
      React.createElement(LogoutConfirmModal, {
        isOpen: false,
        onClose: () => {},
        onConfirm: () => {},
      })
    );
    assert.equal(closedHtml, '');

    // 2. Open modal renders exact title, message, Cancel, and Matte Gray primary Sign Out
    const openHtml = renderToStaticMarkup(
      React.createElement(LogoutConfirmModal, {
        isOpen: true,
        onClose: () => {},
        onConfirm: () => {},
      })
    );
    assert.match(openHtml, /role="dialog"/);
    assert.match(openHtml, /aria-modal="true"/);
    assert.match(openHtml, /aria-label="Sign out\?"/);
    assert.match(openHtml, />Sign out\?</);
    assert.match(
      openHtml,
      />Are you sure you want to sign out of your ScreenLog account\?</
    );
    assert.match(openHtml, />Cancel</);
    assert.match(openHtml, /bg-primary[^>]*>Sign Out<\/button>/);

    // 3. Loading state disables Cancel/Close and renders spinner on Sign Out
    const loadingHtml = renderToStaticMarkup(
      React.createElement(LogoutConfirmModal, {
        isOpen: true,
        isLoading: true,
        onClose: () => {},
        onConfirm: () => {},
      })
    );
    assert.match(loadingHtml, /animate-spin/);
    assert.match(loadingHtml, /<button[^>]*disabled=""[^>]*>Cancel<\/button>/);
    assert.match(
      loadingHtml,
      /<button[^>]*disabled=""[^>]*aria-label="Close modal"/
    );
    assert.match(
      loadingHtml,
      /<button[^>]*disabled=""[^>]*>[\s\S]*Sign Out<\/button>/
    );

    // 4. Error state displays ErrorMessage inside the dialog
    const errorHtml = renderToStaticMarkup(
      React.createElement(LogoutConfirmModal, {
        isOpen: true,
        error: 'Could not reach server',
        onClose: () => {},
        onConfirm: () => {},
      })
    );
    assert.match(errorHtml, /role="alert"/);
    assert.match(errorHtml, /Sign out failed/);
    assert.match(errorHtml, /Could not reach server/);

    // 5. Navbar renders Sign out button in authenticated state without rendering open dialog by default
    const navbarHtml = renderToStaticMarkup(
      React.createElement(
        ThemeProvider,
        { initialTheme: 'dark' },
        React.createElement(
          AuthContext.Provider,
          {
            value: {
              user: { id: 1, full_name: 'Mosab Mohamed' },
              isAuthenticated: true,
              logout: async () => {},
            },
          },
          React.createElement(MemoryRouter, null, React.createElement(Navbar))
        )
      )
    );
    assert.match(navbarHtml, />Sign out</);
    assert.equal(/role="dialog"/.test(navbarHtml), false);

    // 6. Verify Navbar opens confirmation modal instead of calling logout() directly
    const navbarSrc = await fs.readFile(
      path.resolve(process.cwd(), 'src/layouts/Navbar.jsx'),
      'utf8'
    );
    assert.match(navbarSrc, /onClick=\{handleOpenLogoutModal\}/);
    assert.match(navbarSrc, /<LogoutConfirmModal/);
    assert.match(navbarSrc, /navigate\(ROUTES\.HOME,\s*\{\s*replace:\s*true\s*\}\)/);
  } finally {
    await vite.close();
  }
});

test('Logout confirmation flow: open -> cancel does not log out, confirm calls logout once and redirects to /', async () => {
  let logoutCalls = 0;
  let navigatedTo = null;
  let isAuthenticated = true;

  const harness = createStateHarness(
    async () => {
      logoutCalls += 1;
      isAuthenticated = false;
    },
    () => {
      navigatedTo = '/';
    }
  );

  // Clicking Logout opens dialog without calling logout
  harness.openDialog();
  assert.equal(harness.state.isOpen, true);
  assert.equal(logoutCalls, 0);
  assert.equal(isAuthenticated, true);

  // Clicking Cancel / Escape / backdrop closes without logging out
  harness.closeDialog();
  assert.equal(harness.state.isOpen, false);
  assert.equal(logoutCalls, 0);
  assert.equal(isAuthenticated, true);
  assert.equal(navigatedTo, null);

  // Re-open and confirm -> calls logout once, closes dialog, redirects to /
  harness.openDialog();
  assert.equal(harness.state.isOpen, true);
  await harness.confirmLogout();
  assert.equal(logoutCalls, 1);
  assert.equal(isAuthenticated, false);
  assert.equal(harness.state.isOpen, false);
  assert.equal(harness.state.isLoggingOut, false);
  assert.equal(navigatedTo, '/');
});

test('Logout confirmation flow prevents duplicate requests and blocks closing while processing', async () => {
  let logoutCalls = 0;
  let resolveLogout;
  let navigated = false;

  const harness = createStateHarness(
    () =>
      new Promise((resolve) => {
        logoutCalls += 1;
        resolveLogout = resolve;
      }),
    () => {
      navigated = true;
    }
  );

  harness.openDialog();
  const firstConfirm = harness.confirmLogout();
  assert.equal(harness.state.isLoggingOut, true);
  assert.equal(logoutCalls, 1);

  // Duplicate confirmation clicks while in flight do not trigger another request
  const secondConfirm = harness.confirmLogout();
  const thirdConfirm = harness.confirmLogout();
  assert.equal(logoutCalls, 1);

  // Escape / outside click / Cancel cannot close while processing
  harness.closeDialog();
  assert.equal(harness.state.isOpen, true);

  resolveLogout();
  await Promise.all([firstConfirm, secondConfirm, thirdConfirm]);

  assert.equal(logoutCalls, 1);
  assert.equal(harness.state.isLoggingOut, false);
  assert.equal(harness.state.isOpen, false);
  assert.equal(navigated, true);
});

test('Logout confirmation flow handles API errors cleanly and allows retry or cancel', async () => {
  let logoutCalls = 0;
  let navigated = false;

  const harness = createStateHarness(
    async () => {
      logoutCalls += 1;
      const err = new Error('Network Error');
      err.response = {
        status: 500,
        data: { message: 'internal server error' },
      };
      throw err;
    },
    () => {
      navigated = true;
    }
  );

  harness.openDialog();
  await harness.confirmLogout();

  assert.equal(logoutCalls, 1);
  assert.equal(navigated, false);
  assert.equal(harness.state.isOpen, true);
  assert.equal(harness.state.isLoggingOut, false);
  assert.equal(
    harness.state.error,
    'Internal server error. Please try again later.'
  );

  // Once error finishes, user can cancel out of the dialog
  harness.closeDialog();
  assert.equal(harness.state.isOpen, false);
  assert.equal(harness.state.error, '');
});
