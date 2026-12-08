---
вид: актуальный
дата: 2026-11-27
---

# Состояние Android прототипа SIP / домофонии

> **Статус:** 🟡 лабораторный прототип · **Дата:** 2026-11-27
> **Предмет:** что умеет Android-приложение android-intercom по исходникам: SIP, early media, push, сервисы, манифест; чего в нём нет.
> **Краткий вердикт:** android-intercom — однооконная SIP-лаборатория на Linphone SDK 5.4.46. Пока приложение открыто и зарегистрировано, оно принимает вызов с ранним видео (183 early media), отвечает с видео и звуком, открывает дверь DTMF и звонит само. Приём вызова по push не замкнут: push только показывает уведомление, SIP по нему не поднимается, foreground-сервиса и системного экрана звонка нет. До продукта нужны живучесть в фоне, экран звонка через Telecom и разрешения Android 13–14.

---

## Исходники

| Что | Репозиторий | Ветка | Коммит | Дата |
|---|---|---|---|---|
| Android SIP lab | android-intercom (Bitbucket, проект `mc`) | `master` | `219e934` | 2026-04-20 |
| sipmanager (сервер push) | axxoncloudgo, каталог `sipmanager` | `feature/sipmanager_microservice` | `a93399952` | 2026-10-06 |
| Kamailio (вызов sipmanager) | kamailio (проект `new`) | `main` | `3d21855` | 2026-11-12 |
| iOS (для сравнения early media) | apple-v5 (проект `mc`) | `dev` | `8b2183c` | 2026-08-19 |

Сокращения в ссылках: `and` — android-intercom, `sm` — sipmanager, `kam` — `kamailio/kamailio.cfg`. Пути `and` даны от `app/src/main/java/com/axxonsoft/intercom/`, если не сказано иначе.

Объём: около 4,8 тыс. строк Kotlin в `app/src/main` (4,2 тыс. без пустых строк), 53 коммита с 2024-01-05 по 2026-04-20 (51 без слияний). Тестов, кроме шаблонных `ExampleUnitTest` и `ExampleInstrumentedTest`, нет. README нет.

Живой звонок и push на этих версиях не проверены: на локальном стенде `https://axxonnet.test` Kamailio — заглушка и push не настроен. Итоговый (merged) манифест не собирался.

---

## Два Android-проекта

| | android-intercom | domofon |
|---|---|---|
| Что это | SIP-лаборатория: вход в облако, выбор SIP-аккаунта, приём и исходящий вызов | продуктовый прототип на том же SIP-ядре |
| Исходники | есть, разобраны ниже | **нет доступа к репозиторию** |

**domofon.** Это продуктовый прототип Android на том же ядре SIP, что и android-intercom. Доступа к его репозиторию нет, код не проверен: что в нём есть сверх android-intercom, неизвестно. Чтобы проверить, нужен доступ к репозиторию на чтение у его владельца или копия кода.

---

## Устройство приложения

```text
App (Application)
 ├─ Linphone Core, облачный клиент, PhoneAccount для Telecom, FCM-токен
 ├─ MainActivity → Launch → CloudLogin → DeviceConnection → Home
 ├─ SipService (обычный Service) — REGISTER, вызовы, уведомления, DTMF
 ├─ FcmService — приём push → уведомление о звонке
 └─ CallingActivity / CallingView — экран звонка, ни откуда не запускается
```

| Кусок | Что делает | Код |
|---|---|---|
| `App` | создаёт Linphone Core, облачный клиент, регистрирует PhoneAccount, берёт FCM-токен | `and` App.kt:25-54 |
| Launch | проверяет вход в облако; если в настройках есть SIP-данные — сразу на Home, иначе на выбор аккаунта или вход | `and` ui/launcher/LauncherModel.kt:34-71 |
| CloudLogin | вход в облако по email и паролю, затем подписка на push; если подписка не удалась, вход прерывается | `and` ui/cloud_login/CloudLoginModel.kt:77-179 |
| DeviceConnection | список SIP-аккаунтов из облака и их данные (сервер, номер, пароль, realm) | `and` ui/device_connection/DeviceConnectionModel.kt:39-107 |
| Home | статус входа, SIP-аккаунт, набор номера, блок разговора с двумя окнами видео | `and` ui/home_screen/HomeView.kt:72-182 |

