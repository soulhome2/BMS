---
вид: актуальный
дата: 2026-12-08
---

# Состояние интеграции облака и sipmanager

> **Статус:** описание по коду · **Дата:** 2026-11-27, обновлено 2026-12-08
> **Предмет:** как сервис sipmanager подключён к облаку AxxonNet: вход и права, служебные (S2S) запросы к backend, nginx, раздел SIP портала, пункт меню.
> **Вердикт:** облачная часть SIP собрана и работает, но только в ветке облака `feature/sipmanager_microservice`, в `develop` она не влита. По сути это выдача SIP-учёток и push при звонке, а не админка домофонии. В разделе SIP портала нечего настраивать: номер, пароль и realm генерирует сервер. Открытия двери, видео с панели, журнала звонков, связи с устройствами и доменами облака нет.

---

## Исходники

| Что | Репозиторий | Ветка | Коммит, дата |
|---|---|---|---|
| sipmanager, **главная версия** | `PROJ/axxoncloudgo`, папка `sipmanager/` | `feature/sipmanager_microservice` | `a93399952`, 2026-10-06 |
| Облако, с чем сравнивали | `PROJ/axxoncloudgo` | `origin/develop` | `00462998c`, 2026-11-26 |
| sipmanager, устаревшая копия | `NEW/sipmanager` | `master` | `85dc81e`, 2026-07-09 |
| Портал, раздел SIP | `PROJ/axxoncloud-ui` | `feature/im_operator` (по разделу SIP совпадает с `origin/develop` `20f3fffa6`, 2026-11-19) | `3e9c64cec`, 2026-11-12; последний коммит по разделу SIP — `43759fb1c`, 2026-08-12 |
| Меню облака | `NEW/axxon-web`, `packages/cloud-menu` | `feature/im_operator` (пункт SIP есть и в `origin/master`) | `04ebeb1`, 2026-11-12 |
| SIP-сервер (только место вызова sipmanager) | `NEW/kamailio` | `main` | `3d21855`, 2026-11-12 |
| Стенд | локальный `https://axxonnet.test`, раздел `/sip` | | проверено 2026-11-27, только GET |

Ниже сокращения: `sm` — папка `sipmanager/` ветки облака, `ac` — корень той же ветки axxoncloudgo, `ui` — axxoncloud-ui, `menu` — `axxon-web/packages/cloud-menu`, `old` — отдельный репозиторий `NEW/sipmanager`.

Подробное устройство самого сервиса (модель данных, таблицы, push) — [40/06](06%20-%20Устройство%20SIPManager.md). Kamailio — [40/03](03%20-%20Состояние%20Kamailio.md).

---

## 1. Схема подключения

```text
Браузер ── портал axxoncloud-ui, страница /sip
   │  REST, Authorization: Bearer <токен портала>
   ▼
nginx  location /api/v1/sipmanager/  →  sipmanager:9010
   ▼
sipmanager (Go, gin, код из oapi-codegen)
   ├── backend облака, S2S:
   │     POST /api/v1/auth/introspect-user-token  — кто пользователь и его права
   │     GET  /ac/v1/users-by-ids, /users-by-permissions[/search]
   ├── своя Postgres (дерево, панели, аккаунты, подписки на push, общий доступ)
   ├── Kamailio HTTP API — создать и удалить абонента, статус
   └── push APNS (VoIP) и FCM

Kamailio (входящий INVITE) → POST /api/v1/sipmanager/calls → push по подпискам абонента
```

Основания:

- базовый путь API — `/api/v1/sipmanager`: `sm` handlers/handlers.go:80-82; маршруты — `sm` handlers/boilerplate/server.go:728-754;
- проверка токена: `sm` handlers/handlers.go:87-114 берёт токен из заголовка `Authorization` и вызывает backend `POST /api/v1/auth/introspect-user-token` (`ac` handler/rest/client/backend_client.go:178-188);
- S2S к backend: `ac` handler/rest/client/backend_client.go:101-172 (`/ac/v1/users-by-permissions`, `/users-by-permissions/search`, `/users-by-ids`);
- вызовы Kamailio: `sm` service/clients/kamailio.go:80, :96, :167 (`/api/subscriber/create`, `/delete`, `/status/{user}/{domain}`). Других методов Kamailio sipmanager не вызывает;
- Kamailio сам зовёт sipmanager при звонке: `NEW/kamailio` kamailio/kamailio.cfg:1218 (`api_url + "/calls"`), асинхронно через `http_async_query` (там же, :1230);
- push: `sm` push/push_service.go:70-81 (клиенты APNS production и sandbox, FCM), :111-115 (тип push — VoIP).

