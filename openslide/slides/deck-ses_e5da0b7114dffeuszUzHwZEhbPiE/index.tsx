import type { CSSProperties } from 'react';
import type { DesignSystem, Page, SlideMeta } from '@open-slide/core';
import { useSlidePageNumber } from '@open-slide/core';

export const design: DesignSystem = {
  palette: { bg: '#0a0c12', text: '#eef1f7', accent: '#ff3052' },
  fonts: {
    display: '"Segoe UI", "Inter", system-ui, -apple-system, sans-serif',
    body: '"Segoe UI", "Inter", system-ui, -apple-system, sans-serif',
  },
  typeScale: { hero: 132, body: 32 },
  radius: 18,
};

const violet = '#8b7bff';
const green = '#3ddc97';
const amber = '#f5b942';
const muted = 'rgba(255,255,255,0.56)';
const faint = 'rgba(255,255,255,0.34)';
const cardBg = 'linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02))';
const cardBorder = '1px solid rgba(255,255,255,0.08)';

const fill: CSSProperties = {
  width: '100%',
  height: '100%',
  fontFamily: 'var(--osd-font-body)',
};

const bgStyle: CSSProperties = {
  ...fill,
  position: 'relative',
  overflow: 'hidden',
  background: 'var(--osd-bg)',
  color: 'var(--osd-text)',
};

const Decor = () => (
  <>
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: 'radial-gradient(rgba(255,255,255,0.055) 1px, transparent 1px)',
        backgroundSize: '26px 26px',
        maskImage: 'radial-gradient(ellipse at 50% 0%, #000 0%, transparent 72%)',
        WebkitMaskImage: 'radial-gradient(ellipse at 50% 0%, #000 0%, transparent 72%)',
        pointerEvents: 'none',
      }}
    />
    <div
      style={{
        position: 'absolute',
        width: 900,
        height: 620,
        right: -220,
        top: -260,
        background: 'radial-gradient(circle, rgba(255,48,82,0.22), transparent 62%)',
        filter: 'blur(10px)',
        pointerEvents: 'none',
      }}
    />
    <div
      style={{
        position: 'absolute',
        width: 820,
        height: 620,
        left: -260,
        bottom: -300,
        background: 'radial-gradient(circle, rgba(139,123,255,0.18), transparent 64%)',
        filter: 'blur(10px)',
        pointerEvents: 'none',
      }}
    />
  </>
);

const Footer = () => {
  const { current, total } = useSlidePageNumber();
  return (
    <div
      style={{
        position: 'absolute',
        left: 120,
        right: 120,
        bottom: 46,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: 20,
        letterSpacing: '0.08em',
        color: 'rgba(255,255,255,0.32)',
        textTransform: 'uppercase',
      }}
    >
      <span>АО «Майские» • памятка состава</span>
      <span style={{ fontFamily: 'ui-monospace, Consolas, monospace' }}>
        {String(current).padStart(2, '0')} / {String(total).padStart(2, '0')}
      </span>
    </div>
  );
};

const Frame = ({
  eyebrow,
  title,
  accent = 'var(--osd-accent)',
  children,
}: {
  eyebrow: string;
  title: string;
  accent?: string;
  children: React.ReactNode;
}) => (
  <div style={bgStyle}>
    <Decor />
    <div style={{ position: 'relative', padding: '74px 120px 110px', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 22, letterSpacing: '0.16em', textTransform: 'uppercase', color: accent, fontWeight: 700 }}>
        <span style={{ width: 10, height: 10, borderRadius: 3, background: accent, display: 'inline-block' }} />
        {eyebrow}
      </div>
      <h2 style={{ margin: '16px 0 0', fontSize: 64, lineHeight: 1.08, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--osd-text)' }}>
        {title}
      </h2>
      <div style={{ marginTop: 40, flex: 1, minHeight: 0 }}>{children}</div>
    </div>
    <Footer />
  </div>
);

const Channel = ({ name, desc, accent = 'var(--osd-accent)' }: { name: string; desc: string; accent?: string }) => (
  <div style={{ background: cardBg, border: cardBorder, borderRadius: 'var(--osd-radius)', padding: '22px 26px', display: 'flex', flexDirection: 'column', gap: 8 }}>
    <div style={{ fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 26, fontWeight: 700, color: accent }}>{name}</div>
    <div style={{ fontSize: 22, lineHeight: 1.45, color: muted }}>{desc}</div>
  </div>
);

const StepRow = ({ n, title, text }: { n: string; title: string; text: string }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 28, padding: '18px 0', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
    <div style={{ width: 64, height: 64, flexShrink: 0, borderRadius: 16, border: '1px solid rgba(255,48,82,0.35)', background: 'rgba(255,48,82,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 26, fontWeight: 700, color: 'var(--osd-accent)' }}>
      {n}
    </div>
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 30, fontWeight: 700, color: 'var(--osd-text)' }}>{title}</div>
      <div style={{ marginTop: 4, fontSize: 23, lineHeight: 1.45, color: muted }}>{text}</div>
    </div>
  </div>
);

const Lite = ({ title, text, accent }: { title: string; text: string; accent: string }) => (
  <div style={{ background: cardBg, border: cardBorder, borderRadius: 'var(--osd-radius)', padding: '24px 26px', borderTop: `3px solid ${accent}` }}>
    <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--osd-text)' }}>{title}</div>
    <div style={{ marginTop: 10, fontSize: 22, lineHeight: 1.45, color: muted }}>{text}</div>
  </div>
);

