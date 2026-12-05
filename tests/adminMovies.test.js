import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosHeaders } from 'axios';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  createMemoryRouter,
  MemoryRouter,
  RouterProvider,
} from 'react-router-dom';
import { createServer } from 'vite';
import { isAdminUser } from '../src/features/auth/utils/roleUtils.js';
import { moviesApi } from '../src/features/movies/api/moviesApi.js';
import { createMovieMutationController } from '../src/features/movies/hooks/useMovieMutations.js';
import {
  applyMovieStatusChange,
  buildMoviePayload,
  buildMovieUpdateFields,
  getInitialMovieFormValues,
  getReleaseDateConstraints,
  getTodayLocalDateString,
  toDateInputValue,
  validateMovieField,
  validateMovieForm,
} from '../src/features/movies/utils/movieForm.js';
import api from '../src/services/axios.js';
import { formatDate } from '../src/shared/utils/formatters.js';
import {
  clearAccessToken,
  setAccessToken,
} from '../src/shared/utils/storage.js';

function createAuthWrap({
  AuthContext,
  ThemeProvider,
  user = null,
  isInitializing = false,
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
            isInitializing,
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

test('Role-based UI shows Add, Edit, and Delete only to authenticated non-initializing admins', async () => {
  assert.equal(isAdminUser(null), false);
  assert.equal(
    isAdminUser({
      user: { id: 1, role: 'admin' },
      isAuthenticated: true,
      isInitializing: true,
    }),
    false
  );
  assert.equal(
    isAdminUser({
      user: { id: 2, role: 'user' },
      isAuthenticated: true,
      isInitializing: false,
    }),
    false
  );
  assert.equal(
    isAdminUser({
      user: null,
      isAuthenticated: false,
      isInitializing: false,
    }),
    false
  );
  assert.equal(
    isAdminUser({
      user: { id: 1, role: 'admin' },
      isAuthenticated: true,
      isInitializing: false,
    }),
    true
  );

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
      { MovieDetailsContent },
    ] = await Promise.all([
      vite.ssrLoadModule('/src/app/routes.jsx'),
      vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
      vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
      vite.ssrLoadModule('/src/features/movies/pages/MovieDetailsPage.jsx'),
    ]);

    const adminUser = { id: 1, full_name: 'Admin One', role: 'admin' };
    const regularUser = { id: 2, full_name: 'Member Two', role: 'user' };

    // 1. Explore page (/movies): admin sees Add movie; user, guest, and initializing do not
    const renderExplore = (authOpts) => {
      const router = createMemoryRouter(appRoutes, {
        initialEntries: ['/movies'],
      });
      return renderToStaticMarkup(
        createAuthWrap({ AuthContext, ThemeProvider, ...authOpts })(
          React.createElement(RouterProvider, { router })
        )
      );
    };

    const adminExploreHtml = renderExplore({
      user: adminUser,
      isInitializing: false,
    });
    assert.match(adminExploreHtml, />Add movie</);

    const userExploreHtml = renderExplore({
      user: regularUser,
      isInitializing: false,
    });
    assert.equal(/>Add movie</.test(userExploreHtml), false);

    const guestExploreHtml = renderExplore({
      user: null,
      isInitializing: false,
    });
    assert.equal(/>Add movie</.test(guestExploreHtml), false);

    const initializingAdminExploreHtml = renderExplore({
      user: adminUser,
      isInitializing: true,
    });
    assert.equal(/>Add movie</.test(initializingAdminExploreHtml), false);

    // 2. MovieDetailsContent: admin sees Edit movie & Delete movie; regular user & guest do not
    const sampleMovie = {
      id: 42,
      title: 'Dune',
      story_line: 'Desert epic',
      producer_name: 'Legendary',
      imdb_rating: 8.1,
      internal_rating: 8.6,
      status: 'released',
      release_date: '2021-10-22',
      category: 'Sci-Fi',
      poster_url: '',
      actors: [],
    };

    const renderDetails = (isAdmin, user = null) =>
      renderToStaticMarkup(
        createAuthWrap({ AuthContext, ThemeProvider, user })(
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(MovieDetailsContent, {
              movie: sampleMovie,
              movieId: 42,
              isInWatchlist: false,
              onToggleWatchlist: async () => {},
              isAdmin,
            })
          )
        )
      );

    const adminDetailsHtml = renderDetails(true, adminUser);
    assert.match(adminDetailsHtml, />Edit movie</);
    assert.match(adminDetailsHtml, />Delete movie</);

    const userDetailsHtml = renderDetails(false, regularUser);
    assert.equal(/>Edit movie</.test(userDetailsHtml), false);
    assert.equal(/>Delete movie</.test(userDetailsHtml), false);

    const guestDetailsHtml = renderDetails(false, null);
    assert.equal(/>Edit movie</.test(guestDetailsHtml), false);
    assert.equal(/>Delete movie</.test(guestDetailsHtml), false);
  } finally {
    await vite.close();
  }
});