---

## 2. Что ветка `feature/sipmanager_microservice` добавляет в облако

Ветка живёт с 2024-07-01. Последняя работа по функциям сервиса — `f3a6efd8d` (2025-10-30, push iOS sandbox). После него в ветке, но не в `develop` (`git log a93399952 --not origin/develop`):

- `a82446dca` (2026-03-23) — Go 1.22 → 1.24 в отладочных Dockerfile облака и в `vsaasmanager/Dockerfile`; сборку sipmanager он не трогает;
- `97bf6648f` (2026-04-02, «add proxy for local») — весь маршрут nginx для sipmanager: `upstream sipmanager-up` и `location /api/v1/sipmanager/` в трёх конфигурациях nginx (+39 строк);
- `42c8fad65` и `a93399952` (оба 2026-10-06) — подтягивание `develop`; в первом из них проверка прав сервиса переведена на новые имена (раздел 3).

`git merge-base --is-ancestor a93399952 origin/develop` — ветка **не влита**. Общая точка с develop — `4825a645b` (2026-10-01). Вне папки `sipmanager/` ветка меняет 32 файла (+1411/−53 строки). Главное:

| Что | Где в ветке | В `develop` |
|---|---|---|
| Сборка бинарника и образа `ac/sipmanager` для Bamboo | `ac` Makefile:400, :417, :443 (`sipmanager.img`) | нет |
| Локальные цели `build-sipmanager`, `redeploy-sipmanager`, генерация кода `gen-bp-sipmanager` | `ac` local.mk:54-55, :163-166, :274-279 | нет |
| Сервис `sipmanager` в стеке Swarm, сеть `ac`, порт 9010 опубликован на хосте, общий env-файл | `ac` tools/compose/anticonsul-ac.docker-stack.yml:208-214 (порт — :212-213) | нет |
| Блок `SIPMANAGER_*` в env | `ac` tools/env/dev.env:1265 и далее, `local-testing.env` | нет |
| nginx: `upstream sipmanager-up` и `location /api/v1/sipmanager/` (коммит `97bf6648f`) | `ac` tools/docker/nginx.ssl.conf:53-55, :211-216; nginx.vms.conf:48-50, :181-184; nginx.anticonsul.conf:53-55, :217-220 | нет |
| S2S-маршруты backend: `GET /ac/v1/users-by-ids`, `/users-by-permissions`, `/users-by-permissions/search` | `ac` handler/s2s/init.go:107-109; model/urls.go:502-511; handler/rest/user_handler.go:240-290; store/postgres/user_service_queries.go:1972-2050 | нет |
| `CanManageSip()` / `CanViewSip()` у глобальной роли | `ac` model/global-roles/global_roles.go:266-272 | нет |
| Права `sip.view`, `sip.manage` в каталоге и перевод старых имён `viewSip`/`manageSip` | `ac` model/permissions/permissions.go:156-157, :513-520; model/global-roles/perms_v2.go:80-81 | **есть** (origin/develop: permissions.go:160-161, perms_v2.go:79-80) |

Значит, из всей интеграции в `develop` есть только сами имена прав. Сервиса, маршрутов nginx, сборки образа и S2S-маршрутов там нет. Слияние ветки в `develop` и выпуск — отдельная работа ([оценка 10/04](../../0002%20-%20Аналитика%20и%20оценки/04%20-%20Оценка%20трудозатрат%20-%20МКД.md)).

nginx пропускает в сервис весь префикс `/api/v1/sipmanager/` без ограничений (`ac` tools/docker/nginx.ssl.conf:211-216). Поэтому `POST /calls`, который по коду принимается без входа пользователя (`sm` handlers/boilerplate/server.go:730), снаружи тоже доступен. Кроме того, стек Swarm публикует порт 9010 сервиса на хосте (`ac` tools/compose/anticonsul-ac.docker-stack.yml:212-213), так что к `/calls` можно обратиться и напрямую, мимо nginx. Запросом на стенде это не проверялось (только GET).

