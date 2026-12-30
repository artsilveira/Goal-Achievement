import { Link, NavLink } from 'react-router'

/** Título e troca entre a lista e o gráfico do ano, iguais nas duas telas. */
export function GoalsHeader() {
  return (
    <>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h1 className="title">Suas metas</h1>
        <Link className="link shrink-0 text-sm" to="/metas/nova">
          Nova meta
        </Link>
      </div>
      <nav className="mb-4 grid grid-cols-2 rounded-[10px] bg-empty p-1" aria-label="Ver metas em">
        <NavLink className="switch" to="/metas" end>
          Lista
        </NavLink>
        <NavLink className="switch" to="/metas/ano">
          Ano
        </NavLink>
      </nav>
    </>
  )
}