/* 01 — Титульный */
const Cover: Page = () => (
  <div style={{ ...bgStyle, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 140px' }}>
    <Decor />
    <div style={{ position: 'relative' }}>
      <div style={{ fontSize: 26, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--osd-accent)', fontWeight: 700 }}>
        АО «Майские» • RMRP • Discord
      </div>
      <h1
        style={{
          margin: '30px 0 26px',
          fontFamily: 'var(--osd-font-display)',
          fontSize: 'var(--osd-size-hero)',
          lineHeight: 1.02,
          fontWeight: 900,
          letterSpacing: '-0.035em',
        }}
      >
        Памятка
        <br />
        состава
      </h1>
      <p style={{ margin: 0, maxWidth: 1120, fontSize: 34, lineHeight: 1.5, color: muted }}>
        Как всё устроено в Discord: где что находится, что важно и на что обратить внимание каждому участнику семьи.
      </p>
      <div style={{ marginTop: 48, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ padding: '10px 18px', borderRadius: 999, border: cardBorder, background: 'rgba(255,255,255,0.03)', fontSize: 22, color: 'rgba(255,255,255,0.72)' }}>Субординация</span>
        <span style={{ padding: '10px 18px', borderRadius: 999, border: cardBorder, background: 'rgba(255,255,255,0.03)', fontSize: 22, color: 'rgba(255,255,255,0.72)' }}>Сборы и колл</span>
        <span style={{ padding: '10px 18px', borderRadius: 999, border: cardBorder, background: 'rgba(255,255,255,0.03)', fontSize: 22, color: 'rgba(255,255,255,0.72)' }}>Отчёты</span>
        <span style={{ padding: '10px 18px', borderRadius: 999, border: cardBorder, background: 'rgba(255,255,255,0.03)', fontSize: 22, color: 'rgba(255,255,255,0.72)' }}>Баллы и премии</span>
      </div>
    </div>
    <div style={{ position: 'absolute', left: 140, right: 140, bottom: 54, fontSize: 20, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)' }}>
      Внутренняя памятка • FoxBot
    </div>
  </div>
);

/* 02 — Быстрый старт */
const QuickStart: Page = () => (
  <Frame eyebrow="Первые шаги" title="С чего начать новичку">
    <StepRow n="01" title="Вступить в семью" text="Гостевой блок → канал «вступить-к-нам» → кнопка и анкета. Ответ приходит в личные сообщения." />
    <StepRow n="02" title="Прочитать правила" text="Канал «правила». Незнание правил не освобождает от ответственности." />
    <StepRow n="03" title="Выбрать отдел" text="Канал «выбор-отдела»: жмёшь кнопку, получаешь роли и доступ к своим веткам." />
    <StepRow n="04" title="Открыть личный кабинет" text="«моя-статистика» — дата принятия, отчёты, голос. «моя-активность» — добавить первый скриншот." />
  </Frame>
);

/* 03 — Карта сервера */
const Map: Page = () => (
  <Frame eyebrow="Навигация" title="Карта Discord: 8 зон">
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 16 }}>
      <Lite accent="var(--osd-accent)" title="Гостевая" text="Приветствие, «вступить-к-нам», гостевой войс." />
      <Lite accent="#ff3052" title="Основной" text="Жизнь семьи: чат, объявления, отчёты, собрания." />
      <Lite accent={amber} title="Кадровый отдел" text="Анкеты, архив отчётов, логи приёмов и отделов." />
      <Lite accent={green} title="Личный кабинет" text="Статистика, премия, активность, поддержка." />
      <Lite accent={violet} title="Black Fox" text="Управление, капт-состав, гайд по стрельбе." />
      <Lite accent={violet} title="Recruit Fox" text="Набор и адаптация новичков." />
      <Lite accent="#f5b942" title="Old Wolf" text="Отдельный состав: свой чат и голосовой." />
      <Lite accent="#ff6b81" title="Discipline Fox" text="Разборы и дисциплина." />
    </div>
  </Frame>
);

/* 04 — Основной блок */
const MainBlock: Page = () => (
  <Frame eyebrow="Каждый день" title="Основной блок — твоя база">
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 14 }}>
      <Channel name="#правила" desc="Обязательны к прочтению. Незнание не освобождает от ответственности." />
      <Channel name="#важные-объявления" desc="Приказы, изменения, сборы. Проверяй каждый день." />
      <Channel name="#отчёты-о-событиях" desc="Налёты, захваты, грабежи и победы — только сюда." />
      <Channel name="#собрание стаи" desc="Анонсы сборов и колла. Пропустил — твоя проблема." />
      <Channel name="#отправить-на-повышение" desc="Заявка на повышение; рассматривает старший состав." />
      <Channel name="#заявление-на-отпуск" desc="Не сможешь играть — оформи отпуск заранее." />
      <Channel name="#выбор-отдела" desc="Вступить в отдел и получить роли." />
      <Channel name="#чат" desc="Общение. Уважение и никакой ругани." />
    </div>
  </Frame>
);

