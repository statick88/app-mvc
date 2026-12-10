import { beforeEach, afterEach, expect, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App.jsx';

const ana = { id: 1, cedula: 'DEMO-001', nombres: 'Ana', apellidos: 'Ejemplo' };
const reply = (body, status = 200) => Promise.resolve({
  ok: status < 400, status, json: async () => body,
});
let rows;

beforeEach(() => {
  rows = [ana];
  vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
    if (options.method === 'POST') {
      const added = { id: 2, ...JSON.parse(options.body) };
      rows = [...rows, added];
      return reply(added, 201);
    }
    if (options.method === 'PUT') {
      const updated = { id: 1, ...JSON.parse(options.body) };
      rows = rows.map(row => row.id === 1 ? updated : row);
      return reply(updated);
    }
    if (options.method === 'DELETE') {
      rows = [];
      return reply(null, 204);
    }
    const query = new URL(url, 'http://localhost').searchParams.get('q') || '';
    return reply(rows.filter(row => row.nombres.toLowerCase().includes(query.toLowerCase())));
  }));
});
afterEach(() => vi.unstubAllGlobals());

async function fillForm(user, values) {
  for (const [label, value] of Object.entries(values)) {
    const input = screen.getByLabelText(label);
    await user.clear(input);
    await user.type(input, value);
  }
}

test('lists clients and searches without clearing the search criteria', async () => {
  const user = userEvent.setup();
  render(<App />);
  expect(await screen.findByText('Ana')).toBeVisible();
  await user.type(screen.getByLabelText('Buscar clientes'), 'Nobody');
  await user.click(screen.getByRole('button', { name: 'Buscar', exact: true }));
  expect(await screen.findByText(/No hay resultados/)).toBeVisible();
  expect(screen.getByLabelText('Buscar clientes')).toHaveValue('Nobody');
});

test('creates, edits, cancels deletion and confirms deletion', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText('Ana');
  await fillForm(user, { 'Cédula': 'DEMO-002', 'Nombres': 'Luis', 'Apellidos': 'Prueba' });
  await user.click(screen.getByRole('button', { name: 'Guardar cliente' }));
  expect(await screen.findByText('Luis')).toBeVisible();
  expect(fetch).toHaveBeenCalledWith('/api/clientes', expect.objectContaining({
    method: 'POST', body: JSON.stringify({ cedula: 'DEMO-002', nombres: 'Luis', apellidos: 'Prueba' }),
  }));
  await user.click(screen.getByRole('button', { name: 'Editar Ana Ejemplo' }));
  await fillForm(user, { 'Nombres': 'Beatriz' });
  await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  expect(await screen.findByText('Beatriz')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Eliminar Beatriz Ejemplo' }));
  await user.click(screen.getByRole('button', { name: 'Cancelar eliminación' }));
  expect(screen.getByText('Beatriz')).toBeVisible();
  expect(fetch.mock.calls.some(([, opts]) => opts?.method === 'DELETE')).toBe(false);
  await user.click(screen.getByRole('button', { name: 'Eliminar Beatriz Ejemplo' }));
  await user.click(screen.getByRole('button', { name: 'Confirmar eliminación' }));
  expect(await screen.findByText('Todavía no hay clientes registrados.')).toBeVisible();
  expect(fetch).toHaveBeenCalledWith('/api/clientes/1', expect.objectContaining({ method: 'DELETE' }));
});

test('retains input when save fails and displays server error', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText('Ana');
  await fillForm(user, { 'Cédula': 'DEMO-001', 'Nombres': 'Luis', 'Apellidos': 'Prueba' });
  fetch.mockImplementationOnce(() => reply({ detail: 'La cédula ya está registrada' }, 409));
  await user.click(screen.getByRole('button', { name: 'Guardar cliente' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('La cédula ya está registrada');
  expect(screen.getByLabelText('Nombres')).toHaveValue('Luis');
  expect(screen.getByText('Ana')).toBeVisible();
});

test('shows loading, fetch failure, retry and empty collection', async () => {
  let resolve;
  fetch.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  render(<App />);
  expect(screen.getByText('Cargando clientes…')).toBeVisible();
  resolve({ ok: false, status: 500, json: async () => ({ detail: 'No se pudo cargar' }) });
  expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar');
  rows = [];
  await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('Todavía no hay clientes registrados.')).toBeVisible();
});

test('cancel editing restores the empty creation form', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText('Ana');
  await user.click(screen.getByRole('button', { name: 'Editar Ana Ejemplo' }));
  expect(screen.getByLabelText('Nombres')).toHaveValue('Ana');
  await user.click(screen.getByRole('button', { name: 'Cancelar edición' }));
  await waitFor(() => expect(screen.getByLabelText('Nombres')).toHaveValue(''));
  expect(screen.getByRole('button', { name: 'Guardar cliente' })).toBeVisible();
});
