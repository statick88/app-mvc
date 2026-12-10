// Run with: playwright-cli run-code --filename=scripts/check-mobile.js
// Requires the app running on localhost:8088; uses only its own synthetic record.
async (page) => {
  const baseURL = 'http://127.0.0.1:8088';
  const cedula = 'MOB-' + Date.now();
  const created = await page.request.post(baseURL + '/api/clientes', {
    data: { cedula, nombres: 'Prueba', apellidos: 'Movil' },
  });
  if (created.status() !== 201) throw new Error('Fixture creation failed');
  const client = await created.json();
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(baseURL);
    await page.getByRole('row').filter({ hasText: cedula }).waitFor();
    const header = page.getByRole('columnheader', { name: 'Cédula', includeHidden: true });
    if (!await header.isVisible()) throw new Error('Cédula is hidden on mobile');
    const cell = page.getByRole('cell', { name: cedula, exact: true, includeHidden: true });
    if (!await cell.isVisible()) throw new Error('Client identification is hidden');
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth > window.innerWidth
    );
    if (overflow) throw new Error('Page overflows the mobile viewport');
    return { passed: true, viewport: '390x844', identificationVisible: true };
  } finally {
    const deleted = await page.request.delete(baseURL + '/api/clientes/' + client.id);
    if (deleted.status() !== 204) throw new Error('Own fixture cleanup failed');
  }
}
