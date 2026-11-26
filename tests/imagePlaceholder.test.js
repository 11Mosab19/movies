import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import {
  resolveImageUrl,
  shouldShowImagePlaceholder,
} from '../src/shared/utils/imageUtils.js';

test('resolveImageUrl validates URLs and treats missing, empty, whitespace, and unsafe URLs as null', () => {
  assert.equal(
    resolveImageUrl('https://example.com/actor.jpg'),
    'https://example.com/actor.jpg'
  );
  assert.equal(
    resolveImageUrl('  https://example.com/actor.jpg  '),
    'https://example.com/actor.jpg'
  );
  assert.equal(resolveImageUrl(''), null);
  assert.equal(resolveImageUrl('   '), null);
  assert.equal(resolveImageUrl(null), null);
  assert.equal(resolveImageUrl(undefined), null);
  assert.equal(resolveImageUrl('javascript:alert(1)'), null);
});

test('shouldShowImagePlaceholder switches cleanly on error without looping and resets for a new URL', () => {
  const urlA = resolveImageUrl('https://example.com/broken.jpg');
  const urlB = resolveImageUrl('https://example.com/working.jpg');

  assert.equal(shouldShowImagePlaceholder(urlA, null), false);
  assert.equal(shouldShowImagePlaceholder(urlA, urlA), true);
  assert.equal(shouldShowImagePlaceholder(urlB, urlA), false);
  assert.equal(shouldShowImagePlaceholder(null, null), true);
});

test('MediaImage component renders img for valid URLs and SVG placeholder without external img for empty/null/undefined', async () => {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const { MediaImage } = await vite.ssrLoadModule(
      '/src/shared/components/MediaImage.jsx'
    );

    const validHtml = renderToStaticMarkup(
      React.createElement(MediaImage, {
        src: 'https://example.com/actor.jpg',
        alt: 'Actor Name',
        variant: 'actor',
        className: 'h-12 w-12 rounded-full',
      })
    );
    assert.match(validHtml, /<img[^>]+src="https:\/\/example\.com\/actor\.jpg"/);
    assert.match(validHtml, /h-12 w-12 rounded-full/);

    for (const badSrc of ['', '   ', null, undefined]) {
      const placeholderHtml = renderToStaticMarkup(
        React.createElement(MediaImage, {
          src: badSrc,
          alt: 'Actor Name',
          variant: 'actor',
          className: 'h-12 w-12 rounded-full',
        })
      );
      assert.equal(/<img\b/.test(placeholderHtml), false);
      assert.match(placeholderHtml, /<svg\b/);
      assert.match(placeholderHtml, /role="img"/);
      assert.match(placeholderHtml, /bg-surface-elevated/);
      assert.match(placeholderHtml, /h-12 w-12 rounded-full/);
    }
  } finally {
    await vite.close();
  }
});
