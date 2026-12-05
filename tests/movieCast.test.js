import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';
import {
  addActorToCastList,
  diffMovieCast,
  executeCreateMovieWithCast,
  executeMovieCastChanges,
  removeActorFromCastList,
  retryFailedActorLinks,
  updateCastMemberInList,
  validateMovieCastList,
} from '../src/features/movies/utils/movieCast.js';

test('Cast list helpers enforce duplicate prevention, editing, removal, and validation', () => {
  let cast = [];
  cast = addActorToCastList(cast, {
    id: 7,
    name: 'Leonardo DiCaprio',
    image_url: 'https://img.example/leo.jpg',
  });
  cast = addActorToCastList(cast, {
    id: 7,
    name: 'Leonardo DiCaprio',
    image_url: 'https://img.example/leo.jpg',
  });
  cast = addActorToCastList(
    cast,
    { id: 12, name: 'Marion Cotillard', image_url: '' },
    { role: 'guest', character_name: 'Mal' }
  );

  assert.equal(cast.length, 2);
  assert.equal(cast[0].role, 'star');
  assert.equal(cast[1].role, 'guest');
  assert.equal(cast[1].character_name, 'Mal');

  cast = updateCastMemberInList(cast, 7, { character_name: 'Dom Cobb' });
  assert.equal(cast[0].character_name, 'Dom Cobb');
  assert.equal(validateMovieCastList(cast).isValid, true);

  const invalidCast = updateCastMemberInList(cast, 7, { role: 'cameo' });
  const check = validateMovieCastList(invalidCast);
  assert.equal(check.isValid, false);
  assert.match(check.errorsByActorId[7], /star.*guest/i);

  const remaining = removeActorFromCastList(cast, 12);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].actor_id, 7);
});

test('diffMovieCast computes only added, modified (including cleared character_name), and removed cast members', () => {
  const initialCast = [
    {
      actor_id: 1,
      name: 'Unchanged Star',
      role: 'star',
      character_name: 'Hero',
    },
    {
      actor_id: 2,
      name: 'Edited Role Star',
      role: 'star',
      character_name: 'Sidekick',
    },
    {
      actor_id: 3,
      name: 'Cleared Char Actor',
      role: 'guest',
      character_name: 'Old Name',
    },
    {
      actor_id: 4,
      name: 'Removed Actor',
      role: 'guest',
      character_name: 'Extra',
    },
  ];

  const currentCast = [
    {
      actor_id: 1,
      name: 'Unchanged Star',
      role: 'star',
      character_name: 'Hero',
    },
    {
      actor_id: 2,
      name: 'Edited Role Star',
      role: 'guest',
      character_name: 'Sidekick',
    },
    {
      actor_id: 3,
      name: 'Cleared Char Actor',
      role: 'guest',
      character_name: '',
    },
    {
      actor_id: 5,
      name: 'New Addition',
      role: 'star',
      character_name: 'Villain',
    },
  ];

  const diff = diffMovieCast(initialCast, currentCast);
  assert.equal(diff.hasChanges, true);
  assert.deepEqual(
    diff.toAdd.map((op) => op.payload),
    [{ actor_id: 5, role: 'star', character_name: 'Villain' }]
  );
  assert.deepEqual(
    diff.toUpdate.map((op) => ({ actor_id: op.actor_id, payload: op.payload })),
    [
      { actor_id: 2, payload: { role: 'guest' } },
      { actor_id: 3, payload: { character_name: '' } },
    ]
  );
  assert.deepEqual(
    diff.toRemove.map((op) => op.actor_id),
    [4]
  );
  assert.equal(
    diff.operations.some((op) => op.actor_id === 1),
    false
  );
  assert.equal(diffMovieCast(initialCast, initialCast).hasChanges, false);
});

