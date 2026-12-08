---
вид: актуальный
дата: 2026-12-01
---

# Состояние SIP-сервера Kamailio

> **Статус:** 🟢 актуально по коду · **Дата:** 2026-11-27, обновлено 2026-12-01 · **Предмет:** что умеет и как устроен SIP-сервер домофонии в репозитории `new/kamailio`
>
> **Краткий вердикт:** SIP-контур — это **Kamailio 5.7.6 + RTPEngine + Postgres 11**, собранные одним `docker-compose.yml` на один узел. Kamailio регистрирует абонентов, маршрутизирует вызовы, пропускает медиа через RTPEngine (обычный SIP/RTP, без TLS и SRTP), на каждый новый INVITE шлёт webhook `POST /calls` в sipmanager и до 6 раз повторяет вызов, пока телефон просыпается по push. Управляющий HTTP API для sipmanager (создать, удалить абонента, статус регистрации) написан прямо в `kamailio.cfg`: порт 8080 без аутентификации, разбор JSON регулярками, SQL склейкой строк. Ветка 5.7 без поддержки с мая 2025 года. Решение: **до пилота** — переход на Kamailio 6.1; **в пилот** — вынос управляющего API в отдельный сервис (удобно совместить с переходом на 6.1); **в тираж** — HA и балансировка.

---

## Исходники

| Что | Где | Версия |
|---|---|---|
| Kamailio (конфиг, образ, compose) | Bitbucket `new/kamailio` | `main`, `3d21855` (2026-11-12) |
| sipmanager — клиент HTTP API Kamailio и приёмник `/calls` | axxoncloudgo, ветка `feature/sipmanager_microservice` | `a93399952` (2026-10-06) |
| Клиенты (только то, что касается Kamailio) | apple-v5 `dev` `8b2183cf` (2026-08-19); android-intercom `master` `219e934` (2026-04-20) | |
| Портал, раздел SIP | `axxoncloud-ui` | `feature/im_operator`, `3e9c64cec` (2026-11-12) |

Ссылки вида `kamailio.cfg:N` указывают на `kamailio/kamailio.cfg` в репозитории Kamailio; `compose:N` — на его `docker-compose.yml`; `sipmanager/…` — на код sipmanager в ветке облака.

Состав репозитория: `Dockerfile`, `docker-compose.yml`, `run.sh`, `README.md`, `kamailio/kamailio.cfg` (1 844 строки), `kamailio/kamctlrc`, бинарник `gophone` (тестовый SIP-клиент, ~6 МБ), `pgadmin.sh` и `servers.json` для pgAdmin. Тестов и CI нет.

История: 24 коммита (22 без слияний), 2024-09-17 … 2026-11-12. Основная работа — 2025-06 … 2025-10 (realm по интеграторам, HTTP API, звук и видео через RTPEngine, повторы вызова «offline calls» CLOUD-20228). После этого — early media (`5485fbd`, 2026-08-05, CLOUD-21643; тот же коммит перевёл сеть compose с `172.18.0.0/16` на `172.21.0.0/16`) и правка комментария в `run.sh` (`3d21855`).

---

## Развёртывание

```text
Панель / приложение жильца
    │  SIP 5060 UDP/TCP
    ▼
 Kamailio 5.7.6 ──────► Postgres 11 (subscriber, location, acc, missed_calls)
    │   │
    │   └── RTPEngine NG 2223/udp, RTP 10000–10100/udp
    │
    ├── HTTP 8080: управляющий API  ◄── sipmanager (create / delete / status)
    │
    └── async POST {sipmanager}/calls на новый INVITE ──► sipmanager ──► APNS / FCM
```

| Сервис compose | Образ | Что важно |
|---|---|---|
| `db` | `postgres:11` (compose:3) | порт 5432 опубликован наружу (compose:6); пароль `postgres` |
| `rtpengine` | `drachtio/rtpengine:latest` (compose:20) | версия не закреплена; `privileged` (compose:24); внешний адрес вписан руками: `--interface=172.21.0.3!192.168.0.105` (compose:35); RTP 10000–10100 (compose:30, :40); `--log-level=7` — отладочный (compose:42) |
| `kamailio` | сборка из `Dockerfile` на `ghcr.io/kamailio/kamailio:5.7.6-jammy` (Dockerfile:1) | наружу 5060/udp, 5060/tcp, **8080/tcp** (compose:56-58); конфиг монтируется томом |
| `asterisk` | — | закомментирован (compose:66-70), не используется |

