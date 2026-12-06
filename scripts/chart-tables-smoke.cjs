const assert = require('node:assert/strict');

module.exports = async function verifyChartTables(page) {
  const choose = async (menu, action) => {
    await page.locator('[data-menu="' + menu + '"]').click();
    await page.locator('[data-menu-action="' + action + '"]').click();
  };
  await choose('File', 'new');
  await choose('Chart', 'chart-tables');
  const panel = page.getByRole('dialog');
  for (const key of ['ashtaka', 'shad', 'bhava', 'vim']) {
    await panel.locator('[data-open-table="' + key + '"]').click();
    if (key === 'ashtaka') {
      assert.equal(await panel.locator('.strength-total strong').innerText(), '337');
      await panel.locator('#bindu-planet').selectOption('Sun');
      assert.equal(await panel.locator('.strength-total strong').innerText(), '48');
    } else {
      assert.equal(await panel.locator('.strength-row').count(), key === 'bhava' ? 12 : 7);
      if (key === 'vim') {
        await panel.locator('#strength-scheme').selectOption('Shodashavarga');
        await panel.locator('summary').first().click();
        assert.equal(await panel.locator('.strength-row[open] tbody tr').count(), 16);
      }
    }
    await panel.getByRole('button', { name: 'Back to chart tables' }).click();
  }
  for (const key of ['arudha', 'yogas', 'kp', 'annual']) {
    await panel.locator('[data-open-table="' + key + '"]').click();
    if (key === 'kp') assert.equal(await panel.locator('.strength-row').count(), 9);
    if (key === 'annual') {
      await panel.locator('#annual-age').fill('3');
      await panel.locator('#annual-calculate').click();
      assert.match(await panel.locator('.strength-body').innerText(), /Age 3 · Muntha in/);
    }
    await panel.getByRole('button', { name: 'Back to chart tables' }).click();
  }
  await panel.getByRole('button', { name: 'Return to chart' }).click();
  const chart = page.locator('.primary-reading');
  const reading = chart.getByRole('combobox', { name: 'D1 chart view' });
  await chart.hover({ position: { x: 40, y: 10 } });
  const topIsClear = await reading.evaluate(select => {
    const card = select.closest('.primary-reading').getBoundingClientRect();
    return !select.matches(':open') && document.elementFromPoint(card.left + 40, card.top + 10) !== select;
  });
  assert.ok(topIsClear);
  await reading.scrollIntoViewIfNeeded();
  const centerIsClickable = await reading.evaluate(select => {
    const label = select.closest('.reading-figure').querySelector('.chart-center-division').getBoundingClientRect();
    return document.elementFromPoint(label.left + label.width / 2, label.top + label.height / 2) === select;
  });
  assert.ok(centerIsClickable);
  await reading.selectOption('Moon');
  assert.equal(await page.locator('.chart-center-name').first().textContent(), 'FROM MOON');
  await reading.selectOption('Chalit');
  assert.equal(await page.locator('.reading-details tbody tr').count(), 12);
  await reading.selectOption('Lagna');
  await page.locator('[data-aspect-planet="Mars"]').first().click();
  assert.equal(await panel.locator('.drishti-hit').count(), 3);
  await panel.getByRole('button', { name: 'Done' }).click();
  await choose('Chart', 'step-clock');
  const start = await panel.locator('#clock-reading').innerText();
  await panel.locator('[data-step="1"]').click();
  assert.notEqual(await panel.locator('#clock-reading').innerText(), start);
  await panel.locator('[data-step="0"]').click();
  assert.equal(await panel.locator('#clock-reading').innerText(), start);
  await panel.getByRole('button', { name: 'Cancel' }).click();
  await choose('File', 'chart-image');
  assert.equal(await panel.locator('#image-details').isChecked(), false);
  await panel.getByRole('button', { name: 'Cancel' }).click();
  console.log(JSON.stringify({ nativeChartTables: true, nativeReadingTools: true, nativeCenterReadingControl: true, tables: 8, bindus: 337, timeReset: true, privateImageDefault: true }));
};