test('MovieForm validates required fields and multipart image files, prepopulates Edit values, and builds FormData DTO payloads', async () => {
  const fixedToday = '2026-11-27';

  // Validation rules on create
  const invalid = validateMovieForm(
    {
      title: '   ',
      story_line: '',
      producer_name: '',
      category: '',
      status: '',
      release_date: 'not-a-date',
      imdb_rating: '12',
    },
    { isEditMode: false, selectedImage: null, today: fixedToday }
  );
  assert.equal(invalid.isValid, false);
  assert.equal(invalid.errors.title, 'Title is required.');
  assert.equal(invalid.errors.story_line, 'Storyline is required.');
  assert.equal(invalid.errors.producer_name, 'Producer name is required.');
  assert.equal(invalid.errors.category, 'Category is required.');
  assert.equal(invalid.errors.status, 'Status is required.');
  assert.equal(
    invalid.errors.release_date,
    'Enter a valid release date (YYYY-MM-DD).'
  );
  assert.equal(
    invalid.errors.imdb_rating,
    'IMDb rating must be between 0 and 10.'
  );
  assert.equal(invalid.errors.image, 'Movie poster is required.');

  // Required release date and invalid file checks
  assert.equal(
    validateMovieField('release_date', '', {
      status: 'released',
      isEditMode: false,
      today: fixedToday,
    }),
    'Release date is required.'
  );
  const badPosterFile = new File(['text'], 'readme.txt', { type: 'text/plain' });
  assert.match(
    validateMovieField('image', badPosterFile, { isEditMode: false }),
    /must be a valid image file/
  );
  const emptyPosterFile = new File([], 'empty.jpg', { type: 'image/jpeg' });
  assert.equal(
    validateMovieField('image', emptyPosterFile, { isEditMode: false }),
    'Movie poster file cannot be empty.'
  );

  // Valid fields clear errors
  const validPosterFile = new File(['poster-bytes'], 'poster.jpg', {
    type: 'image/jpeg',
  });
  assert.equal(validateMovieField('imdb_rating', '8.5'), '');
  assert.equal(
    validateMovieField('image', validPosterFile, { isEditMode: false }),
    ''
  );
  assert.equal(
    validateMovieField('release_date', '2026-11-27', {
      status: 'released',
      today: fixedToday,
    }),
    ''
  );

  // Create payload builds FormData with YYYY-MM-DD release_date and image File
  const createFormData = buildMoviePayload(
    {
      title: 'Dune: Part Two',
      story_line: 'Paul Atreides unites with the Fremen.',
      producer_name: 'Mary Parent',
      category: 'Sci-Fi',
      status: 'released',
      release_date: '2024-03-01',
      imdb_rating: '8.5',
    },
    validPosterFile
  );
  assert.ok(createFormData instanceof FormData);
  assert.equal(createFormData.get('title'), 'Dune: Part Two');
  assert.equal(createFormData.get('category'), 'Sci-Fi');
  assert.equal(createFormData.get('status'), 'released');
  assert.equal(createFormData.get('release_date'), '2024-03-01');
  assert.equal(createFormData.get('imdb_rating'), '8.5');
  assert.equal(createFormData.get('image').name, 'poster.jpg');
  assert.equal(createFormData.get('poster_url'), null);

  // Prepopulation & preserving unedited fields (including midnight UTC release_date & existing poster)
  const existingMovie = {
    id: 42,
    title: 'Arrival',
    story_line: 'Linguist communicates with aliens.',
    producer_name: 'Shawn Levy',
    category: 'Sci-Fi',
    status: 'released',
    release_date: '2016-11-11T00:00:00Z',
    imdb_rating: 7.9,
    poster_url: 'https://img.example/arrival.jpg',
    actors: [
      {
        actor_id: 9,
        name: 'Amy Adams',
        image_url: '',
        role: 'star',
        character_name: 'Louise Banks',
      },
    ],
  };

  const initialValues = getInitialMovieFormValues(existingMovie);
  assert.equal(initialValues.title, 'Arrival');
  assert.equal(initialValues.release_date, '2016-11-11');
  assert.equal(initialValues.imdb_rating, '7.9');
  assert.equal(
    initialValues.existing_poster_url,
    'https://img.example/arrival.jpg'
  );
  assert.equal(formatDate(existingMovie.release_date), 'Nov 11, 2016');

  const changedFields = buildMovieUpdateFields(
    { ...initialValues, title: 'Arrival (Director Cut)' },
    null,
    existingMovie
  );
  assert.deepEqual(changedFields, { title: 'Arrival (Director Cut)' });

  const editFormData = buildMoviePayload(
    { ...initialValues, title: 'Arrival (Director Cut)', release_date: '2016-11-12' },
    null,
    existingMovie
  );
  assert.equal(editFormData.get('title'), 'Arrival (Director Cut)');
  assert.equal(editFormData.get('release_date'), '2016-11-12');
  assert.equal(editFormData.get('image'), null);
  assert.equal(editFormData.get('story_line'), null);

  // SSR render of MovieFormModal in Create and Edit modes
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [
      { MovieFormModal },
      { DeleteMovieModal },
      { MovieDetailsContent },
      { AuthContext },
      { ThemeProvider },
    ] = await Promise.all([
      vite.ssrLoadModule('/src/features/movies/components/MovieFormModal.jsx'),
      vite.ssrLoadModule(
        '/src/features/movies/components/DeleteMovieModal.jsx'
      ),
      vite.ssrLoadModule('/src/features/movies/pages/MovieDetailsPage.jsx'),
      vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
      vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
    ]);

    const createModalHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MovieFormModal, {
          isOpen: true,
          onClose: () => {},
          onSubmit: async () => {},
        })
      )
    );
    assert.match(createModalHtml, /role="dialog"/);
    assert.match(createModalHtml, /aria-label="Add movie"/);
    assert.match(createModalHtml, /Basic Information/);
    assert.match(createModalHtml, /Category &amp; Release Date/);
    assert.match(createModalHtml, /Movie Poster/);
    assert.match(createModalHtml, /Actors &amp; Cast/);
    assert.match(createModalHtml, /type="file"/);
    assert.match(createModalHtml, /name="image"/);
    assert.equal(/name="poster_url"/.test(createModalHtml), false);
    assert.match(createModalHtml, />Add movie<\/button>/);
    // No premature red validation styling on initial render
    assert.equal(/border-danger/.test(createModalHtml), false);

    const editModalHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MovieFormModal, {
          isOpen: true,
          initialMovie: existingMovie,
          onClose: () => {},
          onSubmit: async () => {},
        })
      )
    );
    assert.match(editModalHtml, /aria-label="Edit movie"/);
    assert.match(editModalHtml, /value="Arrival"/);
    assert.match(editModalHtml, /value="Shawn Levy"/);
    assert.match(editModalHtml, /value="2016-11-11"/);
    assert.match(editModalHtml, /value="7\.9"/);
    assert.match(editModalHtml, /src="https:\/\/img\.example\/arrival\.jpg"/);
    assert.match(editModalHtml, /Current poster will be preserved/);
    assert.match(editModalHtml, /Amy Adams/);
    assert.match(editModalHtml, /value="Louise Banks"/);
    assert.match(editModalHtml, /<option value="star" selected="">Star<\/option>/);
    assert.match(editModalHtml, /Remove Amy Adams from cast/);
    assert.match(editModalHtml, /Linguist communicates with aliens\./);
    assert.match(editModalHtml, />Save changes</);

    // Refreshed movie details are reflected immediately in MovieDetailsContent
    const updatedDetailsHtml = renderToStaticMarkup(
      createAuthWrap({
        AuthContext,
        ThemeProvider,
        user: { id: 1, role: 'admin', full_name: 'Admin' },
      })(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(MovieDetailsContent, {
            movie: {
              ...existingMovie,
              title: 'Arrival Updated',
              imdb_rating: 8.3,
            },
            movieId: 42,
            isInWatchlist: false,
            onToggleWatchlist: async () => {},
            isAdmin: true,
            notice: 'Movie updated successfully.',
          })
        )
      )
    );
    assert.match(updatedDetailsHtml, />Arrival Updated</);
    assert.match(updatedDetailsHtml, />8\.3</);
    assert.match(updatedDetailsHtml, />Movie updated successfully\.</);
    assert.match(updatedDetailsHtml, /href="\/actors\/9"/);

    // DeleteMovieModal renders confirmation copy, loading, and error states
    const deleteModalHtml = renderToStaticMarkup(
      React.createElement(DeleteMovieModal, {
        isOpen: true,
        movieTitle: 'Arrival',
        onClose: () => {},
        onConfirm: async () => {},
      })
    );
    assert.match(deleteModalHtml, /aria-label="Delete movie\?"/);
    assert.match(deleteModalHtml, /permanently delete &quot;Arrival&quot;\?/);
    assert.match(deleteModalHtml, />Cancel</);
    assert.match(deleteModalHtml, />Delete movie</);

    const deleteErrorHtml = renderToStaticMarkup(
      React.createElement(DeleteMovieModal, {
        isOpen: true,
        movieTitle: 'Arrival',
        error: 'forbidden',
        onClose: () => {},
        onConfirm: async () => {},
      })
    );
    assert.match(deleteErrorHtml, /role="alert"/);
    assert.match(deleteErrorHtml, /Could not delete movie/);
    assert.match(deleteErrorHtml, /forbidden/);
  } finally {
    await vite.close();
  }
});

