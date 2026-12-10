import { useEffect, useState } from 'react';
import './styles.css';

const emptyClient = { cedula: '', nombres: '', apellidos: '' };

function messageFrom(response, fallback) {
  return response.json()
    .then(body => typeof body.detail === 'string' ? body.detail : fallback)
    .catch(() => fallback);
}

export default function App() {
  const [clients, setClients] = useState([]);
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [form, setForm] = useState(emptyClient);
  const [editingId, setEditingId] = useState(null);
  const [pendingDeletion, setPendingDeletion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function loadClients(nextQuery = activeQuery) {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/clientes?q=${encodeURIComponent(nextQuery)}`);
      if (!response.ok) throw new Error(await messageFrom(response, 'No se pudieron cargar los clientes.'));
      setClients(await response.json());
      setActiveQuery(nextQuery);
    } catch (loadError) {
      setError(loadError.message || 'No se pudieron cargar los clientes.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadClients(''); }, []);

  function changeField(event) {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submitForm(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]));
    const isEditing = editingId !== null;
    try {
      const response = await fetch(isEditing ? `/api/clientes/${editingId}` : '/api/clientes', {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(await messageFrom(response, 'No se pudo guardar el cliente.'));
      setForm(emptyClient);
      setEditingId(null);
      await loadClients(activeQuery);
    } catch (saveError) {
      setError(saveError.message || 'No se pudo guardar el cliente.');
    } finally {
      setSaving(false);
    }
  }

  function startEditing(client) {
    setEditingId(client.id);
    setForm({ cedula: client.cedula, nombres: client.nombres, apellidos: client.apellidos });
    setError('');
  }

  function cancelEditing() {
    setEditingId(null);
    setForm(emptyClient);
    setError('');
  }

  async function confirmDeletion() {
    const client = pendingDeletion;
    if (!client) return;
    setSaving(true);
    setError('');
    try {
      const response = await fetch(`/api/clientes/${client.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(await messageFrom(response, 'No se pudo eliminar el cliente.'));
      setPendingDeletion(null);
      await loadClients(activeQuery);
    } catch (deleteError) {
      setError(deleteError.message || 'No se pudo eliminar el cliente.');
    } finally {
      setSaving(false);
    }
  }

  function submitSearch(event) {
    event.preventDefault();
    loadClients(query);
  }

  const hasSearch = activeQuery.length > 0;

  return (
    <main className="app-shell">
      <header className="page-header">
        <p className="eyebrow">Trabajo práctico MVC</p>
        <h1>Gestión de clientes</h1>
        <p>Administre el registro de clientes desde una interfaz simple.</p>
      </header>

      <section className="panel form-panel" aria-labelledby="form-title">
        <h2 id="form-title">{editingId === null ? 'Nuevo cliente' : 'Editar cliente'}</h2>
        <form onSubmit={submitForm}>
          <div className="form-grid">
            <label>Cédula<input name="cedula" value={form.cedula} onChange={changeField} required maxLength="20" /></label>
            <label>Nombres<input name="nombres" value={form.nombres} onChange={changeField} required maxLength="100" /></label>
            <label>Apellidos<input name="apellidos" value={form.apellidos} onChange={changeField} required maxLength="100" /></label>
          </div>
          <div className="actions">
            <button type="submit" disabled={saving}>{saving ? 'Guardando…' : editingId === null ? 'Guardar cliente' : 'Guardar cambios'}</button>
            {editingId !== null && <button type="button" className="secondary" onClick={cancelEditing}>Cancelar edición</button>}
          </div>
        </form>
      </section>

      <section className="panel" aria-labelledby="clients-title">
        <div className="section-heading">
          <div><h2 id="clients-title">Clientes</h2><p>{clients.length} {clients.length === 1 ? 'cliente' : 'clientes'}</p></div>
          <form className="search-form" onSubmit={submitSearch}>
            <label className="sr-only" htmlFor="client-search">Buscar clientes</label>
            <input id="client-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar por nombre" />
            <button type="submit">Buscar</button>
          </form>
        </div>

        {error && <div className="alert" role="alert">{error} <button type="button" onClick={() => loadClients(activeQuery)}>Reintentar</button></div>}
        {loading ? <p className="state" aria-live="polite">Cargando clientes…</p> : clients.length === 0 ? (
          <p className="state">{hasSearch ? <>No hay resultados para “{activeQuery}”. <button type="button" className="link-button" onClick={() => { setQuery(''); loadClients(''); }}>Limpiar búsqueda</button></> : 'Todavía no hay clientes registrados.'}</p>
        ) : (
          <div className="table-wrap">
            <table><thead><tr><th>Cédula</th><th>Nombres</th><th>Apellidos</th><th>Acciones</th></tr></thead>
              <tbody>{clients.map(client => <tr key={client.id}><td>{client.cedula}</td><td>{client.nombres}</td><td>{client.apellidos}</td><td className="row-actions"><button type="button" className="secondary" onClick={() => startEditing(client)} aria-label={`Editar ${client.nombres} ${client.apellidos}`}>Editar</button><button type="button" className="danger" onClick={() => setPendingDeletion(client)} aria-label={`Eliminar ${client.nombres} ${client.apellidos}`}>Eliminar</button></td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>

      {pendingDeletion && <div className="dialog-backdrop" role="presentation"><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title"><h2 id="delete-title">¿Eliminar cliente?</h2><p>Se eliminará a {pendingDeletion.nombres} {pendingDeletion.apellidos}. Esta acción no se puede deshacer.</p><div className="actions"><button type="button" className="danger" onClick={confirmDeletion} disabled={saving}>Confirmar eliminación</button><button type="button" className="secondary" onClick={() => setPendingDeletion(null)} disabled={saving}>Cancelar eliminación</button></div></section></div>}
    </main>
  );
}