Все адреса — статические в сети `172.21.0.0/16` (compose:77). В образ добавлены модули postgres, extra, xml, json, утилиты `sngrep` и `psql` (Dockerfile:10-16).

Запуск (`run.sh`): ждёт Postgres, 5 с ждёт RTPEngine (run.sh:13), `kamdbctl create` с подавлением ошибок (run.sh:18), заводит тестовых `user1` и `sippanel` с паролем `123456` в домене `0.0.0.0` (run.sh:22-23), стартует `kamailio -DD -E -m 64 -M 8` (run.sh:26). Миграций схемы нет — только стандартная схема `kamdbctl`.

Под конкретную площадку руками правятся три места: внешний адрес SIP (`listen … advertise 192.168.0.105:5060`, kamailio.cfg:113-114; README:31 ссылается на устаревшие строки 99–100), внешний адрес RTPEngine (compose:35) и адрес sipmanager (`sipmanager.api_url = "http://172.18.0.3:9010/api/v1/sipmanager"`, kamailio.cfg:178). Адрес `172.18.0.3` остался от прежней подсети compose: до коммита `5485fbd` его занимал контейнер `rtpengine`; sipmanager в этот compose не входит. Сам sipmanager обращается к Kamailio по `SIPMANAGER_KAMAILIO_HTTP_API_URL=http://kamailio:8080` (axxoncloudgo `tools/env/dev.env:1286`; sipmanager `config/config.go:33`). В стеке облака Kamailio нет — он разворачивается отдельно из этого репозитория: в axxoncloudgo `feature/sipmanager_microservice` слово `kamailio` вне каталога `sipmanager` встречается только в `tools/env/dev.env`, `tools/env/local-testing.env` и сгенерированном моке `mock/sipmanager/service/service.go` (поиск `git grep -il kamailio`), описания сервиса Kamailio там нет.

---

## Конфигурация

Включённые флаги (kamailio.cfg:3-12): `WITH_PGSQL`, `WITH_AUTH`, `WITH_USRLOCDB`, `WITH_MULTIDOMAIN`, `WITH_NAT`, `WITH_RTPENGINE`, `WITH_EARLY_MEDIA`, `WITH_SIPMANAGER_INTEGRATION`, `WITH_HTTP_API`, `WITH_JSONRPC`.

Не включены: `WITH_TLS`, `WITH_ANTIFLOOD` (pike, бан IP), `WITH_NATSIPPING` (пинги NAT с сервера), `WITH_IPAUTH`, `WITH_VOICEMAIL`, `WITH_PSTN`, `WITH_PRESENCE`, `WITH_DEBUG`.

Модули (kamailio.cfg:196-297): `db_postgres`, `xhttp`, `jsonrpcs`, `tm`/`tmx`, `sl`, `rr`, `usrloc`, `registrar`, `auth`/`auth_db`, `domain`, `nathelper`, `rtpengine`, `textops`, `sdpops`, `siputils`, `acc`, `sanity`, `http_async_client`, `sqlops`, `http_client`, служебные `ctl`, `cfg_rpc`, `counters`. Модули `dialog` и `sst` закомментированы (kamailio.cfg:219-225, :236-241): Kamailio не знает о состоянии разговора, только о транзакциях.

Процессы и память: `children=8` (kamailio.cfg:93), 64 МБ общей и 8 МБ личной памяти (run.sh:26).

---

## Маршрутизация вызова

Порядок обработки запроса (`request_route`, kamailio.cfg:305-392):

1. **Проверки** (`REQINIT`, kamailio.cfg:450-494): сканеры по User-Agent отбрасываются молча, Max-Forwards 10, OPTIONS на сервер — 200, `sanity_check`.
2. **NAT** (`NATDETECT`, kamailio.cfg:821-835): `fix_nated_register` для REGISTER, `set_contact_alias` для остального.
3. **Early media** — для каждого нового INVITE, до проверки пароля (kamailio.cfg:316-318), см. ниже.
4. CANCEL, повторы, запросы внутри диалога (`WITHINDLG`, kamailio.cfg:497-537).
5. **Проверка пароля** (`AUTH`), см. «Регистрации».
6. `record_route` для INVITE; флаг учёта `acc` (kamailio.cfg:350-359).
7. **Webhook в sipmanager** на новый INVITE (kamailio.cfg:361-366).
8. `SIPOUT` — пересылка в чужие домены (kamailio.cfg:952-964), `REGISTRAR`, `LOCATION`.