/* 05 — Личный кабинет */
const Cabinet: Page = () => (
  <Frame eyebrow="Личный кабинет" title="Всё про тебя — в четырёх каналах">
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 18 }}>
      <Lite accent={green} title="#моя-статистика" text="Дата принятия, отчёты, принятые люди, голосовой чат. Кнопки «Неделя / Месяц / Всё время»." />
      <Lite accent={amber} title="#моя-премия" text="Кнопка «Рассчитать премию»: активность, принятия, отчёты и голос за неделю." />
      <Lite accent={violet} title="#моя-активность" text="Кнопка «Добавить активность»: выбери событие и приложи скриншот." />
      <Lite accent="var(--osd-accent)" title="#техническая-поддержка" text="Баг, недоработка или идея: кнопка → форма. Обращение уходит в приложение." />
    </div>
  </Frame>
);

/* 06 — Кадровый отдел */
const Personnel: Page = () => (
  <Frame eyebrow="Кадры" title="Кадровый отдел: читаем, не пишем" accent={amber}>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 16 }}>
      <Channel name="#анкеты-кандидатов" desc="Анкеты новых кандидатов и решения по ним." accent={amber} />
      <Channel name="#архив-отчетов" desc="Все сданные отчёты и вечерняя сводка за день." accent={amber} />
      <Channel name="#лог-принятых" desc="Журнал приёмов: кто, кого и когда принял." accent={amber} />
      <Channel name="#лог-выбора-отдела" desc="Кто и когда вступил в отдел." accent={amber} />
    </div>
    <div style={{ marginTop: 26, padding: '18px 24px', borderRadius: 14, border: '1px solid rgba(245,185,66,0.3)', background: 'rgba(245,185,66,0.07)', fontSize: 24, color: 'rgba(245,185,66,0.92)' }}>
      Это рабочие каналы: сообщения туда не пишут — их читают. Вопросы задавай в «чат» или старшему составу.
    </div>
  </Frame>
);

