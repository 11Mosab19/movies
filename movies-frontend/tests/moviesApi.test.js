import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosHeaders } from 'axios';
import { moviesApi } from '../src/features/movies/api/moviesApi.js';
import api from '../src/services/axios.js';

test('moviesApi.getMovies uses default page=1 and limit=10 via Axios params and maps pagination metadata', async () => {
  const originalAdapter = api.defaults.adapter;

  try {
    let capturedParams = null;
    api.defaults.adapter = async (config) => {
      assert.equal(config.url, '/movies');
      assert.equal(config.method, 'get');
      capturedParams = config.params;

      return {
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        data: {
          movies: [
            {
              id: 1,
              title: 'Batman Begins',
              poster_url: 'https://example.com/poster.jpg',
              category: 'Action',
              imdb_rating: 8.2,
              internal_rating: 8.8,
            },
          ],
          pagination: {
            page: 1,
            limit: 10,
            total: 45,
            total_pages: 5,
          },
        },
        config,
      };
    };

    const result = await moviesApi.getMovies();

    assert.deepEqual(capturedParams, { page: 1, limit: 10 });
    assert.equal(result.movies.length, 1);
    assert.equal(result.movies[0].title, 'Batman Begins');
    assert.deepEqual(result.pagination, {
      page: 1,
      limit: 10,
      total: 45,
      total_pages: 5,
    });
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});

test('moviesApi.getMovies sends search, category, and page together via params', async () => {
  const originalAdapter = api.defaults.adapter;

  try {
    const capturedCalls = [];
    api.defaults.adapter = async (config) => {
      capturedCalls.push(config.params);
      return {
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        data: {
          movies: [],
          pagination: {
            page: config.params.page,
            limit: config.params.limit,
            total: 0,
            total_pages: 0,
          },
        },
        config,
      };
    };

    await moviesApi.getMovies({ search: '  batman  ' });
    await moviesApi.getMovies({ category: 'Action' });
    const emptyRes = await moviesApi.getMovies({
      search: 'batman',
      category: 'Action',
      page: 2,
      limit: 10,
    });

    assert.deepEqual(capturedCalls, [
      { page: 1, limit: 10, search: 'batman' },
      { page: 1, limit: 10, category: 'Action' },
      { page: 2, limit: 10, search: 'batman', category: 'Action' },
    ]);
    assert.deepEqual(emptyRes, {
      movies: [],
      pagination: {
        page: 2,
        limit: 10,
        total: 0,
        total_pages: 0,
      },
    });
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});

test('moviesApi.getMovies propagates 400 validation errors with backend userMessage', async () => {
  const originalAdapter = api.defaults.adapter;

  try {
    api.defaults.adapter = async (config) => {
      const error = new Error('Request failed with status 400');
      error.config = config;
      error.response = {
        status: 400,
        data: { message: 'invalid category input' },
        headers: new AxiosHeaders(),
        config,
      };
      throw error;
    };

    await assert.rejects(
      () => moviesApi.getMovies({ category: 'UnknownCategory', page: 0, limit: -5 }),
      (err) => {
        assert.equal(err.response.status, 400);
        assert.equal(err.userMessage, 'invalid category input');
        return true;
      }
    );
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});

test('moviesApi.getHome calls GET /home without pagination, maps all sections, and preserves reviews_count', async () => {
  const originalAdapter = api.defaults.adapter;

  try {
    api.defaults.adapter = async (config) => {
      assert.equal(config.url, '/home');
      assert.equal(config.method, 'get');
      assert.equal(config.params, undefined);

      return {
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        data: {
          popular_movies: [
            {
              id: 1,
              title: 'Inception',
              poster_url: 'https://img.example/inception.jpg',
              category: 'Sci-Fi',
              imdb_rating: 8.8,
              internal_rating: 9.2,
              reviews_count: 12,
            },
          ],
          top_rated_movies: [
            {
              id: 2,
              title: 'The Godfather',
              poster_url: 'https://img.example/godfather.jpg',
              category: 'Crime',
              imdb_rating: 9.2,
              internal_rating: 9.5,
            },
          ],
          upcoming_movies: [
            {
              id: 3,
              title: 'Future Film',
              poster_url: 'https://img.example/future.jpg',
              category: 'Drama',
              imdb_rating: null,
              internal_rating: 0,
            },
          ],
          categories: ['Action', 'Drama', 'Sci-Fi'],
        },
        config,
      };
    };

    const home = await moviesApi.getHome();

    assert.equal(home.popular_movies.length, 1);
    assert.equal(home.popular_movies[0].reviews_count, 12);
    assert.equal(home.top_rated_movies.length, 1);
    assert.equal('reviews_count' in home.top_rated_movies[0], false);
    assert.equal(home.upcoming_movies.length, 1);
    assert.equal(home.upcoming_movies[0].imdb_rating, null);
    assert.equal(home.upcoming_movies[0].internal_rating, 0);
    assert.deepEqual(home.categories, ['Action', 'Drama', 'Sci-Fi']);
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});

test('moviesApi.getHome handles empty arrays cleanly', async () => {
  const originalAdapter = api.defaults.adapter;

  try {
    api.defaults.adapter = async (config) => ({
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      data: {
        popular_movies: [],
        top_rated_movies: [],
        upcoming_movies: [],
        categories: [],
      },
      config,
    });

    const home = await moviesApi.getHome();
    assert.deepEqual(home, {
      popular_movies: [],
      top_rated_movies: [],
      upcoming_movies: [],
      categories: [],
    });
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});

test('moviesApi.getHome handles null payload/fields safely and preserves backend section ordering', async () => {
  const originalAdapter = api.defaults.adapter;

  try {
    api.defaults.adapter = async (config) => ({
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      data: {
        popular_movies: null,
        top_rated_movies: null,
        upcoming_movies: null,
        categories: null,
      },
      config,
    });

    const nullHome = await moviesApi.getHome();
    assert.deepEqual(nullHome, {
      popular_movies: [],
      top_rated_movies: [],
      upcoming_movies: [],
      categories: [],
    });

    api.defaults.adapter = async (config) => ({
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      data: {
        popular_movies: [
          { id: 20, title: 'Zebra Film', internal_rating: 8.1, reviews_count: 50 },
          { id: 10, title: 'Alpha Film', internal_rating: 9.0, reviews_count: 15 },
        ],
        top_rated_movies: [
          { id: 30, title: 'Second Alphabetically', imdb_rating: 9.3 },
          { id: 5, title: 'First Alphabetically', imdb_rating: 8.7 },
        ],
        upcoming_movies: [
          { id: 40, title: 'Earlier Release', imdb_rating: null, internal_rating: 0 },
          { id: 12, title: 'Later Release', imdb_rating: null, internal_rating: 0 },
        ],
        categories: ['Sci-Fi', 'Action', 'Drama'],
      },
      config,
    });

    const orderedHome = await moviesApi.getHome();
    assert.deepEqual(
      orderedHome.popular_movies.map((m) => m.id),
      [20, 10]
    );
    assert.deepEqual(
      orderedHome.top_rated_movies.map((m) => m.id),
      [30, 5]
    );
    assert.deepEqual(
      orderedHome.upcoming_movies.map((m) => m.id),
      [40, 12]
    );
    assert.deepEqual(orderedHome.categories, ['Sci-Fi', 'Action', 'Drama']);
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});

test('moviesApi detail and legacy list endpoints encode params, preserve actor image_url, and handle Go null slices', async () => {
  const originalAdapter = api.defaults.adapter;
  const requestedUrls = [];

  try {
    api.defaults.adapter = async (config) => {
      requestedUrls.push(config.url);

      if (config.url === '/movies/42') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: {
            id: 42,
            title: 'Untitled Upcoming',
            story_line: 'Plot summary',
            producer_name: 'Studio One',
            imdb_rating: null,
            internal_rating: 0,
            status: 'upcoming',
            release_date: null,
            category: 'Sci-Fi',
            poster_url: 'https://img.example/poster.jpg',
            actors: [
              {
                actor_id: 7,
                name: 'Actor A',
                image_url: 'https://img.example/actor-a.jpg',
                role: 'star',
                character_name: 'Lead',
              },
              {
                actor_id: 8,
                name: 'Actor B',
                image_url: '',
                role: 'guest',
                character_name: 'Cameo',
              },
            ],
          },
          config,
        };
      }

      if (config.url === '/movies/search/Spider-Man%3A%20Home') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: null,
          config,
        };
      }

      return {
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        data: [
          {
            id: 9,
            title: 'Sample',
            poster_url: 'https://img.example/9.jpg',
            category: 'Action',
            imdb_rating: null,
            internal_rating: 7.5,
          },
        ],
        config,
      };
    };

    const details = await moviesApi.getMovieById(42);
    assert.equal(details.imdb_rating, null);
    assert.equal(details.release_date, null);
    assert.equal(details.actors[0].image_url, 'https://img.example/actor-a.jpg');
    assert.equal(details.actors[1].image_url, '');

    const emptySearch = await moviesApi.searchMoviesByTitle('Spider-Man: Home');
    assert.deepEqual(emptySearch, []);

    await moviesApi.getMoviesByCategory('Sci-Fi');
    await moviesApi.getMoviesByProducer('Christopher Nolan');
    await moviesApi.getTopRatedMovies();
    await moviesApi.getUpcomingMovies();

    assert.deepEqual(requestedUrls, [
      '/movies/42',
      '/movies/search/Spider-Man%3A%20Home',
      '/movies/category/Sci-Fi',
      '/movies/producer/Christopher%20Nolan',
      '/movies/top-rated',
      '/movies/upcoming',
    ]);
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});

test('moviesApi.createMovie, updateMovie, and deleteMovie send multipart FormData matching Go backend contracts', async () => {
  const originalAdapter = api.defaults.adapter;
  const calls = [];

  try {
    api.defaults.adapter = async (config) => {
      calls.push({
        method: config.method,
        url: config.url,
        data: config.data,
        contentType:
          typeof config.headers?.get === 'function'
            ? config.headers.get('Content-Type')
            : config.headers?.['Content-Type'],
      });

      if (config.method === 'post' && config.url === '/movies') {
        assert.ok(config.data instanceof FormData);
        assert.equal(config.data.get('title'), 'New Movie');
        assert.equal(config.data.get('story_line'), 'Plot');
        assert.equal(config.data.get('producer_name'), 'Studio One');
        assert.equal(config.data.get('category'), 'Sci-Fi');
        assert.equal(config.data.get('status'), 'upcoming');
        assert.equal(config.data.get('release_date'), '2027-01-15');
        assert.equal(config.data.get('imdb_rating'), null);
        assert.equal(config.data.get('poster_url'), null);
        assert.equal(config.data.get('image').name, 'poster.jpg');
        return {
          status: 201,
          statusText: 'Created',
          headers: new AxiosHeaders(),
          data: '',
          config,
        };
      }

      if (config.method === 'patch' && config.url === '/movies/101') {
        assert.ok(config.data instanceof FormData);
        assert.equal(config.data.get('title'), 'Updated Title');
        assert.equal(config.data.get('image'), null);
        return {
          status: 204,
          statusText: 'No Content',
          headers: new AxiosHeaders(),
          data: '',
          config,
        };
      }

      if (config.method === 'delete' && config.url === '/movies/101') {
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

    const posterFile = new File(['img-bytes'], 'poster.jpg', {
      type: 'image/jpeg',
    });

    const created = await moviesApi.createMovie({
      title: 'New Movie',
      story_line: 'Plot',
      producer_name: 'Studio One',
      category: 'Sci-Fi',
      status: 'upcoming',
      release_date: '2027-01-15',
      imdb_rating: null,
      image: posterFile,
    });
    assert.equal(created, null);

    const updated = await moviesApi.updateMovie(101, {
      title: 'Updated Title',
    });
    assert.equal(updated, null);

    await moviesApi.deleteMovie(101);

    assert.deepEqual(
      calls.map((c) => ({
        method: c.method,
        url: c.url,
        isFormData: c.data instanceof FormData,
        contentType: c.contentType,
      })),
      [
        {
          method: 'post',
          url: '/movies',
          isFormData: true,
          contentType: false,
        },
        {
          method: 'patch',
          url: '/movies/101',
          isFormData: true,
          contentType: false,
        },
        {
          method: 'delete',
          url: '/movies/101',
          isFormData: false,
          contentType: 'application/json',
        },
      ]
    );
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});

test('moviesApi manages movie-actor relationships and resolves created movie ID cleanly', async () => {
  const originalAdapter = api.defaults.adapter;

  try {
    const requests = [];
    api.defaults.adapter = async (config) => {
      requests.push({
        method: config.method,
        url: config.url,
        params: config.params,
        data:
          typeof config.data === 'string'
            ? JSON.parse(config.data)
            : config.data,
      });

      if (config.method === 'post' && config.url === '/movies/10/actors') {
        const body = JSON.parse(config.data);
        if (body.actor_id === 99) {
          const err = new Error('Conflict');
          err.config = config;
          err.response = {
            status: 409,
            data: { message: 'actor is already in movie' },
            headers: new AxiosHeaders(),
            config,
          };
          throw err;
        }
        return {
          status: 201,
          statusText: 'Created',
          headers: new AxiosHeaders(),
          data: '',
          config,
        };
      }

      if (config.method === 'patch' && config.url === '/movies/10/actors/7') {
        return {
          status: 204,
          statusText: 'No Content',
          headers: new AxiosHeaders(),
          data: '',
          config,
        };
      }

      if (config.method === 'delete' && config.url === '/movies/10/actors/7') {
        return {
          status: 204,
          statusText: 'No Content',
          headers: new AxiosHeaders(),
          data: '',
          config,
        };
      }

      if (config.method === 'post' && config.url === '/movies') {
        return {
          status: 201,
          statusText: 'Created',
          headers: new AxiosHeaders({ location: '/movies/88' }),
          data: '',
          config,
        };
      }

      if (config.method === 'get' && config.url === '/movies') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: {
            movies: [
              { id: 12, title: 'Inception II' },
              { id: 88, title: 'Inception' },
            ],
            pagination: { page: 1, limit: 50, total: 2, total_pages: 1 },
          },
          config,
        };
      }

      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    };

    // Add actor with character name and without optional character name
    await moviesApi.addActorToMovie(10, {
      actor_id: 7,
      role: 'star',
      character_name: 'Dom Cobb',
    });
    await moviesApi.addActorToMovie(10, {
      actor_id: 8,
      role: 'guest',
      character_name: '   ',
    });

    // Conflict surfaces backend message
    await assert.rejects(
      () =>
        moviesApi.addActorToMovie(10, {
          actor_id: 99,
          role: 'star',
        }),
      (err) => err.userMessage === 'actor is already in movie'
    );

    // Update role + character_name, and allow explicit empty character_name to clear to NULL
    await moviesApi.updateMovieActor(10, 7, {
      role: 'guest',
      character_name: 'Mal',
    });
    await moviesApi.updateMovieActor(10, 7, { character_name: '' });
    await assert.rejects(
      () => moviesApi.updateMovieActor(10, 7, {}),
      /Provide at least one field/
    );

    // Remove actor from movie
    await moviesApi.removeActorFromMovie(10, 7);

    // Location header fallback & resolveMovieIdByTitle
    const posterFile = new File(['bytes'], 'poster.jpg', {
      type: 'image/jpeg',
    });
    const createdWithLoc = await moviesApi.createMovie({
      title: 'Inception',
      story_line: 'Dreams',
      producer_name: 'Emma Thomas',
      category: 'Sci-Fi',
      status: 'released',
      release_date: '2010-07-16',
      image: posterFile,
    });
    assert.equal(createdWithLoc?.id, 88);

    const resolvedId = await moviesApi.resolveMovieIdByTitle('Inception');
    assert.equal(resolvedId, 88);

    assert.deepEqual(requests[0].data, {
      actor_id: 7,
      role: 'star',
      character_name: 'Dom Cobb',
    });
    assert.deepEqual(requests[1].data, {
      actor_id: 8,
      role: 'guest',
    });
    assert.deepEqual(requests[3].data, {
      role: 'guest',
      character_name: 'Mal',
    });
    assert.deepEqual(requests[4].data, {
      character_name: '',
    });
    assert.equal(requests[5].method, 'delete');
    assert.equal(requests[5].url, '/movies/10/actors/7');
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});
