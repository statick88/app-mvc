import { useEffect, useState } from 'react';

function messageFrom(response, fallback) {
  return response.json()
    .then(body => typeof body.detail === 'string' ? body.detail : fallback)
    .catch(() => fallback);
}

export default function CrudPanel({ endpoint, singular, plural, title, fields, empty }) {
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [pendingDeletion, setPendingDeletion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function loadRows(nextQuery = activeQuery) {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${endpoint}?q=${encodeURIComponent(nextQuery)}`);
      if (!response.ok) throw new Error(await messageFrom(response, `No se pudieron cargar los ${plural}.`));
      setRows(await response.json());
      setActiveQuery(nextQuery);
    } catch (loadError) {
      setError(loadError.message || `No se pudieron cargar los ${plural}.`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadRows(''); }, []);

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
      const response = await fetch(isEditing ? `${endpoint}/${editingId}` : endpoint, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(await messageFrom(response, `No se pudo guardar el ${singular}.`));
      setForm(empty);
      setEditingId(null);
      await loadRows(activeQuery);
    } catch (saveError) {
      setError(saveError.message || `No se pudo guardar el ${singular}.`);
    } finally {
      setSaving(false);
    }
  }

  function startEditing(row) {
    setEditingId(row.id);
    setForm(Object.fromEntries(fields.map(field => [field.name, row[field.name]])));
    setError('');
  }

  function cancelEditing() {
    setEditingId(null);
    setForm(empty);
    setError('');
  }

  async function confirmDeletion() {
    const row = pendingDeletion;
    if (!row) return;
    setSaving(true);
    setError('');
    try {
      const response = await fetch(`${endpoint}/${row.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(await messageFrom(response, `No se pudo eliminar el ${singular}.`));
      setPendingDeletion(null);
      await loadRows(activeQuery);
    } catch (deleteError) {
      setError(deleteError.message || `No se pudo eliminar el ${singular}.`);
    } finally {
      setSaving(false);
    }
  }

  function submitSearch(event) {
    event.preventDefault();
    loadRows(query);
  }

  const hasSearch = activeQuery.length > 0;

  return (
    <>
      <section className="panel form-panel" aria-labelledby={`${singular}-form-title`}>
        <h2 id={`${singular}-form-title`}>{editingId === null ? `Nuevo ${singular}` : `Editar ${singular}`}</h2>
        <form onSubmit={submitForm}>
          <div className="form-grid">
            {fields.map(field => (
              <label key={field.name}>{field.label}
                <input name={field.name} value={form[field.name]} onChange={changeField} required maxLength={field.maxLength} />
              </label>
            ))}
          </div>
          <div className="actions">
            <button type="submit" disabled={saving}>{saving ? 'Guardando…' : editingId === null ? `Guardar ${singular}` : 'Guardar cambios'}</button>
            {editingId !== null && <button type="button" className="secondary" onClick={cancelEditing}>Cancelar edición</button>}
          </div>
        </form>
      </section>

      <section className="panel" aria-labelledby={`${singular}-title`}>
        <div className="section-heading">
          <div><h2 id={`${singular}-title`}>{title}</h2><p>{rows.length} {rows.length === 1 ? singular : plural}</p></div>
          <form className="search-form" onSubmit={submitSearch}>
            <label className="sr-only" htmlFor={`${singular}-search`}>Buscar {plural}</label>
            <input id={`${singular}-search`} value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar por nombre" />
            <button type="submit">Buscar</button>
          </form>
        </div>

        {error && <div className="alert" role="alert">{error} <button type="button" onClick={() => loadRows(activeQuery)}>Reintentar</button></div>}
        {loading ? <p className="state" aria-live="polite">Cargando {plural}…</p> : rows.length === 0 ? (
          <p className="state">{hasSearch ? <>No hay resultados para “{activeQuery}”. <button type="button" className="link-button" onClick={() => { setQuery(''); loadRows(''); }}>Limpiar búsqueda</button></> : `Todavía no hay ${plural} registrados.`}</p>
        ) : (
          <div className="table-wrap">
            <table><thead><tr>{fields.map(field => <th key={field.name}>{field.label}</th>)}<th>Acciones</th></tr></thead>
              <tbody>{rows.map(row => <tr key={row.id}>{fields.map(field => <td key={field.name}>{row[field.name]}</td>)}<td className="row-actions"><button type="button" className="secondary" onClick={() => startEditing(row)} aria-label={`Editar ${row.nombres} ${row.apellidos}`}>Editar</button><button type="button" className="danger" onClick={() => setPendingDeletion(row)} aria-label={`Eliminar ${row.nombres} ${row.apellidos}`}>Eliminar</button></td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>

      {pendingDeletion && <div className="dialog-backdrop" role="presentation"><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title"><h2 id="delete-title">¿Eliminar {singular}?</h2><p>Se eliminará a {pendingDeletion.nombres} {pendingDeletion.apellidos}. Esta acción no se puede deshacer.</p><div className="actions"><button type="button" className="danger" onClick={confirmDeletion} disabled={saving}>Confirmar eliminación</button><button type="button" className="secondary" onClick={() => setPendingDeletion(null)} disabled={saving}>Cancelar eliminación</button></div></section></div>}
    </>
  );
}
