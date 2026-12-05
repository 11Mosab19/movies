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

function createContextWrapper({
  AuthContext,
  ThemeProvider,
  user = null,
  initialTheme = 'dark',
}) {
  return function wrap(node) {
    return React.createElement(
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
        node
      )
    );
  };
}

test('routing separates / (HomePage) and /movies (MoviesPage) with matching Sidebar links and active states', async () => {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [
      { AuthContext },
      { ThemeProvider },
      { appRoutes },
      { HomePage },
      { MoviesPage },
    ] = await Promise.all([
      vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
      vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
      vite.ssrLoadModule('/src/app/routes.jsx'),
      vite.ssrLoadModule('/src/features/movies/pages/HomePage.jsx'),
      vite.ssrLoadModule('/src/features/movies/pages/MoviesPage.jsx'),
    ]);

    const wrap = createContextWrapper({ AuthContext, ThemeProvider });

    const mainLayoutRoute = appRoutes.find((route) =>
      Array.isArray(route.children) &&
      route.children.some((child) => child.path === '/')
    );
    assert.ok(mainLayoutRoute, 'Expected MainLayout route group');

    const homeRoute = mainLayoutRoute.children.find((child) => child.path === '/');
    const moviesRoute = mainLayoutRoute.children.find(
      (child) => child.path === '/movies'
    );

    assert.equal(homeRoute.element.type, HomePage);
    assert.equal(moviesRoute.element.type, MoviesPage);
    assert.notEqual(homeRoute.element.type, moviesRoute.element.type);

    // Render `/` via appRoutes
    const homeRouter = createMemoryRouter(appRoutes, { initialEntries: ['/'] });
    const homeHtml = renderToStaticMarkup(
      wrap(React.createElement(RouterProvider, { router: homeRouter }))
    );

    assert.match(homeHtml, /id="home-welcome-heading"/);
    assert.match(homeHtml, /id="home-search"/);
    assert.match(homeHtml, /Popular Movies/);
    assert.match(homeHtml, /Top Rated Movies/);
    assert.match(homeHtml, /Upcoming Movies/);
    assert.match(homeHtml, /Categories/);
    assert.equal(/Browse films/.test(homeHtml), false);
    assert.match(
      homeHtml,
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/")[^>]*>[\s\S]*?>Home<\/span><\/a>/
    );
    assert.equal(
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/movies")[^>]*>/.test(homeHtml),
      false
    );

    // Render `/movies` via appRoutes
    const exploreRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/movies'],
    });
    const exploreHtml = renderToStaticMarkup(
      wrap(React.createElement(RouterProvider, { router: exploreRouter }))
    );

    assert.match(exploreHtml, /Browse films/);
    assert.match(exploreHtml, /id="movie-search"/);
    assert.match(exploreHtml, /aria-label="Filter by category"/);
    assert.equal(/id="home-welcome-heading"/.test(exploreHtml), false);
    assert.match(
      exploreHtml,
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/movies")[^>]*>[\s\S]*?>Explore<\/span><\/a>/
    );
    assert.equal(
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/")[^>]*>/.test(exploreHtml),
      false
    );

    // Render nested route `/movies/42` via appRoutes to verify Explore stays active in Sidebar
    const nestedMoviesRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/movies/42'],
    });
    const nestedMoviesHtml = renderToStaticMarkup(
      wrap(React.createElement(RouterProvider, { router: nestedMoviesRouter }))
    );
    assert.match(
      nestedMoviesHtml,
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/movies")[^>]*>[\s\S]*?>Explore<\/span><\/a>/
    );
    assert.equal(
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/")[^>]*>/.test(
        nestedMoviesHtml
      ),
      false
    );

    // Render `/movies?search=batman&category=Action` to verify query params hydrate Explore filters
    const filteredExploreRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/movies?search=batman&category=Action'],
    });
    const filteredExploreHtml = renderToStaticMarkup(
      wrap(React.createElement(RouterProvider, { router: filteredExploreRouter }))
    );

    assert.match(
      filteredExploreHtml,
      /<input(?=[^>]*id="movie-search")(?=[^>]*value="batman")[^>]*>/
    );
    assert.match(
      filteredExploreHtml,
      /<button(?=[^>]*aria-pressed="true")[^>]*>Action<\/button>/
    );
  } finally {
    await vite.close();
  }
});

