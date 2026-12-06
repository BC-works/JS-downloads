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
  await panel.getByRole('button', { name: 'Return to chart' }).click();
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
  console.log(JSON.stringify({ nativeChartTables: true, tables: 4, bindus: 337, timeReset: true, privateImageDefault: true }));
};
