---
вид: исходный материал
дата: 2026-12-01
---

> **Исходный материал.** Расследование коллег по живому звонку на BuildingClient (iPhone) в авторской редакции, текст не редактируется. Ссылки на код в нём — на свои версии авторов: v6 `dcfafa6a`, Kamailio и sipmanager стенда sip-test1 (номера строк Kamailio с `kamailio` `3d21855` не совпадают). Что из него принято — [[01 - Состояние iOS прототипа|0005/01]], [[03 - Состояние Kamailio|0005/03]], [[12 - Анализ замечаний к прототипу раздела SIP|0005/12]].

# Push о входящем звонке на BuildingClient (iOS): расследование

**Дата:** 2026-12-01
**Логи приложены к задаче:** [DQC-118912](https://support.axxonsoft.dev/jira/browse/DQC-118912). Ссылаться на неё как на место хранения логов для повторной проверки.
**Исходный документ:** [12 - Анализ замечаний к прототипу SIP (soulhome2/BMS)](https://github.com/soulhome2/BMS/blob/master/0005%20-%20%D0%9F%D1%80%D0%BE%D1%82%D0%BE%D1%82%D0%B8%D0%BF%D1%8B%20SIP/%D0%9F%D1%80%D0%BE%D1%82%D0%BE%D1%82%D0%B8%D0%BF%20%D1%80%D0%B0%D0%B7%D0%B4%D0%B5%D0%BB%D0%B0%20SIP/12%20-%20%D0%90%D0%BD%D0%B0%D0%BB%D0%B8%D0%B7%20%D0%B7%D0%B0%D0%BC%D0%B5%D1%87%D0%B0%D0%BD%D0%B8%D0%B9%20%D0%BA%20%D0%BF%D1%80%D0%BE%D1%82%D0%BE%D1%82%D0%B8%D0%BF%D1%83%20%D1%80%D0%B0%D0%B7%D0%B4%D0%B5%D0%BB%D0%B0%20SIP.md) (дата документа 2026-11-28)

---

## TL;DR

1. **Sipmanager ни разу не получил `POST /api/v1/sipmanager/calls`** ни в одном из двух архивов. Именно этот запрос запускает отправку push. Поэтому для тестовых звонков push не отправлялся.
2. **Kamailio шлёт этот запрос на каждый начальный INVITE** (`kamailio/kamailio.cfg:353-354`), асинхронно. Он падает с `Connection refused` на `host.docker.internal:9010`. В новом архиве 3243 строк `CALL_SIPMANAGER_API`, большая часть от флуда сканера (см. 3.3).
3. **Все звонки в тесте дошли по уже открытому SIP/TCP-каналу, без записи о push.** В Pulse ни в одном из 6 входящих звонков нет `didReceiveIncomingPushWith`. Звонки приходили, когда приложение было в фоне или заблокировано, и CallKit отрабатывал нормально. Что именно будило приложение (или почему оно не было полностью приостановлено), по логам не видно.
4. **Вывод документа 12 о том, что «VoIP push на iOS только пишется в журнал, CallKit по push не вызывается», неверен** (раздел 5). Это непонимание: Linphone сам регистрирует PushKit и обрабатывает push, а `VoipPushLogger` в приёме push только логирует. Вторая роль `VoipPushLogger` в документе 12 не упомянута вовсе: он дублирует доставку VoIP-токена (аккаунту Linphone и подписке sipmanager), чтобы первая регистрация не ушла с пустым или устаревшим токеном (раздел 4.3).
5. **Bundle ID `ru.itv.Intercom`, топик `ru.itv.Intercom.voip`, team `4Q8AHA2XM6`, окружение sandbox (`ios.dev`).** Клиент и `pn-param` в REGISTER согласованы. Топик в облачном sipmanager не проверен.
6. **Разрыв в логах:** Kamailio за `07:27–08:32` UTC в архивах нет.

---

## 1. Логи

| Что | Путь | Окно (UTC) |
|---|---|---|
| Бэкенд, новый архив | `/Users/avgx/Downloads/services_logs_20261201-084831` | Kamailio: `08:32:16–08:48:33`. sipmanager, nginx до `08:48` |
| Бэкенд, старый архив | `/Users/avgx/Downloads/services_logs_20261201-062055` | Kamailio: `06:07–06:20` |
| Лог приложения (Pulse) | `/Users/avgx/Downloads/real-logs-2026-12-01-11-48.pulse` | `07:27:07–08:48:29` |

Замечания:
- Pulse хранит `database` в LZFSE. Распаковка: `compression_tool -decode -i in -o out -a lzfse`, затем SQLite. Таблица `ZLOGGERMESSAGEENTITY`, время `ZCREATEDAT + 978307200` (UTC).
- `appInfo` в Pulse: `BuildingClient`, build `951`, version `6.1`, bundle `ru.itv.Intercom`, iOS `27.2.1`, iPhone.

---

## 2. Таймлайн теста (UTC)

Звонок с SIP-аккаунта `187` на аккаунт `161` (BuildingClient на iPhone). Во всех строках Pulse — `CallKit` и `onCallStateChanged` с `isInBackground`.

| # | Входящий INVITE (Pulse) | Состояние приложения | CallKit | Ответ / конец | Запись о push |
|---|---|---|---|---|---|
| 1 | 07:27:41 | BG (с 07:27:38) | reported | answer 07:27:45, end 07:27:53 | нет |
| 2 | 07:29:50 | LOCK (с 07:28:21) | reported | answer 07:29:57, end 07:30:05 | нет |
| 3 | 07:35:14 | LOCK | reported | answer 07:35:18, end 07:35:23 | нет |
| 4 | 07:42:57 | BG | reported | answer 07:43:01, end 07:43:09 | нет |
| 5 | 08:46:54 | BG (с 08:46:38) | reported | end 08:46:55 (приложение стало FG) | нет |
| 6 | 08:47:03 | FG | reported | answer 08:47:04, BYE 08:47:22 | нет |

Остальные события:

| Время | Событие | Источник |
|---|---|---|
| 07:27:16 | Старт, `[PushKit] Connecting for push notifications`, `Registration in progress`, `original teamId:4Q8AHA2XM6`, `bundleIdentifier: ru.itv.I…` | Pulse |
| 07:27:20 | `didUpdate pushCredentials.token 589b…25d4`, `Account registered with Push voip token`, subscription → 200 | Pulse, sipmanager |
| 07:36:22 | `Registration successful isInBackground: true` (перерегистрация в фоне) | Pulse |
| 08:45:34 | Старт приложения, `setRuntime ready account=6BAC…` | Pulse |
| 08:45:35 | `didUpdate pushCredentials.token`, подписка → 200 | Pulse, sipmanager |
| 08:45:50 | Один runtime-аккаунт `14FD…` получил `authenticationRequired … unauthorized`, затем переключение на `6BAC…` в 08:45:54 | Pulse |
| 08:46:25–08:46:38 | Несколько переходов FG/BG подряд | Pulse |
| 08:46:43–08:46:56 | Kamailio: вызовы `CALL_SIPMANAGER_API` (см. раздел 3). Pulse: первый INVITE в эту секунду не записан, входящий приходит в 08:46:54 | Kamailio, Pulse |

Почему это важно: звонки 1–5 пришли по существующему TCP-контакту, а не по push. Push не записан ни разу.

---

## 3. Бэкенд: почему push не отправлялся

### 3.1. Путь вызова

`kamailio/kamailio.cfg`:
- строки `351-356`: для каждого начального INVITE (`is_method("INVITE") && !has_totag()`) вызывается `route(CALL_SIPMANAGER_API)`;
- строки `1133-1159`: POST на `$sel(cfg_get.sipmanager.api_url) + "/calls"` с `sipNumber`, `callerNumber`, `callId` (`$http_req`, таймаут 5 с);
- вызов асинхронный, маршрутизация INVITE на абонента не ждёт его ответа.

То есть для каждого тестового звонка sipmanager должен был получить `/calls` и вызвать отправку push параллельно с INVITE по сокету. Не получил ни одного.

### 3.2. Sipmanager не получает `/calls`

- Поиск `sipmanager/calls` в логах sipmanager (оба архива): `0` совпадений. Вызовы видны только в логах Kamailio.
- Kamailio: `Sipmanager API call failed: HTTP null - null` (ошибка соединения) — это вызов не дошёл до sipmanager.
- Nginx ходит на sipmanager по адресу `172.177.0.17:9010` (docker-сеть). Kamailio ходит на `host.docker.internal:9010` (хост). Вероятная причина: порт `9010` на хосте не проброшен или адрес не резолвится. Проверяется по `docker-compose` и env Kamailio, которых в архивах нет.

### 3.3. Флуд сканера в логах Kamailio

Большая часть ошибок `Sipmanager API call failed` в новом архиве приходится на сканер:
- INVITE с `94.23.26.55` к несуществующему абоненту `001441519470323`, `lookup result=-1`, `User … is OFFLINE`, `[RELAY] User OFFLINE, lookup failed`;
- в секунду `08:46:12` было `1044` строки этих ошибок;
- в архиве `3243` строк `CALL_SIPMANAGER_API` в сумме.

Так что в Kamailio-логах `08:46` нельзя однозначно отделить вызовы для `161` от вызовов сканера. Утверждения «все пять тестовых вызовов упали» в исходной версии документа нет, она не доказана.

### 3.4. Следствие

Push не уходит ни для одного звонка, потому что `/calls` не доходит до sipmanager. Всё, что ниже в цепочке (`GetDeviceSubscriptionsByEmail`, APNs, FCM), в тесте не выполнялось.

### 3.5. Пробел в логах

Kamailio за `07:27–08:32` UTC в архивах отсутствует. Для звонков 1–4 нельзя сказать, как Kamailio их маршрутизировал и вызывал ли он sipmanager.

---

## 4. Клиент iOS: как доставляется вызов

### 4.1. Два PushKit-объекта

- Linphone в `startCore` (`Env/IntercomCore/Sources/IntercomCore/Core/Linphone.swift`, ~149–190) включает push и инициализирует свой PushKit. В Pulse: `[PushKit] Connecting for push notifications`, `[PushKit] Initializing push registry with queue : core.queue`, `[PushKit] credentials updated with voip token`.
- `VoipPushLogger` (`Env/IntercomCore/Sources/IntercomCore/Support/VoipPushLogger.swift`) тоже подписан на `PKPushRegistry` (тип `.voIP`). Оба получают один и тот же токен `589B…25D4` (Pulse `07:27:20` и `08:45:35`, `pn-prid` в Contact Kamailio совпадает).

### 4.2. Цепочка «входящий вызов → CallKit»

Подтверждено Pulse, например для звонка 2 (`07:29:50`):

1. `onCallStateChanged with Incoming call received … isInBackground: true` (`intercom.core`).
2. `EVENT incomingInvite` в FSM (`intercom.fsm`).
3. `EFFECT → showCallKitIncoming`, затем `CallKit Incoming call … reported` (`intercom.callkit`).
4. `CallKit answer` → `callKitAnswer` → `didActivate audioSession` → `streamsRunning` → `callConnected`.

Комментарий в коде (`Env/IntercomCore/Sources/IntercomCore/CallKit/CallKitManager.swift`, строки 5–13):

```
//Push → Incoming INVITE → reportIncomingCall()
//User Answer → CXAnswerCallAction → accept SIP
//CallKit activates audio → Linphone start media
//Remote BYE → endCall()
```

Запись `CallKit Incoming call … reported` делает `CallKitManager.reportIncomingCall` (строки ~45–58).

### 4.3. `VoipPushLogger` в этой схеме

`Env/IntercomCore/Sources/IntercomCore/Support/VoipPushLogger.swift`:
Класс состоит из двух частей с разной ролью:

- `pushRegistry(_:didUpdate:for:)` (строки ~31–41): логирует токен и вызывает `IntercomService.shared.onVoipTokenReceived(hex)` (строка 40). **Это дублирующий канал доставки токена, а не только журнал** (подробно ниже).
- `pushRegistry(_:didReceiveIncomingPushWith:for:completion:)` (строки 43–51): только логирует payload и не вызывает `completion()`. Обработка самого push остаётся за PushKit-реестром Linphone.

В Pulse записи `didReceiveIncomingPushWith` нет (запрос по `intercom.push` в окне звонков: только `didUpdate pushCredentials.token`). Значит, либо Linphone сам обрабатывает VoIP push (в этом случае строки `43–51` не участвуют), либо push не приходил. Логи этого не разделяют.

#### Токен: Linphone получает его сам, `VoipPushLogger` страхует первую регистрацию

Linphone действительно получает токен сам (`[PushKit] credentials updated with voip token`) и сам дописывает `pn-prid` в аккаунт. Но момент применения токена к аккаунту не контролируется приложением: первая регистрация может уйти до этого. `VoipPushLogger` добавляет второй, независимый путь, который приложение контролирует само:

```
PKPushRegistry (VoipPushLogger) → IntercomService.onVoipTokenReceived
  → Linphone.onVoipTokenReceived → Linphone.voipToken (static, UPPERCASE)
     ├─ LinphoneAccountBuilder (строки 72–73): при создании аккаунта voipToken = "<TOKEN>:voip"
     ├─ Account.fixAccountPushParams (Account+.swift:36–39), вызывается из .Progress в CoreDelegateAdapter:
     │    если у аккаунта пустой voipToken, подставляется "<TOKEN>:voip", затем refreshRegisters()
     └─ IntercomService.voipToken (@Published) → IntercomCloudSession.waitForVoipToken
          → тело POST notifications/subscription (deviceToken)
```

Последняя ветка важна: **токен для подписки в sipmanager берётся только из `VoipPushLogger`.** Токен внутреннего PushKit Linphone наружу не публикуется, `IntercomService.voipToken` заполняется только через `onVoipTokenReceived`. Без `VoipPushLogger` подписка в sipmanager не состоялась бы.

`VoipPushLogger.shared.bootstrap()` вызывается в `IntercomService` при старте (`IntercomService.swift:59`): реестр `PKPushRegistry` создаётся в этот момент, а не при старте Linphone Core. Когда именно iOS вызовет `didUpdate`, приложение не контролирует (см. таблицу ниже).

**Что показывает Pulse (две попытки, порядок разный):**

| Старт | Первый `Progress` аккаунта | Токен от `VoipPushLogger` | Токен от PushKit Linphone | Итог для первой регистрации |
|---|---|---|---|---|
| Холодный, `07:27:16` | `07:27:16.833`: `teamId:ABCD1234 voipToken:-`, после `fixAccountPushParams` `param=…voip`, но токена нет (`Linphone.voipToken` ещё пуст). В `07:27:16.834` Linphone добавляет `pn-provider=apns.dev;pn-param=4Q8AHA2XM6.ru.itv.Intercom.;…` **без `pn-prid` и без суффикса `.voip`** | `07:27:20.617` (через 3,8 с) | `07:27:16.835` (через 2 мс после Progress), полный `pn-prid` добавлен в `07:27:16.839` | Первая регистрация стартует с неполными push-параметрами. Linphone дописал токен через ~6 мс. Фактический Contact первого REGISTER по логам неизвестен (Kamailio за 07:27 нет). После `07:27:20.6` аккаунт пересоздан, токен применён через `VoipPushLogger`, регистрация `Ok` в `07:27:20.994` |
| Повторный, `08:45:35` | `08:45:35.403`: `teamId:ABCD1234 voipToken:-`, после fix `voipToken:589B…:voip` | `08:45:35.361` (на 42 мс раньше Progress) | `08:45:35.405` (после Progress) | Токен в первую регистрацию попал **из пути `VoipPushLogger`**: `pn-prid` добавлен в `08:45:35.404`, на 1 мс раньше, чем PushKit Linphone сообщил о токене в `08:45:35.405`. Kamailio подтверждает `pn-prid`+`pn-param=…voip` в Contact первого REGISTER (`08:45:35.52`) |

Выводы:
- Подтверждено: в `08:45:35` первая регистрация использовала токен, доставленный через `VoipPushLogger`, ещё до того, как токен применил сам Linphone. Это ровно тот случай, который страхует логгер.
- В `07:27:16` порядок обратный: Linphone получил токен раньше (через PushKit), а логгер доставил его позже. Значит, преимущество `VoipPushLogger` по времени не гарантировано. Это страховка, а не замена.
- В первом `Progress` оба раза аккаунт приходит с `teamId:ABCD1234` (в коде `CoreDelegateAdapter` специально проверяет это значение как «значение по умолчанию»). `fixAccountPushParams` исправляет `teamId`, `bundleIdentifier` и `param`, а не только токен. То есть связка страхует и параметры push, но токен из `VoipPushLogger` нужен ей только для первого пункта.
- Риск «первая регистрация ушла с устаревшим токеном» шире, чем «токен пуст»: если у аккаунта уже сохранён старый токен (после переустановки или смены токена APNs), `fixAccountPushParams` его не заменит, потому что проверяет только пустое значение (`Account+.swift`, строки 36–39). Для замены устаревшего токена на новый нужна отдельная проверка (сравнение с `Linphone.voipToken`). В логах этот сценарий не наблюдался.

### 4.4. Что видно в логах об audio/CallKit (отдельный риск)

В Pulse 8 записей вида:
- `AudioUnit: callkit mode is disabled` (`07:27:16`, при старте);
- `AudioUnit: AudioSession activation notified but not in Callkit mode: this is an application mistake.` (`[mediastreamer][error]`, `07:27:47`, `07:27:54`, `07:29:57`, `07:30:05` и далее).

Это совпадает с `callkitEnabled = false` (`Linphone.swift:256`). CallKit ведёт приложение, а SDK о CallKit-режиме не знает. Звук в тесте шёл (`A↓75–88 kb`, `V↓…`), но эта ошибка должна быть разобрана отдельно: она может давать проблемы с аудиосессией при ответе с блокировки.

### 4.5. Что не доказано

- Что разбудило приложение в звонках 2, 3 и 5 (LOCK/BG). Записи о push нет. Возможные варианты:
  - push, который не попал в логи (от sipmanager его не было, но, например, от другого источника или из кэша PushKit);
  - приложение не было полностью приостановлено (сокет и Linphone жили в фоне). Поэтому в тесте принять INVITE можно без пробуждения. Это надо проверить запуском без Xcode-отладчика, на длинной блокировке;
  - действие пользователя (в звонке 5 `scenePhase` стал `inactive` в `08:46:54`, в том же секунду что INVITE).
- Работоспособность push на живом устройстве. В этих тестах она не проверялась, т.к. push не отправлялся.
- Что делает Linphone 5.4.88 в колбэке PushKit при `callkitEnabled = false`: репортит ли CallKit сам и когда.

---

## 5. Замечания к документу 12

Документ 12 написан по снимку `apple-v5` (ветка `dev`, коммит `8b2183cf`, 2026-08-19, пути `Packages/...`). В V6 структура другая (`Env/...`, `UI/CloudUI/...`). Часть утверждений по этой причине устарела. Ниже проверка по V6.

| # | Утверждение в документе 12 | Проверка по V6 и логам | Вердикт |
|---|---|---|---|
| 1 | «VoIP push на iOS только пишется в журнал, CallKit по push не вызывается» (`VoipPushLogger.swift:43-51`) | Строки 43–51 действительно только логируют и не вызывают `completion()`. Но CallKit вызывается из цепочки Linphone → INVITE → `showCallKitIncoming` (раздел 4.2). Вывод «CallKit по push не вызывается» не следует из кода `VoipPushLogger`. Документ также не учитывает, что `didUpdate` того же класса поставляет токен в `Linphone.voipToken`, аккаунт и подписку sipmanager (раздел 4.3) | **Неверно как вывод** |
| 2 | «Приём вызова по push на iOS не доведён» (строка 7 таблицы, «Что есть в коде», «Пропущено») | В V6 настроены: `UIBackgroundModes: voip, remote-notification`, `aps-environment=development`, `pn-provider=apns.dev`, `pn-param=4Q8AHA2XM6.ru.itv.Intercom.voip`, PushKit-регистрация Linphone. Работа push в тесте не проверена, т.к. push не отправлялся | **Не доказано в обе стороны** |
| 3 | «Кнопка „Получить аккаунт из облака“ отключена, обработчик — заглушка» (`LoginScreen.swift:145, 160`) | В V6 `LoginScreen.swift:35` — `https://sip-test1.axxoncloud.com`. Слов `disabled` и `Demo` в файле нет | **Устарело** |
| 4 | «Учётку вводят вручную или кнопкой Demo» (`LoginScreen.swift:62-90, 171-182`, `SipAccount+Demo.swift`) | В V6 этих элементов не найдено | **Устарело** |
| 5 | «Получения учётки из облака нет» | `IntercomCloudSession.activate` → `loadAccount`. В Pulse `my-sip-account` отвечает при каждом старте | **Неверно** |
| 6 | «Клиент методы sipmanager не вызывает» | `UI/CloudUI/IntercomUI/Sources/IntercomUI/Cloud/IntercomCloudSession.swift:102` → `sip.subscribeDevice`. В `Env/SipEnv/Sources/SipEnv/SipApi.swift` есть `my-sip-account`, `my-panels`, `notifications/subscription` | **Неверно** |
| 7 | «В android-intercom поиск `sip-account|sipmanager|subscription` пуст» | Android в этом расследовании не проверялся | **Не проверено** |
| 8 | sipmanager: «Новый токен записывается во все строки этого email» | Подтверждено: `sipmanager/store/store.go` (`UpdateDeviceSubscription`, выборка по `email`), `service/service.go` (`SubscribeDevice`) | **Верно** |
| 9 | «Оба метода закрыты правами `sip.view`/`sip.manage`» | Не перепроверялось | **Не проверено** |
| 10 | «Отписки нет» | В `handlers/boilerplate/server.go` только `POST /notifications/subscription` | **Верно** |
| 11 | Не упомянуто: клиент до коммита `dcfafa6a` слал `os = "iOS"` (дефолт `SipDeviceSubscription.init`). Сервер (`model/model.go`, `IsIOS`) считает iOS только `ios` и `ios.dev`, значит `iOS` попадал в ветку FCM | Подтверждено diff коммита `dcfafa6a` (2026-12-01 11:20 +0300) и `model/model.go:101-111` | **Пропущено в документе, исправлено коммитом** |
| 12 | Не упомянуто: ветка FCM при `fcmClient == nil` (`push/push_service.go`, `sendFCM`, строка ~151 `p.fcmClient.Send`) | Это вывод по коду: `NewFcmClient` при отсутствии credentials может вернуть `nil`. Поведение на стенде не проверено | **Гипотеза, проверить** |

---

## 6. Конфигурация push: bundle, топик, окружение

- Bundle ID приложения: `ru.itv.Intercom` (Pulse `appInfo.bundleIdentifier`; в Pulse `teamId:4Q8AHA2XM6`).
- Team ID `4Q8AHA2XM6`: `pn-param=4Q8AHA2XM6.ru.itv.Intercom.voip` в REGISTER из Kamailio (`08:45:35`), `Bundle.teamId` в `Env/IntercomCore/Sources/IntercomCore/Support/Bundle+.swift`.
- Топик APNs для sipmanager должен быть `ru.itv.Intercom.voip`. В `docs/README.md` sipmanager (строки ~399–403, 651–652) указаны именно эти значения. В `dev.env` (строки ~47–51) стоит заглушка `AskDevopsForThisInfo`.
- В коде sipmanager `APNSBundleID` (`config/config.go:41`) читается, но нигде не используется (grep). Реально используется `APNSTopic` (`push/push_service.go`, `sendAPNS`, `Topic: p.config.APNSTopic`).
- `os = "ios.dev"` в DEBUG (`SipDeviceSubscription.swift`, `#if DEBUG`). Sipmanager: `IsIOSDevelopment()` → APNs в режиме development (`push_service.go:86-88`).
- Значения `SIPMANAGER_APNS_*` и `SIPMANAGER_FCM_CREDENTIALS_PATH` в облачном окружении (sip-test1) не проверены.

---

## 7. Прочие находки

- **Подписка перезаписывает токен по email.** Если на `alexey.govorovsky@axxonsoft.dev` несколько устройств, последнее затирает остальные. Подписки в тесте: `07:27:20`, `08:45:35`, `08:45:55`.
- **Email sip-аккаунта `161` в sipmanager не проверен.** Push ищется по email аккаунта (`account.Email`) в `InitiateCall`. При расхождении с `alexey.govorovsky@axxonsoft.dev` push уйдёт не на то устройство.
- **`cloud user permissions unavailable: EncodeDecode.BodyDecodeError`** в Pulse. Не связано с push, но стоит проверить отдельно.
- **Сканер на бэкенде**: `94.23.26.55` шлёт INVITE на несуществующий номер. В пиковую секунду (`08:46:12`) в логе ~1000 строк ошибок. Нужны rate-limit или блок на Kamailio.

---

## 8. Открытые вопросы и план проверки

1. **Доступ Kamailio → sipmanager.** Адрес `host.docker.internal:9010` в облачном окружении: пробросить порт или заменить на имя сервиса. Без этого push не уйдёт вообще. Проверить `docker-compose` и env Kamailio.
2. **Облачный sipmanager**: значения `SIPMANAGER_APNS_TOPIC` (должен быть `ru.itv.Intercom.voip`), `SIPMANAGER_APNS_KEY_ID`, `SIPMANAGER_APNS_TEAM_ID`, `SIPMANAGER_FCM_CREDENTIALS_PATH`, режим APNs (dev).
3. **Email sip-аккаунта `161`** в sipmanager совпадает с `alexey.govorovsky@axxonsoft.dev`?
4. **Логи Kamailio за `07:27–08:32` UTC** и sipmanager за то же время. Нужны для звонков 1–4.
5. **Тест «что будит приложение»** (без Xcode-отладчика, так как под отладчиком приложение не суспендится):
   - блокировка телефона, ожидание 2–3 минуты без касаний;
   - звонок с `187` на `161`;
   - проверка: Kamailio (`CALL_SIPMANAGER_API`, без `failed`), sipmanager (`/calls`, ответ APNs), Pulse (`didReceiveIncomingPushWith` или его отсутствие, `isInBackground: true`).
   - повторить с полным закрытием приложения свайпом и с ожиданием дольше 30 минут (после этого сокет закрывается).
6. **Устаревший токен у уже созданного аккаунта.** `fixAccountPushParams` подставляет токен только при пустом значении. Если у аккаунта сохранён старый токен (например, после смены токена APNs), он не заменится. Решить: сравнивать с `Linphone.voipToken` и обновлять при расхождении, затем `refreshRegisters()`.
7. **`completion()`** в `VoipPushLogger.didReceiveIncomingPushWith`. Если Linphone не обрабатывает push сам, нужно вызвать `completion()` и сразу репортить CallKit. Apple требует это для каждого VoIP push.
8. **`callkitEnabled = false` и `callkit mode is disabled`.** Выяснить, нужен ли режим CallKit в Linphone (сейчас SDK пишет ошибку при каждой активации аудиосессии).
9. **FCM на `os = "iOS"`** (старые клиенты, до `dcfafa6a`): проверить, что sipmanager не падает при `fcmClient == nil`.
10. **Сканер `94.23.26.55`**: блок или rate-limit на Kamailio.

---

## 9. Что сделать с документом 12

1. Заменить «Приём вызова по push на iOS не доведён» на «Цепочка push → Linphone → INVITE → CallKit присутствует. На живом push не проверена (push в тесте не отправлялся)».
2. Убрать или пометить как устаревшие пункты про `LoginScreen`, ручной ввод, Demo, «получения учётки из облака нет», «клиент методы sipmanager не вызывает».
3. Указать, на какой ревизии iOS основан анализ (V6 `dcfafa6a`, а не `apple-v5 8b2183cf`).
4. В «Что есть в коде» добавить: Linphone регистрирует PushKit сам и обрабатывает push. `VoipPushLogger` логирует push и **дублирует доставку VoIP-токена** (в `Linphone.voipToken` для создания аккаунта и `fixAccountPushParams`, а также в `IntercomService.voipToken` для подписки sipmanager). `os` клиента — `ios.dev` в DEBUG и `ios` в RELEASE.
5. Добавить риск `callkit mode is disabled` / `AudioSession activation ... not in Callkit mode`.

---

## Ссылки

- Задача с логами: https://support.axxonsoft.dev/jira/browse/DQC-118912
- Исходный документ: https://github.com/soulhome2/BMS/blob/master/0005%20-%20%D0%9F%D1%80%D0%BE%D1%82%D0%BE%D1%82%D0%B8%D0%BF%D1%8B%20SIP/%D0%9F%D1%80%D0%BE%D1%82%D0%BE%D1%82%D0%B8%D0%BF%20%D1%80%D0%B0%D0%B7%D0%B4%D0%B5%D0%BB%D0%B0%20SIP/12%20-%20%D0%90%D0%BD%D0%B0%D0%BB%D0%B8%D0%B7%20%D0%B7%D0%B0%D0%BC%D0%B5%D1%87%D0%B0%D0%BD%D0%B8%D0%B9%20%D0%BA%20%D0%BF%D1%80%D0%BE%D1%82%D0%BE%D1%82%D0%B8%D0%BF%D1%83%20%D1%80%D0%B0%D0%B7%D0%B4%D0%B5%D0%BB%D0%B0%20SIP.md
- Логи бэкенда (новый): `/Users/avgx/Downloads/services_logs_20261201-084831`
- Логи бэкенда (старый): `/Users/avgx/Downloads/services_logs_20261201-062055`
- Лог приложения (Pulse): `/Users/avgx/Downloads/real-logs-2026-12-01-11-48.pulse`
- Код клиента: `Env/IntercomCore/Sources/IntercomCore/Support/VoipPushLogger.swift`, `Env/IntercomCore/Sources/IntercomCore/CallKit/CallKitManager.swift`, `Env/IntercomCore/Sources/IntercomCore/Core/Linphone.swift`, `Env/IntercomCore/Sources/IntercomCore/Core/LinphoneAccountBuilder.swift`, `Env/SipEnv/Sources/SipEnv/SipDeviceSubscription.swift`, `UI/CloudUI/IntercomUI/Sources/IntercomUI/Cloud/IntercomCloudSession.swift`
- Код sipmanager: `/Users/avgx/soft/itv/cloud/sipmanager` (`push/push_service.go`, `service/service.go`, `store/store.go`, `config/config.go`, `model/model.go`, `docs/README.md`, `dev.env`)
- Конфиг Kamailio: `/Users/avgx/soft/itv/cloud/kamailio/kamailio/kamailio.cfg` (строки 351–356, 1133–1159)
- Коммит клиента с исправлением `os`: `dcfafa6a` (`fixed SIP subsciption model use ios.dev and ios as in API`)
