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
import { actorsApi } from '../src/features/actors/api/actorsApi.js';
import { createActorMutationController } from '../src/features/actors/hooks/useActorMutations.js';
import {
  buildActorPayload,
  buildActorUpdateFields,
  getBirthDateConstraints,
  getInitialActorFormValues,
  validateActorField,
  validateActorForm,
} from '../src/features/actors/utils/actorForm.js';
import { isAdminUser } from '../src/features/auth/utils/roleUtils.js';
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

test('actorsApi handles search, 404-as-empty-list, details, multipart create/update, and delete', async () => {
  clearAccessToken();
  setAccessToken('admin-token');
  const originalAdapter = api.defaults.adapter;
  const calls = [];

  try {
    api.defaults.adapter = async (config) => {
      calls.push({
        method: config.method,
        url: config.url,
        params: config.params,
        data: config.data,
      });

      if (config.method === 'get' && config.url === '/actors') {
        if (config.params?.name === 'nobody') {
          const err = new Error('Request failed with status 404');
          err.config = config;
          err.response = {
            status: 404,
            data: { message: 'actor not found' },
            headers: new AxiosHeaders(),
            config,
          };
          throw err;
        }
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: [
            {
              id: 7,
              name: 'Leonardo DiCaprio',
              image_url: 'https://img.example/leo.jpg',
            },
          ],
          config,
        };
      }

      if (config.method === 'get' && config.url === '/actors/7') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: {
            id: 7,
            name: 'Leonardo DiCaprio',
            date_of_birth: '1974-11-11T00:00:00Z',
            home_land: 'United States',
            image_url: 'https://img.example/leo.jpg',
            movies: [
              {
                movie_id: 5,
                title: 'Inception',
                role: 'star',
                character_name: 'Dom Cobb',
              },
              {
                movie_id: 6,
                title: 'Cameo Film',
                role: 'guest',
                character_name: '',
              },
            ],
          },
          config,
        };
      }

      if (config.method === 'post' && config.url === '/actors') {
        assert.ok(config.data instanceof FormData);
        assert.equal(config.data.get('name'), 'Cillian Murphy');
        assert.equal(config.data.get('home_land'), 'Ireland');
        assert.equal(config.data.get('date_of_birth'), '1976-05-25');
        assert.ok(config.data.get('image'));
        return {
          status: 201,
          statusText: 'Created',
          headers: new AxiosHeaders(),
          data: '',
          config,
        };
      }

      if (config.method === 'patch' && config.url === '/actors/7') {
        assert.ok(config.data instanceof FormData);
        assert.equal(config.data.get('home_land'), 'USA');
        assert.equal(config.data.get('image'), null);
        return {
          status: 204,
          statusText: 'No Content',
          headers: new AxiosHeaders(),
          data: '',
          config,
        };
      }

      if (config.method === 'delete' && config.url === '/actors/7') {
        return {
          status: 204,
          statusText: 'No Content',
          headers: new AxiosHeaders(),
          data: '',
          config,
        };
      }

      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    };

    const list = await actorsApi.getActors();
    assert.equal(list.length, 1);
    assert.equal(list[0].name, 'Leonardo DiCaprio');

    const emptySearch = await actorsApi.getActors({ name: 'nobody' });
    assert.deepEqual(emptySearch, []);

    const details = await actorsApi.getActorById(7);
    assert.equal(details.id, 7);
    assert.equal(details.home_land, 'United States');
    assert.equal(details.movies.length, 2);
    assert.equal(details.movies[0].movie_id, 5);
    assert.equal(details.movies[0].character_name, 'Dom Cobb');

    const photoFile = new File(['img-bytes'], 'actor.jpg', {
      type: 'image/jpeg',
    });
    const created = await actorsApi.createActor({
      name: 'Cillian Murphy',
      home_land: 'Ireland',
      date_of_birth: '1976-05-25',
      image: photoFile,
    });
    assert.equal(created, null);

    const updated = await actorsApi.updateActor(7, { home_land: 'USA' });
    assert.equal(updated, null);

    await actorsApi.deleteActor(7);

    assert.deepEqual(
      calls.map((c) => `${c.method.toUpperCase()} ${c.url}`),
      [
        'GET /actors',
        'GET /actors',
        'GET /actors/7',
        'POST /actors',
        'PATCH /actors/7',
        'DELETE /actors/7',
      ]
    );
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('actorForm validates required fields, birthdate limits, image upload, and preserves unchanged image on edit', () => {
  const fixedToday = '2026-11-27';
  assert.deepEqual(getBirthDateConstraints(fixedToday), {
    min: undefined,
    max: '2026-11-27',
  });

  const invalidCreate = validateActorForm(
    {
      name: '   ',
      home_land: '',
      date_of_birth: '2027-01-01',
    },
    { isEditMode: false, selectedImage: null, today: fixedToday }
  );
  assert.equal(invalidCreate.isValid, false);
  assert.equal(invalidCreate.errors.name, 'Actor name is required.');
  assert.equal(invalidCreate.errors.home_land, 'Homeland is required.');
  assert.equal(
    invalidCreate.errors.date_of_birth,
    'Date of birth cannot be in the future.'
  );
  assert.equal(invalidCreate.errors.image, 'Actor photo is required.');

  // Rejects non-image or oversized files
  const badFile = new File(['text'], 'notes.txt', { type: 'text/plain' });
  assert.match(
    validateActorField('image', badFile, { isEditMode: false }),
    /must be a valid image file/
  );

  // Valid create payload produces FormData
  const validPhoto = new File(['img-bytes'], 'photo.png', { type: 'image/png' });
  const validCreate = validateActorForm(
    {
      name: 'Amy Adams',
      home_land: 'United States',
      date_of_birth: '1974-08-20',
    },
    { isEditMode: false, selectedImage: validPhoto, today: fixedToday }
  );
  assert.equal(validCreate.isValid, true);

  const createFd = buildActorPayload(
    {
      name: 'Amy Adams',
      home_land: 'United States',
      date_of_birth: '1974-08-20',
    },
    validPhoto
  );
  assert.ok(createFd instanceof FormData);
  assert.equal(createFd.get('name'), 'Amy Adams');
  assert.equal(createFd.get('home_land'), 'United States');
  assert.equal(createFd.get('date_of_birth'), '1974-08-20');
  assert.equal(createFd.get('image').name, 'photo.png');

  // Edit prepopulation and preserving existing image when unchanged
  const existingActor = {
    id: 12,
    name: 'Amy Adams',
    home_land: 'United States',
    date_of_birth: '1974-08-20T00:00:00Z',
    image_url: 'https://img.example/amy.jpg',
  };
  const initialValues = getInitialActorFormValues(existingActor);
  assert.equal(initialValues.date_of_birth, '1974-08-20');
  assert.equal(initialValues.existing_image_url, 'https://img.example/amy.jpg');
  assert.equal(formatDate(existingActor.date_of_birth), 'Aug 20, 1974');

  const changedFields = buildActorUpdateFields(
    { ...initialValues, home_land: 'Italy / United States' },
    null,
    existingActor
  );
  assert.deepEqual(changedFields, { home_land: 'Italy / United States' });

  const editFd = buildActorPayload(
    { ...initialValues, home_land: 'Italy / United States' },
    null,
    existingActor
  );
  assert.equal(editFd.get('home_land'), 'Italy / United States');
  assert.equal(editFd.get('name'), null);
  assert.equal(editFd.get('image'), null);
});

