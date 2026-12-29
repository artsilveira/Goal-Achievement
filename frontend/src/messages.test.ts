import { expect, test } from 'vitest'
import {
  dailyMessage,
  describeGoal,
  goalHeadline,
  goalStatus,
  headline,
  messageAfterEntry,
  stepsHeadline,
  stepsMessage,
  yearMessage,
} from './messages.ts'
import { benchPress, stepGoal, testGoal } from './testGoals.ts'
import type { Change } from './types.ts'

const WEIGHT = { name: 'Peso', startValue: 90, targetValue: 80 }

function improved(amount: number, previousCurrent: number, previousSituation: Change['previousSituation'] = 'BEHIND'): Change {
  return { kind: 'IMPROVED', amount, previousCurrent, previousSituation }
}

function worse(amount: number, previousCurrent: number): Change {
  return { kind: 'WORSE', amount, previousCurrent, previousSituation: 'BEHIND' }
}

test('subiu, mas ainda está atrás', () => {
  const { goal, measure } = benchPress({ pace: { current: 34 } })

  expect(messageAfterEntry(goal, measure, improved(1, 33))).toEqual({
    tone: 'good',
    lead: 'Subiu 1 kg.',
    rest: 'Agora falta 0,5 kg para voltar ao ritmo. Para bater 40 em dezembro, suba cerca de 0,9 kg por mês.',
  })
})

test('usa o plural quando faltam 2 ou mais', () => {
  const { goal, measure } = benchPress({ pace: { current: 32 } })

  expect(messageAfterEntry(goal, measure, improved(1, 31)).rest).toMatch(/^Agora faltam 2,5 kg para voltar ao ritmo\./)
})

test('subiu e voltou ao ritmo', () => {
  const { goal, measure } = benchPress({ pace: { current: 34.5, situation: 'ON_PACE' } })

  expect(messageAfterEntry(goal, measure, improved(1.5, 33))).toEqual({
    tone: 'good',
    lead: 'Subiu 1,5 kg e voltou ao ritmo.',
    rest: 'Para bater 40 em dezembro, suba cerca de 0,8 kg por mês.',
  })
})

test('subiu e já estava no ritmo', () => {
  const { goal, measure } = benchPress({ pace: { current: 34.5, situation: 'ON_PACE' } })

  expect(messageAfterEntry(goal, measure, improved(1, 33.5, 'ON_PACE')).lead).toBe('Subiu 1 kg e segue no ritmo.')
})

test('subiu e passou do ritmo', () => {
  const { goal, measure } = benchPress({ pace: { current: 36, situation: 'AHEAD' } })

  expect(messageAfterEntry(goal, measure, improved(3, 33))).toEqual({
    tone: 'good',
    lead: 'Subiu 3 kg e passou 1,5 kg do ritmo.',
    rest: 'Para bater 40 em dezembro, suba cerca de 0,6 kg por mês.',
  })
})

test('igual ao melhor recente', () => {
  const { goal, measure } = benchPress()

  expect(messageAfterEntry(goal, measure, { kind: 'SAME', amount: 0, previousCurrent: 33, previousSituation: 'BEHIND' })).toEqual({
    tone: 'calm',
    lead: 'Igual ao seu melhor recente.',
    rest: 'Você está 1,5 kg atrás do ritmo. Para bater 40 em dezembro, suba cerca de 1,1 kg por mês.',
  })
})

test('um dia pior não vira alarme', () => {
  const { goal, measure } = benchPress()

  expect(messageAfterEntry(goal, measure, worse(3, 33))).toEqual({
    tone: 'calm',
    lead: 'Hoje foram 3 kg a menos.',
    rest: 'Um dia só não muda seu ritmo: seu melhor recente continua 33 kg. Se isso durar 3 semanas, você recebe um aviso.',
  })
})