---

## 3. Вход и права

**Токен.** Только из заголовка `Authorization`, с префиксом `Bearer ` или без него: префикс отрезается, если есть (`sm` handlers/handlers.go:102-105 → `ac` util/httputils/httputils.go:258-266). Middleware на каждый запрос зовёт `introspect-user-token` и кладёт ответ в контекст (`sm` handlers/handlers.go:87-99). Без входа работают только `/calls`, `/heartbeat`, `/swagger` (`sm` handlers/boilerplate/server.go:730-731, :748); `/swagger` отдаёт описание API только при `SHOW_SWAGGER_API=true`, по умолчанию — 404 (`sm` handlers/handlers.go:141-143, config/config.go:36).

**Права.** Проверка — в сервисном слое, по новым именам `sip.view` и `sip.manage` через `permissions.IsHasPerm(...)`. Старые проверки `CanManageSip`/`CanViewSip` заменены на неё в коммите `42c8fad65` (2026-10-06, подтягивание `develop`). Что требует каждое действие:

| Действие | Нужно | Код |
|---|---|---|
| Просмотр дерева, панелей, аккаунтов, статуса панели | `sip.view` или `sip.manage` | `sm` service/service.go:227, :885 |
| Создание и удаление панелей, аккаунтов, папок | `sip.manage` | `sm` service/service.go:284, :453 |
| Общий доступ (share, unshare панелей и аккаунтов) | `sip.manage` | `sm` service/service.go:911 (`shareSipDevices`), :947, :969 |
| Поиск интеграторов, `shared-devices` | `sip.manage` | `sm` service/service.go:1038, :1054, :1067 |
| Свой SIP-аккаунт (`GET /my-sip-account`) | `sip.view` или `sip.manage`; нет права — 403, учётки нет — 404 | `sm` service/service.go:403-407, :419-422 |
| Подписка телефона на push (`POST /notifications/subscription`) | **`sip.manage`** | `sm` service/service.go:162 |

Отсюда факты о жильце:

- жилец — это пользователь облака с правом SIP; свой аккаунт ищется по email, который sipmanager берёт у backend по id пользователя через `users-by-ids` (`sm` service/service.go:410-418);
- чтобы телефон подписался на push, пользователю нужно право **управления** SIP, а не просмотра (`sm` service/service.go:162). Проект приложения BuildingClient выдаёт жильцу только `sip.view` (`canViewSip`): учётку жилец получит, а на push не подпишется ([0002/07](../../0002%20-%20Аналитика%20и%20оценки/07%20-%20Сверка%20с%20проектными%20документами%20BuildingClient%20-%202026-12-08.md), 3.1);
- дерево `trees/sip` и статус панели жильцу не годятся: дети узлов дерева отбираются по id вызывающего как интегратора, жилец видит только общие узлы и открытое ему (`sm` service/service.go:578, :589-593; store/store.go:455-470); realm в статусе панели строится из id вызывающего (`sm` service/service.go:889). Подробно — [40/06](06%20-%20Устройство%20SIPManager.md), раздел «Права»;
- email подписки на push берётся из тела запроса (`sm` handlers/handlers.go:501, `request.Body.Email`) и с email вошедшего пользователя не сверяется (`sm` service/service.go:158-193). Любой пользователь с `sip.manage` может подписать свой телефон на чужой email и получать push о чужих звонках.

**Поиск интеграторов передаёт старые имена прав.** Обработчики зовут backend со списком `viewSip`, `manageSip` (`sm` handlers/handlers.go:598, :619). Backend ищет их в старом JSON-поле `global_roles.permissions` (`ac` store/postgres/user_service_queries.go:2000, `gr.permissions ?| $1`), а новые права роли хранятся в отдельной таблице `global_role_permissions` (`ac` store/postgres/migrations/282_permissions_table.sql:28-33). Найдёт ли поиск роли, которым SIP выдали по-новому, — **не проверено**: на стенде этих S2S-маршрутов нет (раздел 6).

**Тип токена** (доступ, обновление, ссылка) sipmanager не проверяет: middleware принимает любой токен, который backend признал (`sm` handlers/handlers.go:102-114).

---

## 4. Раздел SIP портала