**Поиск абонента** (`LOCATION`, kamailio.cfg:588-643): `lookup("location")` по имени и домену (`use_domain=1`, kamailio.cfg:1795). Модуль `registrar` с `append_branches=1` (kamailio.cfg:1769) добавляет ветку на каждый найденный контакт — вызов идёт на все зарегистрированные устройства абонента параллельно. Если записи нет, код уходит в ветку ответа 404 (kamailio.cfg:613-629); какой ответ уйдёт на деле, по коду однозначно не видно: код ответа берётся из `$rc` уже после вызовов `xlog` (kamailio.cfg:618). Не проверено.

**Повтор вызова** (`MANAGE_FAILURE`, kamailio.cfg:1119-1199; CLOUD-20228). Если контакт не ответил с кодом 408, 480 или 487 и вызов не отменён, Kamailio повторяет вызов до 6 раз (`$avp(retry) < 6`, kamailio.cfg:1153). Перед каждым повтором ставится `t_set_fr(5000, 10000)` (kamailio.cfg:1163): по сигнатуре модуля `tm` (`t_set_fr(fr_inv_timeout, fr_timeout)`) это 5 с после предварительного ответа (1xx) и 10 с, если ответа нет вовсе. Код подставляет адрес `127.0.0.1:5099` (kamailio.cfg:1180) и вызывает `RELAY` (kamailio.cfg:1184), но `RELAY` сразу заменяет Request-URI на `sip:<номер>@<домен из To>` по `$avp(oexten)` (kamailio.cfg:405-406) и заново ищет абонента в `location` (kamailio.cfg:417). Поэтому `127.0.0.1:5099` фактически не используется. Если за это время телефон проснулся по push и зарегистрировался, следующая попытка уйдёт на свежий контакт. Если контакт не найден, запрос уходит через `t_relay` на адрес `sip:<номер>@<домен>` (kamailio.cfg:443), то есть на DNS-имя realm; что при этом происходит, не проверено.

Первая попытка ограничена общими таймерами: 5 с без ответа (`fr_timer`, kamailio.cfg:209) и 30 с после 1xx (`fr_inv_timer`, kamailio.cfg:210). Комментарий в коде говорит «6 попыток = 30 секунд» (kamailio.cfg:1152), но из таймеров это не следует: общее время ожидания зависит от того, отвечает ли контакт 1xx (5/30 с на первую попытку, 5–10 с на каждый повтор), и вживую не измерено. На 486/600/603 вызов завершается без повторов (kamailio.cfg:1134-1139). Голосовой почты нет (`WITH_VOICEMAIL` выключен), так что `TOVOICEMAIL` ничего не делает.

**Чужие домены** (`SIPOUT`, kamailio.cfg:952-964): всё, что адресовано не «своему» домену, кроме REGISTER и INVITE в домены `^integrator-.*\.axxoncloud\.local$`, пересылается дальше с заголовком `P-Hint: outbound`. Таблица `domain` пустая (см. «Регистрации»), поэтому под пересылку попадают и INVITE в `default.axxoncloud.local` — realm пользователя с id 1 (sipmanager `service/service.go:33-37`), и любые не-INVITE запросы в домены интеграторов. Такой INVITE идёт через `SIPOUT` → `RELAY`, минуя `LOCATION` (`SIPOUT` вызывается на kamailio.cfg:369, `LOCATION` — на :389): `RELAY` всё же делает `lookup("location")` (kamailio.cfg:417), но `$avp(oexten)` не задан (он ставится в `LOCATION`, kamailio.cfg:606), флаг пропущенных вызовов не ставится, и повторы из `MANAGE_FAILURE` работают без номера абонента. Дозвонится ли абонент default-realm и сработают ли для него повторы, не проверено. Webhook `/calls` вызывается до `SIPOUT` (kamailio.cfg:361-369), поэтому срабатывает и на пересылаемые наружу INVITE. Стандартная защита шаблона «403 Not relaying» закомментирована (kamailio.cfg:803-806). Вместе с правилом проверки пароля (ниже) это значит, что по коду сервер может переслать INVITE в посторонний домен от неаутентифицированного отправителя. Не проверено.

