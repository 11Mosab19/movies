import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  createMemoryRouter,
  MemoryRouter,
  RouterProvider,
} from 'react-router-dom';
import { createServer } from 'vite';
import {
  applyFieldBlurValidation,
  applyFieldChangeValidation,
  validateConfirmPasswordField,
  validateEmailField,
  validateFullNameField,
  validateLoginForm,
  validateLoginPasswordField,
  validateRegisterForm,
  validateRegisterPasswordField,
} from '../src/features/auth/utils/authValidation.js';
import {
  getFirstName,
  resolvePostLoginRedirect,
} from '../src/shared/utils/formatters.js';

function createAuthWrap({ AuthContext, ThemeProvider, user = null, overrides = {} }) {
  return function wrap(node) {
    return React.createElement(
      ThemeProvider,
      { initialTheme: 'dark' },
      React.createElement(
        AuthContext.Provider,
        {
          value: {
            user,
            isAuthenticated: Boolean(user),
            isInitializing: false,
            login: async () => ({ user }),
            register: async () => ({ hasSession: false }),
            logout: async () => {},
            updateUserState: () => {},
            ...overrides,
          },
        },
        node
      )
    );
  };
}

test('Password Input positions eye toggle inside input container with accessible labels and preserves value', async () => {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [
      { Input },
      { LoginForm },
      { RegisterForm },
      { AuthContext },
      { ThemeProvider },
    ] = await Promise.all([
      vite.ssrLoadModule('/src/shared/components/Input.jsx'),
      vite.ssrLoadModule('/src/features/auth/components/LoginForm.jsx'),
      vite.ssrLoadModule('/src/features/auth/components/RegisterForm.jsx'),
      vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
      vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
    ]);

    const wrap = createAuthWrap({ AuthContext, ThemeProvider });

    const inputHtml = renderToStaticMarkup(
      React.createElement(Input, {
        label: 'Password',
        type: 'password',
        value: 'MySecret123!',
        onChange: () => {},
      })
    );

    assert.match(inputHtml, /<div class="relative flex items-center">/);
    assert.match(inputHtml, /type="password"/);
    assert.match(inputHtml, /value="MySecret123!"/);
    assert.match(inputHtml, /pr-11/);
    assert.match(inputHtml, /aria-label="Show password"/);
    assert.match(inputHtml, /aria-pressed="false"/);
    assert.match(inputHtml, /absolute right-1 top-1\/2 -translate-y-1\/2/);
    assert.match(inputHtml, /<svg[^>]*aria-hidden="true"/);

    // Ensure LoginForm and RegisterForm both use the shared Input password toggle
    const loginHtml = renderToStaticMarkup(
      wrap(React.createElement(MemoryRouter, null, React.createElement(LoginForm)))
    );
    assert.match(loginHtml, /aria-label="Show password"/);
    assert.equal(/top-8/.test(loginHtml), false);

    const registerHtml = renderToStaticMarkup(
      wrap(
        React.createElement(MemoryRouter, null, React.createElement(RegisterForm))
      )
    );
    assert.match(registerHtml, />Full Name</);
    assert.match(
      registerHtml,
      /<input(?=[^>]*name="name")(?=[^>]*placeholder="Your name")[^>]*>/
    );
    assert.equal(/Nadia Hassan/.test(registerHtml), false);
    const toggleMatches = registerHtml.match(/aria-label="Show password"/g) || [];
    assert.equal(toggleMatches.length, 2);

    // Verify toggling visibility only switches showPassword state and never alters input value
    const inputSrc = await fs.readFile(
      path.resolve(process.cwd(), 'src/shared/components/Input.jsx'),
      'utf8'
    );
    assert.match(inputSrc, /setShowPassword\(\(prev\) => !prev\)/);
    assert.match(inputSrc, /'Hide password'/);
    assert.match(inputSrc, /'Show password'/);
  } finally {
    await vite.close();
  }
});

