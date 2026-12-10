import { useState } from 'react';
import CrudPanel from './CrudPanel.jsx';
import './styles.css';

const fields = [
  { name: 'cedula', label: 'Cédula', maxLength: 20 },
  { name: 'nombres', label: 'Nombres', maxLength: 100 },
  { name: 'apellidos', label: 'Apellidos', maxLength: 100 },
];
const empty = { cedula: '', nombres: '', apellidos: '' };

const entities = {
  clientes: { endpoint: '/api/clientes', singular: 'cliente', plural: 'clientes', title: 'Clientes', fields, empty },
  vendedores: { endpoint: '/api/vendedores', singular: 'vendedor', plural: 'vendedores', title: 'Vendedores', fields, empty },
};

export default function App() {
  const [entity, setEntity] = useState('clientes');
  const config = entities[entity];

  return (
    <main className="app-shell">
      <header className="page-header">
        <p className="eyebrow">Trabajo práctico MVC</p>
        <h1>Gestión de clientes y vendedores</h1>
        <p>Administre el registro de clientes y vendedores desde una interfaz simple.</p>
        <nav className="tabs" aria-label="Entidades del sistema">
          {Object.entries(entities).map(([key, value]) => (
            <button
              key={key}
              type="button"
              className={key === entity ? 'tab active' : 'tab'}
              aria-pressed={key === entity}
              onClick={() => setEntity(key)}
            >
              {value.title}
            </button>
          ))}
        </nav>
      </header>
      <CrudPanel key={entity} {...config} />
    </main>
  );
}