**NAT и медиа** (`NATMANAGE`, kamailio.cfg:838-887): при NAT вызывается `rtpengine_manage("… replace-origin replace-session-connection ICE=remove RTP/AVP")` (kamailio.cfg:850-854). ICE снимается, профиль — обычный RTP/AVP. Подробно о RTPEngine — [30/01](../../0004%20-%20Сводки%20по%20компонентам/01%20-%20RTPEngine%20-%20роль%20и%20текущая%20конфигурация.md). RTPEngine один, адрес вписан в конфиг (`udp:172.21.0.3:2223`, kamailio.cfg:1825).

---

## Early media

Добавлено коммитом `5485fbd` (2026-08-05). Цель — чтобы жилец видел и слышал панель до ответа (ответ 183 с SDP).

- Новый INVITE **без SDP** отклоняется: `488 Early Media Requires SDP` (kamailio.cfg:894-898).
- Предложение с видео **без H264** отклоняется: `488 H264 Video Required` (kamailio.cfg:900-904).
- В видеострочке SDP оставляется только H264; аудио и `telephone-event` (DTMF для двери) не трогаются (`H264_VIDEO_ONLY`, kamailio.cfg:912-919).
- В ответе 183 видео без H264 вырезается, аудио остаётся (`EARLY_MEDIA_REPLY`, kamailio.cfg:923-938; вызов из `MANAGE_REPLY`, kamailio.cfg:1099-1101).
- `acc` пишет и early media (`early_media=1`, kamailio.cfg:1777).

Правило действует на **любой** новый INVITE, а не только с панели. Панель или клиент, который шлёт INVITE без SDP (delayed offer) или видео не в H264, через этот сервер не позвонит. Совместимость панелей по кодекам обеспечивает этот фильтр, перекодирования нет. Работа с реальными Beward и BAS-IP не проверена.

---

## Регистрации и проверка пароля

**Абоненты.** Таблица `subscriber`: имя — SIP-номер (цифры), домен — realm интегратора: `default.axxoncloud.local` для пользователя с id 1, иначе `integrator-<id>.axxoncloud.local` (sipmanager `service/service.go:33-37`). Пароль хранится только как MD5-хэши `ha1`/`ha1b` (kamailio.cfg:1375-1378; `calculate_ha1=0`, `password_column=ha1`, kamailio.cfg:1804-1805).

**Realm при проверке** (kamailio.cfg:749-786): берётся из заголовка Authorization, если его нет или это IP — из домена From; IP и пустое значение заменяются на `default.axxoncloud.local`; всё, что не оканчивается на `.axxoncloud.local`, тоже заменяется на него. Затем `auth_check(realm, "subscriber", "0")` (kamailio.cfg:793).

Особенности по коду:

- **Паролем проверяются только REGISTER и запросы с «своим» доменом в From** (`is_method("REGISTER") || from_uri==myself`, kamailio.cfg:695). «Свои» домены модуль `domain` берёт из таблицы `domain` (`register_myself=1`, kamailio.cfg:1812-1813). Ни конфиг, ни sipmanager в эту таблицу ничего не пишут, поэтому домены `integrator-*.axxoncloud.local` «своими» не считаются, и INVITE с таким доменом в From проходит без проверки пароля. Не проверено вживую.
- **Флаг `auth_check` — `0`**: проверка, что имя из Authorization совпадает с пользователем в From/To, не включена (в стандартном шаблоне Kamailio — `1`, по документации модуля `auth_db`). Значит, абонент со своим паролем может зарегистрироваться под чужим номером в том же realm. Не проверено вживую.
- Заголовок Authorization целиком пишется в журнал на уровне INFO (kamailio.cfg:705).
- Тестовые `user1`/`sippanel` из `run.sh` заведены в домене `0.0.0.0`, а realm при проверке всегда приводится к `*.axxoncloud.local`. По коду они пройти проверку не могут, и пример с `gophone` из README в текущем конфиге не сработает. Не проверено.

**Регистрация** (`REGISTRAR`, kamailio.cfg:540-585): `location` хранится в Postgres (`db_mode=2`, запись с задержкой; kamailio.cfg:1796-1799), `max_expires=3600` (kamailio.cfg:1763), лимита контактов на абонента нет. Перед сохранением новой регистрации код пытается «почистить старые»: меняет заголовок `Expires` на `0` через `remove_hf`/`append_hf` и вызывает `save("location")` (kamailio.cfg:564-575). Правки `remove_hf`/`append_hf` в Kamailio копятся как отложенные изменения и не видны `save()` без `msg_apply_changes()`; в конфиге она вызывается только в `PRESENCE` под невключённым `WITH_MSGREBUILD` (kamailio.cfg:657-659). Поэтому по коду `save()` видит исходный `Expires`, и «чистка» эффекта, скорее всего, не даёт. В любом случае другие устройства того же номера она не трогает, так что несколько устройств на одном номере звонят параллельно (см. `append_branches` выше). Не проверено вживую.

