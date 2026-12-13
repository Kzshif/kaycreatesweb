// The Unaired Games' learning loop (unaired/tools/review.mjs): reading Studio's export and the comments.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, columnsOf, num, parseCsv, videoId } from '../unaired/tools/review.mjs';

test('reads Studio CSV: byte-order mark, quoted commas, CRLF', () => {
  const { keys, rows } = parseCsv('﻿Content,Video title,Views\r\nabc123def,"Flooded Arena, and She Can\'t Swim",1\r\n');
  assert.deepEqual(keys, ['Content', 'Video title', 'Views']);
  assert.equal(rows[0]['Video title'], "Flooded Arena, and She Can't Swim");
});

test('reads Studio numbers', () => {
  assert.equal(num('1,234'), 1234);
  assert.equal(num('61.3%'), 61.3);
  assert.equal(num('0:00:43'), 43);
  assert.equal(num('1:02'), 62);
  assert.equal(num('—'), null);
  assert.equal(num(''), null);
});

test('finds each metric, and the percentage viewed is not taken for stayed-to-watch', () => {
  const c = columnsOf(['Content', 'Video title', 'Views', 'Average percentage viewed (%)', 'Swiped away (%)', 'Comments added']);
  assert.equal(c.avgPct, 'Average percentage viewed (%)');
  assert.equal(c.swiped, 'Swiped away (%)');
  assert.equal(c.stayed, undefined);
  assert.equal(c.comments, 'Comments added');
});

test('video ids from links', () => {
  assert.equal(videoId('https://youtube.com/shorts/AbC_12-xyz'), 'AbC_12-xyz');
  assert.equal(videoId('https://youtu.be/AbC_12-xyz'), 'AbC_12-xyz');
  assert.equal(videoId('https://www.youtube.com/watch?v=AbC_12-xyz&t=3'), 'AbC_12-xyz');
});

test('matches rows to files by id, title and a cut title; skips Total; turns swiped into stayed', () => {
  const statsText = [
    'Content,Video title,Views,Average percentage viewed (%),Swiped away (%),Comments added',
    'Total,,9000,60,30,90',
    'id0000001,"17th Hunger Games: Erased. One Clip Survived (Fan-Made)",3000,70,20,40',
    'id0000005,8 Dead on Day One | Hunger Games (Fan-Ma...,2000,55,40,20',
    'id0000004,A title we never used,4000,58,30,30',
    'id0000009,Someone else entirely,100,10,90,0',
  ].join('\n');
  const a = analyse({ statsText, ids: { id0000004: '004' } });
  assert.deepEqual(a.files.map((f) => f.file), ['003', '004', '005']);
  assert.equal(a.files.find((f) => f.file === '003').stayed, 80);
  assert.deepEqual(a.unmatched.map((u) => u.id), ['id0000009']);
  assert.ok(a.files.every((f) => f.score != null));
  assert.ok(a.hooks.length >= 2);
});

test('comments: theories found, the Archivist counted once, files tied by #NNN', () => {
  const statsText = 'file,views,avg_pct,stayed_pct,comments\n#001,100,60,70,5\n#003,200,70,80,9';
  const commentsText = ['#003 I think the figure in the back row is the same one', '#001 love the key', 'who was in the hovercraft window?'].join('\n');
  const a = analyse({ statsText, commentsText, ids: {} });
  assert.equal(a.comments.count, 3);
  assert.equal(a.comments.tied, 2);
  assert.equal(a.comments.theories, 2);
  const names = Object.values(a.comments.mentions).map((m) => m.name);
  assert.equal(names.filter((n) => n === 'The Archivist').length, 1);
  assert.ok(names.includes('the hovercraft window'));
});
