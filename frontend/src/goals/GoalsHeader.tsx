import { Link, NavLink } from 'react-router'

/** Título e troca entre a lista e o gráfico do ano, iguais nas duas telas. */
export function GoalsHeader() {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2.5 lg:mb-6">
      <h1 className="title w-full lg:mr-auto lg:w-auto">Suas metas</h1>
      <nav className="flex gap-0.5 rounded-[10px] bg-soft p-1" aria-label="Ver metas em">
        <NavLink className="switch" to="/metas" end>
          Lista
        </NavLink>
        <NavLink className="switch" to="/metas/ano">
          Ano
        </NavLink>
      </nav>
      <Link className="quiet-button" to="/metas/nova">
        Nova meta
      </Link>
    </div>
  )
}