**Push-параметры в Contact** (`FIX_PUSH_PARAMS`, kamailio.cfg:1245-1265): если в Contact есть `pn-silent=1`, конфиг пытается заменить его на `pn-silent=0`, а заодно `pn-timeout=0` — на `pn-timeout=30` (только внутри этой ветки), переписывая Contact через `remove_hf`/`append_hf` (kamailio.cfg:1249-1260). По той же причине, что и с `Expires`, `save()` видит исходный Contact, так что исправленные `pn-*` в `location`, скорее всего, не попадают. Не проверено вживую. iOS-клиент сам добавляет `pn-*` в Contact через Linphone (apple-v5 `IntercomCore/Core/LinphoneAccountBuilder.swift:62-76`). android-intercom `pn-*` в Contact не добавляет: в его коде нет ни `pn-`, ни настроек push-уведомлений Linphone (поиск по `app/src`). Сам Kamailio push не отправляет и эти параметры для отправки не использует: push шлёт sipmanager по своим подпискам (sipmanager `service/service.go:195-221`).

Пинги NAT со стороны сервера выключены (`WITH_NATSIPPING` не задан, kamailio.cfg:550-553): держать NAT открытым должен клиент. TCP-соединение без трафика живёт 3 605 с (kamailio.cfg:123).

---

## Webhook `/calls` в sipmanager

`CALL_SIPMANAGER_API` (kamailio.cfg:1201-1233) вызывается на каждый новый INVITE, прошедший проверки, **до** поиска абонента (kamailio.cfg:363-365). Повторы из `MANAGE_FAILURE` webhook не вызывают — один вызов на звонок.

- Тело: `{"sipNumber":<номер>,"callerNumber":"<номер>","callId":"<Call-ID>"}`, собирается склейкой строк (kamailio.cfg:1215). `sipNumber` идёт без кавычек — числом; при нецифровом номере JSON получится неверным.
- `POST {sipmanager.api_url}/calls`, асинхронно (`http_async_query`, kamailio.cfg:1230), таймаут 5 с (kamailio.cfg:1226). Вызов не ждёт ответа sipmanager; ответ только пишется в журнал (`HANDLE_SIPMANAGER_RESPONSE`, kamailio.cfg:1235-1242).
- Без аутентификации с обеих сторон: Kamailio не шлёт токен, обработчик sipmanager проверяет только формат (`sipNumber` — `int64`, sipmanager `handlers/boilerplate/types.go:103-107`; `handlers/handlers.go:509-524`).
- sipmanager ищет SIP-аккаунт по номеру и шлёт push на устройства по подпискам email владельца (sipmanager `service/service.go:195-221`). Вызов на номер панели даёт в sipmanager «аккаунт не найден».
- Число воркеров `http_async_client` задано дважды: 4 (kamailio.cfg:291) и 2 (kamailio.cfg:1818).

Push и SIP-вызов идут параллельно: push уходит сразу, а Kamailio повторами ждёт регистрации проснувшегося телефона (см. «Повтор вызова»). Сквозной путь «INVITE → push → телефон проснулся → ответ» на текущем коде не проверен: на локальном стенде нет ни Kamailio, ни push.

**На стенде sip-test1 webhook не доходит** (живой тест 2026-12-01, [0005/23](23%20-%20Расследование%20push%20о%20входящем%20звонке%20на%20iOS.md)): Kamailio там обращается к sipmanager по `host.docker.internal:9010` и получает «Connection refused», в журнале sipmanager нет ни одного `/calls`. Push поэтому не уходит ни на один звонок, а Kamailio об этом только пишет в журнал (`HANDLE_SIPMANAGER_RESPONSE`). Конфиг этого стенда в репозитории не лежит: в `kamailio` `3d21855` адрес другой (`172.18.0.3`, kamailio.cfg:178). Это та же проблема ручной правки адреса, что описана в «Развёртывании»; в тираже нужна проверка связи Kamailio → sipmanager при старте и тревога при ошибках webhook.