Код: `ui` app/components/Sip, app/containers/Sip, клиент app/api/sipmanager.ts (176 строк). По разделу SIP ветка портала совпадает с `origin/develop` (`git diff origin/develop HEAD` по этим путям пуст), то есть раздел в портале **влит**, в отличие от сервиса.

**Доступ.** Маршрут `/sip` обёрнут в `RedirectSipPage` (`ui` app/containers/Routes/index.tsx:620-628, :746). Страница открывается при `sip.view` или `sip.manage`, иначе — переход на `/` (`ui` app/containers/Routes/redirects/RedirectSipPage.tsx:7-43). Имена прав — `sip.view` и `sip.manage` (`ui` app/containers/UserCapabilities/constants.ts:60-61); в коде они так и называются `canViewSip`/`canManageSip` (там же, :116-117).

**Что умеет:**

- дерево папок слева, перенос перетаскиванием (`ui` app/components/Sip/index.tsx:156, Sidebar.tsx:159);
- создать, переименовать, перенести, удалить папку. Переименовать можно **только папку**, добавлять что-либо — только в папку и только с `sip.manage` (`ui` app/containers/Sip/index.tsx:69-72);
- добавить панель: в запросе только родительская папка (`ui` app/api/sipmanager.ts:76-81). Номер, пароль и realm генерирует сервер: realm — `integrator-<id пользователя>.axxoncloud.local`, для пользователя 1 — `default.axxoncloud.local` (`sm` service/service.go:33-37, :290-298); имя узла — `panel-<номер>` (там же, :309);
- добавить аккаунт жильца: то же плюс email (`sm` service/service.go:449-471);
- карточка только для чтения: статус панели «в сети / не в сети», SIP-номер, пароль, realm, email (у аккаунта), адрес SIP-сервера (`ui` app/components/Sip/Content.tsx:108-157);
- общий доступ к панелям и аккаунтам для другого интегратора: `POST /panels/{id}/share|unshare`, `POST /accounts/{id}/share|unshare`, поиск интеграторов по имени (`ui` app/api/sipmanager.ts:130-175).

**Чего нет:**

- изменения панели или аккаунта: в API нет PUT/PATCH для них (`sm` api/sipmanager.swagger.yaml:45-273, :274-499 — только get, post, delete);
- настроек сервиса: адрес SIP-сервера, Kamailio, ключи APNS/FCM — только переменные окружения (`sm` config/config.go:26-46);
- журнала звонков: в sipmanager нет API истории звонков (маршруты — `sm` handlers/boilerplate/server.go:728-754); история звонков по номеру абонента есть только во внутреннем HTTP API Kamailio: `/api/calls/{sipNumber}`, GET и DELETE (`NEW/kamailio` kamailio/kamailio.cfg:1291-1299, :1301-1309), портал его не вызывает;
- открытия двери, видео с панели, привязки камеры RTSP, звонка из браузера и WebRTC: в `ui` app/components/Sip и app/containers/Sip нет ни одного упоминания `door`, `unlock`, `rtsp`, `webrtc`, `calls`;
- связи с доменами, сайтами и деревом устройств облака: дерево SIP — своё, в своей базе (`sm` store/migrations/003_add_sip_nodes_table.sql);
- помещений и людей как сущностей: аккаунт — это SIP-номер, пароль, realm и email, причём email уникален — на один email один действующий SIP-аккаунт (`sm` store/migrations/002_add_sip_accounts_table.sql:2-18). При звонке push рассылается по всем записям подписки с этим email (`sm` service/service.go:196-219), но на деле на один email приходится одно устройство: если по email подписка уже есть, новая запись не создаётся, а `device_token` и ОС перезаписываются во всех записях этого email (`sm` service/service.go:172-186, store/store.go:750-759). Второй телефон затирает первый.

Статус панели портал запрашивает по одной панели (`ui` app/containers/Sip/panelsAndAccountsSagas.ts:66 → `GET /sip-panels/status?sipNumber=…`).

Модель, которую разделу SIP нужно получить на этапе 1 (география, помещения с кодом вызова, панели с местом и зоной обслуживания), описана в [40/10](../Прототип%20раздела%20SIP/10%20-%20Модель%20географии,%20помещений%20и%20панелей.md) и прототипе `prototypes/sip-setup/index.html`. В коде её нет.