test('se a queda já dura 3 semanas, avisa em vez de dizer que foi um dia só', () => {
  const { goal, measure } = benchPress({
    pace: { current: 31, best: 33, notice: 'LASTING_DROP', noticeSince: '2027-05-25' },
  })

  expect(messageAfterEntry(goal, measure, worse(1, 31))).toEqual(dailyMessage(goal, measure))
  expect(dailyMessage(goal, measure).lead).toBe('Abaixo de 33 kg há 3 semanas.')
})

test('singular quando a diferença é menor que 2', () => {
  const { goal, measure } = benchPress()

  expect(messageAfterEntry(goal, measure, worse(1, 33)).lead).toBe('Hoje foi 1 kg a menos.')
})

test('não promete que o melhor recente continua quando ele mudou', () => {
  // O melhor valor tem mais de 28 dias, então o registro de hoje passa a ser o atual.
  const { goal, measure } = benchPress({ pace: { current: 30 } })

  expect(messageAfterEntry(goal, measure, worse(3, 33)).rest).toBe(
    'Você está 4,5 kg atrás do ritmo. Para bater 40 em dezembro, suba cerca de 1,5 kg por mês.',
  )
})

test('meta batida', () => {
  const { goal, measure } = benchPress(
    { pace: { current: 40, best: 40, situation: 'REACHED', reachedOn: '2027-06-15' } },
    { situation: 'REACHED' },
  )

  expect(messageAfterEntry(goal, measure, improved(7, 33))).toEqual({
    tone: 'good',
    lead: 'Meta batida!',
    rest: 'Você chegou a 40 kg mais de 6 meses antes do prazo.',
  })
})

test('um alvo alcançado com outras medidas pendentes', () => {
  const goal = testGoal([{ pace: { current: 40, best: 40, situation: 'REACHED', reachedOn: '2027-06-15' } }, {}])

  expect(messageAfterEntry(goal, goal.measures[0], improved(7, 33))).toMatchObject({
    lead: 'Alvo alcançado!',
    rest: 'Você chegou a 40 kg mais de 6 meses antes do prazo.',
  })
})

test.each([
  ['2027-12-10', '3 semanas antes do prazo'],
  ['2027-12-30', '1 dia antes do prazo'],
  ['2027-12-31', 'no último dia do prazo'],
  ['2028-01-05', 'depois do prazo'],
])('diz quando o alvo foi alcançado: %s', (reachedOn, expected) => {
  const { goal, measure } = benchPress(
    { pace: { current: 40, best: 40, situation: 'REACHED', reachedOn } },
    { situation: 'REACHED', today: '2028-01-05' },
  )

  expect(dailyMessage(goal, measure).rest).toBe(`Você chegou a 40 kg ${expected}.`)
})

test('metas que descem trocam as palavras', () => {
  const better = benchPress({ ...WEIGHT, pace: { current: 86 } })
  expect(messageAfterEntry(better.goal, better.measure, improved(1, 87))).toEqual({
    tone: 'good',
    lead: 'Baixou 1 kg.',
    rest: 'Agora falta 0,5 kg para voltar ao ritmo. Para bater 80 em dezembro, baixe cerca de 0,9 kg por mês.',
  })

  expect(messageAfterEntry(better.goal, better.measure, worse(2, 86)).lead).toBe('Hoje foram 2 kg a mais.')
})

test('dia a dia, atrás do ritmo', () => {
  const { goal, measure } = benchPress()

  expect(dailyMessage(goal, measure)).toEqual({
    tone: 'late',
    lead: '1,5 kg atrás do ritmo.',
    rest: 'Para bater 40 em dezembro, suba cerca de 1,1 kg por mês.',
  })
})

test('dia a dia, no ritmo e adiante', () => {
  const onPace = benchPress({ pace: { current: 34.5, situation: 'ON_PACE' } })
  expect(dailyMessage(onPace.goal, onPace.measure)).toMatchObject({ tone: 'good', lead: 'No ritmo.' })

  const ahead = benchPress({ pace: { current: 36, situation: 'AHEAD' } })
  expect(dailyMessage(ahead.goal, ahead.measure)).toMatchObject({ tone: 'good', lead: '1,5 kg adiante do ritmo.' })
})