**Webhook на мусорный трафик.** Webhook вызывается до поиска абонента, поэтому каждый INVITE сканера на несуществующий номер — это HTTP-запрос в sipmanager. На sip-test1 сканер с одного адреса дал около тысячи строк ошибок webhook в журнале за секунду (0005/23, раздел 3.3); фильтр сканеров по User-Agent (`REQINIT`) его не остановил. При работающем адресе вся эта нагрузка пришлась бы на sipmanager. Защита — включить `WITH_ANTIFLOOD` (pike) и звать webhook после `lookup`, только для найденного абонента.

---

## Управляющий HTTP API в `kamailio.cfg`

**Как устроен.** Kamailio слушает `tcp:0.0.0.0:8080` (kamailio.cfg:116-119), HTTP разбирает модуль `xhttp`. В `event_route[xhttp:request]` (kamailio.cfg:1009-1047) запросы с путём `/api/` на порт 8080 уходят в `HTTP_API_HANDLER` (kamailio.cfg:1269-1324). Остальное — JSON-RPC (`/RPC`) только с 127.0.0.1 (kamailio.cfg:1034-1042). Аутентификации у `/api/` нет, ограничения по адресу тоже. Порт 8080 опубликован наружу в compose (compose:58). Параметр `http_api.enable_db_routes` объявлен (kamailio.cfg:182), но нигде не проверяется.

| Метод | Что делает | Где | Кто вызывает |
|---|---|---|---|
| `POST /api/subscriber/create` | `INSERT INTO subscriber` с MD5 от `username:realm:password` | kamailio.cfg:1337-1389 | sipmanager при создании панели и аккаунта (`service/clients/kamailio.go:80`; `service/service.go:314`, :493) |
| `POST /api/subscriber/delete` | `DELETE` из `subscriber` и `location`; 200 даже если строк не было | kamailio.cfg:1392-1452 | sipmanager при удалении (`kamailio.go:96`; `service.go:356`, :538) |
| `GET /api/subscriber/status/{user}/{domain}` | есть ли абонент, зарегистрирован ли, контакт, User-Agent, срок | kamailio.cfg:1455-1548 | sipmanager — статус панели (`kamailio.go:164-196`; `service.go:891`) |
| `GET /api/calls/{номер}` | история из таблицы `acc` | kamailio.cfg:1551-1663 | никто: в sipmanager, портале и клиентах вызовов нет |
| `DELETE /api/calls/{номер}` | удаление истории из `acc` | kamailio.cfg:1666-1717 | никто |
| `POST /api/call/initiate` | заглушка: пишет в журнал и отвечает success, звонка не делает | kamailio.cfg:1720-1743 | никто (в интерфейсе `KamailioClient` sipmanager метода нет, `service/service.go:90-94`) |
| `/api/sipmanager/…` | заглушка «forwarded»; условие `$rm == "GET\|POST"` строковое и не срабатывает, запрос получает 404 | kamailio.cfg:1318-1334 | никто |

Метода «изменить абонента» (сменить пароль) и «список абонентов» нет. Без списка нельзя сверить данные sipmanager и Kamailio.

**Удаление и статус работают с таблицей, а не с памятью.** Регистрации живут в памяти `usrloc` и сбрасываются в Postgres по таймеру раз в 60 с (`db_mode=2`, `timer_interval=60`, kamailio.cfg:1793, :1798); `lookup` при вызове берёт контакты из памяти. Отсюда по коду:

- `delete` удаляет строки из таблицы `location` через `sqlops` (kamailio.cfg:1440), но не снимает регистрацию из памяти: удалённое устройство остаётся в `location` до истечения срока регистрации, а при следующем сбросе запись может снова появиться в БД;
- `status` читает таблицу `location` (kamailio.cfg:1475, :1501), поэтому «зарегистрирован» отстаёт от памяти до ~60 с.

Не проверено вживую.

**Качество кода API:**

- JSON разбирается регулярными выражениями (kamailio.cfg:1338-1366), ответы собираются склейкой строк без экранирования.
- SQL собирается склейкой строк со значениями из запроса: `INSERT` (kamailio.cfg:1378), `DELETE` (:1432, :1440), `SELECT` по `location` и `subscriber` (:1475, :1501, :1510), запросы истории (:1582, :1677, :1688). Вместе с открытым портом без аутентификации это SQL-инъекция для любого, кто достучится до 8080.
- Проверка realm при создании мягкая (`=~ "axxoncloud.local"`, kamailio.cfg:1368), при удалении и статусе — строгая (kamailio.cfg:1416, :1460).
- История звонков по сути не работает: дополнительные колонки `acc` (`db_extra`) выключены (kamailio.cfg:1789-1790; SQL для них — в комментарии, kamailio.cfg:14-30), а поиск идёт по `from_tag`/`to_tag LIKE '%номер%'` (kamailio.cfg:1582). В этих колонках лежат SIP-теги — случайные строки, а не номера. Поэтому выборка по номеру даст случайный результат, а `DELETE` может удалить чужие записи.

