const assert = require('node:assert/strict');

// Exercise the installed backend, persisted preview and all 500 membership results.
module.exports = async function verifyRankedResearch(page) {
  const result = await page.evaluate(async () => {
    const call = async body => {
      const response = await fetch('/api/research/cohort', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      return data;
    };
    const request = { action: 'prepare', prompt: 'top 500 chess players of all time', includeExample: true, discoverPublic: true };
    const initial = await call(request);
    const preview = await call({ ...request, clarifications: [{ question: initial.clarification.question, answer: 'peak rating' }] });
    let cursor = null;
    const players = [];
    do {
      const batch = await call({ action: 'page', criteria: preview.criteria, cursor });
      players.push(...batch.people);
      cursor = batch.nextCursor;
    } while (cursor && players.length <= 500);
    return {
      count: players.length, ids: new Set(players.map(p => p.id)).size, first: preview.example.name,
      peak: players[0].properties.ranking_value, lastRank: players.at(-1).properties.ranking_position,
      sorted: players.every((p, i) => !i || players[i - 1].properties.ranking_value >= p.properties.ranking_value),
    };
  });
  assert.deepEqual(result, { count: 500, ids: 500, first: 'Magnus Carlsen', peak: 2882, lastRank: 500, sorted: true });
  console.log(JSON.stringify({ nativeRankedCohort: true, ...result }));
};