test('muito tempo sem registro', () => {
  const { goal, measure } = benchPress({ pace: { notice: 'NO_ENTRIES', noticeSince: '2027-05-11' } })

  expect(dailyMessage(goal, measure)).toEqual({
    tone: 'calm',
    lead: 'Faz 5 semanas sem registro.',
    rest: 'O ritmo pode estar desatualizado.',
  })
})

test('queda que persiste', () => {
  const { goal, measure } = benchPress({
    pace: { current: 32, best: 33, notice: 'LASTING_DROP', noticeSince: '2027-05-25' },
  })

  expect(dailyMessage(goal, measure)).toEqual({
    tone: 'late',
    lead: 'Abaixo de 33 kg há 3 semanas.',
    rest: 'Se fizer sentido, ajuste o alvo ou o prazo.',
  })
})

test('queda que persiste em meta que desce', () => {
  const { goal, measure } = benchPress({
    ...WEIGHT,
    pace: { current: 87, best: 85, notice: 'LASTING_DROP', noticeSince: '2027-05-25' },
  })

  expect(dailyMessage(goal, measure).lead).toBe('Acima de 85 kg há 3 semanas.')
})

test('sem avanço', () => {
  const { goal, measure } = benchPress({ pace: { notice: 'STALLED', noticeSince: '2027-04-14' } })

  expect(dailyMessage(goal, measure)).toEqual({
    tone: 'late',
    lead: 'Sem avanço há 2 meses.',
    rest: 'Você está 1,5 kg atrás do ritmo. Para bater 40 em dezembro, suba cerca de 1,1 kg por mês.',
  })
})

test.each([
  ['2027-04-30', '6 semanas'],
  ['2027-04-20', '2 meses'],
  ['2027-03-29', '2 meses'],
  ['2027-03-10', '3 meses'],
])('conta só os meses completos: sem avanço desde %s', (noticeSince, expected) => {
  const { goal, measure } = benchPress({ pace: { notice: 'STALLED', noticeSince } })

  expect(dailyMessage(goal, measure).lead).toBe(`Sem avanço há ${expected}.`)
})

test('sem avanço, mas no ritmo, não fica vermelho', () => {
  const { goal, measure } = benchPress({
    pace: { current: 34.5, situation: 'ON_PACE', notice: 'STALLED', noticeSince: '2027-04-14' },
  })

  expect(dailyMessage(goal, measure)).toMatchObject({ tone: 'calm', rest: expect.stringMatching(/^Você está no ritmo\./) })
})

test('perto do prazo, fala do que falta em vez do mês', () => {
  const { goal, measure } = benchPress({ pace: { current: 38 } }, { today: '2027-12-05' })

  expect(dailyMessage(goal, measure).rest).toBe('Faltam 2 kg até 31 de dezembro.')
})

test('ainda não começou', () => {
  const { goal, measure } = benchPress(
    { pace: { current: 30, situation: 'NOT_STARTED', perMonth: null } },
    { startDate: '2027-07-01', situation: 'NOT_STARTED' },
  )

  expect(dailyMessage(goal, measure)).toEqual({ tone: 'calm', lead: 'Começa em 1º de julho.', rest: '' })
})

test('prazo encerrado', () => {
  const { goal, measure } = benchPress(
    { pace: { current: 35, best: 36, situation: 'ENDED', perMonth: null } },
    { today: '2028-01-10', situation: 'ENDED' },
  )

  expect(dailyMessage(goal, measure)).toEqual({
    tone: 'calm',
    lead: 'O prazo terminou em 31 de dezembro de 2027.',
    rest: 'Você chegou a 36 kg de 40.',
  })
})

