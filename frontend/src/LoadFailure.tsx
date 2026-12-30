export function LoadFailure({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="narrow justify-center gap-4">
      <p role="alert">{message}</p>
      <button className="button" onClick={onRetry}>
        Tentar de novo
      </button>
    </div>
  )
}
