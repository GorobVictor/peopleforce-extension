# PeopleForce Absence Calendar

Основа розширення для Chrome і Firefox на WXT, React та TypeScript. Розширення запитує календар PeopleForce при відкритті та зміні місяця. Відображення календаря та фільтр людей ще не реалізовані.

## Розробка

Потрібен Node.js 22 або новіший та npm.

```sh
npm ci
npm run dev             # Chrome
npm run dev:firefox     # Firefox
```

WXT запускає браузер для розробки; для Firefox потрібен встановлений Firefox.

## Перевірка та збірка

```sh
npm run compile         # перевірка TypeScript
npm run build:all       # збірка для обох браузерів
npm run zip:all         # архіви для обох браузерів
```

Результати зберігаються в `.output/`. Для ручного встановлення в Chrome відкрийте `chrome://extensions`, увімкніть режим розробника та завантажте розпаковану папку `.output/chrome-mv3`. У Firefox відкрийте `about:debugging#/runtime/this-firefox`, виберіть тимчасове завантаження доповнення та вкажіть `manifest.json` з папки збірки Firefox у `.output/`. Тимчасове доповнення видаляється після закриття Firefox.

Публікація в магазинах не налаштована.

## PeopleForce

Увійдіть у `wtt-solutions.peopleforce.io` у тому самому браузері. Запит використовує поточну сесію та повертає початкову відповідь Turbo Stream через `fetchCalendar` у `lib/peopleforce.ts`. Парсер `parseCalendar` у `lib/calendar-parser.ts` повертає людей та їхні відсутності з датами в межах запитаного місяця. Результат містить лише рядки, повернуті PeopleForce, і не включає дати за межами місяця. Вихідний HTML не вставляється в документ і не зберігається. Параметр `persist=true` не передається, щоб не зберігати налаштування календаря на сервері.