test('Movie mutation controller handles create, update, delete, API failures, and duplicate submission prevention', async () => {
  clearAccessToken();
  setAccessToken('admin-token');
  const originalAdapter = api.defaults.adapter;

  try {
    // 1. Successful create + duplicate submission prevention while pending
    let postCalls = 0;
    let resolvePost;
    api.defaults.adapter = async (config) => {
      if (config.method === 'post' && config.url === '/movies') {
        postCalls += 1;
        return new Promise((resolve) => {
          resolvePost = () =>
            resolve({
              status: 201,
              statusText: 'Created',
              headers: new AxiosHeaders(),
              data: { id: 505 },
              config,
            });
        });
      }
      throw new Error(`Unexpected: ${config.method} ${config.url}`);
    };

    const states = [];
    const controller = createMovieMutationController({
      apiClient: moviesApi,
      onStateChange: (next) => states.push(next),
    });

    const firstCreate = controller.createMovie({ title: 'New Film' });
    const duplicateCreate = controller.createMovie({ title: 'New Film' });
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(postCalls, 1);

    resolvePost();
    const [res1, res2] = await Promise.all([firstCreate, duplicateCreate]);
    assert.equal(res1.id, 505);
    assert.equal(res2.id, 505);
    assert.equal(states[0].isSubmitting, true);
    assert.equal(states[states.length - 1].isSubmitting, false);

    // 2. API failure surfaces extracted backend message
    api.defaults.adapter = async (config) => {
      const err = new Error('Request failed with status 403');
      err.config = config;
      err.response = {
        status: 403,
        data: { message: 'admin role required' },
        headers: new AxiosHeaders(),
        config,
      };
      throw err;
    };

    const errorStates = [];
    const errController = createMovieMutationController({
      apiClient: moviesApi,
      onStateChange: (next) => errorStates.push(next),
    });

    await assert.rejects(() => errController.updateMovie(505, { title: 'X' }));
    assert.equal(errorStates[errorStates.length - 1].error, 'admin role required');

    // 3. Delete confirmation + duplicate delete prevention + failure handling
    let deleteCalls = 0;
    let resolveDelete;
    api.defaults.adapter = async (config) => {
      if (config.method === 'delete' && config.url === '/movies/505') {
        deleteCalls += 1;
        return new Promise((resolve) => {
          resolveDelete = () =>
            resolve({
              status: 204,
              statusText: 'No Content',
              headers: new AxiosHeaders(),
              data: '',
              config,
            });
        });
      }
      throw new Error(`Unexpected: ${config.method} ${config.url}`);
    };

    const deleteStates = [];
    const delController = createMovieMutationController({
      apiClient: moviesApi,
      onStateChange: (next) => deleteStates.push(next),
    });

    const firstDelete = delController.deleteMovie(505);
    const duplicateDelete = delController.deleteMovie(505);
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(deleteCalls, 1);

    resolveDelete();
    await Promise.all([firstDelete, duplicateDelete]);
    assert.equal(deleteCalls, 1);
    assert.equal(deleteStates[0].isDeleting, true);
    assert.equal(deleteStates[deleteStates.length - 1].isDeleting, false);

    // 4. Delete failure surfaces backend error cleanly
    api.defaults.adapter = async (config) => {
      const err = new Error('Request failed with status 500');
      err.config = config;
      err.response = {
        status: 500,
        data: { message: 'internal server error' },
        headers: new AxiosHeaders(),
        config,
      };
      throw err;
    };

    const delErrStates = [];
    const delErrController = createMovieMutationController({
      apiClient: moviesApi,
      onStateChange: (next) => delErrStates.push(next),
    });

    await assert.rejects(() => delErrController.deleteMovie(505));
    assert.equal(
      delErrStates[delErrStates.length - 1].error,
      'Internal server error. Please try again later.'
    );
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('Release Date enforces dynamic Upcoming/Released constraints, clears incompatible dates on status switch, and avoids timezone shifts', async () => {
  const fixedToday = '2026-11-27';

  // Local calendar date helper uses local year/month/day without UTC shift
  const lateNightLocal = new Date(2026, 10, 27, 23, 55, 0);
  assert.equal(getTodayLocalDateString(lateNightLocal), '2026-11-27');
  assert.equal(toDateInputValue('2026-11-27'), '2026-11-27');
  assert.equal(toDateInputValue('2026-11-27T00:00:00Z'), '2026-11-27');
  assert.equal(toDateInputValue('2026-11-27 00:00:00'), '2026-11-27');

  // Dynamic input constraints
  assert.deepEqual(getReleaseDateConstraints('upcoming', fixedToday), {
    min: '2026-11-27',
    max: undefined,
  });
  assert.deepEqual(getReleaseDateConstraints('released', fixedToday), {
    min: undefined,
    max: '2026-11-27',
  });

  // Upcoming allows today and future dates, rejects past dates
  assert.equal(
    validateMovieField('release_date', '2026-11-27', {
      status: 'upcoming',
      today: fixedToday,
    }),
    ''
  );
  assert.equal(
    validateMovieField('release_date', '2027-01-01', {
      status: 'upcoming',
      today: fixedToday,
    }),
    ''
  );
  assert.equal(
    validateMovieField('release_date', '2026-11-26', {
      status: 'upcoming',
      today: fixedToday,
    }),
    'Upcoming movies require today or a future release date.'
  );

  // Released allows today and past dates, rejects future dates
  assert.equal(
    validateMovieField('release_date', '2026-11-27', {
      status: 'released',
      today: fixedToday,
    }),
    ''
  );
  assert.equal(
    validateMovieField('release_date', '2020-05-10', {
      status: 'released',
      today: fixedToday,
    }),
    ''
  );
  assert.equal(
    validateMovieField('release_date', '2026-11-28', {
      status: 'released',
      today: fixedToday,
    }),
    'Released movies cannot have a future release date.'
  );

  // Changing status preserves compatible date (today) and clears incompatible date with error
  const keepToday = applyMovieStatusChange({
    values: { status: 'released', release_date: '2026-11-27' },
    touched: {},
    errors: {},
    nextStatus: 'upcoming',
    today: fixedToday,
  });
  assert.equal(keepToday.values.status, 'upcoming');
  assert.equal(keepToday.values.release_date, '2026-11-27');
  assert.equal(keepToday.errors.release_date, undefined);

  const clearedPast = applyMovieStatusChange({
    values: { status: 'released', release_date: '2024-03-01' },
    touched: {},
    errors: {},
    nextStatus: 'upcoming',
    today: fixedToday,
  });
  assert.equal(clearedPast.values.status, 'upcoming');
  assert.equal(clearedPast.values.release_date, '');
  assert.equal(clearedPast.touched.release_date, true);
  assert.match(clearedPast.errors.release_date, /cleared because upcoming/);

  const clearedFuture = applyMovieStatusChange({
    values: { status: 'upcoming', release_date: '2027-05-01' },
    touched: {},
    errors: {},
    nextStatus: 'released',
    today: fixedToday,
  });
  assert.equal(clearedFuture.values.status, 'released');
  assert.equal(clearedFuture.values.release_date, '');
  assert.equal(clearedFuture.touched.release_date, true);
  assert.match(clearedFuture.errors.release_date, /cleared because released/);

  // Form-level submit validation enforces status-date consistency
  const posterFile = new File(['bytes'], 'poster.jpg', { type: 'image/jpeg' });
  const invalidUpcomingSubmit = validateMovieForm(
    {
      title: 'Future Film',
      story_line: 'Plot',
      producer_name: 'Studio',
      category: 'Sci-Fi',
      status: 'upcoming',
      release_date: '2020-01-01',
      imdb_rating: '',
    },
    { isEditMode: false, selectedImage: posterFile, today: fixedToday }
  );
  assert.equal(invalidUpcomingSubmit.isValid, false);
  assert.equal(
    invalidUpcomingSubmit.errors.release_date,
    'Upcoming movies require today or a future release date.'
  );

  // SSR MovieForm renders min/max attributes dynamically based on movie status
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const { MovieForm } = await vite.ssrLoadModule(
      '/src/features/movies/components/MovieForm.jsx'
    );
    const todayStr = getTodayLocalDateString();

    const releasedHtml = renderToStaticMarkup(
      React.createElement(MovieForm, {
        initialMovie: {
          id: 1,
          title: 'Past Film',
          story_line: 'Plot',
          producer_name: 'Studio',
          category: 'Drama',
          status: 'released',
          release_date: '2020-01-01',
        },
        onSubmit: async () => {},
      })
    );
    assert.match(
      releasedHtml,
      new RegExp(`<input(?=[^>]*name="release_date")(?=[^>]*max="${todayStr}")[^>]*>`)
    );
    assert.equal(
      /<input(?=[^>]*name="release_date")(?=[^>]*min=)[^>]*>/.test(releasedHtml),
      false
    );

    const upcomingHtml = renderToStaticMarkup(
      React.createElement(MovieForm, {
        initialMovie: {
          id: 2,
          title: 'Next Film',
          story_line: 'Plot',
          producer_name: 'Studio',
          category: 'Sci-Fi',
          status: 'upcoming',
          release_date: '',
        },
        onSubmit: async () => {},
      })
    );
    assert.match(
      upcomingHtml,
      new RegExp(`<input(?=[^>]*name="release_date")(?=[^>]*min="${todayStr}")[^>]*>`)
    );
    assert.equal(
      /<input(?=[^>]*name="release_date")(?=[^>]*max=)[^>]*>/.test(upcomingHtml),
      false
    );
  } finally {
    await vite.close();
  }
});