/* 07 — Субординация */
const Chain: Page = () => (
  <Frame eyebrow="Главное" title="Субординация: старший состав — закон">
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', gap: 20, padding: '20px 26px', borderRadius: 16, background: cardBg, border: cardBorder, fontSize: 26, lineHeight: 1.45 }}>
        <span style={{ color: 'var(--osd-accent)', fontWeight: 800 }}>01</span>
        <span><b>Старший по должности — закон.</b> Решения старшего состава выполняются сразу.</span>
      </div>
      <div style={{ display: 'flex', gap: 20, padding: '20px 26px', borderRadius: 16, background: cardBg, border: cardBorder, fontSize: 26, lineHeight: 1.45 }}>
        <span style={{ color: 'var(--osd-accent)', fontWeight: 800 }}>02</span>
        <span><b>Не согласен — обсуди лично</b> или на собрании, а не в общем чате.</span>
      </div>
      <div style={{ display: 'flex', gap: 20, padding: '20px 26px', borderRadius: 16, background: cardBg, border: cardBorder, fontSize: 26, lineHeight: 1.45 }}>
        <span style={{ color: 'var(--osd-accent)', fontWeight: 800 }}>03</span>
        <span><b>Тон ровный, без хамства.</b> На мероприятиях говорит один — старший.</span>
      </div>
      <div style={{ display: 'flex', gap: 20, padding: '20px 26px', borderRadius: 16, background: cardBg, border: cardBorder, fontSize: 26, lineHeight: 1.45 }}>
        <span style={{ color: 'var(--osd-accent)', fontWeight: 800 }}>04</span>
        <span><b>Нарушения фиксируются.</b> Плохая история закрывает повышение и премию.</span>
      </div>
    </div>
  </Frame>
);

/* 08 — Сборы и колл */
const Rallies: Page = () => (
  <Frame eyebrow="Явка" title="Сборы и колл — обязательно" accent={green}>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 16 }}>
      <Lite accent={green} title="Сбор" text="Объявляется в «собрание стаи». Зашёл в Discord — прочитай." />
      <Lite accent={green} title="Колл" text="Голосовой канал «общение» или «тулево» в основном блоке." />
      <Lite accent={amber} title="Не можешь быть" text="Предупреди заранее: заявление на отпуск или сообщение старшему." />
      <Lite accent="var(--osd-accent)" title="Один говорит" text="В голосе слушают старшего. Обсуждения — после." />
    </div>
    <div style={{ marginTop: 26, padding: '18px 24px', borderRadius: 14, border: '1px solid rgba(61,220,151,0.3)', background: 'rgba(61,220,151,0.07)', fontSize: 24, color: 'rgba(61,220,151,0.92)' }}>
      Явка — это репутация. Она влияет на повышение, премии и место в составе.
    </div>
  </Frame>
);

/* 09 — Отчёты */
const Reports: Page = () => (
  <Frame eyebrow="Отчёты" title="Отчёт о событии — это баллы">
    <StepRow n="01" title="Открыть «отчёты-о-событиях»" text="Кнопка «Открыть отчёт» → выбери событие из списка." />
    <StepRow n="02" title="Указать время" text="Как на скриншоте, строго ЧЧ:ММ — например 21:30." />
    <StepRow n="03" title="Прикрепить скриншот" text="Победа — один скриншот победы. Участие — один скриншот участия." />
    <StepRow n="04" title="Отправить" text="Отчёт уходит в архив и в баллы. Повтор на то же событие и время отклоняется." />
  </Frame>
);

/* 10 — Баллы и премии */
const Rewards: Page = () => (
  <Frame eyebrow="Мотивация" title="Баллы → премии" accent={amber}>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 16 }}>
      <div style={{ background: cardBg, border: cardBorder, borderRadius: 16, padding: '24px 22px', textAlign: 'center' }}>
        <div style={{ fontSize: 22, color: faint }}>Победа</div>
        <div style={{ fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 56, fontWeight: 800, color: green }}>6</div>
        <div style={{ fontSize: 20, color: faint }}>баллов</div>
      </div>
      <div style={{ background: cardBg, border: cardBorder, borderRadius: 16, padding: '24px 22px', textAlign: 'center' }}>
        <div style={{ fontSize: 22, color: faint }}>Участие</div>
        <div style={{ fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 56, fontWeight: 800, color: 'var(--osd-accent)' }}>2</div>
        <div style={{ fontSize: 20, color: faint }}>балла</div>
      </div>
      <div style={{ background: cardBg, border: cardBorder, borderRadius: 16, padding: '24px 22px', textAlign: 'center' }}>
        <div style={{ fontSize: 22, color: faint }}>Успешный налёт</div>
        <div style={{ fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 56, fontWeight: 800, color: violet }}>5</div>
        <div style={{ fontSize: 20, color: faint }}>баллов</div>
      </div>
      <div style={{ background: cardBg, border: cardBorder, borderRadius: 16, padding: '24px 22px', textAlign: 'center' }}>
        <div style={{ fontSize: 22, color: faint }}>ГМП</div>
        <div style={{ fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 56, fontWeight: 800, color: amber }}>10</div>
        <div style={{ fontSize: 20, color: faint }}>баллов</div>
      </div>
    </div>
    <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 24, lineHeight: 1.5, color: muted }}>
      <div>• Победа и участие — отдельные отчёты, баллы не суммируются.</div>
      <div>• Премия за неделю: активность, принятия, отчёты, голос. Смотри «моя-премия».</div>
      <div>• Баллы можно обменять на снаряжение в приложении FoxBot — раздел «Обмен баллов».</div>
    </div>
  </Frame>
);