test('HomePage uses useHome (GET /home) and MoviesPage uses useMovies (GET /movies) without mixing hooks or sorting home sections', async () => {
  const [homePageSrc, moviesPageSrc, useHomeSrc, useMoviesSrc, carouselSrc] =
    await Promise.all([
      fs.readFile(
        path.resolve(process.cwd(), 'src/features/movies/pages/HomePage.jsx'),
        'utf8'
      ),
      fs.readFile(
        path.resolve(process.cwd(), 'src/features/movies/pages/MoviesPage.jsx'),
        'utf8'
      ),
      fs.readFile(
        path.resolve(process.cwd(), 'src/features/movies/hooks/useHome.js'),
        'utf8'
      ),
      fs.readFile(
        path.resolve(process.cwd(), 'src/features/movies/hooks/useMovies.js'),
        'utf8'
      ),
      fs.readFile(
        path.resolve(
          process.cwd(),
          'src/features/movies/components/MovieCarousel.jsx'
        ),
        'utf8'
      ),
    ]);

  assert.match(homePageSrc, /useHome\(/);
  assert.equal(/useMovies|getMovies/.test(homePageSrc), false);
  assert.match(useHomeSrc, /moviesApi\.getHome/);

  assert.match(moviesPageSrc, /useMovies\(/);
  assert.equal(/useHome|getHome/.test(moviesPageSrc), false);
  assert.match(useMoviesSrc, /moviesApi\.getMovies/);

  // Ensure no unnecessary re-sorting or fabricated personal recommendations
  assert.equal(/\.sort\s*\(/.test(homePageSrc), false);
  assert.equal(/\.sort\s*\(/.test(carouselSrc), false);
  assert.equal(
    /personal[\s_-]*recommendation/i.test(homePageSrc),
    false
  );
});

test('HomeDashboard renders all 5 sections in backend order and handles loading, empty, null, and error states', async () => {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [{ HomeDashboard }, { AuthContext }, { ThemeProvider }] =
      await Promise.all([
        vite.ssrLoadModule('/src/features/movies/pages/HomePage.jsx'),
        vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
        vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
      ]);

    const wrap = createContextWrapper({ AuthContext, ThemeProvider });

    // 1. Loading skeletons
    const loadingHtml = renderToStaticMarkup(
      wrap(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(HomeDashboard, {
            home: null,
            isLoading: true,
            error: '',
          })
        )
      )
    );
    assert.match(loadingHtml, /id="home-welcome-heading"/);
    assert.match(loadingHtml, /aria-label="Loading Popular Movies"/);
    assert.match(loadingHtml, /aria-label="Loading Top Rated Movies"/);
    assert.match(loadingHtml, /aria-label="Loading Upcoming Movies"/);
    assert.match(loadingHtml, /aria-label="Loading Categories"/);

    // 2. Populated data preserves backend ordering
    const populatedHome = {
      popular_movies: [
        {
          id: 21,
          title: 'Second Alphabetically Popular',
          poster_url: '',
          category: 'Sci-Fi',
          imdb_rating: 8.1,
          internal_rating: 9.1,
          reviews_count: 42,
        },
        {
          id: 11,
          title: 'First Alphabetically Popular',
          poster_url: '',
          category: 'Action',
          imdb_rating: 8.6,
          internal_rating: 8.4,
          reviews_count: 12,
        },
      ],
      top_rated_movies: [
        {
          id: 31,
          title: 'Top IMDb Pick',
          poster_url: '',
          category: 'Crime',
          imdb_rating: 9.4,
          internal_rating: 9.0,
        },
        {
          id: 12,
          title: 'Runner Up IMDb Pick',
          poster_url: '',
          category: 'Drama',
          imdb_rating: 8.9,
          internal_rating: 8.7,
        },
      ],
      upcoming_movies: [
        {
          id: 41,
          title: 'Next Week Release',
          poster_url: '',
          category: 'Thriller',
          imdb_rating: null,
          internal_rating: 0,
        },
        {
          id: 13,
          title: 'Next Year Release',
          poster_url: '',
          category: 'Mystery',
          imdb_rating: null,
          internal_rating: 0,
        },
      ],
      categories: ['Sci-Fi', 'Action', 'Drama'],
    };

    const populatedHtml = renderToStaticMarkup(
      wrap(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(HomeDashboard, {
            home: populatedHome,
            isLoading: false,
            error: '',
            displayName: 'Nadia',
          })
        )
      )
    );

    assert.match(populatedHtml, /Welcome back, Nadia/);
    assert.match(populatedHtml, /42 reviews/);
    assert.match(populatedHtml, /12 reviews/);
    assert.match(populatedHtml, /href="\/movies\/popular"[^>]*>See All<\/a>/);
    assert.match(populatedHtml, /href="\/movies\/top-rated"[^>]*>See All<\/a>/);
    assert.match(populatedHtml, /href="\/movies\/upcoming"[^>]*>See All<\/a>/);
    assert.match(populatedHtml, /href="\/movies\/category\/sci-fi"/);
    assert.match(populatedHtml, /href="\/movies\/category\/action"/);
    assert.match(populatedHtml, /href="\/movies\/category\/drama"/);
    assert.match(populatedHtml, /href="\/movies\/21"/);
    assert.match(populatedHtml, /href="\/movies\/31"/);
    assert.match(populatedHtml, /href="\/movies\/41"/);

    // Order preservation checks (must appear in exact backend order)
    assert.ok(
      populatedHtml.indexOf('Second Alphabetically Popular') <
        populatedHtml.indexOf('First Alphabetically Popular')
    );
    assert.ok(
      populatedHtml.indexOf('Top IMDb Pick') <
        populatedHtml.indexOf('Runner Up IMDb Pick')
    );
    assert.ok(
      populatedHtml.indexOf('Next Week Release') <
        populatedHtml.indexOf('Next Year Release')
    );
    assert.ok(
      populatedHtml.indexOf('/movies/category/sci-fi') <
        populatedHtml.indexOf('/movies/category/action') &&
        populatedHtml.indexOf('/movies/category/action') <
          populatedHtml.indexOf('/movies/category/drama')
    );

    // 3. Null/empty arrays render empty states safely
    const emptyHtml = renderToStaticMarkup(
      wrap(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(HomeDashboard, {
            home: {
              popular_movies: null,
              top_rated_movies: [],
              upcoming_movies: undefined,
              categories: null,
            },
            isLoading: false,
            error: '',
          })
        )
      )
    );
    assert.match(emptyHtml, /No popular movies yet/);
    assert.match(emptyHtml, /No top rated movies yet/);
    assert.match(emptyHtml, /No upcoming movies/);
    assert.match(emptyHtml, /No categories available/);

    // 4. Error state renders ErrorMessage with retry action
    const errorHtml = renderToStaticMarkup(
      wrap(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(HomeDashboard, {
            home: null,
            isLoading: false,
            error: 'Home endpoint unavailable',
            onRetry: () => {},
          })
        )
      )
    );
    assert.match(errorHtml, /role="alert"/);
    assert.match(errorHtml, /Could not load home catalog/);
    assert.match(errorHtml, /Home endpoint unavailable/);
    assert.match(errorHtml, />Try again</);
    assert.equal(/No popular movies yet/.test(errorHtml), false);
  } finally {
    await vite.close();
  }
});

