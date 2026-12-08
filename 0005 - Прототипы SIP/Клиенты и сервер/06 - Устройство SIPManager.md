---
вид: актуальный
дата: 2026-12-08
---

# Устройство микросервиса SIPManager

> **Статус:** 🟢 описание по коду · **Дата:** 2026-11-27, обновлено 2026-12-08 · **Предмет:** что внутри sipmanager: структура, данные, API, push, связь с Kamailio, чего нет
>
> **Вердикт:** sipmanager — небольшой Go-сервис облака (около 3,5 тыс. строк без сгенерированного кода и тестов, 2,9 тыс. без пустых строк). Он выдаёт SIP-учётки панелям и жильцам, записывает их в Kamailio, хранит дерево папок и общий доступ, принимает от Kamailio сигнал о входящем звонке и шлёт push. Сам SIP он не обрабатывает. Учётка жильца привязана к одному email, push уходит на одно устройство. API жильца — только `my-sip-account` и подписка на push; подписка требует права администратора `sip.manage`, а методов «мои панели» и связи панели с камерой VMS, которых ждёт клиент BuildingClient, нет. Событий, управления звонком, повторной доставки в Kamailio и сверки с ним нет. В develop облака сервис не влит.

---

## Исходники

| Что | Где | Версия |
|---|---|---|
| sipmanager, главная версия | axxoncloudgo, ветка `feature/sipmanager_microservice`, папка `sipmanager/` | `a93399952`, 2026-10-06 |
| Права, клиент backend, env, сборка, nginx | та же ветка axxoncloudgo: `model/permissions`, `model/urls.go`, `handler/rest/client`, `tools/env`, `local.mk`, `Makefile`, `tools/compose`, `tools/docker` | `a93399952` |
| develop облака (проверка, влит ли sipmanager) | axxoncloudgo, `origin/develop` | `00462998c`, 2026-11-26 — папки `sipmanager/` нет |
| sipmanager, устаревшая копия | отдельный репозиторий `NEW/sipmanager`, `master` | `85dc81e`, 2026-07-09 |
| Kamailio (обратная сторона вызовов) | репозиторий `NEW/kamailio`, `main` | `3d21855`, 2026-11-12 |
| Мобильные клиенты (есть ли подписка на push в sipmanager) | apple-v5, ветка `dev`; android-intercom, `master` | `8b2183c`, 2026-08-19; `219e934`, 2026-04-20 |
| Проектные документы BuildingClient: API жильца и интегратора (`my-panels`, `vms-link`) | v6qa, коммит `ef5e4fb`, папка `UX/`; разбор — [[07 - Сверка с проектными документами BuildingClient - 2026-12-08\|0002/07]] | 2026-08-17 |
| Стенд | `https://axxonnet.test`, сервис `ac_sipmanager` с заглушкой Kamailio, без ключей APNS/FCM | GET-запросы 2026-11-27; база, данные и ответ поиска интеграторов — по описанию стенда |

Ссылки на код ниже даны так: `sipmanager/…:строка` — файл в axxoncloudgo на `a93399952`; `kamailio.cfg:строка` — `kamailio/kamailio.cfg` в репозитории Kamailio на `3d21855`.

**Устаревшая копия `NEW/sipmanager`.** Она старее ветки облака и устроена иначе: точка входа `cmd/main.go`, свой клиент backend (`client/backend_client.go`), свой Dockerfile с `HEALTHCHECK` и бинарником в `/usr/local/bin`, права проверяет по старым флагам `CanManageSip`/`CanViewSip` (`service/service.go:161`, `:226`). Описание ниже к ней не относится.

---

## Место в системе

```text
Портал облака (раздел SIP) / мобильное приложение
        │  REST + JWT облака
        ▼
sipmanager :9010  ── S2S HTTP ──▶ backend облака (проверка JWT, пользователи)
   │   │
   │   └── Postgres (та же база, что у backend; свои таблицы sip_*)
   │   └── APNS (VoIP push) / FCM
   │
   │  HTTP :8080 (создать / удалить / статус учётки)
   ▼
Kamailio  ── SIP :5060 ──  панели и SIP-клиенты
   │
   └── на первый INVITE: HTTP POST {sipmanager}/calls
```