/* 11 — Дисциплина */
const Discipline: Page = () => (
  <Frame eyebrow="Безопасность" title="Дисциплина и тишина" accent="#ff6b81">
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 16 }}>
      <Lite accent="#ff6b81" title="Никакого слива" text="Состав, планы, скриншоты и голос — только внутри семьи." />
      <Lite accent="#ff6b81" title="Доступы — только твои" text="Не передавай аккаунт и Discord никому." />
      <Lite accent={amber} title="Конфликты — не в чат" text="Разбор — в Discipline Fox или лично у старших." />
      <Lite accent="var(--osd-accent)" title="Меры" text="Предупреждение → выговор → исключение из семьи." />
    </div>
    <div style={{ marginTop: 26, padding: '18px 24px', borderRadius: 14, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.03)', fontSize: 24, color: 'rgba(255,255,255,0.72)' }}>
      Сомневаешься, можно ли что-то писать — спроси старшего. Это лучше, чем потом объясняться.
    </div>
  </Frame>
);

/* 12 — Чек-лист */
const Checklist: Page = () => (
  <Frame eyebrow="Итог" title="Чек-лист каждого дня">
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', gap: 18, alignItems: 'center', fontSize: 28 }}><span style={{ color: green, fontWeight: 800 }}>✓</span> Прочитал «важные-объявления» и «собрание стаи»</div>
      <div style={{ display: 'flex', gap: 18, alignItems: 'center', fontSize: 28 }}><span style={{ color: green, fontWeight: 800 }}>✓</span> Сдал отчёты за все события с скриншотами</div>
      <div style={{ display: 'flex', gap: 18, alignItems: 'center', fontSize: 28 }}><span style={{ color: green, fontWeight: 800 }}>✓</span> Добавил активность в «моя-активность»</div>
      <div style={{ display: 'flex', gap: 18, alignItems: 'center', fontSize: 28 }}><span style={{ color: green, fontWeight: 800 }}>✓</span> Был на сборах и в голосовом канале</div>
      <div style={{ display: 'flex', gap: 18, alignItems: 'center', fontSize: 28 }}><span style={{ color: green, fontWeight: 800 }}>✓</span> Проблема — в поддержку или старшему</div>
    </div>
    <div style={{ marginTop: 44, paddingTop: 26, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: '-0.01em' }}>Дисциплина — залог победы.</div>
      <div style={{ fontSize: 24, color: faint }}>АО «Майские»</div>
    </div>
  </Frame>
);

export const meta: SlideMeta = {
  title: 'АО «Майские» — памятка состава',
  createdAt: '2026-12-23T20:33:31.754Z',
};

export const notes: (string | undefined)[] = [
  'Приветствие. Это внутренняя памятка: где что находится в Discord, что важно и на что обратить внимание.',
  'Коротко о первых шагах новичка: анкета, правила, отдел, личный кабинет.',
  'Показываем карту сервера: восемь смысловых зон, каждая отвечает за своё.',
  'Основной блок — то, что участник смотрит ежедневно.',
  'Личный кабинет: статистика, премия, активность и поддержка.',
  'Кадровый отдел — рабочие каналы, их читают, но не пишут туда.',
  'Ключевой слайд: старший состав — закон. Решения выполняются сразу, обсуждения — лично или на собрании.',
  'Сборы и колл: явка обязательна, предупреждать нужно заранее.',
  'Как сдавать отчёт: событие, время ЧЧ:ММ, скриншот, отправка. Дубли отклоняются.',
  'Мотивация: баллы за победы, участие, налёты и ГМП; премии за неделю; обмен в приложении.',
  'Дисциплина: не выносить информацию, не передавать доступы, конфликты решать у старших.',
  'Финальный чек-лист на каждый день и главный девиз.',
];

export default [Cover, QuickStart, Map, MainBlock, Cabinet, Personnel, Chain, Rallies, Reports, Rewards, Discipline, Checklist] satisfies Page[];
