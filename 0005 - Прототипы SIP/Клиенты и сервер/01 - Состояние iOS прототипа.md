---
вид: актуальный
дата: 2026-12-08
---

# Состояние iOS прототипа SIP / домофонии

> **Статус:** 🟡 прототип, приём по push не доведён · **Дата:** 2026-11-27, обновлено 2026-12-08
> **Предмет:** iOS-клиент домофонии. Основа клиента BMS — приложение BuildingClient в репозитории v6 (раздел «BuildingClient в v6»). Его ядро SIP взято из приложения ITV Intercom в apple-v5 (ветка `dev`), которое разобрано подробно в остальных разделах.
>
> **Краткий вердикт:** это SIP-лаборатория на Linphone SDK с одним экраном вызова. Учётку вводят вручную или кнопкой Demo. Приложение регистрируется по TCP, принимает входящий вызов через системный экран CallKit, получает видео только на приём и открывает дверь DTMF «#» после ответа. **Приём звонка по push не доведён.** Обработчик VoIP push приложения только пишет в журнал и CallKit не вызывает; сообщает ли о вызове в CallKit сам Linphone SDK, не проверено. В sipmanager приложение на push не подписывается. Сквозной сценарий «push из фона → ответ» кодом не подтверждён. На локальном стенде он не проверялся: там нет push (описание стенда — вне репозитория, в локальных настройках агента). Кроме того, первый вход после установки по коду не доходит до Linphone: ядро к этому моменту ещё не создано (см. «Вход и учётная запись»).
>
> **BuildingClient (v6)** берёт то же ядро и добавляет вход через облако, подписку на push, entitlements и открытие двери через реле камеры VMS. Приём по push из фона не доведён и в нём: обработчик VoIP push тот же. Признак ОС в подписке исправлен 2026-12-01 (`ios.dev` в отладочной сборке, `ios` в релизной). Список панелей клиент запрашивает методом `GET my-panels`, которого в sipmanager нет. Приложение сделано по своему проекту (2026-08-17, сверка [0002/07](../../0002%20-%20Аналитика%20и%20оценки/07%20-%20Сверка%20с%20проектными%20документами%20BuildingClient%20-%202026-12-08.md)): вкладки «Камеры · Сервисы · Профиль», в «Сервисах» — домофония, проходы — фильтр Access браузера камер, вызов — экран поверх приложения. Клиент и проект исходят из «одна SIP-учётка на облачный аккаунт», а по принятому решению учётка выдаётся на устройство.
>
> **Живой звонок 2026-12-01** (расследование коллег, [0005/23](23%20-%20Расследование%20push%20о%20входящем%20звонке%20на%20iOS.md)): 6 звонков на iPhone с BuildingClient дошли и показались в CallKit, в том числе в фоне и на заблокированном экране, но **ни одного push не было**: Kamailio стенда sip-test1 не достучался до sipmanager (`POST /calls` — «Connection refused»). Звонки пришли по уже открытой SIP-регистрации. Приём именно по push так и не проверен (раздел «Живой звонок 2026-12-01»).

---

## Исходники

