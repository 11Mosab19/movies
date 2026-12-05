import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

async function collectFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(fullPath)));
    } else {
      files.push(fullPath);
    }
  }
  return files;
}

test('CSS design tokens define Dark and Light Matte Gray palettes and keep gold solely for ratings', async () => {
  const css = await fs.readFile(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  const html = await fs.readFile(path.resolve(process.cwd(), 'index.html'), 'utf8');

  // Light theme tokens
  for (const hex of [
    '#f7f7f9',
    '#ffffff',
    '#555963',
    '#41444d',
    '#18181b',
    '#71717a',
    '#e4e4e7',
  ]) {
    assert.ok(css.includes(hex), `Expected Light theme token ${hex} in src/index.css`);
  }

  // Dark theme tokens
  for (const hex of [
    '#17191e',
    '#22252c',
    '#555963',
    '#41444d',
    '#f4f4f5',
    '#a1a1aa',
    '#343740',
  ]) {
    assert.ok(css.includes(hex), `Expected Dark theme token ${hex} in src/index.css`);
  }

  assert.match(css, /--color-rating:\s*#e5a93b/i);
  assert.match(css, /:focus-visible[\s\S]*var\(--color-focus-ring\)/);
  assert.match(html, /class="dark"/);
  assert.match(html, /bg-canvas text-ink-primary/);
  assert.equal(/#E5A93B|#0F1115|purple|violet|indigo/i.test(html), false);
});

test('source files outside src/index.css avoid hardcoded primary/purple hex colors', async () => {
  const srcRoot = path.resolve(process.cwd(), 'src');
  const files = await collectFiles(srcRoot);

  for (const file of files) {
    if (path.basename(file) === 'index.css') continue;
    const content = await fs.readFile(file, 'utf8');
    assert.equal(
      /#[0-9a-fA-F]{3,8}\b|purple|violet|indigo|fuchsia/.test(content),
      false,
      `Found hardcoded hex or disallowed purple utility in ${file}`
    );
  }
});

test('Sidebar, Navbar, MainLayout, Button, and RatingBadge render expected UI and states', async () => {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [
      { AuthContext },
      { ThemeProvider },
      { Sidebar },
      { Navbar },
      { MainLayout },
      { Button },
      { RatingBadge },
    ] = await Promise.all([
      vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
      vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
      vite.ssrLoadModule('/src/layouts/Sidebar.jsx'),
      vite.ssrLoadModule('/src/layouts/Navbar.jsx'),
      vite.ssrLoadModule('/src/layouts/MainLayout.jsx'),
      vite.ssrLoadModule('/src/shared/components/Button.jsx'),
      vite.ssrLoadModule('/src/shared/components/RatingBadge.jsx'),
    ]);

    const wrap = (node, { user = null, initialTheme = 'dark', initialEntries = ['/'] } = {}) =>
      React.createElement(
        ThemeProvider,
        { initialTheme },
        React.createElement(
          AuthContext.Provider,
          {
            value: {
              user,
              isAuthenticated: Boolean(user),
              logout: async () => {},
            },
          },
          React.createElement(MemoryRouter, { initialEntries }, node)
        )
      );

    // 1. Expanded sidebar groups, exact item order, and Actors entry
    const expandedSidebarHtml = renderToStaticMarkup(
      wrap(React.createElement(Sidebar, { isCollapsed: false }))
    );
    assert.match(expandedSidebarHtml, /data-collapsed="false"/);
    assert.match(expandedSidebarHtml, /w-60/);
    assert.match(expandedSidebarHtml, /aria-label="Collapse sidebar"/);
    assert.match(expandedSidebarHtml, />DISCOVER</);
    assert.match(expandedSidebarHtml, />YOUR LIBRARY</);
    assert.match(expandedSidebarHtml, />ACCOUNT</);
    assert.match(expandedSidebarHtml, />Home</);
    assert.match(expandedSidebarHtml, />Explore</);
    assert.match(expandedSidebarHtml, />Popular Movies</);
    assert.match(expandedSidebarHtml, />Top Rated</);
    assert.match(expandedSidebarHtml, />Upcoming</);
    assert.match(expandedSidebarHtml, />Actors</);
    assert.match(expandedSidebarHtml, />Watchlist</);
    assert.match(expandedSidebarHtml, />My Reviews</);
    assert.match(expandedSidebarHtml, />Profile</);
    assert.equal(
      (expandedSidebarHtml.match(/href="\/movies"/g) || []).length,
      1
    );

    const orderedLabels = [
      'DISCOVER',
      'Home',
      'Explore',
      'Popular Movies',
      'Top Rated',
      'Upcoming',
      'Actors',
      'YOUR LIBRARY',
      'Watchlist',
      'My Reviews',
      'ACCOUNT',
      'Profile',
    ];
    let lastPos = -1;
    for (const label of orderedLabels) {
      const pos = expandedSidebarHtml.indexOf(`>${label}<`);
      assert.ok(pos > lastPos, `Expected "${label}" after previous sidebar entry`);
      lastPos = pos;
    }

    // 2. Active state verification across direct and nested routes (Dark & Light)
    const activeCases = [
      { entry: '/', activeHref: '/', inactiveHrefs: ['/movies', '/actors'] },
      {
        entry: '/movies',
        activeHref: '/movies',
        inactiveHrefs: ['/', '/movies/popular', '/actors'],
      },
      {
        entry: '/movies/popular',
        activeHref: '/movies/popular',
        inactiveHrefs: ['/', '/movies', '/movies/top-rated'],
      },
      {
        entry: '/movies/top-rated',
        activeHref: '/movies/top-rated',
        inactiveHrefs: ['/', '/movies', '/movies/upcoming'],
      },
      {
        entry: '/movies/upcoming',
        activeHref: '/movies/upcoming',
        inactiveHrefs: ['/', '/movies', '/movies/popular'],
      },
      {
        entry: '/movies/category/action',
        activeHref: '/movies',
        inactiveHrefs: ['/', '/movies/popular', '/actors'],
      },
      {
        entry: '/actors',
        activeHref: '/actors',
        inactiveHrefs: ['/', '/movies', '/watchlist'],
      },
      {
        entry: '/actors/15',
        activeHref: '/actors',
        inactiveHrefs: ['/', '/movies', '/watchlist'],
      },
      {
        entry: '/watchlist',
        activeHref: '/watchlist',
        inactiveHrefs: ['/', '/my-reviews', '/profile'],
      },
      {
        entry: '/watchlist/edit',
        activeHref: '/watchlist',
        inactiveHrefs: ['/', '/my-reviews', '/profile'],
      },
      {
        entry: '/my-reviews',
        activeHref: '/my-reviews',
        inactiveHrefs: ['/', '/watchlist', '/profile'],
      },
      {
        entry: '/my-reviews/10',
        activeHref: '/my-reviews',
        inactiveHrefs: ['/', '/watchlist', '/profile'],
      },
      {
        entry: '/profile',
        activeHref: '/profile',
        inactiveHrefs: ['/', '/watchlist', '/my-reviews'],
      },
      {
        entry: '/profile/security',
        activeHref: '/profile',
        inactiveHrefs: ['/', '/watchlist', '/my-reviews'],
      },
    ];

    for (const theme of ['dark', 'light']) {
      for (const testCase of activeCases) {
        const html = renderToStaticMarkup(
          wrap(React.createElement(Sidebar, { isCollapsed: false }), {
            initialTheme: theme,
            initialEntries: [testCase.entry],
          })
        );
        const escapedActive = testCase.activeHref.replace(/\//g, '\\/');
        assert.match(
          html,
          new RegExp(
            `<a(?=[^>]*aria-current="page")(?=[^>]*href="${escapedActive}")[^>]*>`
          ),
          `Expected ${testCase.activeHref} active on ${testCase.entry} (${theme})`
        );
        for (const inactiveHref of testCase.inactiveHrefs) {
          const escapedInactive = inactiveHref.replace(/\//g, '\\/');
          assert.equal(
            new RegExp(
              `<a(?=[^>]*aria-current="page")(?=[^>]*href="${escapedInactive}")[^>]*>`
            ).test(html),
            false,
            `Expected ${inactiveHref} NOT active on ${testCase.entry} (${theme})`
          );
        }
      }
    }

    // 3. Collapsed sidebar preserves accessible labels & tooltips
    const collapsedSidebarHtml = renderToStaticMarkup(
      wrap(React.createElement(Sidebar, { isCollapsed: true }))
    );
    assert.match(collapsedSidebarHtml, /data-collapsed="true"/);
    assert.match(collapsedSidebarHtml, /w-16/);
    assert.match(collapsedSidebarHtml, /aria-label="Expand sidebar"/);
    assert.match(collapsedSidebarHtml, /aria-expanded="false"/);
    assert.match(collapsedSidebarHtml, /aria-label="Home"/);
    assert.match(collapsedSidebarHtml, /aria-label="Explore"/);
    assert.match(collapsedSidebarHtml, /aria-label="Popular Movies"/);
    assert.match(collapsedSidebarHtml, /aria-label="Actors"/);
    assert.match(collapsedSidebarHtml, /aria-label="My Reviews"/);
    assert.match(collapsedSidebarHtml, /role="tooltip"[^>]*>Popular Movies</);
    assert.match(collapsedSidebarHtml, /role="tooltip"[^>]*>Actors</);
    assert.match(collapsedSidebarHtml, /role="tooltip"[^>]*>My Reviews</);
    assert.match(collapsedSidebarHtml, /role="tooltip"[^>]*>Watchlist</);

    // 4. Mobile drawer
    const mobileDrawerHtml = renderToStaticMarkup(
      wrap(React.createElement(Sidebar, { isMobileOpen: true }))
    );
    assert.match(mobileDrawerHtml, /id="mobile-sidebar"/);
    assert.match(mobileDrawerHtml, /role="dialog"/);
    assert.match(mobileDrawerHtml, /aria-modal="true"/);
    assert.match(mobileDrawerHtml, /aria-label="Close navigation menu"/);
    assert.match(mobileDrawerHtml, />DISCOVER</);
    assert.match(mobileDrawerHtml, />YOUR LIBRARY</);
    assert.match(mobileDrawerHtml, />ACCOUNT</);
    assert.match(mobileDrawerHtml, /href="\/movies"[^>]*>[\s\S]*?>Explore<\/span>/);
    assert.match(mobileDrawerHtml, /href="\/movies\/popular"[^>]*>[\s\S]*?>Popular Movies<\/span>/);
    assert.match(mobileDrawerHtml, /href="\/actors"[^>]*>[\s\S]*?>Actors<\/span>/);
    assert.match(mobileDrawerHtml, /href="\/my-reviews"[^>]*>[\s\S]*?>My Reviews<\/span>/);

    // 4. Minimal topbar (Navbar): utilities only, no duplicate sidebar links
    const guestNavbarHtml = renderToStaticMarkup(
      wrap(React.createElement(Navbar, {}), { initialTheme: 'dark' })
    );
    assert.match(guestNavbarHtml, /aria-label="Open navigation menu"/);
    assert.match(guestNavbarHtml, /aria-label="Switch to light theme"/);
    assert.match(guestNavbarHtml, />Sign in</);
    assert.match(guestNavbarHtml, />Create account</);
    assert.equal(/>My Watchlist</.test(guestNavbarHtml), false);

    const authLightNavbarHtml = renderToStaticMarkup(
      wrap(React.createElement(Navbar, {}), {
        user: { id: 1, full_name: 'Nadia Hassan' },
        initialTheme: 'light',
      })
    );
    assert.match(authLightNavbarHtml, /aria-label="Switch to dark theme"/);
    assert.match(authLightNavbarHtml, />Nadia Hassan</);
    assert.match(authLightNavbarHtml, />Sign out</);

    // 5. MainLayout composition (Sidebar + Navbar + Main + Footer)
    const layoutHtml = renderToStaticMarkup(wrap(React.createElement(MainLayout)));
    assert.match(layoutHtml, /aria-label="Primary sidebar"/);
    assert.match(layoutHtml, /<header\b/);
    assert.match(layoutHtml, /<main\b/);
    assert.match(layoutHtml, /<footer\b/);

    // 6. Matte Gray Buttons & Gold RatingBadge
    const primaryBtnHtml = renderToStaticMarkup(
      React.createElement(Button, { variant: 'primary' }, 'Save')
    );
    assert.match(primaryBtnHtml, /bg-primary/);
    assert.match(primaryBtnHtml, /hover:bg-primary-hover/);
    assert.match(primaryBtnHtml, /text-on-primary/);

    const ratingHtml = renderToStaticMarkup(
      React.createElement(RatingBadge, { rating: 8.7 })
    );
    assert.match(ratingHtml, /text-rating/);
    assert.match(ratingHtml, />8\.7</);
  } finally {
    await vite.close();
  }
});
