// Run only on the disposable Windows release runner, after the upgrade tests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

module.exports = async function verifyJhdImport(page) {
  const parent = path.join(process.env.LOCALAPPDATA, 'VirtualStore', 'Program Files (x86)');
  fs.mkdirSync(parent, {recursive:true});
  const installation = fs.mkdtempSync(path.join(parent, 'Jagannatha Hora QA-'));
  const charts = path.join(installation, 'Charts');
  const archive = path.join(charts, 'Archive');
  const birth = '6\r\n1\r\n1995\r\n9.30\r\n-5.30\r\n-77.12\r\n28.36\r\n0\r\n0\r\n0\r\n0\r\n0\r\nDelhi\r\nIndia\r\n1\r\n';
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('jyotish-studio.saved.v1')));
  try {
    fs.mkdirSync(archive, {recursive:true});
    fs.writeFileSync(path.join(charts,'JHD_One.jhd'),birth);
    fs.writeFileSync(path.join(archive,'JHD_One.JHD'),birth);
    fs.writeFileSync(path.join(archive,'JHD_Two.jhd'),birth.replace('1995','1997'));
    await page.locator('[data-workspace=charts]').click();
    await page.locator('[data-nav=saved]').click();
    const prior = await read();
    await page.locator('[data-saved-import-jhd]').click();
    await page.locator('#jhd-commit').waitFor();
    assert.match(await page.locator('#jhd-source').innerText(),/VirtualStore/);
    assert.match(await page.locator('#jhd-counts').innerText(),/3 files · 2 ready · 1 duplicate/);
    await page.locator('#jhd-commit').click();
    await page.locator('#jhd-library-root').waitFor({state:'detached'});
    const saved = await read();
    assert.deepEqual(saved.charts.slice(2),prior.charts);
    assert.deepEqual(saved.charts.slice(0,2).map(c=>c.name),['JHD One','JHD Two']);
    assert.equal(saved.charts[0].input.timeResolution.offsetSeconds,19800);
    assert.equal(fs.readFileSync(path.join(charts,'JHD_One.jhd'),'utf8'),birth);
    await page.locator('[data-saved-import-jhd]').click();
    await page.locator('#jhd-commit').waitFor();
    assert.match(await page.locator('#jhd-counts').innerText(),/3 duplicates/);
    assert.equal(await page.locator('#jhd-commit').isDisabled(),true);
    await page.locator('#jhd-cancel').click();
    assert.deepEqual(await read(),saved);
    console.log('SMOKE Windows VirtualStore discovery, nested JHD import and repeat import passed');
  } finally {
    fs.rmSync(installation,{recursive:true,force:true});
  }
};