test('Create Movie + Link Actors orchestration handles Failure Case 1, Case 2, Case 3 with retry, and Case 4', async () => {
  // Case 1: Movie creation fails -> zero actor linking requests sent
  const case1Calls = [];
  await assert.rejects(
    () =>
      executeCreateMovieWithCast({
        formData: new FormData(),
        title: 'Failed Film',
        selectedActors: [{ actor_id: 7, name: 'Leo', role: 'star' }],
        apiClient: {
          createMovie: async () => {
            case1Calls.push('createMovie');
            throw new Error('duplicate movie title');
          },
          resolveMovieIdByTitle: async () => {
            case1Calls.push('resolveMovieIdByTitle');
            return 1;
          },
          addActorToMovie: async () => {
            case1Calls.push('addActorToMovie');
          },
        },
      }),
    /duplicate movie title/
  );
  assert.deepEqual(case1Calls, ['createMovie']);

  // Case 4: No actors selected -> only createMovie runs
  const case4Calls = [];
  const case4Result = await executeCreateMovieWithCast({
    formData: new FormData(),
    title: 'Solo Film',
    selectedActors: [],
    apiClient: {
      createMovie: async () => {
        case4Calls.push('createMovie');
        return null;
      },
      resolveMovieIdByTitle: async () => {
        case4Calls.push('resolveMovieIdByTitle');
        return 10;
      },
      addActorToMovie: async () => {
        case4Calls.push('addActorToMovie');
      },
    },
  });
  assert.equal(case4Result.status, 'created');
  assert.deepEqual(case4Calls, ['createMovie']);

  // Case 2: 201 empty body -> resolves ID via title -> links all selected actors
  const case2Linked = [];
  const case2Result = await executeCreateMovieWithCast({
    formData: new FormData(),
    title: 'Inception',
    selectedActors: [
      { actor_id: 7, name: 'Leo', role: 'star', character_name: 'Dom Cobb' },
      { actor_id: 8, name: 'Elliot', role: 'star', character_name: 'Ariadne' },
    ],
    apiClient: {
      createMovie: async () => null,
      resolveMovieIdByTitle: async (title) => {
        assert.equal(title, 'Inception');
        return 42;
      },
      addActorToMovie: async (movieId, payload) => {
        case2Linked.push({ movieId, payload });
      },
    },
  });
  assert.equal(case2Result.status, 'created');
  assert.equal(case2Result.movieId, 42);
  assert.equal(case2Result.linkedActors.length, 2);
  assert.equal(case2Result.failedActors.length, 0);
  assert.deepEqual(case2Linked, [
    {
      movieId: 42,
      payload: { actor_id: 7, role: 'star', character_name: 'Dom Cobb' },
    },
    {
      movieId: 42,
      payload: { actor_id: 8, role: 'star', character_name: 'Ariadne' },
    },
  ]);

  // Case 3: Partial failure keeps created movieId and failed actors; retry never calls createMovie again
  let createAttempts = 0;
  const retryAttempts = [];
  const partialApi = {
    createMovie: async () => {
      createAttempts += 1;
      return { id: 91 };
    },
    addActorToMovie: async (movieId, payload) => {
      retryAttempts.push({ movieId, actor_id: payload.actor_id });
      if (payload.actor_id === 8 && retryAttempts.length === 2) {
        const err = new Error('Server timeout');
        err.userMessage = 'temporary timeout';
        throw err;
      }
    },
  };

  const case3Initial = await executeCreateMovieWithCast({
    formData: new FormData(),
    title: 'Partial Film',
    selectedActors: [
      { actor_id: 7, name: 'Actor Ok', role: 'star' },
      { actor_id: 8, name: 'Actor Retry', role: 'guest', character_name: 'Cameo' },
    ],
    apiClient: partialApi,
  });

  assert.equal(createAttempts, 1);
  assert.equal(case3Initial.status, 'partial_failure');
  assert.equal(case3Initial.movieCreated, true);
  assert.equal(case3Initial.movieId, 91);
  assert.equal(case3Initial.linkedActors.length, 1);
  assert.equal(case3Initial.failedActors.length, 1);
  assert.equal(case3Initial.failedActors[0].name, 'Actor Retry');
  assert.equal(case3Initial.failedActors[0].errorMessage, 'temporary timeout');

  const case3Retried = await retryFailedActorLinks({
    movieId: case3Initial.movieId,
    title: case3Initial.title,
    failedActors: case3Initial.failedActors,
    apiClient: partialApi,
  });

  assert.equal(createAttempts, 1); // POST /movies NEVER re-sent on retry
  assert.deepEqual(retryAttempts, [
    { movieId: 91, actor_id: 7 },
    { movieId: 91, actor_id: 8 },
    { movieId: 91, actor_id: 8 },
  ]);
  assert.equal(case3Retried.status, 'created');
  assert.equal(case3Retried.failedActors.length, 0);
  assert.equal(case3Retried.linkedActors.length, 1);
});

