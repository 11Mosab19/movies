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