Мелочи из `App.onCreate`: Linphone Core, облачный клиент и журнал Linphone создаются дважды (`and` App.kt:36-49). На работу это не влияет явно, но журнал Linphone пишется дважды.

Облачный клиент — закрытая библиотека `app/libs/axxonsoft-api-4.9.1(66)-MC-AC.jar`. По строкам её классов он ходит в `api/v1/sipmanager/trees/sip`, `api/v1/sipmanager/{type}/{id}` и `api/v1/sipmanager/notifications/subscription`. Такие маршруты в sipmanager есть (`sm` handlers/boilerplate/server.go:735, 742, 749). Адрес облака по умолчанию — внешний тестовый стенд (`and` utils/prefs/Prefs.kt:22).

---

## SIP и Linphone

| Параметр | Значение | Код |
|---|---|---|
| SDK | `org.linphone.bundled:linphone-sdk-android:5.4.46` | `and` app/build.gradle:98 |
| Android | minSdk 26, targetSdk 36 | `and` app/build.gradle:18-19 |
| Транспорт | UDP (TCP и TLS — в комментарии) | `and` SipService.kt:700 |
| Шифрование медиа | выключено для исходящего (`MediaEncryption.None`) | `and` SipService.kt:757 |
| DTMF | RFC 2833 | `and` App.kt:70 |
| Видео | показ, превью и камера включены; входящее предложение видео принимается само | `and` App.kt:65-67, 71-72 |
| Мелодия SDK | выключена, звонок звучит через уведомление | `and` App.kt:73; SipService.kt:487-512 |

Регистрация: `login()` создаёт AuthInfo и аккаунт, включает REGISTER и запускает Core (`and` SipService.kt:695-728). Данные аккаунта приходят из облака (DeviceConnection) и сохраняются в настройках (`and` SipService.kt:309-319). `logout()` только останавливает Core, очистка аккаунтов и AuthInfo закомментирована (`and` SipService.kt:730-735). Каждый вызов `login()` добавляет ещё один аккаунт, AuthInfo и слушателя Core, ничего не удаляя (`and` SipService.kt:723-726), а Home вызывает вход при каждом показе (`and` ui/home_screen/HomeView.kt:108-115). Поэтому аккаунты и слушатели копятся, и обработчики вызова и уведомления, вероятно, срабатывают по несколько раз. На устройстве не проверено.

Исходящий вызов: ручной набор номера, адрес `sip:<номер>@<realm>`, прямой SIP INVITE с видео и отправкой early media (`and` ui/home_screen/DealerView.kt:37-108; SipService.kt:737-763). Облако в исходящем вызове не участвует.

---

## Входящий вызов и 183 early media

В `SipService.onCallStateChanged` при `IncomingReceived` (`and` SipService.kt:126-139):

1. параметры вызова с видео `SendRecv`;
2. **`call.acceptEarlyMediaWithParams(params)`** — приложение сразу принимает раннее медиа (183 Session Progress), видео с панели идёт до ответа;
3. уведомление «Звонок» с кнопками «Отклонить», «Принять», «Открыть» (`and` SipService.kt:514-567).

Вспомогательные настройки для early media: `ringDuringIncomingEarlyMedia = true` и `setVideoSourceReuseEnabled(true)` с комментарием «исправило проблему early media» (`and` App.kt:68-69). Обработчик `IncomingEarlyMedia` пустой (`and` SipService.kt:141-144).

Дальше:

- ответ (200 OK) — `acceptWithParams` с видео (`and` SipService.kt:765-772);
- отклонить — `decline(Declined)` или `Busy`, если вызовов больше одного; иначе `terminate` (`and` SipService.kt:775-785);
- если панель предлагает видео при обновлении вызова, приложение его принимает (`and` SipService.kt:176-211);
- открыть дверь — DTMF из настройки `doorOpenCode` (`and` SipService.kt:840-851).