| Что | Где | Версия |
|---|---|---|
| iOS-клиент ITV Intercom: ядро SIP и лабораторное приложение | [apple-v5](https://src.axxonsoft.dev/bitbucket/scm/mc/apple-v5.git), ветка `dev` | `8b2183cf` (2026-08-19) |
| iOS-клиент BMS (BuildingClient) | v6, ветка `main` | `dcfafa6` (2026-12-01); домофон — коммит `40b0d53` (2026-09-18) |
| Живой звонок: логи Kamailio, sipmanager и приложения | расследование коллег [0005/23](23%20-%20Расследование%20push%20о%20входящем%20звонке%20на%20iOS.md), логи — в задаче DQC-118912 | 2026-12-01 |
| Проектные документы BuildingClient (требования, термины, API жильца, проект приложения) | v6qa, коммит `ef5e4fb`, папка `UX/`; разбор — [0002/07](../../0002%20-%20Аналитика%20и%20оценки/07%20-%20Сверка%20с%20проектными%20документами%20BuildingClient%20-%202026-12-08.md) | 2026-08-17 |
| Документация и тесты v6 | v6qa, ветка `main` | `eda7fde` (2026-11-03) |
| sipmanager (приём вызова, push) | [axxoncloudgo](https://src.axxonsoft.dev/bitbucket/scm/proj/axxoncloudgo.git), ветка `feature/sipmanager_microservice`, каталог `sipmanager/` | `a93399952` (2026-10-06) |
| Kamailio | [kamailio](https://src.axxonsoft.dev/bitbucket/scm/new/kamailio.git), ветка `main`, файл `kamailio/kamailio.cfg` | `3d21855` (2026-11-12) |

Где лежит код клиента в apple-v5:

| Часть | Путь |
|---|---|
| Приложение (цель Xcode `IntercomApp`) | `IntercomApp/` — `IntercomApp.swift`, `Info.plist` |
| Ядро: SIP, CallKit, PushKit, логика состояний | `Packages/IntercomCore/Sources/IntercomCore/` (дальше — `IntercomCore/`) |
| Экраны | `Packages/IntercomUI/Sources/IntercomUI/` (дальше — `IntercomUI/`) |
| Проект | `VmsClientApp.xcodeproj/project.pbxproj` (дальше — `pbxproj`) |

Объём: около 3,8 тыс. строк Swift в `IntercomApp` и пакетах `Intercom*` (3,1 тыс. без пустых строк). Код появился 2026-03-10: коммиты `ea8bc512`, `5ca9cdcf`, `2628674a` («copy code from mvp for intercom»). Позже менялись только `Package.swift`: `9178214a` (2026-05-29) и `dbce3567` (2026-06-22). Другие ветки этих путей не меняют. Цель `IntercomApp` подключает пакет `IntercomUI` (`pbxproj:327-347`, `packageProductDependencies` — стр. 344; `pbxproj:19, 171, 1063-1065`). `IntercomCore` к цели напрямую не подключён, он приходит через зависимость `IntercomUI` (`Packages/IntercomUI/Package.swift:19, 27`). Других целей с этими пакетами в проекте нет. Основное приложение VMS их не использует.

---

## BuildingClient в v6 — основа клиента BMS

v6 — общий iOS/tvOS-клиент: из одних пакетов собираются несколько приложений. BuildingClient — приложение для домов: камеры облака, статус, профиль и домофон (`Apps/BuildingClient/BuildingClient.xcconfig`, `PRODUCT_FEATURES = cameras,intercom,status,profile`). Минимальная iOS — 18 (`Apps/BuildingClientUI/Package.swift`). Приложение в бете: название «Building Client β», bundle id `com.example.building.client` (тот же xcconfig). Ниже пути в v6 — от корня репозитория.

**Навигация.** Нижние вкладки «Камеры · Сервисы · Профиль» на iPhone, iPad и tvOS (`Apps/BuildingClient/BuildingClient.xcconfig:23-25`, ключи `PRODUCT_TABSSHELL_*`). В «Сервисах» один пункт — домофония (`intercom`) на iPhone и iPad, на tvOS сервисов нет (там же, `:27-29`, ключи `PRODUCT_FEATURE_SERVICES_*`). Страница домофонии (`BuildingIntercomScreen`, заголовок «Intercom») показывает состояние SIP-регистрации, настройки учётки только для чтения (номер, сервер, realm) и список панелей. Тексты страницы на английском и зашиты в код, без файлов перевода (`UI/CloudUI/IntercomUI/Sources/IntercomUI/Screens/BuildingIntercomScreen.swift:21, 29-94`).

**Откуда ядро.** Пакет `Env/IntercomCore` — копия `IntercomCore` из apple-v5. Отличаются два исходника — `IntercomService.swift` (добавлено свойство `voipToken` для подписки, из `bootstrap()` убран вызов `IntercomLogging.bootstrap()`) и `IntercomLogging.swift` — и `Package.swift` (swift-tools 6.1, другая зависимость Pulse). Файл `Support/VoipPushLogger.swift` совпадает побайтно.

| Что | Как сделано | Где |
|---|---|---|
| Вход через облако | Учётка облака приложения → `GET /api/v1/sipmanager/my-sip-account` → вход в Linphone. Ручного ввода нет | `UI/CloudUI/IntercomUI/Sources/IntercomUI/Cloud/IntercomCloudSession.swift:29-62`; `Env/SipEnv/Sources/SipEnv/SipApi.swift` |
| Нет SIP-номера | Экран «This account has no SIP number. Ask your integrator to enable intercom.» | `UI/CloudUI/IntercomUI/Sources/IntercomUI/Screens/BuildingIntercomScreen.swift:43-47` |
| Подписка на push | Ждёт VoIP-токен до 10 с, отправляет `POST notifications/subscription` с токеном, ОС (`ios.dev` в отладочной сборке, `ios` в релизной), email, часовым поясом и языком. Ошибку не обрабатывает (`try?`). Токен для подписки приходит только из `VoipPushLogger`: `didUpdate` → `IntercomService.onVoipTokenReceived` → `voipToken` | `IntercomCloudSession.swift:88-118`; `Env/SipEnv/Sources/SipEnv/SipDeviceSubscription.swift:17-21`; `VoipPushLogger.swift:40`; `IntercomService.swift:285-290` |
| Список панелей | `GET my-panels`: имя, номер, путь в дереве, онлайн, связь с камерой VMS (`vmsLink`). Ответ 403 или 404 клиент считает «домофон не подключён» и показывает пустой список: «No panels assigned to this account.» «Panel list is not available yet» — только при других ошибках (5xx, сеть). Без `vmsLink` под панелью подсказка «No camera link — open without a call is not available»; больше эта связь ни на что не влияет | `Env/SipEnv/Sources/SipEnv/SipPanel.swift`; `SipEnvError.swift` (`classify`: 403/404 → `notProvisioned`); `SipManager.swift:29-42`; `BuildingIntercomScreen.swift:66-103` |
| Проходы | Отдельного списка нет: камеры с дверью — фильтр «Access» браузера камер, в него попадают камеры с включённым и активированным реле | `UI/OneUI/CameraBrowserUI/Sources/CameraBrowserUI/Browser/CameraBrowserFilter.swift:8, :50-51` |
| Открытие двери без звонка | Через реле камеры VMS, без связи с панелью и с sipmanager. **Только при выбранном домене VMS:** `relayManager` передаётся экранам камер только из списка одного домена и из открытия камеры этого домена; в режиме облака «все домены» (`CloudCameraList`) его нет, и слайдера нет. Жилец с объектами в нескольких доменах должен переключать домен. Вживую не проверено. Слайдер строится из реле самой камеры (`model.camera.relay`, только включённые и активированные) и шлёт `POST v1/state:set` с командой `STATE_DIRECTIVE_ON` на точку доступа реле. На экране камеры слайдер виден, только если в настройках включено «показывать реле на камере» (по умолчанию выключено); второй слайдер — в карточке камеры. Свойство панели `canOpenWithoutCall` используется только в тесте | `Env/NextEnv/Sources/NextEnv/Relay/StateControlAPI.swift:31-34`; `Env/NextEnv/Sources/NextEnv/Relay/RelayManager.swift:16-31`; `UI/OneUI/CameraUI/Sources/CameraUI/Overlay/CameraOverlay.swift:55-56, 150-156, 162-178, 194-200`; `CameraBrowserUI/…/CameraDetailsSheet.swift:429-435`; `UI/OneUI/CameraBrowserUI/Sources/CameraBrowserUI/NextCameraList.swift:41`; `UI/OneUI/CameraUI/Sources/CameraUI/NextCameraOpenDestination.swift:74` |
| Экран вызова | `fullScreenCover` поверх всей оболочки приложения, пока вызов не в состоянии «нет вызова»; закрытие экрана отклоняет вызов. Дверь в звонке открывается нажатием кнопки с замком (DTMF), а не слайдом. Проект BuildingClient требует слайд и в звонке — вопрос владельцу ([0002/07](../../0002%20-%20Аналитика%20и%20оценки/07%20-%20Сверка%20с%20проектными%20документами%20BuildingClient%20-%202026-12-08.md), 3.7, 5.10) | `UI/CloudUI/IntercomUI/Sources/IntercomUI/Cloud/IntercomAccountPresentation.swift:18-41`; `UI/CloudUI/IntercomUI/Sources/IntercomUI/Screens/IntercomScreen.swift:51-84` |
| Число учёток | Одна SIP-учётка на облачный аккаунт: одна сессия, одна учётка из `my-sip-account`. Так задумано и в проекте BuildingClient. По принятому решению учётка выдаётся на устройство и приложение держит несколько учётных записей (0002/07, 4.1) — клиент и `my-sip-account` под это меняются | `UI/CloudUI/IntercomUI/Sources/IntercomUI/Cloud/IntercomCloudSession.swift:21, 29-62` |
| Entitlements | `aps-environment = development`, доступ к Keychain | `Apps/BuildingClient/BuildingClient.entitlements` |
| Приход VoIP push | Как в apple-v5: обработчик приложения только пишет в журнал, CallKit и `completion()` не вызывает. По журналу живого запуска Linphone SDK заводит и свой PushKit и получает тот же токен (0005/23, раздел 4.1). Что SDK делает с пришедшим push при выключенном встроенном CallKit, не проверено | `Env/IntercomCore/Sources/IntercomCore/Support/VoipPushLogger.swift:43-51`; `Linphone.swift:180-186, 256` |

**Что не сходится с сервером:**

- **`my-panels` в sipmanager нет.** Метода нет в swagger ветки `feature/sipmanager_microservice` и ни в одной ветке axxoncloudgo (`git log --all -S my-panels` пуст). Поэтому список панелей на текущем сервере всегда пустой. Открытие через реле от этого не зависит: оно идёт через камеры VMS.
- **Подписка** требует от пользователя право `sip.manage` (`sipmanager/service/service.go:158-164`) и хранится по email (`service.go:175-190`). Жилец без этого права подписаться не сможет, а клиент об ошибке не сообщит. Проект BuildingClient выдаёт жильцу только `canViewSip` (`sip.view`): с ним `my-sip-account` отвечает, а подписка — 403. На стенде sip-test1 подписка в живом тесте прошла с ответом 200 ([0005/23](23%20-%20Расследование%20push%20о%20входящем%20звонке%20на%20iOS.md)); по коду это значит, что у тестовой записи было право `sip.manage` или на стенде другая версия sipmanager. Не проверено.
- **Признак ОС** исправлен коммитом `dcfafa6` (2026-12-01): клиент шлёт `ios.dev` в отладочной сборке и `ios` в релизной (`SipDeviceSubscription.swift:17-21`), как ждёт sipmanager (`sipmanager/model/model.go:9-11, 86-88`). До него клиент слал `iOS`, а всё, кроме `ios` и `ios.dev`, sipmanager отправляет через FCM (`sipmanager/push/push_service.go:85-91`). Остаётся риск: признак выбирается по конфигурации сборки, а окружение APNs — по профилю подписи. Релизная сборка, подписанная профилем разработчика, получит токен песочницы, а пометку `ios` — и push уйдёт в боевой APNs. Не проверено.
- **Bundle id.** В репозитории `com.example.building.client` (`Apps/BuildingClient/BuildingClient.xcconfig:3`), а на телефоне в живом тесте стоял `ru.itv.Intercom` (0005/23, раздел 1). Значит, тестовую сборку подписывали с настройкой вне репозитория. Topic APNs в sipmanager (`SIPMANAGER_APNS_TOPIC`) и param в регистрации (`<TeamID>.<bundle id>.voip`, `Account+.swift:52`) зависят от bundle id: сборка из репозитория без этой правки push под topic `ru.itv.Intercom.voip` не получит.

### Живой звонок 2026-12-01

Коллеги звонили с SIP-аккаунта `187` на iPhone с BuildingClient (сборка 951, стенд sip-test1) и разобрали логи Kamailio, sipmanager и журнал приложения. Подробно — [0005/23](23%20-%20Расследование%20push%20о%20входящем%20звонке%20на%20iOS.md); здесь — что подтверждено и что из этого следует.

| Что | Что показали логи | Что это значит |
|---|---|---|
| Push при звонке | sipmanager ни разу не получил `POST /calls`: Kamailio обращается к `host.docker.internal:9010` и получает «Connection refused» | Push не отправлялся ни для одного звонка. Это настройка стенда, а не код: адрес sipmanager в Kamailio правится руками под площадку ([0005/03](03%20-%20Состояние%20Kamailio.md)) |
| Звонки в фоне и на блокировке | Все 6 звонков дошли и показались в CallKit, записи о приходе push нет | Пришли по открытой TCP-регистрации. Что держало приложение живым, не выяснено: возможно, отладчик Xcode (под ним приложение не засыпает). Вывод «в фоне без push звонки не доходят» этим не опровергнут |
| PushKit в Linphone SDK | В журнале строки SDK `[PushKit] … credentials updated with voip token` | SDK заводит свой PushKit — то, что раньше было «не проверено». Обрабатывает ли SDK сам приход push, по логам не видно: push не приходил |
| Токен в первой регистрации | При одном запуске токен в Contact первой регистрации попал через `VoipPushLogger`, при другом — раньше от самого SDK | `VoipPushLogger` — не только журнал: он единственный источник токена для подписки и страховка для регистрации |
| Аудиосессия | Ошибка SDK `AudioSession activation notified but not in Callkit mode: this is an application mistake` при каждом ответе | Следствие `callkitEnabled = false` (`Linphone.swift:256`). Звук в тесте шёл; может мешать при ответе с заблокированного экрана. Не проверено |

По коду найден ещё один риск: `fixAccountPushParams` подставляет токен, только если в учётке он пустой (`Account+.swift:36-39`). Если у учётки остался старый токен (переустановка, смена токена APNs), он не заменится, и push пойдёт на мёртвый токен. В тесте не наблюдался.

**Возможный дефект:** вход вызывается сразу после асинхронного запуска ядра (`IntercomCloudSession.swift:41-48`; `Env/IntercomCore/Sources/IntercomCore/Core/Linphone.swift:138-141`). Если ядро не успело создаться за время запроса учётки, вход молча пропускается (`Linphone.swift:69-70`, `:308-310`). Та же гонка, что при первом входе в apple-v5. На устройстве не проверено.

**Документация и тесты.** В v6qa домофон назван заглушкой (`DOC/Architecture-ru.md:101, 154`) — документация отстаёт от кода. Раздел «Buildings» в v6qa — поэтажные планы Интеллекта, к домофону не относится. Snapshot-тесты в v6qa есть только для VmsClient. В v6 есть юнит-тесты разбора учётки и `my-panels` (`Env/SipEnv/Tests/SipEnvTests/CloudSipAccountTests.swift`); тестов `IntercomCore` и `IntercomUI` нет.

---

## Что это за приложение

| Параметр | Значение | Где в коде |
|---|---|---|
| Название, bundle ID | ITV Intercom, `ru.itv.Intercom` | `pbxproj:803, 819` (Debug), `:846, 862` (Release) |
| Версия | 1.0, сборка 21 | `pbxproj:798, 818` (Debug), `:841, 861` (Release) |
| Минимальная iOS | 18.6 у приложения, 18.0 у пакетов | `pbxproj:813`; `Packages/IntercomCore/Package.swift:11` |
| SIP SDK | `linphone-sdk-swift-ios`, точно 5.4.88 | `Packages/IntercomCore/Package.swift:22-25` |
| Прочие зависимости | swift-log; форки Pulse (журнал) и ButtonKit (кнопки) с GitHub, ветка `main` без фиксации версии | `Packages/IntercomCore/Package.swift:26-30`; `Packages/IntercomUI/Package.swift:18-22` |
| SDK производителей панелей | нет: панель для приложения — обычный SIP-абонент | — |
| README и тесты в `Intercom*` | нет | — |

Экраны: онбординг (разрешения на уведомления и микрофон), вход, экран вызова и настройки. В настройках показаны данные учётки, состояние регистрации, журналы и SIP-трасса (`IntercomUI/IntercomRootView.swift:18-27, 38-55`; `IntercomUI/Screens/SettingsScreen.swift:19-122`).

---

## Устройство

```text
IntercomApp (SwiftUI)
  └─ IntercomUI   — экраны: онбординг, вход, вызов, настройки, журналы, SIP-трасса
  └─ IntercomCore
       ├─ IntercomService     — синглтон: связывает SDK, логику состояний, CallKit и UI
       ├─ IntercomCoordinator — логика состояний: события → состояние + команды (effects)
       ├─ Linphone + CoreDelegateAdapter — обёртка над Linphone Core
       ├─ CallKitManager      — системный экран входящего и аудиосессия
       └─ VoipPushLogger      — регистрация PushKit и получение VoIP-токена
```

Путь события: `LinphoneEvent` → `IntercomService` → `IntercomEvent` → `IntercomCoordinator` → `IntercomState` (для UI) и `IntercomEffect` (для CallKit). Код: `IntercomCore/Public/IntercomService.swift:135-237`, `IntercomCore/FSM/IntercomCoordinator.swift:79-110`.

`IntercomCoordinator` — класс с изменяемым состоянием. Через 0,8 с после конца вызова он сам сбрасывает состояние в `idle` по таймеру (`IntercomCoordinator.swift:195-207`). Команд у него две: показать входящий в CallKit и закрыть его (`IntercomCore/FSM/IntercomEffect.swift:5-12`).

Запуск. В приложении нет `AppDelegate`. Всё ядро запускает `IntercomService.bootstrap()`: журналы, PushKit, CallKit, Linphone Core. Вызывается он из `onAppear` главного экрана, который виден только после входа (`IntercomUI/IntercomRootView.swift:19-20, 67-69`; `IntercomService.swift:52-69`). До входа приложение не регистрирует ни SIP, ни PushKit, и ядра Linphone до входа нет.

---

## Вход и учётная запись

| Что | Как сделано | Где |
|---|---|---|
| Ручной вход | Форма: SIP-сервер, домен, realm, номер, пароль. Транспорт не выбирается, всегда TCP | `IntercomUI/Screens/LoginScreen.swift:61-96, 105-119`; `IntercomCore/Account/SipAccount.swift:21` |
| Хранение | Все поля, включая пароль, лежат открытым текстом в `@AppStorage` (UserDefaults), не в Keychain | `LoginScreen.swift:9-14, 34-41` |
| Кнопка Demo | Входит под учёткой, зашитой в исходник: номер `145`, сервер `49.13.224.57:5060`, домен и realm `integrator-7.axxoncloud.local`, TCP. Пароль тоже лежит в исходнике. В комментарии указан тестовый контур sip-test1 | `IntercomCore/Account/SipAccount+Demo.swift:4-12`; `LoginScreen.swift:171-185` |
| «Получить аккаунт из облака» | Кнопка выключена, в обработчике `TODO` | `LoginScreen.swift:141-160` |
| Число учёток | Одна: при входе все прежние учётки удаляются | `IntercomCore/Core/Linphone.swift:313-315` |
| Выход | Снимает регистрацию и удаляет учётку и пароли из Linphone | `Linphone.swift:336-341`; `IntercomCore/Core/LinphoneAccountBuilder.swift:91-108` |

**Первый вход по коду не доходит до Linphone.** Кнопки «Войти» и Demo вызывают `service.login()` и сразу ставят `hasAccount = true` (`LoginScreen.swift:109-119, 180-184`). В этот момент `bootstrap()` ещё не вызывался: он стоит в `onAppear` главного экрана, который показывается только при `hasAccount` (`IntercomRootView.swift:19-20, 67-69`). Ядро Linphone создаётся только в `startCore()` (`Linphone.swift:138-168`), а `login()` выполняется через `doOnCoreQueue`, где первая строка — `guard let core else { return }` (`Linphone.swift:69-70, 308-315`). Поэтому учётка в ядро не добавляется. Затем главный экран запускает `bootstrap()`, ядро создаётся из `linphonerc` без учётки. При следующих запусках картина та же: `linphonerc` пуст. Регистрация появится после «Выйти» в настройках (`SettingsScreen.swift:52-55`) и повторного входа: ядро к тому времени уже создано. На устройстве не проверено.

В sipmanager есть `GET /my-sip-account`: он выдаёт SIP-учётку пользователю облака (`sipmanager/handlers/boilerplate/server.go:734`). Приложение его не вызывает. В `Intercom*` вообще нет обращений к облаку по HTTP.

---

## Регистрация SIP

| Параметр | Значение | Где |
|---|---|---|
| Транспорт | TCP: задан в конфиге ядра и в учётке. Вариант TLS в перечислении есть, но не используется | `Linphone.swift:175`; `LinphoneAccountBuilder.swift:79-86` |
| Шифрование медиа | нет: `media_encryption=none`, LIME и ZRTP выключены | `Linphone.swift:176-178, 273` |
| Срок регистрации | `expires = 601` | `LinphoneAccountBuilder.swift:61` |
| Параметры push в регистрации | Разрешены. Provider `apns.dev` в отладочной сборке, `apns` в релизной. Токен `<VoIP-токен>:voip`, param `<TeamID>.ru.itv.Intercom.voip` | `LinphoneAccountBuilder.swift:62-76`; `IntercomCore/Core/Account+.swift:18-57` |
| Сохранение между запусками | Конфиг ядра в файле `linphonerc`: если учётка попала в ядро, регистрация восстанавливается при новом запуске. Первый вход в ядро не попадает, см. выше | `Linphone.swift:149-162` |
| Ограничения ядра | один вызов (`maxCalls = 1`), чат и конференции выключены, IPv6 и DNS SRV выключены | `Linphone.swift:249-275` |
| Свёрнутое приложение | По событию `willResignActive` keep-alive выключается и вызывается `enterBackground`. Это событие приходит не только при уходе в фон, но и при открытии Центра управления, системных алертах, системном экране вызова. По `didBecomeActive` keep-alive включается снова | `Linphone.swift:203-244` |

Состояния регистрации обработаны не все. Обрабатываются «зарегистрирован» и «ошибка». На `Cleared`, `None` и `Refreshing` стоит `TODO` (`IntercomCore/Core/CoreDelegateAdapter.swift:75-98`). События `registrationLost`, `coreStopped`, `callError`, `videoStarted` уходят в ветку «UNHANDLED EVENT … TODO» (`IntercomService.swift:234-235`). Состояние доступности «только push» (`pushOnly`) объявлено в `IntercomCore/FSM/State/CallAvailabilityState.swift:20` и вычисляется в `IntercomCoordinator.swift:115-132`. Но события, которые к нему ведут, закомментированы (`IntercomService.swift:200-210`), поэтому оно не наступает.

---

## Приём вызова, видео и звук

| Шаг | Что делает код | Где |
|---|---|---|
| Пришёл INVITE | Linphone `IncomingReceived` → состояние `incoming` → в CallKit показывается входящий. Подпись всегда «Intercom», номер звонящего не передаётся. UUID новый, с SIP Call-ID не связан | `Linphone.swift:515-520`; `IntercomCoordinator.swift:173-176`; `IntercomService.swift:168-172`; `IntercomCore/CallKit/CallKitManager.swift:43-58` |
| Early media | При состоянии `IncomingEarlyMedia` к вызову привязывается видео, на экране появляется кнопка «Принять» | `Linphone.swift:523-526`; `IntercomUI/Screens/IntercomScreen.swift:51-61` |
| Ответ | Из CallKit (`CXAnswerCallAction`) или кнопкой в приложении → `acceptWithParams`: видео включено, только на приём (`RecvOnly`) | `CallKitManager.swift:138-142`; `Linphone.swift:395-410` |
| Соединение | `StreamsRunning` → состояние `connected`, звук на громкую связь | `Linphone.swift:529-533, 378-389` |
| Конец | `End` / `Released` / `Error` → конец вызова в CallKit → через 0,8 с `idle` | `Linphone.swift:540-544`; `IntercomCoordinator.swift:195-207`; `CallKitManager.swift:121-133` |
| Сброс с телефона | Кнопка в приложении или «Отклонить» в CallKit → `terminate()` | `Linphone.swift:412-420`; `CallKitManager.swift:144-150` |

Входящий показывается через CallKit при каждом INVITE, в том числе когда приложение открыто. Встроенный CallKit в Linphone выключен (`callkitEnabled = false`): системным экраном управляет само приложение (`Linphone.swift:256`). Аудиосессию после ответа включает CallKit (`CallKitManager.swift:164-174`).

**Видео до ответа под вопросом.** Приложение не вызывает `acceptEarlyMedia` ни в каком виде (поиск по `Intercom*` пуст). По описанию API Linphone, входящий вызов переходит в `IncomingEarlyMedia`, когда приложение само принимает early media. Значит, в состоянии `incoming` экран приложения показывает только статус без кнопки ответа (`IntercomScreen.swift:46-49`), и ответить можно только из CallKit. Появляются ли картинка и кнопка «Принять» до ответа, видно только на живом вызове. **Не проверено.**

| Медиа | Настройка | Где |
|---|---|---|
| Видео | Только приём: показ включён, камера и превью выключены. Кодек только H.264 | `Linphone.swift:262-264, 282-286, 405-406` |
| Звук | Разрешены PCMU, PCMA, G726, G722. Остальные, включая Opus, выключены. Имя G726 сравнивается со строкой `g726`. Включится ли он, если SDK называет его иначе (например, `G726-32`), не проверено | `Linphone.swift:288-293` |
| Окно видео | `UIView`, растянутое под экран вызова. К ядру привязывается в главном потоке | `IntercomUI/Components/VideoCallView.swift:6-26`; `Linphone.swift:347-376` |

---

## Открытие двери

- Кнопка с замком есть только в состоянии `connected`, то есть после ответа (`IntercomScreen.swift:63-84`).
- По нажатию в вызов отправляется DTMF `#`. Символ зашит в коде (`Linphone.swift:422-430`).
- В учётке есть поле способа открытия `unlockMethod`: DTMF с кодом или SIP INFO (`IntercomCore/Account/SipAccount.swift:13, 22, 36-43`). Оно нигде не читается: код DTMF не настраивается, SIP INFO не отправляется.
- DTMF, набранный в системном экране CallKit, тоже уходит в вызов (`CallKitManager.swift:158-162`; `Linphone.swift:432-439`).
- Открыть дверь без вызова нельзя: HTTP-запроса к панели или облаку нет.

Подробнее о способах открытия — [30/03 Открытие двери](../../0004%20-%20Сводки%20по%20компонентам/03%20-%20Открытие%20двери%20-%20DTMF%20и%20HTTP-unlock.md).

---

## Push и работа в фоне

### Что есть в клиенте

| Звено | Как сделано | Где |
|---|---|---|
| Фоновые режимы | `UIBackgroundModes`: `voip`, `remote-notification` | `IntercomApp/Info.plist:16-20` |
| Регистрация PushKit | `PKPushRegistry` с типом `.voIP` создаётся в `init` синглтона `VoipPushLogger` при первом обращении к `.shared` из `IntercomService.bootstrap()`, то есть после входа, когда главный экран появился. Сам `VoipPushLogger.bootstrap()` пустой. Обработчика отзыва токена (`didInvalidatePushTokenFor`) нет | `IntercomCore/Support/VoipPushLogger.swift:12-25, 28-52`; `IntercomService.swift:59` |
| VoIP-токен | Переводится в hex и передаётся в Linphone. Попадает только в параметры push в регистрации SIP (Contact) | `VoipPushLogger.swift:30-41`; `Linphone.swift:298-301`; `LinphoneAccountBuilder.swift:72-76` |
| Приход VoIP push | `didReceiveIncomingPushWith` только пишет payload в журнал. CallKit не вызывается, `completion()` не вызывается | `VoipPushLogger.swift:43-51` |
| Push в ядре Linphone | В ядре включён `pushNotificationEnabled` (с переключением выкл./вкл. вокруг `start()`), встроенный CallKit SDK выключен. По коду приложения не видно, регистрирует ли SDK свой PushKit. Журнал живого запуска BuildingClient (то же ядро) показывает: регистрирует и получает тот же токен (0005/23). Что SDK делает с пришедшим push, не проверено | `Linphone.swift:180-186, 256` |
| Push через Linphone | `onPushNotificationReceived` → `handlePushNotification` тоже только пишет в журнал | `CoreDelegateAdapter.swift:123-126`; `Linphone.swift:473-475` |
| Подписка в sipmanager | Нет: `POST /notifications/subscription` не вызывается, HTTP-клиента к облаку нет | поиск по `Intercom*` пуст |
| Права сборки (entitlements) | У цели `IntercomApp` нет файла `.entitlements` и нет `CODE_SIGN_ENTITLEMENTS`. У других целей проекта они есть | `pbxproj:792-870`; ср. `pbxproj:641, 689, 735, 885` |

### Что делает сервер

- Kamailio на каждый новый INVITE асинхронно вызывает `POST …/sipmanager/calls` с номером абонента, номером звонящего и Call-ID (`kamailio.cfg:361-366, 1201-1233`).
- sipmanager по номеру находит SIP-аккаунт и рассылает push по подпискам с email этого аккаунта (`sipmanager/service/service.go:195-221`). Для iOS это VoIP push через APNs с полями `type=incoming_call`, `from-uri`, `display-name`, `call-id` (`sipmanager/push/push_service.go:85-129`). Topic задаётся переменной `SIPMANAGER_APNS_TOPIC` (`sipmanager/config/config.go:42`). Для этого приложения он должен быть `ru.itv.Intercom.voip`. Значение на стендах не проверено.
- Подписку создаёт `POST /notifications/subscription` (`server.go:735`). Он требует права `sip.manage` (`service.go:158-164`). Если подписка с этим email уже есть, новая её заменяет (`service.go:175-190`).
- Параметры push из Contact Kamailio не использует для рассылки. Модуля push в нём нет. В REGISTER он только меняет `pn-silent` и `pn-timeout` (`kamailio.cfg:546, 1245-1265`).
- Если абонент недоступен (408/480/487), Kamailio повторяет INVITE до 6 раз; в комментарии кода это «30 секунд», по таймерам на повтор уходит 5–10 с (`kamailio.cfg:1152`, `:1163`), вживую не измерено. Перед каждым повтором он заново ищет контакт (`kamailio.cfg:1119-1190`, `395-427`). Это даёт разбуженному приложению время заново зарегистрироваться. Повтор срабатывает только на ответы 408/480/487 (`kamailio.cfg:1130`). Если контакта в location нет вовсе (регистрация истекла или снята), код уходит в ветку ответа 404 (`kamailio.cfg:609-629`). Дойдёт ли до повторов вызов в этом случае, по коду однозначно не видно: код ответа берётся из `$rc` уже после `xlog` (`kamailio.cfg:618`), и при несовпадении INVITE уходит в `RELAY`. Не проверено, нужен живой вызов на рабочем Kamailio. Голосовой почты нет: `WITH_VOICEMAIL` не определён (`kamailio.cfg:3-12`), маршрут `TOVOICEMAIL` пустой (`kamailio.cfg:1051-1076`).

### Вывод по push

Цепочка «панель звонит → push будит приложение → системный экран вызова → ответ» в коде рвётся в двух местах:

1. **Push до телефона не доходит:** приложение не подписывается в sipmanager, а sipmanager шлёт push только по подпискам. Токен из Contact никто не использует.
2. **Пришедший push не обрабатывается кодом приложения:** CallKit не вызывается. Сообщает ли о вызове сам Linphone SDK при выключенном встроенном CallKit, не проверено ни по коду, ни вживую. По документации Apple (PushKit, iOS 13 и новее), приложение, которое получило VoIP push и не сообщило о вызове в CallKit, система завершает, а после повторов перестаёт доставлять ему VoIP push.

К этому добавляются ещё три вещи:

- PushKit регистрируется не при запуске, а из `onAppear` экрана. Сработает ли это при запуске приложения в фоне по push, не проверено.
- В сборке нет entitlements. По правилам Apple для push нужно право Push Notifications (`aps-environment`). Выдаст ли iOS токен без него, видно только на сборке на устройстве. Не проверено.
- `ATS` открыт для любых HTTP-соединений (`NSAllowsArbitraryLoads`, `Info.plist:7-15`). Для прототипа это допустимо, в релиз так нельзя.

В открытом приложении вызов работает без push: SIP по TCP держится, INVITE приходит напрямую. Работает ли приём из фона без push, зависит от того, сохранит ли iOS TCP-соединение у свёрнутого приложения. Код на это не рассчитывает: keep-alive выключается уже по `willResignActive` (`Linphone.swift:205-211, 240`). В живом тесте BuildingClient звонки в фоне и на блокировке дошли без push (раздел «Живой звонок 2026-12-01»), но проверка без отладчика и с долгой блокировкой не делалась.

---

## Сводка: есть / нет

**Есть в коде:**

- вход вручную и кнопкой Demo, одна учётка, восстановление регистрации после перезапуска (если учётка попала в ядро);
- регистрация SIP по TCP с параметрами push в Contact;
- входящий вызов через системный экран CallKit, ответ, сброс, конец вызова с той стороны;
- видео H.264 только на приём, звук G.711 / G.722 (и G726, если SDK примет имя), громкая связь;
- открытие двери DTMF «#» после ответа, DTMF из CallKit;
- получение VoIP-токена PushKit;
- журналы (Pulse, постоянный журнал), SIP-трасса, экран состояния регистрации;
- онбординг с запросом разрешений на уведомления и микрофон.

**Нет в коде:**

- показ вызова в CallKit по push и вызов `completion()` (приём из фона);
- подписка на push в sipmanager;
- получение учётки из облака (`/my-sip-account`), вход по учётке облака;
- entitlements (Push Notifications);
- хранение пароля в Keychain;
- несколько учёток и подпись «в какое помещение звонят»: на экране всегда «Intercom»;
- настраиваемый код DTMF и SIP INFO (поле есть, не используется);
- открытие двери вне вызова (HTTP), просмотр камеры вне вызова;
- TLS / SRTP;
- обработка части состояний регистрации и ошибок вызова (`TODO`), состояния `ending` и `error` не выставляются;
- README и тесты.

В BuildingClient (v6) из этого списка уже есть: получение учётки из облака, подписка на push в sipmanager, entitlements, открытие двери вне вызова через реле камеры VMS (см. «BuildingClient в v6»).

**Дефекты:**

- первый вход после установки не доходит до Linphone: ядро ещё не создано, учётка не добавляется (`LoginScreen.swift:109-119`; `IntercomRootView.swift:67-69`; `Linphone.swift:69-70`). На устройстве не проверено.

---

## Что нужно сделать (по требованиям этапа 1)

Это требования, а не состояние кода. Делать их в BuildingClient (v6), а не в apple-v5. Источники требований — [Концепция v2](../../0001%20-%20ТЗ%20и%20Концепция/02%20-%20Концепция%20интегрированной%20цифровой%20экосистемы%20управления%20МКД%20%28v2%29.md) и оценка [04](../../0002%20-%20Аналитика%20и%20оценки/04%20-%20Оценка%20трудозатрат%20-%20МКД.md).

1. **Запуск ядра:** создавать ядро Linphone до входа (при запуске приложения) или повторять вход после старта ядра.
2. **Приём по push:** регистрировать PushKit при запуске приложения и в обработчике push сразу показывать вызов в CallKit, затем вызывать `completion()`. После этого дождаться регистрации SIP и INVITE (Kamailio повторяет его до 6 раз, общее время не измерено) и связать вызов CallKit с SIP-вызовом по Call-ID из push.
3. **Подписка устройства в sipmanager** (`/notifications/subscription`; в BuildingClient вызов есть, нужно обрабатывать ошибку) с VoIP-токеном и признаком ОС `ios` / `ios.dev` (`sipmanager/model/model.go:10-11, 86-96`; всё прочее sipmanager шлёт через FCM, `sipmanager/push/push_service.go:85-91`). На стороне сервера: подписка не должна требовать `sip.manage` от жильца, одна подписка на устройство, а не на email.
3а. **Токен и CallKit в ядре:** заменять устаревший токен в учётке, а не только пустой (сравнивать с `Linphone.voipToken`, затем `refreshRegisters()`); решить, включать ли CallKit-режим Linphone (`callkitEnabled`) или сообщать SDK об активации аудиосессии самим.
4. **Вход по учётке облака:** в BuildingClient сделан; устранить гонку с запуском ядра, пароль хранить в Keychain.
4а. **Список панелей:** на сервере нужен метод «мои панели» (`my-panels`), которого ждёт BuildingClient: имя, путь в доме, онлайн, связь с камерой, по модели жильца — помещение.
5. **Модель жильца:** SIP-учётка на устройство, несколько учётных записей в приложении, на экране вызова видно помещение.
6. **Сборка для выпуска:** entitlements есть в BuildingClient (`aps-environment` нужно перевести в `production`), закрыть ATS, свой bundle id вместо `com.example.building.client`, коммерческая лицензия Linphone (см. [30/05 Linphone](../../0004%20-%20Сводки%20по%20компонентам/05%20-%20Linphone.md)).
7. **Дверь:** код открытия из настроек панели; открытие вне вызова — по решению для панелей Beward и BAS-IP ([30/03](../../0004%20-%20Сводки%20по%20компонентам/03%20-%20Открытие%20двери%20-%20DTMF%20и%20HTTP-unlock.md)).
8. Решить, нужно ли видео до ответа. Если нужно — явно принимать early media, как в Android-лаборатории ([40/02](02%20-%20Состояние%20Android%20прототипа.md)).

---

## Не проверено

| Что | Почему | Чего не хватает |
|---|---|---|
| Живой вызов с панели на iOS (видео, звук, DTMF) | Вызовов не делали. На локальном стенде `https://axxonnet.test` Kamailio — заглушка (описание стенда — вне репозитория, в локальных настройках агента) | Устройство с iOS, рабочий Kamailio, панель или софтфон |
| Приём по push из фона | По коду не работает, см. выше. На стенде нет push: ключей APNs/FCM нет (описание стенда — вне репозитория, в локальных настройках агента) | Доработка клиента, ключи APNs, стенд с push |
| Видео до ответа (early media) | Зависит от поведения SDK на живом вызове | Живой вызов |
| Работает ли G726 | Зависит от имени кодека в SDK | SDP живого вызова |
| Выдаётся ли VoIP-токен без entitlements | Нужна подпись и запуск на устройстве | Сборка на устройстве |
| Значение `SIPMANAGER_APNS_TOPIC` на стендах | В коде только имя переменной | Доступ к конфигурации стенда |
| Первый вход и регистрация на устройстве | По коду первый вход не доходит до ядра | Сборка на устройстве |
| BuildingClient: приём по push | Собран и запущен коллегами 2026-12-01 (0005/23): вход через облако, подписка и звонок по открытой регистрации работают; push не отправлялся — Kamailio стенда не достучался до sipmanager | Исправить адрес sipmanager в Kamailio стенда; звонок на заблокированный телефон без отладчика, после долгой паузы и после закрытия приложения |
| Что держит BuildingClient на связи в фоне без push | В тесте звонки дошли без push, но, возможно, под отладчиком | Тот же звонок без отладчика |
| Список панелей BuildingClient | Метода `my-panels` в sipmanager нет | Метод на сервере |
| Как SDK обрабатывает пришедший push при `callkitEnabled = false` | Свой PushKit SDK заводит (журнал 0005/23), но push в тесте не приходил | Звонок с работающим push; разбор исходников Linphone SDK 5.4 |
| Что получает панель, если контакта в location нет | Код ответа в Kamailio берётся из `$rc` после `xlog` | Живой вызов на рабочем Kamailio |

Адрес в комментарии к Demo указывает на контур sip-test1 (`SipAccount+Demo.swift:4`). BuildingClient по умолчанию входит в облако sip-test1 (v6 `UI/CloudUI/IntercomUI/Sources/IntercomUI/Screens/LoginScreen.swift:35`), на нём и прошёл живой тест 0005/23. Локальный стенд этой работы — `https://axxonnet.test`.

---

## Ссылки

- [40/02 — Состояние Android прототипа](02%20-%20Состояние%20Android%20прототипа.md)
- [40/03 — Состояние Kamailio](03%20-%20Состояние%20Kamailio.md)
- [40/04 — Интеграция облака и sipmanager](04%20-%20Состояние%20интеграции%20облака%20и%20sipmanager.md)
- [40/06 — Устройство SIPManager](06%20-%20Устройство%20SIPManager.md)
- [30/03 — Открытие двери](../../0004%20-%20Сводки%20по%20компонентам/03%20-%20Открытие%20двери%20-%20DTMF%20и%20HTTP-unlock.md)
- [30/05 — Linphone](../../0004%20-%20Сводки%20по%20компонентам/05%20-%20Linphone.md)
- [40/23 — Расследование push на живом звонке](23%20-%20Расследование%20push%20о%20входящем%20звонке%20на%20iOS.md)
- [10/05 — Готовность решения](../../0002%20-%20Аналитика%20и%20оценки/05%20-%20Готовность%20решения%20-%202026-11-27.md)
- [10/04 — Оценка трудозатрат](../../0002%20-%20Аналитика%20и%20оценки/04%20-%20Оценка%20трудозатрат%20-%20МКД.md)
- [00/02 — Концепция v2](../../0001%20-%20ТЗ%20и%20Концепция/02%20-%20Концепция%20интегрированной%20цифровой%20экосистемы%20управления%20МКД%20%28v2%29.md)