- Kamailio — отдельный процесс в своём контейнере, не библиотека. sipmanager ходит к нему только по HTTP через `net/http` (`sipmanager/service/clients/kamailio.go:53-63`). JSON-RPC, MI, сокетов и SIP-стека в sipmanager нет.
- Обратно Kamailio вызывает sipmanager асинхронно: `http_async_query` на `{sipmanager.api_url}/calls` при первом INVITE (`kamailio.cfg:361-366`, `:1201-1231`). Адрес по умолчанию в конфиге — `http://172.18.0.3:9010/api/v1/sipmanager` (`kamailio.cfg:178`).
- База: в `tools/env/dev.env:1280` у sipmanager та же строка подключения, что у backend (`:258`) — общая Postgres. Таблицы миграций свои: `sipmanager_gorp_migrations` (`sipmanager/store/store.go:92`). На стенде иначе: у sipmanager отдельная база `sipmanager` в том же сервере Postgres (контейнер `ac_db`), по описанию стенда, раздел «Данные».
- Развёртывание: сервис `sipmanager` в swarm-стеке облака, образ `ac/sipmanager`, порт `9010:9010` опубликован (`tools/compose/anticonsul-ac.docker-stack.yml:208-214`). Внешний nginx облака проксирует весь префикс `/api/v1/sipmanager/` на `sipmanager:9010` (`tools/docker/nginx.anticonsul.conf:53-56`, `:217-221`; `nginx.ssl.conf:211-214`; `nginx.vms.conf:181-184`).
- Сборка: локально — `make build-sipmanager` (`local.mk:163-166`); в CI-целях основного `Makefile` бинарник и образ уже собираются и выгружаются: `bs-build-images` (`Makefile:400`, `:417` — `docker build … -t ac/sipmanager`), `bs-export-images` (`:443` — `sipmanager.img`), `build-server` и `build-base-binaries` (`:528`, `:536`). Нет манифестов для production (Helm, Kubernetes, systemd), HA и балансировки.

Kamailio подробно — [[03 - Состояние Kamailio|40/03]], подключение к облаку и порталу — [[04 - Состояние интеграции облака и sipmanager|40/04]].

---

## Структура кода

| Слой | Файл | Что делает |
|---|---|---|
| Точка входа | `sipmanager/cmd/sipmanager/main.go` | читает env, логгер, `service.New`, HTTP-сервер на `SIPMANAGER_PORT`, остановка по SIGINT/SIGTERM за 5 с (`:21-52`) |
| Конфигурация | `sipmanager/config/config.go` | 16 параметров из env (таблица ниже) |
| HTTP | `sipmanager/handlers/handlers.go` + `handlers/boilerplate/*` | Gin, код маршрутов сгенерирован oapi-codegen из swagger (`local.mk:274-279`); база URL `/api/v1/sipmanager` (`handlers.go:80-82`) |
| Логика | `sipmanager/service/service.go` | права, создание и удаление учёток, дерево, общий доступ, подписка на push, входящий звонок, статус |
| Хранилище | `sipmanager/store/store.go`, `store/migrations/001…005` | Postgres через pgx + dat; миграции накатываются при старте (`store.go:55-58`, `:86-101`) |
| Kamailio | `sipmanager/service/clients/kamailio.go`, `fake_kamailio.go` | HTTP-клиент и заглушка |
| Push | `sipmanager/push/push_service.go` | APNS (VoIP) и FCM |
| Образ | `sipmanager/Dockerfile` | `alpine:3.9.2`, бинарник `/bin/sipmanager` (`:1-8`) |

Клиент backend берётся общий из облака: `handler/rest/client.NewBackendClientV1AndS2s` (`sipmanager/service/service.go:108`). Тесты есть (`service/service_test.go` — 18 тестов, `store/store_test.go`, `clients/kamailio_test.go`); при подготовке документа не запускались.

---

## Модель данных

Пять миграций, все в `sipmanager/store/migrations/`.