Код открытия по умолчанию — `12345` (`and` utils/prefs/Prefs.kt:15). Поле для его ввода есть только в `CredentialsView`, а эта функция нигде не вызывается (`and` ui/home_screen/HomeView.kt:207, 305-326). Поэтому на практике отправляется `12345`. Кнопка «Открыть» есть только в уведомлениях о звонке, на экране Home её нет: там только «Accept» и «Decline» (`and` ui/home_screen/TalkingView.kt:84-108).

Под конкретную панель (Beward или другую) код не заточен: панель для приложения — обычный SIP-абонент.

Для сравнения: в iOS (apple-v5) вызова `acceptEarlyMedia` нет, в состоянии `IncomingEarlyMedia` приложение только пишет в журнал, привязывает видео и передаёт событие дальше (apple-v5 Packages/IntercomCore/Sources/IntercomCore/Core/Linphone.swift:523-526). Подробнее — [iOS](01%20-%20Состояние%20iOS%20прототипа.md).

---

## Push (FcmService)

**Подписка.** После входа в облако приложение вызывает `cloudClient.sip().register(deviceToken, email)` (`and` ui/cloud_login/CloudLoginModel.kt:127-138). FCM-токен при старте и при обновлении только сохраняется в настройках (`and` App.kt:79-90; FcmService.kt:107-110). В sipmanager он уходит один раз, при входе: `register` больше нигде не вызывается. Если FCM выдаст новый токен, сервер продолжит слать push на старый. При выходе из облака вызывается только `user().logout()`, подписка не снимается (`and` ui/home_screen/CloudLoginStatus.kt:84). По строкам класса `PushRegistration` в jar запрос также несёт `os = "android"`, часовой пояс и язык. Email — тот, что введён при входе.

**Ошибка подписки срывает вход.** Исключение из `register` пробрасывается дальше, и переход на DeviceConnection не происходит (`and` ui/cloud_login/CloudLoginModel.kt:134-137, 165-176). sipmanager отклоняет подписку пользователя без права `sip.manage` с ошибкой Forbidden (`sm` service/service.go:158-164; axxoncloudgo model/apperror/define_errors.go:78), а приложение показывает на 403 ошибку OTP (`and` ui/cloud_login/CloudLoginModel.kt:149-155). Значит, жилец без права управления SIP в приложение не войдёт. Пустой токен (FCM ещё не ответил, по умолчанию `""`, `and` utils/prefs/Prefs.kt:20) не пройдёт проверку `deviceToken` required (`sm` handlers/boilerplate/types.go:122), и вход тоже сорвётся. На стенде не проверено.

**Что делает сервер.** Kamailio на первичный INVITE асинхронно вызывает sipmanager `POST /calls` (`kam` 361-366, 1218-1230). sipmanager находит SIP-аккаунт по номеру, берёт все подписки по **email этого аккаунта** и шлёт каждой push (`sm` service/service.go:195-221). Но у одного email фактически одна подписка: если запись с таким email уже есть, новый вход только перезаписывает в ней `device_token` и `os` (`sm` service/service.go:174-186; store/store.go:750-759). Push уходит на одно, последнее вошедшее устройство. Для не-iOS это data-сообщение FCM с высоким приоритетом и полями `type=incoming_call`, `caller`, `call-id` (`sm` push/push_service.go:20, 138-157). Подписка доступна только пользователю с правом управления SIP (`sm` service/service.go:158-164).

**Что делает приложение.** `FcmService.onMessageReceived` читает `caller` и `type` — те же ключи, что шлёт сервер — и показывает уведомление (`and` FcmService.kt:89-101):

- канал высокой важности, видимый на экране блокировки (`and` FcmService.kt:115-128);
- категория `CALL`, высокий приоритет, `setFullScreenIntent` на `MainActivity` (`and` FcmService.kt:31-54).