test('MoviesExplorer handles loading, populated with pagination, empty, and error states', async () => {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [{ MoviesExplorer }] = await Promise.all([
      vite.ssrLoadModule('/src/features/movies/pages/MoviesPage.jsx'),
    ]);

    const baseProps = {
      search: '',
      onSearchChange: () => {},
      category: '',
      onCategoryChange: () => {},
      onReset: () => {},
      movies: [],
      pagination: { page: 1, limit: 10, total: 0, total_pages: 0 },
      isLoading: false,
      error: '',
      onRetry: () => {},
      onPreviousPage: () => {},
      onNextPage: () => {},
    };

    const loadingHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MoviesExplorer, {
          ...baseProps,
          isLoading: true,
        })
      )
    );
    assert.match(loadingHtml, /aria-label="Loading movies"/);

    const populatedHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MoviesExplorer, {
          ...baseProps,
          search: 'batman',
          category: 'Action',
          movies: [
            {
              id: 7,
              title: 'Batman Begins',
              poster_url: '',
              category: 'Action',
              imdb_rating: 8.2,
              internal_rating: 8.5,
            },
          ],
          pagination: { page: 2, limit: 10, total: 25, total_pages: 3 },
        })
      )
    );
    assert.match(populatedHtml, /Batman Begins/);
    assert.match(populatedHtml, /Page 2 of 3 \(25 films\)/);
    assert.match(populatedHtml, />Previous</);
    assert.match(populatedHtml, />Next</);

    const emptyFilteredHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MoviesExplorer, {
          ...baseProps,
          search: 'nonexistent',
        })
      )
    );
    assert.match(emptyFilteredHtml, /No movies found/);
    assert.match(
      emptyFilteredHtml,
      /No films match your current search or category filter\./
    );

    const errorHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MoviesExplorer, {
          ...baseProps,
          error: 'Could not reach movies API',
        })
      )
    );
    assert.match(errorHtml, /role="alert"/);
    assert.match(errorHtml, /Could not load movies/);
    assert.match(errorHtml, /Could not reach movies API/);
    assert.equal(/Page 1 of/.test(errorHtml), false);
  } finally {
    await vite.close();
  }
});