test('título mostra quanto falta', () => {
  const at33 = benchPress()
  expect(headline(at33.goal, at33.measure)).toBe('33 kg. Faltam 7 até dezembro.')

  const at39 = benchPress({ pace: { current: 39 } })
  expect(headline(at39.goal, at39.measure)).toBe('39 kg. Falta 1 até dezembro.')

  const reached = benchPress({ pace: { current: 35, best: 40, situation: 'REACHED', reachedOn: '2027-06-01' } })
  expect(headline(reached.goal, reached.measure)).toBe('40 kg. Você conseguiu.')

  const ended = benchPress({ pace: { current: 35, best: 36, situation: 'ENDED' } }, { today: '2028-01-10' })
  expect(headline(ended.goal, ended.measure)).toBe('36 kg. O alvo era 40.')
})

test('o plural acompanha o número que aparece na tela', () => {
  const twoDecimals = benchPress({ pace: { current: 38.05 } })
  expect(headline(twoDecimals.goal, twoDecimals.measure)).toBe('38,05 kg. Falta 1,95 até dezembro.')

  const roundsToTwo = benchPress({ pace: { current: 33, difference: -1.96 } })
  expect(messageAfterEntry(roundsToTwo.goal, roundsToTwo.measure, improved(1, 32)).rest).toMatch(/^Agora faltam 2 kg /)

  const thousands = benchPress({ startValue: 0, targetValue: 5000, pace: { current: 3500 } })
  expect(headline(thousands.goal, thousands.measure)).toBe('3.500 kg. Faltam 1.500 até dezembro.')
})

test('com várias medidas, o título aponta a mais atrasada que ainda falta', () => {
  const goal = testGoal([
    { name: 'Listening', pace: { current: 34.5, situation: 'ON_PACE' } },
    { name: 'Gramática', pace: { current: 32 } },
    { name: 'Vocabulário', pace: { current: 33 } },
  ])

  expect(goalHeadline(goal)).toBe('Gramática está segurando esta meta.')
})

test.each([
  ['ON_PACE', 'Tudo no ritmo.'],
  ['AHEAD', 'Tudo no ritmo.'],
  ['REACHED', 'Meta batida!'],
  ['NOT_STARTED', 'Começa em 1º de janeiro.'],
  ['ENDED', 'O prazo terminou em 31 de dezembro.'],
] as const)('título da meta com várias medidas: %s', (situation, expected) => {
  expect(goalHeadline(testGoal([{}, {}], { situation }))).toBe(expected)
})

const english = testGoal(
  [
    { name: 'Gramática', unit: null, startValue: 60, targetValue: 80, pace: { current: 64 } },
    { name: 'Vocabulário', unit: null, startValue: 50, targetValue: 80, pace: { current: 64, situation: 'ON_PACE' } },
    { name: 'Listening', unit: null, startValue: 55, targetValue: 80, pace: { current: 68, situation: 'AHEAD' } },
  ],
  { id: 2, name: 'Inglês' },
)

test('o destaque do ano é a medida mais atrasada entre todas as metas', () => {
  expect(yearMessage([benchPress().goal, english])).toEqual({
    lead: 'Gramática ainda está em março',
    rest: 'São 13 semanas atrás do ritmo.',
  })
})

test('com uma medida só, o destaque usa o nome da meta', () => {
  expect(yearMessage([benchPress().goal])).toEqual({
    lead: 'Supino ainda está em abril',
    rest: 'São 8 semanas atrás do ritmo.',
  })
})

test('o destaque diz o ano quando a meta ficou no ano anterior', () => {
  const { goal } = benchPress({ pace: { current: 31 } }, { startDate: '2026-07-01', deadline: '2028-06-30' })
  expect(yearMessage([goal])).toEqual({
    lead: 'Supino ainda está em setembro de 2026',
    rest: 'São 39 semanas atrás do ritmo.',
  })
})

test('em meta curta, o atraso aparece em dias', () => {
  const short = { startDate: '2027-06-01', deadline: '2027-06-29' }
  expect(yearMessage([benchPress({ pace: { current: 32 } }, short).goal])).toEqual({
    lead: 'Supino ainda está em 7 de junho',
    rest: 'São 8 dias atrás do ritmo.',
  })
  expect(yearMessage([benchPress({ pace: { equivalentDate: '2027-06-14' } }, short).goal]).rest).toBe(
    'É 1 dia atrás do ritmo.',
  )
})

