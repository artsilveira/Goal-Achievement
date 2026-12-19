import { formatSteps, formatValue } from '../format.ts'
import type { GoalSummary, Measure, Pace } from '../types.ts'

export type GoalColumn = {
  key: number
  name: string
  value: string
  target: string
  pace: Pick<Pace, 'situation' | 'equivalentDate' | 'weeksDifference'>
}

/** Uma coluna por medida ou, em meta de etapas, uma só. Sozinha, a coluna leva o nome da meta. */
export function columnsOf({ id, name, measures, stepsPace }: GoalSummary): GoalColumn[] {
  if (stepsPace) {
    return [
      { key: id, name, value: formatSteps(stepsPace.completed), target: formatSteps(stepsPace.total), pace: stepsPace },
    ]
  }
  return measures.map((measure) => ({
    key: measure.id,
    name: measures.length === 1 ? name : measure.name,
    value: formatValue(valueToShow(measure), measure.unit),
    target: formatValue(measure.targetValue, measure.unit),
    pace: measure.pace,
  }))
}

/** Depois de batida ou encerrada, a medida mostra o melhor valor: uma queda não desfaz o que foi alcançado. */
export function valueToShow({ pace }: Pick<Measure, 'pace'>) {
  return pace.situation === 'REACHED' || pace.situation === 'ENDED' ? pace.best : pace.current
}
