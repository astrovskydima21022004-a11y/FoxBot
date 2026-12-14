export type ExchangeItem = {
  id: string
  name: string
  note?: string
  price: number
}

export type ExchangeGroup = {
  id: string
  label: string
  hint: string
  items: ExchangeItem[]
}

export const EXCHANGE_GROUPS: ExchangeGroup[] = [
  {
    id: 'status',
    label: 'Статус и предупреждения',
    hint: 'снятие взысканий с лидеров',
    items: [
      { id: 'warn', name: 'Снятие лидерского предупреждения', note: 'спустя 3 дня с момента выдачи', price: 400 },
      { id: 'reprimand', name: 'Снятие лидерского выговора', note: 'спустя 7 дней с момента выдачи', price: 800 }
    ]
  },
  {
    id: 'supply',
    label: 'Снаряжение и расходники',
    hint: 'цена за одну позицию',
    items: [
      { id: 'armor-mid', name: 'Средний бронежилет', note: '5 шт.', price: 5 },
      { id: 'armor-heavy', name: 'Тяжёлый бронежилет', note: '5 шт.', price: 8 },
      { id: 'medkit', name: 'Комплект мед. помощи', note: '10 шт.', price: 4 },
      { id: 'mil-kit', name: 'Военная аптечка', note: '5 шт.', price: 7 },
      { id: 'defib', name: 'Дефибриллятор', note: '3 шт.', price: 6 },
      { id: 'painkiller', name: 'Армейское обезболивающие', note: '8 шт.', price: 8 },
      { id: 'blue-ice', name: 'Голубой лёд', note: '8 шт.', price: 8 },
      { id: 'brainwash', name: 'Брейнкраш', note: '10 шт.', price: 12 },
      { id: 'reagents', name: 'Реагенты', note: '1000 шт.', price: 20 },
      { id: 'materials', name: 'Материалы', note: '500 шт.', price: 5 }
    ]
  },
  {
    id: 'weapons',
    label: 'Оружие',
    hint: 'цена за комплект',
    items: [
      { id: 'm16', name: 'M16', note: '2 шт.', price: 22 },
      { id: 'scar', name: 'SCAR-H', note: '2 шт.', price: 14 },
      { id: 'mmr', name: 'Colt Canada MMR', note: '2 шт.', price: 12 },
      { id: 'kh2002', name: 'KH-2002', note: '2 шт.', price: 10 },
      { id: 'mk2', name: 'Револьвер MK2', note: '3 шт.', price: 15 },
      { id: 'nato-lmg', name: 'Натовский пулемёт', note: '1 шт.', price: 20 }
    ]
  },
  {
    id: 'misc',
    label: 'Прочее',
    hint: 'кейсы и деньги',
    items: [
      { id: 'cases', name: 'Выдача кейсов участникам фракции', note: '10 шт.', price: 75 },
      { id: 'money', name: '3 000 000 рублей на баланс семьи', price: 250 }
    ]
  },
  {
    id: 'sets',
    label: 'Наборы',
    hint: 'готовые комплекты',
    items: [
      {
        id: 'set-weapons',
        name: 'Набор «Поставка вооружения»',
        note: 'бронежилеты 10+5, мед. помощи 20, KH-2002 2, материалы 1000',
        price: 85
      },
      {
        id: 'set-humanitarian',
        name: 'Набор «Гуманитарная посылка»',
        note: 'военная аптечка 10, дефибриллятор 3, голубой лёд 8, материалы 1000',
        price: 65
      },
      {
        id: 'set-gunsmith',
        name: 'Набор «Оружейник»',
        note: 'SCAR-H 2, Colt Canada MMR 2, KH-2002 2, материалы 1000',
        price: 70
      },
      {
        id: 'set-juggernaut',
        name: 'Набор «Джаггернаут»',
        note: 'тяжёлый бронежилет 5, натовский пулемёт 1, обезболивающие 8, материалы 1000',
        price: 55
      }
    ]
  }
]

export const EXCHANGE_ITEMS: ExchangeItem[] = EXCHANGE_GROUPS.flatMap(group => group.items)
