import { useState } from 'react';
import CrudPanel from './CrudPanel.jsx';
import logo from './assets/logo-uniandes.png';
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
    <>
      <a className="skip-link" href="#contenido">Ir al contenido</a>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <img src={logo} width="1291" height="464" className="h-auto w-48 sm:w-56" alt="UNIANDES — Universidad Regional Autónoma de los Andes" />
          <div className="border-l border-line pl-4 text-sm text-muted">
            <p className="font-semibold text-ink">Arquitectura de software</p>
            <p>Trabajo práctico MVC</p>
          </div>
        </div>
      </header>
      <main id="contenido" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-7 max-w-2xl">
          <p className="eyebrow">Gestión de registros</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Clientes y vendedores</h1>
          <p className="mt-3 leading-relaxed text-muted">Registre, consulte y mantenga actualizada la información de su directorio.</p>
        </div>
        <nav className="mb-6 flex gap-2 border-b border-line pb-4" aria-label="Entidades del sistema">
          {Object.entries(entities).map(([key, value]) => (
            <button
              key={key}
              type="button"
              className={key === entity ? 'button-primary' : 'button-secondary'}
              aria-pressed={key === entity}
              onClick={() => setEntity(key)}
            >
              {value.title}
            </button>
          ))}
        </nav>
        <CrudPanel key={entity} {...config} />
        <footer className="mt-8 border-t border-line pt-5 text-sm text-muted">
          Proyecto académico · Universidad Regional Autónoma de los Andes
        </footer>
      </main>
    </>
  );
}