test('Edit movie cast execution syncs partial successes cleanly', async () => {
  const calls = [];
  const result = await executeMovieCastChanges({
    movieId: 55,
    initialCast: [
      { actor_id: 1, name: 'Old Actor', role: 'guest', character_name: 'X' },
      { actor_id: 2, name: 'Edit Actor', role: 'star', character_name: 'Lead' },
    ],
    currentCast: [
      { actor_id: 2, name: 'Edit Actor', role: 'guest', character_name: 'Lead' },
      { actor_id: 3, name: 'New Actor', role: 'star', character_name: 'Rival' },
    ],
    apiClient: {
      removeActorFromMovie: async (movieId, actorId) => {
        calls.push(['remove', movieId, actorId]);
      },
      updateMovieActor: async (movieId, actorId, payload) => {
        calls.push(['update', movieId, actorId, payload]);
        const err = new Error('network');
        err.userMessage = 'could not update credit';
        throw err;
      },
      addActorToMovie: async (movieId, payload) => {
        calls.push(['add', movieId, payload]);
      },
    },
  });

  assert.deepEqual(calls, [
    ['remove', 55, 1],
    ['update', 55, 2, { role: 'guest' }],
    ['add', 55, { actor_id: 3, role: 'star', character_name: 'Rival' }],
  ]);
  assert.equal(result.hasFailures, true);
  assert.equal(result.succeededOperations.length, 2);
  assert.equal(result.failedOperations.length, 1);
  assert.equal(result.failedOperations[0].actor_id, 2);
  // nextBaseline removed #1 and added #3, while keeping #2 at its pre-edit role
  assert.deepEqual(
    result.nextBaseline.map((item) => ({
      actor_id: item.actor_id,
      role: item.role,
    })),
    [
      { actor_id: 2, role: 'star' },
      { actor_id: 3, role: 'star' },
    ]
  );
});