---

## База данных

Один Postgres 11 на Kamailio, строка подключения с паролем вписана в конфиг (kamailio.cfg:47, :1843). Пароль `kamailiorw` — в `kamctlrc:36` и README:19; пароль `postgres` — в `kamctlrc:53`, compose:8 и `run.sh:5`, :18.

| Таблица | Кто пишет | Зачем |
|---|---|---|
| `subscriber` | управляющий API | логины и MD5-хэши паролей |
| `location` | `usrloc` (`db_mode=2`) | текущие регистрации |
| `acc`, `missed_calls` | `acc` (kamailio.cfg:1776-1790) | учёт INVITE/BYE, пропущенные; только стандартные колонки |
| `domain` | никто | пустая; из-за этого домены интеграторов не «свои» |

Данные об абонентах живут в двух базах: в sipmanager и в Kamailio. sipmanager создаёт панель в своей транзакции и внутри неё вызывает Kamailio (sipmanager `service/service.go:289-319`), так что ошибка Kamailio откатывает запись sipmanager. Обратного случая (Kamailio записал, sipmanager не закоммитил), повторов и сверки нет. Подробнее — [40/04](04%20-%20Состояние%20интеграции%20облака%20и%20sipmanager.md) и [40/06](06%20-%20Устройство%20SIPManager.md).

---

## TLS и SRTP

Нет. `WITH_TLS` не включён; блоки TLS — заготовка шаблона под `#!ifdef` (kamailio.cfg:132-145, :192-194), сокета на 5061 нет. Медиа — RTP/AVP без шифрования (kamailio.cfg:851-853). Клиенты согласованы с этим: iOS ставит транспорт TCP и `media_encryption=none` (apple-v5 `IntercomCore/Core/Linphone.swift:175-176`, :273); android-intercom — транспорт UDP и `MediaEncryption.None` (`app/src/main/java/com/axxonsoft/intercom/SipService.kt:700`, :757). Android-клиент задаёт identity `sip:<номер>@<realm>` (`SipService.kt:713`), то есть From с доменом интегратора, и по правилу проверки пароля (см. «Регистрации») его INVITE проходит без проверки пароля. Для работы через интернет нужны TLS 5061, SRTP и сертификаты на сервере и на клиентах.

---

## Что не сделано

| Что | Состояние в коде | Когда |
|---|---|---|
| Kamailio 6.1 | образ `5.7.6-jammy` (Dockerfile:1); ветка 5.7 без поддержки с мая 2025 | **до пилота**; переход проверить `kamailio -c` на текущем конфиге и прогоном вызова |
| Управляющий API вне `kamailio.cfg` | API в конфиге, порт 8080 открыт, без аутентификации, SQL склейкой | **в пилот**: отдельный сервис (или sipmanager пишет в БД Kamailio сам), закрыть 8080; удобно совместить с переходом на 6.1 |
| Закрыть открытую пересылку и проверку пароля на INVITE | 403 Not relaying закомментирован; INVITE с доменом интегратора без пароля; `auth_check` с флагом 0 | в пилот (вместе с выносом API) |
| Аутентификация webhook `/calls` | нет ни в Kamailio, ни в sipmanager | в пилот |
| TLS 5061 и SRTP | нет | в пилот, если клиенты ходят через интернет |
| Нормальное развёртывание и мониторинг | один compose, адреса вписаны руками, `rtpengine:latest`, healthcheck только у Postgres (compose:10-14), у Kamailio и RTPEngine проверок здоровья и метрик нет; `depends_on` без условия готовности (compose:52-54), ожидание сделано циклом и `sleep` в `run.sh:5-8`, :13; Postgres 11 | в пилот |
| Защита от перебора (pike, бан IP) | выключена (`WITH_ANTIFLOOD`); на sip-test1 сканер уже шлёт INVITE потоком (0005/23) | в пилот; на открытых в интернет стендах — сразу |
| Проверка связи с sipmanager | нет: ошибка webhook только пишется в журнал | в пилот, вместе с мониторингом |
| События вызова (ответ, завершение) для журнала | `dialog` выключен; есть только `acc` и webhook на начало вызова | по [30/04](../../0004%20-%20Сводки%20по%20компонентам/04%20-%20Аудит%20и%20журнал%20событий%20-%20текущее%20состояние.md) |
| История звонков | API есть, но ищет по SIP-тегам и никем не вызывается | вместе с журналом событий |
| Вызов из облака (`call/initiate`) | заглушка | не планировался в этап 1 |
| HA и балансировка | один узел Kamailio, один RTPEngine, одна БД | **в тираж**; один узел на один дом допустим |
| Локальный резерв при обрыве WAN | нет | [30/02](../../0004%20-%20Сводки%20по%20компонентам/02%20-%20Локальный%20резерв%20SIP%20-%20обрыв%20WAN.md) |
| Тесты конфигурации | нет | вместе с переходом на 6.1 |