const ended = benchPress({ pace: { situation: 'ENDED' } }, { deadline: '2027-03-31', situation: 'ENDED' }).goal

test.each(['ON_PACE', 'AHEAD', 'REACHED'] as const)('sem nada atrás, tudo no ritmo: %s', (situation) => {
  const { goal } = benchPress({ pace: { situation } }, { situation })
  expect(yearMessage([goal])).toEqual({ lead: 'Tudo no ritmo.', rest: '' })
  expect(yearMessage([ended, goal])).toEqual({ lead: 'Tudo no ritmo.', rest: '' })
})

test('valor abaixo da partida não inventa um atraso maior que o tempo de meta', () => {
  const on = (today: string) => benchPress({ pace: { current: 28 } }, { today }).goal

  expect(yearMessage([on('2027-01-01')])).toEqual({ lead: 'Supino ainda não saiu do ponto de partida', rest: '' })
  expect(yearMessage([on('2027-01-10')])).toEqual({
    lead: 'Supino ainda está em 1º de janeiro',
    rest: 'São 9 dias atrás do ritmo.',
  })
})

test('sem meta em andamento, diz qual começa primeiro', () => {
  const upcoming = (name: string, startDate: string) =>
    benchPress({ pace: { situation: 'NOT_STARTED' } }, { name, startDate, deadline: '2028-12-31', situation: 'NOT_STARTED' })
      .goal
  expect(yearMessage([ended, upcoming('Corrida', '2028-03-01'), upcoming('Supino', '2028-01-01')])).toEqual({
    lead: 'Nenhuma meta em andamento.',
    rest: 'Supino começa em 1º de janeiro de 2028.',
  })
  expect(yearMessage([ended])).toEqual({ lead: 'Nenhuma meta em andamento.', rest: '' })
})

test('a descrição da coluna diz a situação com palavras', () => {
  expect(describeGoal(benchPress().goal)).toBe('Supino: 33 kg, atrás do ritmo.')
  expect(describeGoal(english)).toBe(
    'Inglês: Gramática 64, atrás do ritmo; Vocabulário 64, no ritmo; Listening 68, adiante do ritmo.',
  )
  expect(describeGoal(benchPress({ pace: { current: 35, best: 40, situation: 'REACHED' } }).goal)).toBe(
    'Supino: 40 kg, alvo alcançado.',
  )
  expect(describeGoal(benchPress({ pace: { best: 36, situation: 'ENDED' } }).goal)).toBe(
    'Supino: 36 kg, prazo encerrado.',
  )
  expect(describeGoal(benchPress({}, { startDate: '2027-09-01', situation: 'NOT_STARTED' }).goal)).toBe(
    'Supino: começa em 1º de setembro.',
  )
})

const reached = { situation: 'REACHED', reachedOn: '2027-06-15' } as const
const behind = { situation: 'BEHIND', expected: 5, equivalentDate: '2027-05-02' } as const
const afterDeadline = { today: '2028-01-01' }

test.each([
  ['6 de 12 etapas. Faltam 6 até dezembro.', stepGoal(6)],
  ['11 de 12 etapas. Falta 1 até dezembro.', stepGoal(11)],
  ['0 de 1 etapa. Falta 1 até dezembro.', stepGoal(0, { total: 1 })],
  ['12 de 12 etapas. Você conseguiu.', stepGoal(12, reached)],
  ['9 de 12 etapas. O prazo terminou.', stepGoal(9, { situation: 'ENDED' }, afterDeadline)],
])('título da meta de etapas: %s', (expected, goal) => {
  expect(stepsHeadline(goal)).toBe(expected)
})

const onPace = (nextStepDue: string) => stepGoal(5, { situation: 'ON_PACE', nextStepDue })