Больше push ничего не делает: не запускает `SipService`, не регистрирует SIP заново, не ждёт INVITE. `call-id` не читается. Данные `caller` и `type` кладутся в intent, но `MainActivity` читает из intent только `route` (`and` ui/MainActivity.kt:52, 93), поэтому нажатие на уведомление просто открывает приложение с экрана Launch.

Перед показом своего уведомления `FcmService` снимает все уведомления приложения (`nm.cancelAll()`, `and` FcmService.kt:56-59). Если приложение зарегистрировано и push придёт после INVITE, уведомление `SipService` о звонке с кнопками «Отклонить», «Принять», «Открыть» (`and` SipService.kt:514-567) исчезнет. Вместо него останется уведомление push без кнопок, которое только открывает приложение (`and` FcmService.kt:31-54). В каком порядке на живом звонке приходят INVITE и push, не проверено.

Что происходит, если процесс был убит: `App` создаёт Core заново, но не запускает его (`and` App.kt:56-77). REGISTER уйдёт, только когда Launch откроет Home с сохранёнными данными (`and` ui/launcher/LauncherModel.kt:52-59; ui/home_screen/HomeView.kt:108-115). Дождётся ли Kamailio этой регистрации — см. [Kamailio](03%20-%20Состояние%20Kamailio.md). На живом вызове не проверено.

Тестовые файлы в `push/`: `msg.json` и `send_test_push.bat` шлют поля `sipNumber` и `callerNumber` (`and` push/msg.json; push/send_test_push.bat:11). Приложение такие ключи не читает, в уведомлении будет пустой абонент. С сервером ключи совпадают, расходятся только тестовые файлы.

Разработчики сами записали нерешённое в `MainActivity` (`and` ui/MainActivity.kt:33-43): приложение должно нормально открываться из push и получать звонок; при push проверять, не идёт ли уже звонок; системные уведомления о звонке не показываются; звонок обрывается и зависает при завершении; видео стартует не всегда; push приходят не тем (облако).

---

## SipService и ConnectionService

`SipService` — **обычный `Service`**, в объявлении класса `ConnectionService` закомментирован (`and` SipService.kt:62). `startForeground` нигде не вызывается. Сервис запускается через `startService` с действием в intent (`and` SipService.kt:874-881). Когда приложение уходит в фон, система может остановить сервис и процесс.

В манифесте тот же класс объявлен как `ConnectionService`: фильтр `android.telecom.ConnectionService` и разрешение `BIND_TELECOM_CONNECTION_SERVICE` (`and` app/src/main/AndroidManifest.xml:48-56). Класс этого не реализует.

Telecom по сути не подключён:

- `App` регистрирует self-managed `PhoneAccount` с видео (`and` App.kt:110-129); в `SipService.onCreate` PhoneAccount собирается заново, но вызов `registerPhoneAccount` закомментирован (`and` SipService.kt:284-298);
- `addNewIncomingCall` и `placeCall` закомментированы (`and` SipService.kt:134, 146-156);
- `onCreateIncomingConnection` и `onCreateOutgoingConnection` закомментированы целиком (`and` SipService.kt:393-480); класс `ConnectionBase` есть, но не используется (`and` SipService.kt:360-387).

Значит, системного экрана входящего звонка нет. Звонок показывается только уведомлениями `SipService`.

Ошибка в уведомлении разговора: канал создан с id `"Ongoing calls"`, а уведомление публикуется в канал `CALLING_CHANNEL_ID` (`and` SipService.kt:503-507, 584-587) — аргументы id и имени перепутаны. На Android 8+ уведомление в несуществующий канал не показывается. На устройстве не проверено.

Канал звонка `SipService` создан с важностью `IMPORTANCE_DEFAULT` (`and` SipService.kt:487-491); всплывающее уведомление и полноэкранный показ обычно требуют высокой важности. Не проверено на устройстве.

---

## Манифест и разрешения