---

## 5. Меню облака

Пункт SIP есть в `menu` src/widgets/AppMenu/ui/index.tsx:203-206: маршрут `sip`, подпись `page.sip`, виден при `sip.view` или `sip.manage` (там же, :85-86). Маршрут `/sip` — `menu` src/entities/routes/constants/index.ts:17, пространство прав `sip` — src/entities/user-capabilities/libs/index.ts:37. Тот же пункт есть в `origin/master` axxon-web. Страница открывается внутри портала, отдельного приложения у SIP нет.

---

## 6. Отдельный репозиторий `NEW/sipmanager` — устаревшая копия

Главная версия — папка `sipmanager/` в ветке облака. Отдельный репозиторий (19 коммитов, 14 без слияний, с 2025-12-04 по 2026-07-09) содержит тот же сервис с тем же набором путей API (21 путь в swagger в обоих), плюс свой Makefile, docker-compose, интеграционные тесты и документацию.

Отличие, из-за которого копия не работает с нынешним облаком, — проверка прав. Копия читает старые булевы поля `canManageSip`/`canViewSip` (`old` service/service.go:161; model/global-roles/perms.go:338-339). Backend облака в introspect отдаёт права списком: ответ разбирается в `auth.UserAccessControlDataByJWTResp` (`ac` handler/rest/client/backend_client.go:192), права в нём — `UserAuthData.Permissions` типа `GlobalPermissionsResp` (`ac` model/auth/auth.go:33-45; тип — model/permissions/permissions.go:37). Поля `canManageSip` нет ни в ветке, ни в `develop` (`git grep canManageSip` вне `sipmanager/` пуст). Значит, сама по себе копия проверку прав не пройдёт.

Сведение двух версий в одну входит в работу по слиянию.

---

## 7. Локальный стенд

Стенд — `https://axxonnet.test`, раздел `/sip`. sipmanager собран из `a93399952` и поднят отдельным сервисом Swarm `ac_sipmanager`, не в стеке облака. Как он поднят и как его убрать, описано в README развёртывания локального стенда.

Что видно 2026-11-27 (только GET):

| Проверка | Результат |
|---|---|
| `docker service ls` | `ac_sipmanager 1/1`, образ `alpine:3.20` (бинарник примонтирован) |
| `GET /api/v1/sipmanager/heartbeat` | 200 |
| `GET /api/v1/sipmanager/sip-panels` без токена | 401 `error.not.authenticated` |
| `GET /sip` | 200 |

Особенности стенда:

- Kamailio — встроенная заглушка: `SIPMANAGER_RUN_WITHOUT_SIP_SERVER=true` подставляет фальшивый клиент (`sm` service/service.go:117-119). Статус панели — от заглушки;
- ключей APNS/FCM нет, push не уходят;
- backend стенда собран из ветки облака без SIP, поэтому S2S `users-by-permissions` нет: поиск интеграторов и общий доступ отвечают 500;
- сборка портала на стенде не знала пространство прав `sip` и уводила с `/sip`; в собранный файл прав дописано `sip`. Список пространств прав в портале — `ui` app/utils/capabilities.ts:27-36: в локальной ветке `feature/im_operator` `sip` в нём нет, в `origin/develop` есть (`:34`, коммит `69743207b`, 2026-10-09). Видимо, архив на стенде собран без этого коммита; сборка из `develop` должна обойтись без правки (не проверено).

На стенде по README заведены папка «Дом 1», панель (номер 1) и аккаунт (номер 2). Под входом раздел на этот раз не открывался: проверены только ответы выше.

---

## 8. Что не проверено

| Что | Почему | Чего не хватает |
|---|---|---|
| Живой звонок: Kamailio → `/calls` → push → телефон | на стенде заглушка Kamailio и нет ключей push | стенд с настоящим Kamailio и ключами APNS/FCM |
| Поиск интеграторов и общий доступ | на стенде нет S2S-маршрутов | backend из ветки `feature/sipmanager_microservice` |
| Находит ли поиск интеграторов роли с правом SIP, выданным по-новому | см. раздел 3 | тот же backend и роль с `sip.manage` в новой таблице прав |
| Доступность `POST /calls` снаружи через nginx и напрямую на порт 9010 | вывод по конфигурации, POST на стенде не делали | разрешение на запись на стенде |
| Как мобильные приложения пользуются `my-sip-account` и `notifications/subscription` | вне этого документа; BuildingClient (v6) вызывает оба метода | см. [40/01](01%20-%20Состояние%20iOS%20прототипа.md), [40/02](02%20-%20Состояние%20Android%20прототипа.md); Android domofon — нет доступа к репозиторию |
| Боевой деплой sipmanager у заказчиков | репозиторий деплоя не разбирался в этом документе | репозиторий `IT/axxoncloud-deploy` |