---

## Не проверено

- **Живой вызов, регистрация, early media, повторы вызова и их длительность, push.** Живые звонки на iPhone через Kamailio стенда sip-test1 коллеги сделали 2026-12-01 (0005/23): регистрация с `pn-*` в Contact и вызов по открытой регистрации работают; push не проверен, webhook не доходил до sipmanager. На локальном стенде `https://axxonnet.test/sip` Kamailio не поднят: sipmanager работает со встроенной заглушкой (`SIPMANAGER_RUN_WITHOUT_SIP_SERVER=true`; при этом флаге создаётся фальшивый клиент Kamailio, sipmanager `service/service.go:116-121`), ключей APNS/FCM нет (`stand/sip/README.md:11`, :20). Нужен стенд с этим compose, реальная панель и телефон, журналы `sngrep` и `acc`.
- **Панели Beward и BAS-IP**: шлют ли они SDP в INVITE и H264 — без этого early media их отклонит.
- **Выводы по безопасности** (пересылка в чужие домены, INVITE без пароля, регистрация под чужим номером, SQL-инъекция в API) сделаны по чтению конфига и документации модулей, без прогона.
- **Ёмкость RTPEngine** с диапазоном 101 порт (compose:30) не измерялась.
- **Android domofon**: как он регистрируется и шлёт ли `pn-*` — не проверено, нет доступа к репозиторию.

---

## Ссылки

- [40/23 — Расследование push на живом звонке](23%20-%20Расследование%20push%20о%20входящем%20звонке%20на%20iOS.md)
- [30/01 — RTPEngine](../../0004%20-%20Сводки%20по%20компонентам/01%20-%20RTPEngine%20-%20роль%20и%20текущая%20конфигурация.md)
- [30/02 — Локальный резерв SIP](../../0004%20-%20Сводки%20по%20компонентам/02%20-%20Локальный%20резерв%20SIP%20-%20обрыв%20WAN.md)
- [30/03 — Открытие двери](../../0004%20-%20Сводки%20по%20компонентам/03%20-%20Открытие%20двери%20-%20DTMF%20и%20HTTP-unlock.md)
- [30/04 — Аудит и журнал событий](../../0004%20-%20Сводки%20по%20компонентам/04%20-%20Аудит%20и%20журнал%20событий%20-%20текущее%20состояние.md)
- [40/01 — iOS](01%20-%20Состояние%20iOS%20прототипа.md), [40/02 — Android](02%20-%20Состояние%20Android%20прототипа.md)
- [40/04 — Облако и sipmanager](04%20-%20Состояние%20интеграции%20облака%20и%20sipmanager.md), [40/06 — Устройство SIPManager](06%20-%20Устройство%20SIPManager.md)
- [20/02 — Kamailio vs Asterisk](../../0003%20-%20Решения/02%20-%20SIP-сервер%20-%20Kamailio%20vs%20Asterisk.md)
- [10/05 — Готовность решения](../../0002%20-%20Аналитика%20и%20оценки/05%20-%20Готовность%20решения%20-%202026-11-27.md), [10/04 — Оценка трудозатрат](../../0002%20-%20Аналитика%20и%20оценки/04%20-%20Оценка%20трудозатрат%20-%20МКД.md)
- [Концепция v2](../../0001%20-%20ТЗ%20и%20Концепция/02%20-%20Концепция%20интегрированной%20цифровой%20экосистемы%20управления%20МКД%20%28v2%29.md)