| Таблица | Поля | Особенности |
|---|---|---|
| `sip_panels` (001) | `id uuid`, `integrator_id`, `sip_number`, `password`, `realm`, `history_time` | номер из общей последовательности `sip_number_sequence` (`001:2`, `:8`); уникальность `(realm, sip_number)` среди живых (`001:16`) |
| `sip_accounts` (002) | то же + `email` | номер из той же последовательности (`002:7`); **email уникален на всю базу** среди живых записей (`002:17`) |
| `sip_nodes` (003) | `id`, `path ltree`, `name`, `sip_id`, `sip_type` (`panel`/`account`), `integrator_id`, `history_time` | дерево папок; корень `path = '1'` без владельца создаётся миграцией (`003:20-23`) |
| `sip_device_subscriptions` (004) | `user_id`, `device_token`, `os`, `email`, `timezone`, `locale`, `created_at` | уникальность `(user_id, device_token)` (`004:14`) |
| `sip_shared_devices` (005) | `owner_id`, `shared_to_id`, `device_type` (`sip_panel`/`sip_account`), `sip_id` | кому владелец открыл панель или учётку (`005:2-16`) |

Что из этого следует:

- **Номера** панелей и учёток идут из одной последовательности без `START WITH`, то есть с 1. На стенде панель получила номер 1, учётка — 2 (описание стенда, раздел «Данные»).
- **Владелец** (`integrator_id`) — это id пользователя, который создал запись: `IntegratorID: userID` (`sipmanager/service/service.go:297`, `:476`). Другой пользователь той же организации чужие записи не видит, пока их не откроют ему через общий доступ.
- **Realm** зависит от владельца: `default.axxoncloud.local` для пользователя 1, иначе `integrator-{id}.axxoncloud.local` (`service.go:33-38`).
- **Пароль SIP** — 10 случайных символов (`service.go:299`, `:478`), хранится открытым текстом (`001:9`) и отдаётся в ответах API вместе с номером, realm и адресом SIP-сервера (`handlers.go:227-235`, `:352-361`).
- **Удаление мягкое**: ставится `history_time` (`store.go:270-280`, `:352-362`).
- **Понятий дома, подъезда, квартиры, помещения в модели нет.** Дерево — только папки с произвольными именами и листья «панель» / «учётка». Связи «панель — помещение» или «учётка — помещение» нет. Жилец = одна учётка = один email.

---

## Права

Каждый метод проверяет глобальные права пользователя из JWT, который backend облака подтверждает по S2S (`handlers.go:87-134`, `service.go:154-156`).

| Право | Имя в коде | Где нужно |
|---|---|---|
| просмотр | `sip.view` (`model/permissions/permissions.go:157`) | списки и чтение панелей, учёток, дерева, статус, `my-sip-account` — достаточно `sip.view` или `sip.manage` (например `service.go:227`, `:406`) |
| управление | `sip.manage` (`permissions.go:156`) | создание и удаление, дерево, общий доступ, список интеграторов **и подписка на push** (`service.go:162`) |

- Подписаться на push может только пользователь с `sip.manage` (`service.go:158-164`). Обычному жильцу без этого права подписка недоступна. Проект BuildingClient выдаёт жильцу только `canViewSip` (`sip.view`): с ним жилец получит свою учётку через `my-sip-account`, а на push не подпишется — 403 ([[07 - Сверка с проектными документами BuildingClient - 2026-12-08|0002/07]], 3.1).
- **`my-sip-account` различает два отказа** (`service.go:402-427`): нет ни `sip.view`, ни `sip.manage` — 403 (`:403-407`); право есть, а учётки с email вызывающего нет — 404 (`:419-422`). Приложение BuildingClient оба кода считает «домофон не подключён».
- **Дерево `trees/sip` жильцу не годится.** Дети каждого узла отбираются по id вызывающего как интегратора (`service.go:578`, `:589-593`; SQL — `store/store.go:455-470`). Жилец видит только общие узлы без владельца (`integrator_id IS NULL`) и то, что ему открыли через общий доступ. Поэтому путь Android-лаборатории — выбрать учётку из дерева SIP облака ([[02 - Состояние Android прототипа|40/02]]) — годится только записи интегратора, не жильцу.
- **Статус панели жильцу не годится:** realm строится из id вызывающего (`service.go:889`), у жильца он чужой, ответ будет «не в сети» (раздел «Статус панели» ниже).
- Список «интеграторов» для общего доступа backend строит по старым ключам ролей `viewSip`/`manageSip` (`handlers.go:598`, `:619`; `model/global-roles/perms.go:140-142`). Нужные для этого S2S-маршруты `users-by-permissions` есть в той же ветке облака (`model/urls.go:507-511`; вызовы — `handler/rest/client/backend_client.go:101-139`). На стенде backend из другой ветки, и, по описанию стенда (раздел «Не работает»), поиск интеграторов отвечает 500.
- Тот, кому открыли панель или учётку, с правом `sip.manage` может её и удалить: удаление ищет запись и среди открытых ему (`service.go:337`, `:994-1012`).