test('Validation avoids premature errors while typing and shows/clears feedback on blur and subsequent edits', async () => {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [
      { LoginForm },
      { RegisterForm },
      { AuthContext },
      { ThemeProvider },
    ] = await Promise.all([
      vite.ssrLoadModule('/src/features/auth/components/LoginForm.jsx'),
      vite.ssrLoadModule('/src/features/auth/components/RegisterForm.jsx'),
      vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
      vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
    ]);

    const wrap = createAuthWrap({ AuthContext, ThemeProvider });

    // 1. Initial load: zero red borders or validation alerts
    for (const FormComponent of [LoginForm, RegisterForm]) {
      const initialHtml = renderToStaticMarkup(
        wrap(
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(FormComponent)
          )
        )
      );
      assert.equal(/border-danger/.test(initialHtml), false);
      assert.equal(/aria-invalid="true"/.test(initialHtml), false);
      assert.equal(/role="alert"/.test(initialHtml), false);
    }
  } finally {
    await vite.close();
  }

  // 2. Touched/blur state machine for Email
  let touched = {};
  let errors = {};

  // Typing partial email before blur produces no error
  errors = applyFieldChangeValidation({
    touched,
    errors,
    field: 'email',
    validateField: () => validateEmailField('mosab@'),
  });
  assert.equal(errors.email, undefined);

  // Blur on empty email produces required error
  ({ touched, errors } = applyFieldBlurValidation({
    touched,
    errors,
    field: 'email',
    validateField: () => validateEmailField('   '),
  }));
  assert.equal(touched.email, true);
  assert.equal(errors.email, 'Email is required.');

  // Blur on invalid email produces format error
  ({ touched, errors } = applyFieldBlurValidation({
    touched,
    errors,
    field: 'email',
    validateField: () => validateEmailField('mosab@invalid'),
  }));
  assert.equal(errors.email, 'Enter a valid email address.');

  // Fixing email after blur removes error immediately
  errors = applyFieldChangeValidation({
    touched,
    errors,
    field: 'email',
    validateField: () => validateEmailField('mosab@example.com'),
  });
  assert.equal(errors.email, undefined);

  // 3. Touched/blur state machine for Full name
  touched = {};
  errors = {};

  errors = applyFieldChangeValidation({
    touched,
    errors,
    field: 'name',
    validateField: () => validateFullNameField('   '),
  });
  assert.equal(errors.name, undefined);

  ({ touched, errors } = applyFieldBlurValidation({
    touched,
    errors,
    field: 'name',
    validateField: () => validateFullNameField('   '),
  }));
  assert.equal(touched.name, true);
  assert.equal(errors.name, 'Name is required.');

  errors = applyFieldChangeValidation({
    touched,
    errors,
    field: 'name',
    validateField: () => validateFullNameField('Mosab Mohamed'),
  });
  assert.equal(errors.name, undefined);

  // 4. Existing password & form-level validation rules remain intact
  assert.equal(validateLoginPasswordField(''), 'Password is required.');
  assert.equal(validateLoginPasswordField('secret'), '');
  assert.equal(
    validateRegisterPasswordField('short'),
    'Password must be between 8 and 72 characters.'
  );
  assert.equal(
    validateRegisterPasswordField('x'.repeat(73)),
    'Password must be between 8 and 72 characters.'
  );
  assert.equal(validateRegisterPasswordField('ValidPass123'), '');
  assert.equal(
    validateConfirmPasswordField('different', 'ValidPass123'),
    'Passwords do not match.'
  );
  assert.equal(
    validateConfirmPasswordField('ValidPass123', 'ValidPass123'),
    ''
  );

  assert.equal(validateLoginForm({ email: '', password: '' }).isValid, false);
  assert.equal(
    validateLoginForm({ email: 'a@b.com', password: 'pw' }).isValid,
    true
  );
  assert.equal(
    validateRegisterForm({
      name: '',
      email: 'bad',
      password: '123',
      confirmPassword: '456',
    }).isValid,
    false
  );
  assert.equal(
    validateRegisterForm({
      name: 'Mosab Mohamed',
      email: 'mosab@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    }).isValid,
    true
  );
});

test('Welcome message displays only the first name and handles extra whitespace or missing names', async () => {
  assert.equal(getFirstName('Mosab Mohamed Abdullah'), 'Mosab');
  assert.equal(getFirstName('   Mosab   Mohamed   '), 'Mosab');
  assert.equal(getFirstName('Nadia'), 'Nadia');
  assert.equal(getFirstName('   '), '');
  assert.equal(getFirstName(''), '');
  assert.equal(getFirstName(null), '');
  assert.equal(getFirstName(undefined), '');

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [{ appRoutes }, { AuthContext }, { ThemeProvider }] =
      await Promise.all([
        vite.ssrLoadModule('/src/app/routes.jsx'),
        vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
        vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
      ]);

    const cases = [
      {
        user: { id: 1, full_name: 'Mosab Mohamed Abdullah', email: 'm@x.com' },
        expected: 'Welcome back, Mosab',
        forbidden: 'Welcome back, Mosab Mohamed Abdullah',
      },
      {
        user: { id: 2, full_name: '   Nadia   Hassan  ', email: 'n@x.com' },
        expected: 'Welcome back, Nadia',
        forbidden: 'Welcome back,    Nadia',
      },
      {
        user: { id: 3, full_name: '   ', email: 'e@x.com' },
        expected: 'Welcome to ScreenLog',
        forbidden: 'Welcome back,',
      },
      {
        user: { id: 4, email: 'missing@x.com' },
        expected: 'Welcome to ScreenLog',
        forbidden: 'Welcome back,',
      },
    ];

    for (const item of cases) {
      const wrap = createAuthWrap({
        AuthContext,
        ThemeProvider,
        user: item.user,
      });
      const homeRouter = createMemoryRouter(appRoutes, {
        initialEntries: ['/'],
      });
      const html = renderToStaticMarkup(
        wrap(React.createElement(RouterProvider, { router: homeRouter }))
      );

      assert.ok(
        html.includes(item.expected),
        `Expected "${item.expected}" in Home output`
      );
      assert.equal(html.includes(item.forbidden), false);
    }
  } finally {
    await vite.close();
  }
});

