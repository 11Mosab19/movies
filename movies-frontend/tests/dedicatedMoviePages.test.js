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
  resolveMovieCategory,
  toCategorySlug,
} from '../src/features/movies/hooks/moviesQuery.js';

function createWrap({ AuthContext, ThemeProvider, user = null }) {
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
          },
        },
        node
      )
    );
  };
}

test('Category helpers resolve slugs case-insensitively and reject unknown categories', () => {
  assert.equal(toCategorySlug('Action'), 'action');
  assert.equal(toCategorySlug('Sci-Fi'), 'sci-fi');
  assert.equal(resolveMovieCategory('action'), 'Action');
  assert.equal(resolveMovieCategory('Action'), 'Action');
  assert.equal(resolveMovieCategory('sci-fi'), 'Sci-Fi');
  assert.equal(resolveMovieCategory('Sci-Fi'), 'Sci-Fi');
  assert.equal(resolveMovieCategory('unknown-genre'), null);
  assert.equal(resolveMovieCategory(''), null);
  assert.equal(resolveMovieCategory('%E0%A4%A'), null);
});

test('Dedicated routes and Sidebar active states work cleanly across Popular, Top Rated, Upcoming, and Category pages', async () => {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [
      { appRoutes },
      { AuthContext },
      { ThemeProvider },
      { PopularMoviesPage },
      { TopRatedMoviesPage },
      { UpcomingMoviesPage },
      { CategoryMoviesPage },
      { MovieCollectionView },
    ] = await Promise.all([
      vite.ssrLoadModule('/src/app/routes.jsx'),
      vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
      vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
      vite.ssrLoadModule('/src/features/movies/pages/PopularMoviesPage.jsx'),
      vite.ssrLoadModule('/src/features/movies/pages/TopRatedMoviesPage.jsx'),
      vite.ssrLoadModule('/src/features/movies/pages/UpcomingMoviesPage.jsx'),
      vite.ssrLoadModule('/src/features/movies/pages/CategoryMoviesPage.jsx'),
      vite.ssrLoadModule(
        '/src/features/movies/components/MovieCollectionView.jsx'
      ),
    ]);

    const wrap = createWrap({ AuthContext, ThemeProvider });

    const mainRouteGroup = appRoutes.find(
      (route) =>
        Array.isArray(route.children) &&
        route.children.some((c) => c.path === '/movies/popular')
    );
    assert.ok(mainRouteGroup, 'Expected MainLayout route group');

    const routeMap = new Map(
      mainRouteGroup.children
        .filter((r) => r.path)
        .map((r) => [r.path, r.element.type])
    );

    assert.equal(routeMap.get('/movies/popular'), PopularMoviesPage);
    assert.equal(routeMap.get('/movies/top-rated'), TopRatedMoviesPage);
    assert.equal(routeMap.get('/movies/upcoming'), UpcomingMoviesPage);
    assert.equal(routeMap.get('/movies/category/:category'), CategoryMoviesPage);

    // 1. /movies/popular activates Popular Movies, NOT Explore
    const popularRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/movies/popular'],
    });
    const popularHtml = renderToStaticMarkup(
      wrap(React.createElement(RouterProvider, { router: popularRouter }))
    );
    assert.match(popularHtml, />Popular Movies<\/h1>/);
    assert.match(
      popularHtml,
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/movies\/popular")[^>]*>[\s\S]*?>Popular Movies<\/span><\/a>/
    );
    assert.equal(
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/movies")[^>]*>/.test(
        popularHtml
      ),
      false
    );

    // 2. /movies/top-rated activates Top Rated, NOT Explore
    const topRatedRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/movies/top-rated'],
    });
    const topRatedHtml = renderToStaticMarkup(
      wrap(React.createElement(RouterProvider, { router: topRatedRouter }))
    );
    assert.match(topRatedHtml, />Top Rated Movies<\/h1>/);
    assert.match(
      topRatedHtml,
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/movies\/top-rated")[^>]*>[\s\S]*?>Top Rated<\/span><\/a>/
    );
    assert.equal(
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/movies")[^>]*>/.test(
        topRatedHtml
      ),
      false
    );

    // 3. /movies/upcoming activates Upcoming, NOT Explore
    const upcomingRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/movies/upcoming'],
    });
    const upcomingHtml = renderToStaticMarkup(
      wrap(React.createElement(RouterProvider, { router: upcomingRouter }))
    );
    assert.match(upcomingHtml, />Upcoming Movies<\/h1>/);
    assert.match(
      upcomingHtml,
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/movies\/upcoming")[^>]*>[\s\S]*?>Upcoming<\/span><\/a>/
    );
    assert.equal(
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/movies")[^>]*>/.test(
        upcomingHtml
      ),
      false
    );

    // 4. /movies/category/action shows Action title and highlights Explore + Action category in Sidebar
    const categoryRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/movies/category/action'],
    });
    const categoryHtml = renderToStaticMarkup(
      wrap(React.createElement(RouterProvider, { router: categoryRouter }))
    );
    assert.match(categoryHtml, />Action<\/h1>/);
    assert.match(
      categoryHtml,
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/movies")[^>]*>[\s\S]*?>Explore<\/span><\/a>/
    );
    assert.match(
      categoryHtml,
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/movies\/category\/action")[^>]*>Action<\/a>/
    );

    // 5. Invalid category route renders graceful fallback without breaking
    const invalidCatRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/movies/category/not-a-real-genre'],
    });
    const invalidCatHtml = renderToStaticMarkup(
      wrap(React.createElement(RouterProvider, { router: invalidCatRouter }))
    );
    assert.match(invalidCatHtml, />Category not found<\/h1>/);
    assert.match(invalidCatHtml, /Unknown movie category/);
    assert.match(
      invalidCatHtml,
      /No category matches &quot;not-a-real-genre&quot;\./
    );
    assert.match(invalidCatHtml, /href="\/movies\/category\/action"/);

    // 6. MovieCollectionView handles loading, populated + pagination, empty, and error states
    const loadingHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MovieCollectionView, {
          title: 'Top Rated Movies',
          isLoading: true,
        })
      )
    );
    assert.match(loadingHtml, /aria-label="Loading movies"/);

    const populatedHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MovieCollectionView, {
          title: 'Action',
          movies: [
            {
              id: 88,
              title: 'Mad Max',
              poster_url: '',
              category: 'Action',
              imdb_rating: 8.1,
              internal_rating: 8.4,
            },
          ],
          pagination: { page: 1, limit: 10, total: 14, total_pages: 2 },
          onPreviousPage: () => {},
          onNextPage: () => {},
        })
      )
    );
    assert.match(populatedHtml, />Action<\/h1>/);
    assert.match(populatedHtml, /Mad Max/);
    assert.match(populatedHtml, /href="\/movies\/88"/);
    assert.match(populatedHtml, /Page 1 of 2 \(14 films\)/);
    assert.match(populatedHtml, />Previous</);
    assert.match(populatedHtml, />Next</);

    const emptyHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MovieCollectionView, {
          title: 'Upcoming Movies',
          movies: [],
          emptyTitle: 'No upcoming movies',
          emptyDescription: 'Check back later.',
        })
      )
    );
    assert.match(emptyHtml, /No upcoming movies/);
    assert.match(emptyHtml, /Check back later\./);

    const errorHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MovieCollectionView, {
          title: 'Popular Movies',
          error: 'Service unavailable',
          onRetry: () => {},
        })
      )
    );
    assert.match(errorHtml, /role="alert"/);
    assert.match(errorHtml, /Service unavailable/);
    assert.match(errorHtml, />Try again</);
  } finally {
    await vite.close();
  }
});