test('SSR renders MovieCastManager, Create partial-failure Retry UI, and Admin-only MovieDetailsCastSection', async () => {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [
      { MovieForm },
      { MovieFormModal },
      { MovieDetailsContent },
      { AuthContext },
      { ThemeProvider },
    ] = await Promise.all([
      vite.ssrLoadModule('/src/features/movies/components/MovieForm.jsx'),
      vite.ssrLoadModule('/src/features/movies/components/MovieFormModal.jsx'),
      vite.ssrLoadModule('/src/features/movies/pages/MovieDetailsPage.jsx'),
      vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
      vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
    ]);

    const wrapProviders = (user, node) =>
      React.createElement(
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
          React.createElement(MemoryRouter, null, node)
        )
      );

    // 1. Create Modal renders actor search results, duplicate "Added" state, and selected cast controls
    const modalHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MovieFormModal, {
          isOpen: true,
          onClose: () => {},
          onSubmit: async () => {},
          initialMovie: {
            id: 10,
            title: 'Inception',
            story_line: 'Dream heist',
            producer_name: 'Emma Thomas',
            category: 'Sci-Fi',
            status: 'released',
            release_date: '2010-07-16',
            actors: [
              {
                actor_id: 7,
                name: 'Leonardo DiCaprio',
                role: 'star',
                character_name: 'Dom Cobb',
              },
              {
                actor_id: 8,
                name: 'Marion Cotillard',
                role: 'guest',
                character_name: 'Mal',
              },
            ],
          },
          castInitialSearchResults: [
            { id: 7, name: 'Leonardo DiCaprio', image_url: '' },
            { id: 19, name: 'Tom Hardy', image_url: '' },
          ],
        })
      )
    );
    assert.match(modalHtml, /Search actors by name/);
    assert.match(modalHtml, />Selected cast \(2\)</);
    assert.match(modalHtml, /Tom Hardy/);
    assert.match(modalHtml, />Added<\/button>/);
    assert.match(modalHtml, />Add<\/button>/);
    assert.match(modalHtml, /value="Dom Cobb"/);
    assert.match(modalHtml, /value="Mal"/);

    // 2. Partial failure state hides movie submit and shows failed actors + Retry failed actors button
    const partialHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MovieForm, {
          onSubmit: async () => {},
          partialFailure: {
            mode: 'create',
            movieCreated: true,
            movieId: 91,
            title: 'Partial Film',
            linkedActors: [{ actor_id: 7, name: 'Actor Ok' }],
            failedActors: [
              {
                actor_id: 8,
                name: 'Actor Retry',
                errorMessage: 'temporary timeout',
              },
            ],
          },
          onRetryPartial: () => {},
          onFinishPartial: () => {},
        })
      )
    );
    assert.match(
      partialHtml,
      /Movie saved, but some cast members could not be linked/
    );
    assert.match(partialHtml, /Actor Ok/);
    assert.match(partialHtml, /Actor Retry/);
    assert.match(partialHtml, /temporary timeout/);
    assert.match(partialHtml, />Retry failed actors</);
    assert.match(partialHtml, />View movie anyway</);
    assert.equal(/>Add movie<\/button>/.test(partialHtml), false);

    // 3. MovieDetailsContent renders cast controls ONLY for admins
    const movie = {
      id: 10,
      title: 'Inception',
      actors: [
        {
          actor_id: 7,
          name: 'Leonardo DiCaprio',
          image_url: '',
          role: 'star',
          character_name: 'Dom Cobb',
        },
      ],
    };

    const adminHtml = renderToStaticMarkup(
      wrapProviders(
        { id: 1, full_name: 'Admin', role: 'admin' },
        React.createElement(MovieDetailsContent, {
          movie,
          movieId: 10,
          isInWatchlist: false,
          onToggleWatchlist: async () => {},
          isAdmin: true,
        })
      )
    );
    assert.match(adminHtml, /href="\/actors\/7"/);
    assert.match(adminHtml, /Dom Cobb • star/);
    assert.match(adminHtml, />Add cast member</);
    assert.match(adminHtml, /Edit cast credit for Leonardo DiCaprio/);
    assert.match(adminHtml, /Remove Leonardo DiCaprio from movie/);

    const userHtml = renderToStaticMarkup(
      wrapProviders(
        { id: 2, full_name: 'User', role: 'user' },
        React.createElement(MovieDetailsContent, {
          movie,
          movieId: 10,
          isInWatchlist: false,
          onToggleWatchlist: async () => {},
          isAdmin: false,
        })
      )
    );
    assert.match(userHtml, /href="\/actors\/7"/);
    assert.match(userHtml, /Dom Cobb • star/);
    assert.equal(/Add cast member/.test(userHtml), false);
    assert.equal(/Edit cast credit/.test(userHtml), false);
    assert.equal(/Remove Leonardo DiCaprio from movie/.test(userHtml), false);
  } finally {
    await vite.close();
  }
});