---

## API

База `/api/v1/sipmanager`. Описание — `sipmanager/api/sipmanager.swagger.yaml`, маршруты — `handlers/boilerplate/server.go:728-754`.

| Область | Метод и путь | Авторизация |
|---|---|---|
| Служебное | `GET /heartbeat`, `GET /swagger` (только при `SHOW_SWAGGER_API=true`, `handlers.go:139-158`) | нет |
| Панели | `GET /sip-panels`, `POST /sip-panels` (`parentNodeId`), `GET /sip-panels/{id}`, `DELETE /sip-panels/{id}` | JWT |
| Статус панели | `GET /sip-panels/status?sipNumber=` → `{sipNumber, online}` | JWT |
| Учётки | `GET /sip-accounts`, `POST /sip-accounts` (`email`, `parentNodeId`), `GET /sip-accounts/{id}`, `DELETE /sip-accounts/{id}` | JWT |
| Своя учётка | `GET /my-sip-account` — ищет учётку по email вызывающего (`service.go:410-428`); ответ — `id`, `email`, `sipNumber`, `password`, `realm`, `sipServerAddr` (`handlers.go:352-361`); нет права — 403, учётки нет — 404 | JWT + `sip.view` или `sip.manage` |
| Дерево | `GET /trees/sip`, `POST /trees/sip`, `POST /trees/sip/move`, `PATCH /trees/sip/{id}` (имя), `DELETE /trees/sip/{id}`, `GET /trees/sip/{id}/parents` | JWT |
| Общий доступ | `POST /panels/{sipAdminId}/share`, `…/unshare`, `POST /accounts/{sipAdminId}/share`, `…/unshare`, `GET /shared-devices` | JWT |
| Интеграторы | `GET /integrators`, `GET /integrators/search?name=` | JWT |
| Push | `POST /notifications/subscription` (`deviceToken`, `os`, `email`, `timezone`, `locale`) | JWT + `sip.manage` |
| Входящий звонок | `POST /calls` (`sipNumber`, `callerNumber`, `callId`), помечен `x-internal` | **нет** (`server.go:730`; в `sipmanager.swagger.yaml:876-925` у `/calls` нет `security`) |

Всего 27 маршрутов. `/health` нет; на стенде `GET /heartbeat` отвечает 200, `GET /health` — 404, `GET /sip-panels` без токена — 401.

`/calls` открыт без авторизации и доступен двумя путями: напрямую через опубликованный порт 9010 и через внешний nginx облака, который проксирует весь `/api/v1/sipmanager/`, вместе с `/calls` (`nginx.anticonsul.conf:217-221`). Поэтому вызвать push на учётку по её номеру может любой, у кого есть доступ к публичному адресу облака. Ограничений по сети нет ни в sipmanager, ни в nginx. На стенде тот же прокси отвечает: `GET https://axxonnet.test/api/v1/sipmanager/heartbeat` — 200; сам `POST /calls` на стенде не вызывался.

WebSocket, SSE и других каналов событий нет: только REST.

---

## Основные сценарии

### Создание панели или учётки

`service.go:280-326` (панель), `:449-505` (учётка):

1. проверка `sip.manage`; для учётки — что email ещё не занят (`:459-466`);
2. в одной транзакции БД: запись в `sip_panels` / `sip_accounts`, узел в `sip_nodes` (имя `panel-{номер}` или email);
3. последним шагом той же транзакции — `POST /api/subscriber/create` в Kamailio. Ошибка Kamailio откатывает запись в БД.

Удаление (`:328-368`, `:507-550`) идёт так же: мягкое удаление, удаление узла, затем `POST /api/subscriber/delete`. Push-подписки по email удалённой учётки остаются.

Транзакция держится открытой на время HTTP-запроса к Kamailio (таймаут 5 с, `clients/kamailio.go:53-63`). Ошибка вызова откатывает транзакцию, успех фиксирует её (`store.go:140-148`). Поэтому любой сбой между действием Kamailio и фиксацией оставляет sipmanager и Kamailio разными:

- при создании Kamailio завёл учётку, но ответ не уложился в 5 с (`clients/kamailio.go:150-153`) или не прошла фиксация — учётка есть в Kamailio, а в sipmanager записи нет;
- при удалении (`service.go:538-541`) Kamailio учётку удалил, а фиксация не прошла или ответ опоздал — запись в sipmanager жива, а в Kamailio учётки нет.

Повтора, очереди и сверки нет.

### Статус панели

`service.go:881-897`: realm вычисляется из id **вызывающего** пользователя (`:889`), а не берётся из записи панели. Запись панели в базе при этом не читается вовсе, права на конкретную панель не проверяются: достаточно `sip.view`, и запрос уходит в Kamailio по любому номеру в своём realm. Для панели, которую открыл другой владелец, запрос уйдёт с чужим realm, и Kamailio ответит, что такой учётки нет — то есть «не в сети». Онлайн = Kamailio вернул `registered: true` (`clients/kamailio.go:164-196`). С заглушкой Kamailio статус всегда «в сети» (`fake_kamailio.go:38-43`). По той же причине метод не годится для жильца: realm жильца не совпадает с realm панели интегратора, и любая панель будет «не в сети». Поле `online` в будущем `my-panels` нужно считать по realm из записи панели.

### Подписка на push

`service.go:158-193`, `store.go:739-777`:

1. сервер ищет подписки по **email из тела запроса**, а не по пользователю из JWT;
2. если подписок по этому email нет — вставляет строку;
3. если есть — обновляет `device_token` и `os` **во всех строках с этим email** (`store.go:750-760`).

Итог: на один email — одно устройство. Второй телефон с тем же email перезаписывает токен первого, и push уходит только на последний подписавшийся. Отписки нет. `timezone` и `locale` сохраняются, но нигде не используются.

Email из тела не сверяется с вызывающим: обработчик передаёт `request.Body.Email` (`handlers.go:501`), сервис проверяет только `sip.manage` (`service.go:158-190`). Значит, любой пользователь с `sip.manage` может подписать свой телефон на чужой email. Он перезапишет `device_token` во всех строках этого email и будет получать push о звонках чужого жильца, а у владельца push пропадут.

В проверенных клиентах этот эндпоинт никто не вызывает. В apple-v5 (`dev`, `8b2183c`) обращений к sipmanager нет; вызовы `/notifications/subscription` там идут в другой API (`Packages/ApiNext/Sources/ApiNext/Next/NextNotifications+Api.swift:7-13`, с `DELETE`, которого у sipmanager нет). В исходниках android-intercom (`219e934`) прямых обращений к sipmanager нет; закрытая библиотека облачного клиента, по строкам её классов, ходит в `trees/sip`, `{type}/{id}` и `notifications/subscription` ([[02 - Состояние Android прототипа|40/02]]), то есть учётку берёт из дерева интегратора. Поэтому цепочка «подписка → `/calls` → push» по коду клиентов не собрана, подробнее — [[01 - Состояние iOS прототипа|40/01]]. Для Android domofon не проверено: нет доступа к репозиторию.

### Входящий звонок

```text
панель ──INVITE sip:{номер}@{realm}──▶ Kamailio
Kamailio (первый INVITE, без To-tag) ──async POST /calls──▶ sipmanager
   {"sipNumber": $rU, "callerNumber": "$fU", "callId": "$ci"}   (kamailio.cfg:1201-1231)
sipmanager:
   1. учётка по номеру — только в sip_accounts, без учёта realm (store.go:779-795)
   2. подписки по email этой учётки (service.go:205)
   3. push на каждую подписку; ошибки только пишутся в журнал (service.go:210-218)
   4. ответ 200
Kamailio параллельно маршрутизирует INVITE зарегистрированному SIP-клиенту
```

- Если номер принадлежит панели, а не учётке, sipmanager отвечает 404, Kamailio пишет ошибку в журнал (`kamailio.cfg:1235-1242`).
- 200 возвращается, даже если ни один push не ушёл.
- Звонок нигде не сохраняется: таблицы звонков нет.
- В вызове нет данных о помещении или панели — только номер звонящего и Call-ID.

---

## Push