test('Dedicated movie pages wire strictly to verified backend endpoints without inventing unsupported calls', async () => {
  const [popularSrc, topRatedSrc, upcomingSrc, categorySrc] = await Promise.all(
    [
      fs.readFile(
        path.resolve(
          process.cwd(),
          'src/features/movies/pages/PopularMoviesPage.jsx'
        ),
        'utf8'
      ),
      fs.readFile(
        path.resolve(
          process.cwd(),
          'src/features/movies/pages/TopRatedMoviesPage.jsx'
        ),
        'utf8'
      ),
      fs.readFile(
        path.resolve(
          process.cwd(),
          'src/features/movies/pages/UpcomingMoviesPage.jsx'
        ),
        'utf8'
      ),
      fs.readFile(
        path.resolve(
          process.cwd(),
          'src/features/movies/pages/CategoryMoviesPage.jsx'
        ),
        'utf8'
      ),
    ]
  );

  // PopularMoviesPage uses useHome (GET /home), does not invent /movies/popular API or useMovies
  assert.match(popularSrc, /useHome\(/);
  assert.equal(/useMovies|\/movies\/popular/.test(popularSrc), false);

  // TopRatedMoviesPage uses moviesApi.getTopRatedMovies (GET /movies/top-rated)
  assert.match(topRatedSrc, /moviesApi\.getTopRatedMovies/);

  // UpcomingMoviesPage uses moviesApi.getUpcomingMovies (GET /movies/upcoming)
  assert.match(upcomingSrc, /moviesApi\.getUpcomingMovies/);

  // CategoryMoviesPage uses useMovies with canonical category + pagination
  assert.match(categorySrc, /useMovies\(/);
  assert.match(categorySrc, /resolveMovieCategory/);
});