test('Auth routing redirects authenticated users away from /login to /, avoids loops, and protects private routes', async () => {
  assert.equal(resolvePostLoginRedirect(undefined, '/'), '/');
  assert.equal(resolvePostLoginRedirect(null, '/'), '/');
  assert.equal(resolvePostLoginRedirect('/login', '/'), '/');
  assert.equal(resolvePostLoginRedirect('/login?next=/', '/'), '/');
  assert.equal(resolvePostLoginRedirect('/register', '/'), '/');
  assert.equal(resolvePostLoginRedirect('https://evil.example', '/'), '/');
  assert.equal(resolvePostLoginRedirect('//evil.example', '/'), '/');
  assert.equal(resolvePostLoginRedirect('/watchlist', '/'), '/watchlist');

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [{ appRoutes }, { AuthContext }, { ThemeProvider }] =
      await Promise.all([
        vite.ssrLoadModule('/src/app/routes.jsx'),
        vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
        vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
      ]);

    const loggedInUser = {
      id: 1,
      full_name: 'Mosab Mohamed Abdullah',
      email: 'mosab@example.com',
      role: 'user',
    };

    // 1. Authenticated user visiting /login does not render LoginPage (GuestRoute redirects via resolvePostLoginRedirect -> '/')
    const authedLoginRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/login'],
    });
    const redirectedFromLoginHtml = renderToStaticMarkup(
      createAuthWrap({ AuthContext, ThemeProvider, user: loggedInUser })(
        React.createElement(RouterProvider, { router: authedLoginRouter })
      )
    );
    assert.equal(redirectedFromLoginHtml, '');
    assert.equal(/Access your watchlist and reviews\./.test(redirectedFromLoginHtml), false);

    // 2. Authenticated user rendering `/` (post-login destination) renders HomePage with first name and no redirect to /login
    const authedHomeRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/'],
    });
    const authedHomeHtml = renderToStaticMarkup(
      createAuthWrap({ AuthContext, ThemeProvider, user: loggedInUser })(
        React.createElement(RouterProvider, { router: authedHomeRouter })
      )
    );
    assert.match(authedHomeHtml, /Welcome back, Mosab/);
    assert.equal(/Access your watchlist and reviews\./.test(authedHomeHtml), false);

    // 3. Unauthenticated user visiting /login renders LoginPage and stays on /login
    const guestLoginRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/login'],
    });
    const guestLoginHtml = renderToStaticMarkup(
      createAuthWrap({ AuthContext, ThemeProvider, user: null })(
        React.createElement(RouterProvider, { router: guestLoginRouter })
      )
    );
    assert.equal(guestLoginRouter.state.location.pathname, '/login');
    assert.match(guestLoginHtml, /Access your watchlist and reviews\./);

    // 4. Unauthenticated user visiting /watchlist does not render WatchlistPage (ProtectedRoute redirects to /login)
    const unauthedProtectedRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/watchlist'],
    });
    const unauthedProtectedHtml = renderToStaticMarkup(
      createAuthWrap({ AuthContext, ThemeProvider, user: null })(
        React.createElement(RouterProvider, { router: unauthedProtectedRouter })
      )
    );
    assert.equal(/>Watchlist<\/h1>/.test(unauthedProtectedHtml), false);

    // 5. Authenticated user visiting /watchlist stays on /watchlist without bouncing
    const authedProtectedRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/watchlist'],
    });
    const watchlistHtml = renderToStaticMarkup(
      createAuthWrap({ AuthContext, ThemeProvider, user: loggedInUser })(
        React.createElement(RouterProvider, { router: authedProtectedRouter })
      )
    );
    assert.equal(authedProtectedRouter.state.location.pathname, '/watchlist');
    assert.match(watchlistHtml, />Watchlist<\/h1>/);

    // 6. Verify AuthProvider commits state synchronously before post-login navigation and GuestRoute/LoginForm share loop-safe redirect logic
    const [authProviderSrc, loginFormSrc, guestRouteSrc] = await Promise.all([
      fs.readFile(
        path.resolve(
          process.cwd(),
          'src/features/auth/context/AuthProvider.jsx'
        ),
        'utf8'
      ),
      fs.readFile(
        path.resolve(
          process.cwd(),
          'src/features/auth/components/LoginForm.jsx'
        ),
        'utf8'
      ),
      fs.readFile(
        path.resolve(
          process.cwd(),
          'src/features/auth/components/GuestRoute.jsx'
        ),
        'utf8'
      ),
    ]);
    assert.match(authProviderSrc, /flushSync/);
    assert.match(authProviderSrc, /commitStateSync/);
    assert.match(loginFormSrc, /submitLockRef\.current \|\| isSubmitting/);
    assert.match(loginFormSrc, /resolvePostLoginRedirect/);
    assert.match(guestRouteSrc, /resolvePostLoginRedirect/);
  } finally {
    await vite.close();
  }
});