`sipmanager/push/push_service.go`.

| ОС в подписке | Куда | Содержимое |
|---|---|---|
| `ios` | APNS production, VoIP push (`PushTypeVOIP`), topic из `SIPMANAGER_APNS_TOPIC` | `aps.content-available=1`, `type=incoming_call`, `from-uri` и `display-name` = номер звонящего, `call-id` (`:94-116`) |
| `ios.dev` | APNS sandbox, то же (`:118-124`; `sipmanager/model/model.go:86-96`) | то же |
| любая другая | FCM, `priority: high`, только data | `type=incoming_call`, `caller`, `call-id` (`:138-149`) |

- Ошибка разбора ключа APNS игнорируется (`:36`); ошибка создания клиента FCM тоже — клиент просто остаётся пустым (`:51-68`). Отправка в FCM вызывает его без проверки (`:151`), поэтому первый же звонок на учётку с Android-подпиской при пустом клиенте, по коду, кончится паникой. Её перехватывает общая прослойка журнала из библиотеки `go-util`, которой обёрнут Gin (`handlers.go:71-78`; `go-util` v0.11.1, `middleware.go:175-185`): процесс живёт, `/calls` отвечает 500, остальные подписки этого email push уже не получают, Kamailio пишет ошибку в журнал. На стенде не проверено.
- Все параметры APNS и FCM обязательны: при пустом значении сервис не стартует (`config/config.go:38-43`, `util/envutil/env_utils.go:95-101`). На стенде стоят заглушки, push не уходят.
- Как приложения обрабатывают эти push — [[01 - Состояние iOS прототипа|40/01]] и [[02 - Состояние Android прототипа|40/02]]. Доставка push и приём звонка из фона на стенде **не проверены**: на нём нет Kamailio и ключей APNS/FCM.

---

## Клиент Kamailio

`sipmanager/service/clients/kamailio.go`. HTTP-клиент с таймаутом 5 с (`:53-63`), три метода интерфейса (`service/service.go:90-94`):

| Метод | Запрос в Kamailio |
|---|---|
| `SaveSubscriber(domain, username, password)` | `POST /api/subscriber/create` `{"domain","username","password"}` (`:65-86`) |
| `DeleteSubscriber(username, domain)` | `POST /api/subscriber/delete` `{"domain","username"}` (`:88-102`) |
| `GetSubscriberStatus(username, domain)` | `GET /api/subscriber/status/{username}/{domain}`, ответ `exists`, `registered`, `contact`, `userAgent`, `expiresAt`, `lastSeen` (`:42-51`, `:164-196`) |

Пример: `POST http://kamailio:8080/api/subscriber/create` с телом `{"domain":"integrator-5.axxoncloud.local","username":"1","password":"…"}`.

- POST-запросы не передают контекст запроса (`:143`): отмена входящего запроса их не прерывает.
- Структура `InitiateCallRequest` (`:37-40`) и метод `InitiateCall` у заглушки (`fake_kamailio.go:33-36`) есть, но в интерфейсе метода нет и никто его не вызывает.
- HTTP API Kamailio на 8080 авторизации не требует: проверяется только порт (`kamailio.cfg:1013-1021`). Реализован он в `kamailio.cfg`, подробно — [[03 - Состояние Kamailio|40/03]].
- Заглушка (`SIPMANAGER_RUN_WITHOUT_SIP_SERVER=true`) на всё отвечает успехом и «в сети» (`fake_kamailio.go`); так поднят стенд.

---

## Конфигурация

`sipmanager/config/config.go:26-45`. «Обязательно» — без значения сервис падает при старте.

| Переменная | По умолчанию | Назначение |
|---|---|---|
| `SIPMANAGER_PORT` | 9010 | порт HTTP |
| `HOSTNAME` | `host` | имя в журнале |
| `SIPMANAGER_BACKEND_ADDR` | обязательно | backend облака (в `dev.env` — `backend:8000`) |
| `SIPMANAGER_SIP_SERVER_ADDR` | обязательно | адрес SIP-сервера, который отдаётся клиентам в учётке |
| `SIPMANAGER_DB_URL` | обязательно | Postgres |
| `SIPMANAGER_KAMAILIO_HTTP_API_URL` | обязательно | HTTP API Kamailio (`http://kamailio:8080`) |
| `SIPMANAGER_LOG_DIR`, `SIPMANAGER_LOG_LEVEL` | пусто, `debug` | журнал |
| `SHOW_SWAGGER_API` | `false` | отдавать ли `/swagger` |
| `SIPMANAGER_RUN_WITHOUT_SIP_SERVER` | `false` | заглушка вместо Kamailio |
| `SIPMANAGER_APNS_KEY_ID`, `_TEAM_ID`, `_AUTH_KEY`, `_BUNDLE_ID`, `_TOPIC` | обязательно | APNS |
| `SIPMANAGER_FCM_CREDENTIALS_PATH` | обязательно | файл сервисного аккаунта FCM |