---

## 9. Вывод

**Есть в коде:**

- сервис sipmanager в монорепо облака: свой образ, своя база, вход через `introspect-user-token`, права `sip.view`/`sip.manage`, маршрут nginx, S2S-запросы пользователей;
- раздел SIP портала и пункт меню — оба уже в основных ветках портала и меню;
- выдача SIP-учёток панелям и жильцам, запись абонента в Kamailio, push на телефон по входящему звонку.

**Нужно сделать:**

1. Влить ветку `feature/sipmanager_microservice` в `develop` облака (сервис, nginx, сборка, S2S-маршруты) и выпустить; убрать отдельный репозиторий как вторую версию.
2. Перевести поиск интеграторов на новые имена прав.
3. Решить, какое право нужно жильцу для подписки на push: сейчас это `sip.manage`. Email подписки брать из профиля вошедшего пользователя, а не из тела запроса.
3а. Сделать API жильца, которого ждёт BuildingClient: «мои панели» (`my-panels`) и связь панели с камерой и реле VMS (`vms-link`) — что именно, в [40/06](06%20-%20Устройство%20SIPManager.md), «Что это требует от sipmanager».
4. Перейти от «аккаунт = email» к модели жильца «человек — членство в помещении — устройство»: SIP-учётка выдаётся на устройство, подписка на push хранится по устройству, вызов и push уходят на все устройства всех людей с действующим членством в помещении. Сейчас на один email фактически одно устройство (раздел 4).
5. Закрыть `/calls` от внешних запросов: не публиковать порт 9010 наружу и не пропускать `/calls` через nginx либо проверять, что запрос пришёл от Kamailio.
6. Построить в разделе SIP модель этапа 1 из [40/10](../Прототип%20раздела%20SIP/10%20-%20Модель%20географии,%20помещений%20и%20панелей.md): помещения, код вызова, панели с параметрами, связь с устройствами облака.
7. Добавить то, что нужно для эксплуатации: открытие двери и камеру панели ([30/03](../../0004%20-%20Сводки%20по%20компонентам/03%20-%20Открытие%20двери%20-%20DTMF%20и%20HTTP-unlock.md)), журнал звонков ([30/04](../../0004%20-%20Сводки%20по%20компонентам/04%20-%20Аудит%20и%20журнал%20событий%20-%20текущее%20состояние.md)).

WebRTC и звонок из браузера на этапе 1 не нужны: ответ идёт с телефона или планшета по SIP.

---

## Ссылки

- [40/06 — Устройство SIPManager](06%20-%20Устройство%20SIPManager.md)
- [40/03 — Состояние Kamailio](03%20-%20Состояние%20Kamailio.md)
- [40/01 — iOS](01%20-%20Состояние%20iOS%20прототипа.md), [40/02 — Android](02%20-%20Состояние%20Android%20прототипа.md)
- [40/10 — Модель географии, помещений и панелей](../Прототип%20раздела%20SIP/10%20-%20Модель%20географии,%20помещений%20и%20панелей.md)
- [40/07 — Прототип WEBUI](../Прототип%20раздела%20SIP/07%20-%20Прототип%20WEBUI%20-%20настройка%20SIP.md)
- [Концепция v2](../../0001%20-%20ТЗ%20и%20Концепция/02%20-%20Концепция%20интегрированной%20цифровой%20экосистемы%20управления%20МКД%20%28v2%29.md)
- [10/04 — Оценка трудозатрат](../../0002%20-%20Аналитика%20и%20оценки/04%20-%20Оценка%20трудозатрат%20-%20МКД.md)
- [10/05 — Готовность решения](../../0002%20-%20Аналитика%20и%20оценки/05%20-%20Готовность%20решения%20-%202026-11-27.md)
