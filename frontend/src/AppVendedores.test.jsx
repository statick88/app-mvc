import { beforeEach, afterEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App.jsx';

const ana = { id: 1, cedula: 'DEMO-001', nombres: 'Ana', apellidos: 'Ejemplo' };
const reply = (body, status = 200) => Promise.resolve({
  ok: status < 400, status, json: async () => body,
});
let clientes;
let vendedores;

beforeEach(() => {
  clientes = [ana];
  vendedores = [];
  vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
    const target = new URL(url, 'http://localhost').pathname.startsWith('/api/vendedores')
      ? { rows: () => vendedores, save: value => { vendedores = value; } }
      : { rows: () => clientes, save: value => { clientes = value; } };
    if (options.method === 'POST') {
      const added = { id: target.rows().length + 1, ...JSON.parse(options.body) };
      target.save([...target.rows(), added]);
      return reply(added, 201);
    }
    if (options.method === 'PUT') {
      const updated = { id: 1, ...JSON.parse(options.body) };
      target.save(target.rows().map(row => row.id === 1 ? updated : row));
      return reply(updated);
    }
    if (options.method === 'DELETE') {
      target.save([]);
      return reply(null, 204);
    }
    const query = new URL(url, 'http://localhost').searchParams.get('q') || '';
    return reply(target.rows().filter(row => row.nombres.toLowerCase().includes(query.toLowerCase())));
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

test('runs the vendedores CRUD in its own tab without touching clientes', async () => {
  const user = userEvent.setup();
  render(<App />);
  expect(await screen.findByText('Ana')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Vendedores' }));
  expect(await screen.findByText('Todavía no hay vendedores registrados.')).toBeVisible();
  expect(screen.queryByText('Ana')).not.toBeInTheDocument();
  await fillForm(user, { 'Cédula': 'VEND-001', 'Nombres': 'Rosa', 'Apellidos': 'Venta' });
  await user.click(screen.getByRole('button', { name: 'Guardar vendedor' }));
  expect(await screen.findByText('Rosa')).toBeVisible();
  expect(fetch).toHaveBeenCalledWith('/api/vendedores', expect.objectContaining({
    method: 'POST',
    body: JSON.stringify({ cedula: 'VEND-001', nombres: 'Rosa', apellidos: 'Venta' }),
  }));
  await user.click(screen.getByRole('button', { name: 'Editar Rosa Venta' }));
  await fillForm(user, { 'Nombres': 'Renata' });
  await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  expect(await screen.findByText('Renata')).toBeVisible();
  await user.type(screen.getByLabelText('Buscar vendedores'), 'Renata');
  await user.click(screen.getByRole('button', { name: 'Buscar', exact: true }));
  expect(await screen.findByText('Renata')).toBeVisible();
  await user.clear(screen.getByLabelText('Buscar vendedores'));
  await user.click(screen.getByRole('button', { name: 'Buscar', exact: true }));
  expect(await screen.findByText('Renata')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Eliminar Renata Venta' }));
  await user.click(screen.getByRole('button', { name: 'Confirmar eliminación' }));
  expect(await screen.findByText('Todavía no hay vendedores registrados.')).toBeVisible();
  expect(fetch).toHaveBeenCalledWith('/api/vendedores/1', expect.objectContaining({ method: 'DELETE' }));
  await user.click(screen.getByRole('button', { name: 'Clientes' }));
  expect(await screen.findByText('Ana')).toBeVisible();
});

test('rejects a duplicate vendedor cedula and keeps the form values', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText('Ana');
  await user.click(screen.getByRole('button', { name: 'Vendedores' }));
  await fillForm(user, { 'Cédula': 'VEND-001', 'Nombres': 'Rosa', 'Apellidos': 'Venta' });
  await user.click(screen.getByRole('button', { name: 'Guardar vendedor' }));
  await screen.findByText('Rosa');
  fetch.mockImplementationOnce(() => reply({ detail: 'La cédula ya está registrada' }, 409));
  await fillForm(user, { 'Cédula': 'VEND-001', 'Nombres': 'Rosa', 'Apellidos': 'Venta' });
  await user.click(screen.getByRole('button', { name: 'Guardar vendedor' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('La cédula ya está registrada');
  expect(screen.getByLabelText('Nombres')).toHaveValue('Rosa');
  expect(screen.getByText('Rosa')).toBeVisible();
});