Примеры значений — `tools/env/dev.env:1264-1308`, `tools/env/local-testing.env:126-170` (в последнем заглушка Kamailio включена).

---

## Чего в sipmanager нет

| Чего нет | Основание |
|---|---|
| Событий наружу (WebSocket, SSE, шина) | в коде нет ни одного такого клиента или маршрута; маршруты — `server.go:728-754` |
| Управления звонком: исходящий вызов, отбой, перевод, открытие двери | в интерфейсе `KamailioClient` три метода (`service.go:90-94`); в Kamailio `POST /api/call/initiate` — заготовка, которая только пишет в журнал (`kamailio.cfg:1312-1315`, `:1720-1743`), sipmanager её не вызывает |
| Журнала звонков | таблицы нет; `/calls` ничего не сохраняет (`service.go:195-221`) |
| Привязки к камере, RTSP, каналу VMS | в модели и API нет; клиент BuildingClient её уже ждёт в ответе `my-panels` (поле `vmsLink`: `domainId`, `cameraAccessPoint`; `v6` `Env/SipEnv/Sources/SipEnv/SipPanel.swift:3-11`) |
| API жильца, кроме своей учётки и подписки | `my-panels` и `my-premises` нет ни в одной ветке axxoncloudgo; маршруты — `server.go:728-754` |
| Outbox, повторов, сверки с Kamailio | вызов Kamailio — последний шаг транзакции, без очереди и фоновых задач |
| Нескольких устройств на жильца | подписка перезаписывается по email (`store.go:750-760`) |
| Модели дома и помещений | только папки и листья (`003`, `sipmanager/model/model.go:53-63`) |
| Авторизации и сетевого ограничения на `/calls` | `server.go:730`; внешний nginx проксирует `/api/v1/sipmanager/` целиком (`nginx.anticonsul.conf:217-221`) |
| Проверки, что email подписки принадлежит вызывающему | `handlers.go:501`, `service.go:158-190` |
| HA, балансировки, production-манифестов | один сервис в swarm-стеке (`anticonsul-ac.docker-stack.yml:208-214`); сборка бинарника и образа в CI есть (`Makefile:400-443`) |
| Влития в develop облака | на `origin/develop` `00462998c` папки `sipmanager/` нет |

---

## Целевая модель жильца (требование)

Это требование этапа 1, а не описание кода. Сейчас в коде модель «учётка = email = одно устройство» (разделы выше). Модель согласована с моделью помещений из [[10 - Модель географии, помещений и панелей|40/10]] и [[02 - Концепция интегрированной цифровой экосистемы управления МКД (v2)|Концепцией]].

**Сущности**

| Сущность | Что это | Ключевые поля |
|---|---|---|
| Человек | тот, кто входит в приложение | email — уникален на всю базу |
| Членство | связь «человек — помещение» | помещение, роль (владелец, член семьи, арендатор, гость), срок действия |
| Устройство | телефон или планшет | push-токен, ОС; связь «человек — устройство» многие ко многим |
| SIP-учётка | выдаётся **на устройство** | номер, пароль, realm; отключается отдельно |

**Правила**

