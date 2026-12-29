import { Link } from 'react-router'

export function FirstGoalInvitation() {
  return (
    <div className="flex flex-1 flex-col justify-center">
      <h1 className="title mb-2">Crie sua primeira meta</h1>
      <p className="mb-6 text-muted">
        Diga de onde você sai, aonde quer chegar e até quando. A cada registro, você vê se o ritmo é suficiente.
      </p>
      <Link className="button text-center" to="/metas/nova">
        Criar meta
      </Link>
    </div>
  )
}
