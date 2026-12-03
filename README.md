# GlobEd.ai Frontend (`globed-website`)

Веб-платформа **GlobEd.ai** на **Next.js 16 (App Router, TypeScript, Tailwind CSS v4)** с дизайн-системой **Royal Cobalt & Modern Slate** (`Light` / `Dark` темы, RU / EN / TG) и интеграцией с Django REST API (`globed-backend`).

## Переменные окружения

Скопируйте `.env.local.example` в `.env.local`:

```bash
cp .env.local.example .env.local
```

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
NEXT_PUBLIC_GOOGLE_CLIENT_ID=
```

## Установка и запуск

```bash
npm install
npm run dev
```

Приложение будет доступно по адресу `http://localhost:3000`.

## Проверка качества

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## Основные разделы

- `/` — Лендинг GlobEd.ai с описанием возможностей, треков США/Китай/UK/Европа, тарифов и FAQ.
- `/login`, `/register`, `/verify-email`, `/onboarding` — Вход по email или Google Sign-In, обязательное подтверждение по 6-значному коду и 4-шаговый онбординг с подбором институтов «Не знаю что выбрать».
- `/dashboard` — Admission Readiness Index, Rest Mode, AI-стратегия и профиль цели.
- `/dashboard/universities` — Подбор вузов «Не знаю что выбрать» (Dream / Target / Safety / Grant), Smart Match, каталог, конвертер GPA и дни открытых дверей.
- `/dashboard/roadmap` — Дорожная карта на 3–24 месяца, недельный учебный план, календарь дедлайнов и `.ics` экспорт.
- `/dashboard/scholarships`, `/dashboard/applications`, `/dashboard/visa` — Поиск грантов, CRM-заявки, финансовый калькулятор и визовые чек-листы.
- `/dashboard/exams`, `/dashboard/diagnostics`, `/dashboard/portfolio` — Пробные тесты (IELTS/SAT/TOEFL/GRE/GMAT/HSK/DET), журнал ошибок, SRS-карточки, портфолио и экспорт Academic CV.
- `/dashboard/mentor`, `/dashboard/documents`, `/dashboard/speaking`, `/dashboard/mentors` — AI Copilot RAG + переводчик черновиков, Document Vault + AI Scanner, Interview Simulator (4-осевая оценка), живые менторы и приватный родительский портал.
- `/admin` — Аналитика воронки, AI-телеметрия и модерация.