test('createActorMutationController handles create, update, delete, errors, and duplicate protection', async () => {
  const states = [];
  let calls = 0;
  let resolvePending;

  const controller = createActorMutationController({
    apiClient: {
      createActor: () => {
        calls += 1;
        return new Promise((resolve) => {
          resolvePending = () => resolve({ id: 99 });
        });
      },
      updateActor: async () => {
        throw Object.assign(new Error('forbidden'), { userMessage: 'forbidden' });
      },
      deleteActor: async () => {},
    },
    onStateChange: (next) => states.push(next),
  });

  const p1 = controller.createActor(new FormData());
  const p2 = controller.createActor(new FormData());
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(calls, 1);

  resolvePending();
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.id, 99);
  assert.equal(r2.id, 99);

  await assert.rejects(() => controller.updateActor(99, new FormData()));
  assert.equal(states[states.length - 1].error, 'forbidden');

  await controller.deleteActor(99);
});

test('Actors routes, directory, details, filmography links, movie-to-actor navigation, and admin modals render cleanly', async () => {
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
      { ActorsDirectory },
      { ActorDetailsContent },
      { ActorFormModal },
      { DeleteActorModal },
      { MovieDetailsContent },
    ] = await Promise.all([
      vite.ssrLoadModule('/src/app/routes.jsx'),
      vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
      vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
      vite.ssrLoadModule('/src/features/actors/pages/ActorsPage.jsx'),
      vite.ssrLoadModule('/src/features/actors/pages/ActorDetailsPage.jsx'),
      vite.ssrLoadModule('/src/features/actors/components/ActorFormModal.jsx'),
      vite.ssrLoadModule('/src/features/actors/components/DeleteActorModal.jsx'),
      vite.ssrLoadModule('/src/features/movies/pages/MovieDetailsPage.jsx'),
    ]);

    const adminUser = { id: 1, full_name: 'Admin', role: 'admin' };
    const regularUser = { id: 2, full_name: 'Viewer', role: 'user' };

    // 1. /actors route renders ActorsPage and highlights Actors in Sidebar
    const actorsRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/actors'],
    });
    const adminActorsHtml = renderToStaticMarkup(
      createAuthWrap({ AuthContext, ThemeProvider, user: adminUser })(
        React.createElement(RouterProvider, { router: actorsRouter })
      )
    );
    assert.match(adminActorsHtml, />Actors<\/h1>/);
    assert.match(adminActorsHtml, />Add actor</);
    assert.match(
      adminActorsHtml,
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/actors")[^>]*>/
    );

    const userActorsHtml = renderToStaticMarkup(
      createAuthWrap({ AuthContext, ThemeProvider, user: regularUser })(
        React.createElement(RouterProvider, {
          router: createMemoryRouter(appRoutes, { initialEntries: ['/actors'] }),
        })
      )
    );
    assert.equal(/>Add actor</.test(userActorsHtml), false);

    // 2. ActorsDirectory loading, populated, empty, error states
    const populatedDirHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(ActorsDirectory, {
          search: '',
          onSearchChange: () => {},
          onClearSearch: () => {},
          actors: [
            { id: 7, name: 'Leonardo DiCaprio', image_url: '' },
          ],
          isLoading: false,
          error: '',
          onRetry: () => {},
          isAdmin: isAdminUser({
            user: adminUser,
            isAuthenticated: true,
            isInitializing: false,
          }),
        })
      )
    );
    assert.match(populatedDirHtml, /Leonardo DiCaprio/);
    assert.match(populatedDirHtml, /href="\/actors\/7"/);

    const emptySearchDirHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(ActorsDirectory, {
          search: 'Unknown',
          onSearchChange: () => {},
          onClearSearch: () => {},
          actors: [],
          isLoading: false,
          error: '',
          onRetry: () => {},
        })
      )
    );
    assert.match(emptySearchDirHtml, /No actors found/);
    assert.match(emptySearchDirHtml, />Clear search</);

    const errorDirHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(ActorsDirectory, {
          search: '',
          onSearchChange: () => {},
          onClearSearch: () => {},
          actors: [],
          isLoading: false,
          error: 'Server error',
          onRetry: () => {},
        })
      )
    );
    assert.match(errorDirHtml, /Could not load actors/);
    assert.match(errorDirHtml, />Try again</);

    // 3. ActorDetailsContent displays info, filmography links (actor-to-movie navigation), and admin actions
    const actorSample = {
      id: 7,
      name: 'Leonardo DiCaprio',
      home_land: 'United States',
      date_of_birth: '1974-11-11T00:00:00Z',
      image_url: 'https://img.example/leo.jpg',
      movies: [
        {
          movie_id: 5,
          title: 'Inception',
          role: 'star',
          character_name: 'Dom Cobb',
        },
      ],
    };

    const actorDetailsAdminHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(ActorDetailsContent, {
          actor: actorSample,
          isAdmin: true,
          onEditClick: () => {},
          onDeleteClick: () => {},
        })
      )
    );
    assert.match(actorDetailsAdminHtml, />Leonardo DiCaprio<\/h1>/);
    assert.match(actorDetailsAdminHtml, /United States/);
    assert.match(actorDetailsAdminHtml, /Nov 11, 1974/);
    assert.match(actorDetailsAdminHtml, /href="\/movies\/5"/);
    assert.match(actorDetailsAdminHtml, /Inception/);
    assert.match(actorDetailsAdminHtml, /as Dom Cobb/);
    assert.match(actorDetailsAdminHtml, />star</);
    assert.match(actorDetailsAdminHtml, />Edit actor</);
    assert.match(actorDetailsAdminHtml, />Delete actor</);
    assert.equal(/Add movie to actor/i.test(actorDetailsAdminHtml), false);

    // 4. MovieDetailsContent links cast members to /actors/:id (movie-to-actor navigation)
    const movieDetailsHtml = renderToStaticMarkup(
      createAuthWrap({ AuthContext, ThemeProvider, user: regularUser })(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(MovieDetailsContent, {
            movie: {
              id: 5,
              title: 'Inception',
              story_line: 'Dream heist',
              producer_name: 'Emma Thomas',
              imdb_rating: 8.8,
              internal_rating: 9.0,
              status: 'released',
              release_date: '2010-07-16',
              category: 'Sci-Fi',
              poster_url: '',
              actors: [
                {
                  actor_id: 7,
                  name: 'Leonardo DiCaprio',
                  image_url: '',
                  role: 'star',
                  character_name: 'Dom Cobb',
                },
              ],
            },
            movieId: 5,
            isInWatchlist: false,
            onToggleWatchlist: async () => {},
          })
        )
      )
    );
    assert.match(movieDetailsHtml, /href="\/actors\/7"/);
    assert.match(movieDetailsHtml, /Leonardo DiCaprio/);
    assert.match(movieDetailsHtml, /Dom Cobb • star/);

    // 5. ActorFormModal and DeleteActorModal SSR
    const createActorModalHtml = renderToStaticMarkup(
      React.createElement(ActorFormModal, {
        isOpen: true,
        onClose: () => {},
        onSubmit: async () => {},
      })
    );
    assert.match(createActorModalHtml, /aria-label="Add actor"/);
    assert.match(createActorModalHtml, /type="file"/);
    assert.match(createActorModalHtml, /name="image"/);
    assert.equal(/biography/i.test(createActorModalHtml), false);

    const editActorModalHtml = renderToStaticMarkup(
      React.createElement(ActorFormModal, {
        isOpen: true,
        initialActor: actorSample,
        onClose: () => {},
        onSubmit: async () => {},
      })
    );
    assert.match(editActorModalHtml, /aria-label="Edit actor"/);
    assert.match(editActorModalHtml, /value="Leonardo DiCaprio"/);
    assert.match(editActorModalHtml, /value="1974-11-11"/);
    assert.match(editActorModalHtml, /Current photo will be preserved/);

    const deleteActorModalHtml = renderToStaticMarkup(
      React.createElement(DeleteActorModal, {
        isOpen: true,
        actorName: 'Leonardo DiCaprio',
        onClose: () => {},
        onConfirm: async () => {},
      })
    );
    assert.match(deleteActorModalHtml, /aria-label="Delete actor\?"/);
    assert.match(
      deleteActorModalHtml,
      /movie cast associations for this actor will also be removed/
    );
  } finally {
    await vite.close();
  }
});