Объявлены (`and` app/src/main/AndroidManifest.xml:5-9): `MANAGE_OWN_CALLS`, `INTERNET`, `RECORD_AUDIO`, `POST_NOTIFICATIONS`, `MODIFY_AUDIO_SETTINGS`.

Не объявлены в манифесте приложения:

| Разрешение | Зачем нужно |
|---|---|
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_PHONE_CALL` | держать SIP-сервис живым во время звонка |
| `USE_FULL_SCREEN_INTENT` | полноэкранный звонок на заблокированном экране (Android 14+, плюс декларация в Play Console) |
| `WAKE_LOCK` | не дать устройству уснуть при приёме вызова |
| `CAMERA` | приложение запрашивает камеру во время работы (`and` ui/MainActivity.kt:76-79), но в манифесте её нет |

Библиотеки (Linphone, Firebase) могут добавить часть разрешений в итоговый манифест. Итоговый манифест не собирался — **не проверено**.

Во время работы приложение запрашивает только микрофон и камеру (`and` ui/MainActivity.kt:75-85). Запроса `POST_NOTIFICATIONS` в коде нет; на Android 13+ без него уведомления о звонке и push по умолчанию не показываются.

`CallingActivity` объявлена в манифесте (`and` app/src/main/AndroidManifest.xml:42-46), но ничто её не запускает: запуск в `SipService` закомментирован (`and` SipService.kt:438-442), маршрут к `CallingView` в навигации тоже (`and` ui/MainActivity.kt:146-150). В `CallingView` кнопка «Принять» показывается только в состояниях `IncomingReceived` и `Idle` (`and` ui/calling/CallingView.kt:238). Так как приложение сразу принимает early media, вызов быстро переходит в `IncomingEarlyMedia`, и кнопка там бы пропала. На экране Home этой ошибки нет: там `IncomingEarlyMedia` считается входящим (`and` ui/home_screen/HomeView.kt:148-150).

---

## Секреты в репозитории

В репозитории лежат:

- хранилище ключей подписи `release/axxonone.keystore`, пароль к нему открытым текстом в `app/build.gradle:41-47`;
- ключ сервисного аккаунта FCM с закрытым ключом: `push/axxon-intercom-*.json` (тип `service_account`);
- токен доступа FCM и токен устройства в `push/send_test_push.bat:5-6`;
- тестовые SIP-логины с паролями в `ui/home_screen/HomeView.kt:396-401` (в неиспользуемой функции).

Перед публикацией приложения ключи нужно перевыпустить и убрать из репозитория.

---

## Что есть и чего нет

**Есть в коде** (работает, пока приложение открыто и зарегистрировано; живой звонок на этих версиях не проверялся):

- вход в облако, список SIP-аккаунтов, их данные;
- SIP REGISTER по UDP;
- входящий вызов с ранним видео (183), ответ с видео и звуком;
- исходящий вызов с видео ручным набором;
- два окна видео; микрофон и громкая связь включаются при ответе по настройке, по умолчанию оба включены (`and` SipService.kt:766-767; utils/prefs/Prefs.kt:16-17). Переключателей на экране Home нет (`and` ui/home_screen/TalkingView.kt:84-108), они есть только в неподключённых `CallingView` и `CallingActivity` (`and` ui/calling/CallingView.kt:251, 286; ui/calling/CallingActivity.kt:280, 315);
- открытие двери DTMF (код по умолчанию `12345`);
- подписка FCM-токена в sipmanager; data-push сервера и ключи `caller`, `type` совпадают;
- уведомление о звонке из push: высокий приоритет, категория CALL, full-screen intent.

**Нет в коде:**

- подъём SIP по push: запуск сервиса, повторный REGISTER, ожидание INVITE, сверка `call-id`;
- foreground-сервис для SIP;
- Telecom: ConnectionService, системный экран звонка;
- работающий отдельный экран звонка (`CallingActivity` не подключена);
- разрешения `FOREGROUND_SERVICE*`, `USE_FULL_SCREEN_INTENT`, `CAMERA` в манифесте; запрос `POST_NOTIFICATIONS`;
- проверка «уже идёт звонок» при push;
- переподписка в sipmanager при смене FCM-токена и отписка при выходе из облака;
- вход в облако без права управления SIP: подписка обязательна для входа;
- ввод кода открытия на экране; открытие двери по HTTP вне звонка (см. [открытие двери](../../0004%20-%20Сводки%20по%20компонентам/03%20-%20Открытие%20двери%20-%20DTMF%20и%20HTTP-unlock.md));
- TLS для SIP и SRTP;
- несколько учётных записей одновременно, показ помещения, в которое звонят;
- автотесты, README.

---

## Что нужно сделать до продукта

1. Push → запуск сервиса в foreground с типом `phoneCall` → повторный REGISTER → приём INVITE; сверка по `call-id`.
2. Self-managed `ConnectionService`: системный экран звонка, работа на заблокированном экране.
3. Разрешения Android 13–14: `POST_NOTIFICATIONS` во время работы, `USE_FULL_SCREEN_INTENT` с декларацией в Play Console, FGS.
4. Экран звонка с «Принять» в `IncomingEarlyMedia`, кнопкой «Открыть» и кодом из облака.
5. TLS и SRTP.
6. Модель жильца: SIP-учётка на устройство, несколько учётных записей в приложении, push на все устройства помещения (сейчас подписка одна на email), показ помещения на экране звонка.
7. Подписка на push: переподписка при смене токена, отписка при выходе; ошибка подписки не должна срывать вход.
8. Перевыпуск и вынос ключей из репозитория.
9. Коммерческая лицензия Linphone SDK (см. [Linphone](../../0004%20-%20Сводки%20по%20компонентам/05%20-%20Linphone.md)).

Трудозатраты — в [оценке](../../0002%20-%20Аналитика%20и%20оценки/04%20-%20Оценка%20трудозатрат%20-%20МКД.md), общая готовность — в [готовности решения](../../0002%20-%20Аналитика%20и%20оценки/05%20-%20Готовность%20решения%20-%202026-11-27.md).

---

## Не проверено

- **domofon** — нет доступа к репозиторию.
- **Живой звонок и push** на текущих версиях: на локальном стенде Kamailio — заглушка, push не настроен. Нужен стенд с настоящим Kamailio, проектом FCM и устройством.
- **Итоговый манифест** — какие разрешения добавляют библиотеки; нужна сборка.
- **Поведение уведомлений на устройстве** — перепутанный канал разговора, важность канала звонка, full-screen intent без разрешения на Android 14+.
- **Ожидание INVITE в Kamailio** до повторной регистрации после push.
- **Порядок INVITE и push** на живом звонке: от него зависит, снимет ли push уведомление `SipService` с кнопками.
- **Срыв входа при ошибке подписки** (нет права `sip.manage`, пустой токен) и код ответа сервера — на стенде не воспроизводилось.
- **Повторные `login()`**: сколько аккаунтов и слушателей копится и дублируются ли уведомления — нужно устройство.

---

## Ссылки

- [Состояние iOS прототипа](01%20-%20Состояние%20iOS%20прототипа.md)
- [Состояние Kamailio](03%20-%20Состояние%20Kamailio.md)
- [Интеграция облака и sipmanager](04%20-%20Состояние%20интеграции%20облака%20и%20sipmanager.md)
- [Устройство SIPManager](06%20-%20Устройство%20SIPManager.md)
- [Открытие двери: DTMF и HTTP-unlock](../../0004%20-%20Сводки%20по%20компонентам/03%20-%20Открытие%20двери%20-%20DTMF%20и%20HTTP-unlock.md)
- [Linphone](../../0004%20-%20Сводки%20по%20компонентам/05%20-%20Linphone.md)
- [Готовность решения](../../0002%20-%20Аналитика%20и%20оценки/05%20-%20Готовность%20решения%20-%202026-11-27.md)
- [Оценка трудозатрат](../../0002%20-%20Аналитика%20и%20оценки/04%20-%20Оценка%20трудозатрат%20-%20МКД.md)
