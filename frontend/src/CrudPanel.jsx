import { useEffect, useRef, useState } from 'react';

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
  const dialogRef = useRef(null);
  const savingRef = useRef(saving);
  savingRef.current = saving;

  useEffect(() => {
    if (!pendingDeletion) return;
    const trigger = document.activeElement;
    const dialog = dialogRef.current;
    const buttons = dialog.querySelectorAll('button');
    buttons[buttons.length - 1].focus();
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!savingRef.current) setPendingDeletion(null);
      }
      if (event.key === 'Tab') {
        const enabled = [...dialog.querySelectorAll('button:not(:disabled)')];
        const first = enabled[0];
        const last = enabled[enabled.length - 1];
        if (!first) { event.preventDefault(); return; }
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first.focus();
        }
      }
    }
    dialog.addEventListener('keydown', onKeyDown);
    return () => {
      dialog.removeEventListener('keydown', onKeyDown);
      if (trigger?.isConnected) trigger.focus();
    };
  }, [pendingDeletion]);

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
      <div className="grid gap-6 lg:grid-cols-[21rem_minmax(0,1fr)] lg:items-start">
        <section className="panel mb-0 border-t-4 border-t-brand" aria-labelledby={`${singular}-form-title`}>
        <p className="eyebrow mb-1">Registro</p>
        <h2 id={`${singular}-form-title`}>{editingId === null ? `Nuevo ${singular}` : `Editar ${singular}`}</h2>
        <p className="mt-2 text-sm text-muted">Complete los tres campos. Todos son obligatorios.</p>
        <form onSubmit={submitForm}>
          <div className="mt-5 grid grid-cols-1 gap-4">
            {fields.map(field => (
              <label key={field.name}>{field.label}
                <input name={field.name} value={form[field.name]} onChange={changeField} required maxLength={field.maxLength} />
              </label>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="submit" className="button-primary" disabled={saving}>{saving ? 'Guardando…' : editingId === null ? `Guardar ${singular}` : 'Guardar cambios'}</button>
            {editingId !== null && <button type="button" className="button-secondary" onClick={cancelEditing}>Cancelar edición</button>}
          </div>
        </form>
      </section>

        <section className="panel mb-0 min-w-0" aria-labelledby={`${singular}-title`}>
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <p className="eyebrow mb-1">Directorio</p>
            <h2 id={`${singular}-title`}>{title}</h2>
            <p className="mt-1 text-sm text-muted">{loading ? 'Consultando registros…' : `${rows.length} ${rows.length === 1 ? singular : plural}${hasSearch ? ' en la búsqueda' : ''}`}</p>
          </div>
          <form className="flex flex-wrap items-end gap-2" onSubmit={submitSearch}>
            <div className="min-w-0 grow lg:w-64">
              <label className="mb-2" htmlFor={`${singular}-search`}>Buscar {plural}</label>
              <input id={`${singular}-search`} value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar por nombre" />
            </div>
            <button type="submit" className="button-secondary">Buscar</button>
          </form>
        </div>

        {error && <div className="mt-5 rounded-lg border-l-4 border-danger bg-canvas p-4 text-danger" role="alert">{error} <button type="button" className="text-action" onClick={() => loadRows(activeQuery)}>Reintentar</button></div>}
        {loading ? <p className="py-10 text-center text-muted" aria-live="polite">Cargando {plural}…</p> : rows.length === 0 ? (
          <p className="mt-5 rounded-lg border border-dashed border-muted px-4 py-10 text-center text-muted">{hasSearch ? <>No hay resultados para “{activeQuery}”. <button type="button" className="text-action" onClick={() => { setQuery(''); loadRows(''); }}>Limpiar búsqueda</button></> : `Todavía no hay ${plural} registrados.`}</p>
        ) : (
          <>
            <p className="mt-5 text-xs text-muted md:hidden">Deslice la tabla para consultar todos los campos y acciones.</p>
            <div className="mt-3 overflow-x-auto rounded-lg border border-line" role="region" aria-label={`Listado de ${plural}`} tabIndex={0}>
              <table className="w-full border-collapse">
                <caption className="sr-only">Directorio de {plural}: identificación, nombres y acciones</caption>
                <thead><tr>{fields.map(field => <th scope="col" key={field.name}>{field.label}</th>)}<th scope="col">Acciones</th></tr></thead>
                <tbody>{rows.map(row => (
                  <tr key={row.id} className="hover:bg-canvas">
                    {fields.map(field => <td className="min-w-32 break-words" key={field.name}>{row[field.name]}</td>)}
                    <td><div className="flex gap-2">
                      <button type="button" className="button-secondary" onClick={() => startEditing(row)} aria-label={`Editar ${row.nombres} ${row.apellidos}`}>Editar</button>
                      <button type="button" className="button-danger" onClick={() => setPendingDeletion(row)} aria-label={`Eliminar ${row.nombres} ${row.apellidos}`}>Eliminar</button>
                    </div></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </>
        )}
        </section>
      </div>

      {pendingDeletion && (
        <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-ink/60 p-4" role="presentation">
          <section ref={dialogRef} className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-description">
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-danger">Confirmación</p>
            <h2 id="delete-title">¿Eliminar {singular}?</h2>
            <p id="delete-description" className="mt-3 break-words text-muted">Se eliminará a {pendingDeletion.nombres} {pendingDeletion.apellidos}. Esta acción no se puede deshacer.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" className="button-danger" onClick={confirmDeletion} disabled={saving}>Confirmar eliminación</button>
              <button type="button" className="button-secondary" onClick={() => setPendingDeletion(null)} disabled={saving}>Cancelar eliminación</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