- Гости и временный доступ — то же членство со сроком.
- На одном телефоне можно держать несколько записей; приложение работает с несколькими учётными записями сразу.
- Потерянный телефон отключается отдельно: его SIP-учётка и push-токен снимаются, остальные устройства работают.
- Звонок: панель набирает код вызова помещения → сервер находит всех людей с действующим членством → вызов и push уходят на все их устройства. Вызов несёт, в какое помещение звонят; экран звонка это показывает. Kamailio находит учётки по таблице «панель + код», которую готовит sipmanager ([[04 - Вызов по коду помещения|20/04]]).
- Номер выдаётся на всё облако, а не на интегратора: email учётки уникален на всю базу (`store/migrations/002_add_sip_accounts_table.sql:17`). Это ответ на вопрос проекта BuildingClient «один email — один номер на облако или на интегратора?» ([[07 - Сверка с проектными документами BuildingClient - 2026-12-08|0002/07]], 4.1). В целевой модели уникален email человека, а учётки выдаются на устройства.
- Несколько email у одного человека — это несколько людей в системе. Каждый со своими членствами и устройствами, но общего списка помещений, общей истории и общей блокировки нет. Связывание записей можно добавить позже поверх модели; в этап 1 не входит.

**Что это требует от sipmanager (нужно сделать)**

- таблицы помещений с кодом вызова, членств, устройств; SIP-учётка на устройство вместо учётки на email;
- таблица маршрутов «панель + код → учётки устройств» в базе Kamailio и её пересчёт при каждом изменении членств, устройств, кодов, зон и блокировок; `/calls` и push — по панели и коду, а не по SIP-номеру учётки ([[04 - Вызов по коду помещения|20/04]]);
- миграция данных: нынешняя учётка → человек + устройство;
- маршрутизация звонка по коду помещения: на стороне Kamailio — вызов на все учётки устройств (форкинг), на стороне sipmanager — push на все устройства всех действующих членств;
- подписка на push по устройству и пользователю из JWT, а не по email из тела; отписка; право на подписку для жильца без `sip.manage`;
- в push и в данных вызова — помещение и панель;
- API для приложения: список помещений человека, устройства, отключение устройства;
- **«мои панели» (`GET my-panels`)**, которого уже ждёт BuildingClient: панели, в зону обслуживания которых входит помещение с действующим членством вызывающего ([[10 - Модель географии, помещений и панелей|40/10]], §4). Поля — по контракту клиента: `sipPanelId`, `displayName`, `sipNumber`, `mountPath` (путь в доме), `online`, `vmsLink` (`v6` `Env/SipEnv/Sources/SipEnv/SipPanel.swift:13-21`). `online` — по realm из записи панели, а не вызывающего;
- **связь панели с камерой и реле VMS** — API интегратора `sip-panels/{id}/vms-link` (домен VMS, точка доступа камеры) по проекту BuildingClient; при удалении панели связь удаляется вместе с ней. Где связь хранится в модели — открытый вопрос [[10 - Модель географии, помещений и панелей|40/10]] ([[07 - Сверка с проектными документами BuildingClient - 2026-12-08|0002/07]], 5.1);
- `my-sip-account` — с учётом учётки на устройство: какой учётке отвечать, если у человека несколько устройств.

Оценка этих работ — [[04 - Оценка трудозатрат - МКД|10/04]], готовность — [[05 - Готовность решения - 2026-11-27|10/05]].

---

## Не проверено

- **Живой звонок и push** — на стенде заглушка Kamailio и нет ключей APNS/FCM. Нужен стенд с Kamailio и ключами.
- **Поведение Android-приложения domofon** при получении push — нет доступа к репозиторию.
- **Тесты** sipmanager не запускались.
- **Общий доступ и поиск интеграторов** на стенде — backend стенда из другой ветки облака, маршруты `users-by-permissions` отвечают 500 (по описанию стенда).
- **Паника при пустом клиенте FCM** — вывод только по коду, не запускалось.

---

## Ссылки

- [[03 - Состояние Kamailio|40/03 — Состояние Kamailio]]
- [[04 - Состояние интеграции облака и sipmanager|40/04 — Интеграция облака и sipmanager]]
- [[01 - Состояние iOS прототипа|40/01 — iOS]] · [[02 - Состояние Android прототипа|40/02 — Android]]
- [[10 - Модель географии, помещений и панелей|40/10 — Модель географии, помещений и панелей]]
- [[03 - Открытие двери - DTMF и HTTP-unlock|30/03 — Открытие двери]]
- [[02 - Концепция интегрированной цифровой экосистемы управления МКД (v2)|Концепция v2]]
- [[04 - Оценка трудозатрат - МКД|10/04 — Оценка трудозатрат]] · [[05 - Готовность решения - 2026-11-27|10/05 — Готовность решения]]