test.each([
  ['good', '2 semanas adiante do ritmo.', 'Conclua a próxima até 1º de agosto para manter o ritmo.', stepGoal(6)],
  ['good', 'No ritmo.', 'Conclua a próxima até 2 de julho para manter o ritmo.', onPace('2027-07-02')],
  ['good', 'No ritmo.', 'Conclua a próxima hoje para manter o ritmo.', onPace('2027-06-15')],
  ['late', '6 semanas atrás do ritmo.', 'Conclua 2 etapas para voltar ao ritmo.', stepGoal(3, behind)],
  [
    'late',
    '1 dia atrás do ritmo.',
    'Conclua 1 etapa para voltar ao ritmo.',
    stepGoal(4, { ...behind, equivalentDate: '2027-06-14' }),
  ],
  [
    'good',
    'Meta batida!',
    'Você concluiu as 12 etapas mais de 6 meses antes do prazo.',
    stepGoal(12, reached),
  ],
  [
    'good',
    'Meta batida!',
    'Você concluiu a única etapa no último dia do prazo.',
    stepGoal(1, { ...reached, total: 1, reachedOn: '2027-12-31' }),
  ],
  [
    'calm',
    'O prazo terminou em 31 de dezembro de 2027.',
    'Você concluiu 9 de 12 etapas.',
    stepGoal(9, { situation: 'ENDED' }, afterDeadline),
  ],
  ['calm', 'Começa em 1º de setembro.', '', stepGoal(0, { situation: 'NOT_STARTED' }, { startDate: '2027-09-01' })],
])('etapas, %s: %s %s', (tone, lead, rest, goal) => {
  expect(stepsMessage(goal)).toEqual({ tone, lead, rest })
})

test('no destaque do ano, etapas e medidas disputam pelo mesmo atraso', () => {
  expect(yearMessage([benchPress().goal, stepGoal(3, behind)]).lead).toBe('Supino ainda está em abril')
  expect(yearMessage([stepGoal(3, behind)])).toEqual({
    lead: 'Dev ainda está em maio',
    rest: 'São 6 semanas atrás do ritmo.',
  })
})

test('a descrição da coluna de etapas conta as concluídas', () => {
  expect(describeGoal(stepGoal(6))).toBe('Dev: 6 de 12 etapas, adiante do ritmo.')
  expect(describeGoal(stepGoal(1))).toBe('Dev: 1 de 12 etapas, adiante do ritmo.')
})

test.each([
  ['atrás', benchPress().goal, 'late', '8 semanas atrás do ritmo.'],
  ['adiante', stepGoal(6), 'good', '2 semanas adiante do ritmo.'],
  ['no ritmo', benchPress({ pace: { situation: 'ON_PACE' } }, { situation: 'ON_PACE' }).goal, 'good', 'No ritmo.'],
  ['batida', benchPress({ pace: { situation: 'REACHED' } }, { situation: 'REACHED' }).goal, 'good', 'Meta batida!'],
  [
    'encerrada',
    benchPress({ pace: { situation: 'ENDED' } }, { situation: 'ENDED', deadline: '2027-05-31' }).goal,
    'calm',
    'O prazo terminou em 31 de maio.',
  ],
  [
    'futura',
    benchPress({ pace: { situation: 'NOT_STARTED' } }, { situation: 'NOT_STARTED', startDate: '2027-09-01' }).goal,
    'calm',
    'Começa em 1º de setembro.',
  ],
  [
    'pior que a partida no primeiro dia',
    benchPress({ pace: { current: 29 } }, { startDate: '2027-06-15' }).goal,
    'late',
    'Atrás do ritmo.',
  ],
] as const)('situação em uma linha: %s', (_, goal, tone, text) => {
  expect(goalStatus(goal)).toEqual({ tone, text })
})

test('com várias medidas, a situação diz qual está mais atrás, sem contar as que já chegaram', () => {
  const goal = testGoal([
    { name: 'Gramática', pace: { current: 33 } },
    { name: 'Vocabulário', pace: { current: 31 } },
    { name: 'Listening', pace: { current: 30, situation: 'REACHED' } },
  ])

  expect(goalStatus(goal).text).toBe('Vocabulário: 18 semanas atrás do ritmo.')
})
