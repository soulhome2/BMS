---
вид: актуальный
дата: 2026-12-01
---

# Linphone SDK в мобильных клиентах

> **Статус:** 🟢 справочная заметка · **Дата:** 2026-11-27, обновлено 2026-12-01
> **Предмет:** какая версия Linphone SDK стоит в мобильных прототипах, что из SDK реально используется, как решён вопрос лицензии.
> **Коротко:** iOS — `linphone-sdk-swift-ios` 5.4.88, Android — `linphone-sdk-android` 5.4.46 (сборка `bundled`). SDK используется как SIP-стек и медиа: регистрация, приём вызова, видео (на iOS только приём, H.264), DTMF. Шифрования медиа нет. Встроенный в SDK механизм push на сервере не используется: push шлёт sipmanager по подписке устройства, а iOS-приложение на push в облаке не подписывается. Для iOS и Android покупается коммерческая лицензия Linphone SDK — это расход в деньгах, не в человеко-месяцах.

---

## Исходники

| Что | Репозиторий | Ветка, коммит, дата |
|---|---|---|
| iOS, приложение «ITV Intercom» | apple-v5 | `dev`, `8b2183cf`, 2026-08-19 |
| Android, SIP-лаборатория | android-intercom | `master`, `219e934`, 2026-04-20 |
| Отправка push (для сравнения) | axxoncloudgo, sipmanager | `feature/sipmanager_microservice`, `a93399952`, 2026-10-06 |
| Kamailio (для сравнения) | kamailio | `main`, `3d21855`, 2026-11-12 |

Android-приложение domofon не проверено: нет доступа к репозиторию.

---

## 1. Что такое Linphone SDK

Linphone SDK (liblinphone) — библиотека SIP-клиента от Belledonne Communications (Франция): SIP-сигнализация, аудио и видео, DTMF, шифрование SRTP/ZRTP, TLS, поддержка push для мобильных ОС. Есть сборки для iOS (Swift-пакет) и Android (AAR из maven-репозитория linphone.org).

Лицензий две: **AGPLv3** (бесплатно, но тогда исходники своего приложения надо открыть) или **коммерческая** (закрытое приложение). Для BMS выбрана коммерческая.

---

## 2. Версии по манифестам зависимостей

| Платформа | Манифест | Пакет | Версия | Как закреплена |
|---|---|---|---|---|
| iOS | `apple-v5:Packages/IntercomCore/Package.swift:22-25` | `github.com/BelledonneCommunications/linphone-sdk-swift-ios`, продукт `linphonesw` (:37) | **5.4.88** | `exact:` — точная версия; рядом в комментарии прежние варианты `5.4.45`, `5.4.87`, `branch: "stable"` |
| Android | `android-intercom:app/build.gradle:98` | `org.linphone.bundled:linphone-sdk-android` | **5.4.46** | точная версия; строка :97 с обычной (не `bundled`) сборкой закомментирована |

Где подключён SDK:

- **iOS.** Linphone подключает только Swift-пакет `IntercomCore` (`Package.swift:21-40`). Его использует пакет `IntercomUI` (`Packages/IntercomUI/Package.swift:19, 27`), а `IntercomUI` подключено только к цели `IntercomApp` (`VmsClientApp.xcodeproj/project.pbxproj:327-347`), отображаемое имя «ITV Intercom» (`project.pbxproj:803`). Основное видеоприложение `VmsClientApp` Linphone не тянет. `Package.resolved` в репозитории нет, версия держится за счёт `exact:`.
- **Android.** Репозиторий `https://download.linphone.org/maven_repository` подключён для групп `org.linphone` и `org.linphone.bundled` (`settings.gradle:14-22`). Приложение `com.axxonsoft.intercom` (`app/build.gradle:17`), minSdk 26, targetSdk 36 (:18-19).

Версии на двух платформах разные (5.4.88 и 5.4.46). Обе из линейки 5.4.

---

## 3. Как SDK используется

### iOS (apple-v5)

| Что | Как сделано | Где |
|---|---|---|
| Ядро | `Factory.Instance.createCoreWithConfig` с файлом `linphonerc` | `IntercomCore/Sources/IntercomCore/Core/Linphone.swift:153-165` |
| Транспорт | задаёт учётка, по умолчанию TCP; вариант TLS в коде есть, но не используется. В общем конфиге тоже стоит `tcp`, но учётка явно ставит свой транспорт | `Account/SipAccount.swift:21`; `Core/LinphoneAccountBuilder.swift:79-86`; `Linphone.swift:175` |
| Шифрование | медиа без шифрования, ZRTP и LIME выключены | `Linphone.swift:176-178, 273` |
| CallKit силами SDK | выключен (`callkitEnabled = false`), CallKit ведёт своё приложение. В живом тесте BuildingClient SDK при каждом ответе пишет ошибку `AudioSession activation notified but not in Callkit mode: this is an application mistake` ([40/23](../0005%20-%20Прототипы%20SIP/Клиенты%20и%20сервер/23%20-%20Расследование%20push%20о%20входящем%20звонке%20на%20iOS.md), раздел 4.4): SDK не знает, что аудиосессию включил CallKit | `Linphone.swift:256` |
| Видео | только приём: захват камеры выключен, показ включён; ответ с `videoDirection = .RecvOnly` | `Linphone.swift:262-264, 405-407` |
| Кодеки | видео только H.264; аудио PCMU, PCMA, G.726, G.722 (Opus выключен) | `Linphone.swift:282-294` |
| Число вызовов | один (`maxCalls = 1`) | `Linphone.swift:275` |
| Открыть дверь | DTMF `#`, зашит в коде | `Linphone.swift:428` |
| Учётка | `AuthInfo` + `AccountParams`, транспорт из модели учётки (UDP, TCP или TLS) | `Core/LinphoneAccountBuilder.swift:20-88` |
| Push средствами SDK | `pushNotificationAllowed = true`, провайдер `apns` / `apns.dev`, VoIP-токен из PushKit кладётся в параметры push учётки | `LinphoneAccountBuilder.swift:62-76`; `pushNotificationEnabled` — `Linphone.swift:180-187`; токен из PushKit — `Support/VoipPushLogger.swift:35-40` → `Public/IntercomService.swift:285-286` → `Linphone.swift:297-300` |
| Обработка push | `handlePushNotification` только пишет в журнал. По журналу живого запуска BuildingClient SDK заводит свой PushKit и получает тот же VoIP-токен (40/23, раздел 4.1); что он делает с пришедшим push при выключенном CallKit SDK, не проверено | `Linphone.swift:473-475` |

Приём вызова в фоне по VoIP push **не доведён**:

- сервер шлёт на iOS именно VoIP push (`PushTypeVOIP`, topic `….voip`, в `aps` только `content-available`) (`sipmanager/push/push_service.go:94-116`). Такой push iOS требует сразу передавать в CallKit;
- обработчик PushKit `didReceiveIncomingPushWith` пишет payload в журнал и больше ничего не делает: CallKit не вызывает, `completion()` не зовёт (`Support/VoipPushLogger.swift:43-51`);
- экран CallKit показывается только после прихода SIP INVITE (`Linphone.swift:515-520` → `Public/IntercomService.swift:168-172`), а не на push;
- в лабораторном приложении apple-v5 push с сервера до iOS-приложения не дойдёт (в BuildingClient v6 подписка есть, см. [40/01](../0005%20-%20Прототипы%20SIP/Клиенты%20и%20сервер/01%20-%20Состояние%20iOS%20прототипа.md)): VoIP-токен уходит только в регистрацию Linphone (`LinphoneAccountBuilder.swift:72-73`), в облако приложение его не передаёт. Цель «ITV Intercom» зависит только от `IntercomUI` и `IntercomCore` (`IntercomApp/IntercomApp.swift:1-2`, `Packages/IntercomUI/Package.swift:18-31`), а вызов `/notifications/subscription` есть только в пакетах видеоприложения (`Packages/ApiNext/Sources/ApiNext/Next/NextNotifications+Api.swift:7-8`).

Параметры push, которые SDK добавляет в регистрацию (`pn-provider`, `pn-prid`, `pn-param`), сервер не читает: в коде Kamailio и sipmanager этих имён нет (поиск по обоим репозиториям пуст). Push шлёт сам sipmanager, через APNS и FCM (`sipmanager/push/push_service.go:85-157`, вызов — `service/service.go:205-211`), всем подпискам устройств по email абонента. Подписка создаётся запросом `POST /notifications/subscription` (`handlers/boilerplate/server.go:735`). Лабораторное iOS-приложение этот запрос не делает (см. выше), BuildingClient делает, Android-лаборатория делает (ниже).

### Android (android-intercom)

| Что | Как сделано | Где |
|---|---|---|
| Ядро | `Factory.instance().createCore(null, null, this)`, версия SDK пишется в User-Agent | `app/src/main/java/com/axxonsoft/intercom/App.kt:57-64` |
| Видео и early media | показ, превью и захват включены; `setVideoSourceReuseEnabled`, `ringDuringIncomingEarlyMedia`, авто-приём видео | `App.kt:65-73` |
| DTMF | RFC 2833 | `App.kt:70` |
| Транспорт | UDP (TCP и TLS в комментарии) | `SipService.kt:700, 714-716` |
| Шифрование | `MediaEncryption.None` для исходящего вызова | `SipService.kt:757` |
| Входящий вызов | на `IncomingReceived` сразу `acceptEarlyMediaWithParams`, видео `SendRecv`: видео в обе стороны, телефон отправляет свою камеру (захват включён). Комментарий в коде говорит «только принимать видео с домофона», а код делает `SendRecv` | `SipService.kt:126-135` (строка :133); `App.kt:67` |
| Ответ | `acceptWithParams`, видео `SendRecv` | `SipService.kt:770-771` |
| Открыть дверь | DTMF кодом из настроек, по умолчанию `12345` | `SipService.kt:840-843`; `utils/prefs/Prefs.kt:15` |
| Кодеки | не настраиваются, стоят умолчания SDK | поиск `PayloadType` по коду пуст |
| Push средствами SDK | не используется | поиск `pushNotification` по коду пуст |

Android-лаборатория при входе в облако передаёт FCM-токен в sipmanager (`ui/cloud_login/CloudLoginModel.kt:127-131`, `cloudClient.sip().register(deviceToken = …, email = …)`). Push принимает свой `FcmService`: он только показывает уведомление (`FcmService.kt:90-101`). SIP-сервис — обычный `Service`, не foreground (`SipService.kt:62`). Подробнее — [40/02 — Android](../0005%20-%20Прототипы%20SIP/Клиенты%20и%20сервер/02%20-%20Состояние%20Android%20прототипа.md).

### Что из возможностей SDK не задействовано

На обеих платформах нет SRTP/ZRTP. TLS не используется: на iOS транспорт по умолчанию TCP, вариант TLS в коде есть и включается выбором транспорта учётки (`SipAccount.swift:21`, `LinphoneAccountBuilder.swift:84-85`); на Android UDP, TCP и TLS закомментированы, нет встроенного в SDK пути «push → регистрация → вызов». Видео на iOS только на приём. Эти места остаются работой мобильной команды, а не покупкой: лицензия даёт право закрыть код приложения, но не дописывает приём вызова из фона.

---

## 4. Лицензия

- **Решение:** покупается коммерческая лицензия Linphone SDK для **iOS и Android**. Она должна войти в оценку ([10/04 — Оценка трудозатрат](../0002%20-%20Аналитика%20и%20оценки/04%20-%20Оценка%20трудозатрат%20-%20МКД.md)) отдельной строкой расходов в деньгах, вне человеко-месяцев.
- **Сумма.** В ТЗ v1 заложено 18 тыс. € единоразово ([ТЗ v1](../0001%20-%20ТЗ%20и%20Концепция/01%20-%20Экосистема%20для%20многоквартирных%20домов%20%28ТЗ%20v1%29.md)). Публичного прайса у Belledonne нет, сумма — по запросу.
- **Что уточнить у Belledonne при покупке:**
  - одна лицензия на обе платформы или по одной на каждую;
  - срок обновлений и поддержки, какие версии SDK входят;
  - нужны ли отдельные лицензии на кодеки (H.264, G.729) в составе SDK;
  - на какое число приложений и брендов (OEM) распространяется.
- **Версии.** Лицензия покупается на SDK, а в коде две разные версии (5.4.88 и 5.4.46). Выровнять версию на обеих платформах удобно вместе с покупкой.

---

## 5. Не проверено

- **Android domofon** — нет доступа к репозиторию: неизвестно, какая версия SDK и какие настройки там.
- **Работа на живом вызове:** какие кодеки реально договариваются в SDP (в том числе включится ли G.726 на iOS при сравнении имени `g726`), идёт ли видео при early media. На локальном стенде Kamailio — заглушка, живых вызовов не было.
- **Приём вызова по push из фона** на обеих платформах — на стенде нет push; по коду путь не замкнут (раздел 3).
- **Условия и цена коммерческой лицензии** — внешний факт, по коду не проверить.

---

## Ссылки

- [40/01 — Состояние iOS прототипа](../0005%20-%20Прототипы%20SIP/Клиенты%20и%20сервер/01%20-%20Состояние%20iOS%20прототипа.md)
- [40/02 — Состояние Android прототипа](../0005%20-%20Прототипы%20SIP/Клиенты%20и%20сервер/02%20-%20Состояние%20Android%20прототипа.md)
- [30/03 — Открытие двери](03%20-%20Открытие%20двери%20-%20DTMF%20и%20HTTP-unlock.md)
- [30/01 — RTPEngine](01%20-%20RTPEngine%20-%20роль%20и%20текущая%20конфигурация.md)
- [Концепция v2](../0001%20-%20ТЗ%20и%20Концепция/02%20-%20Концепция%20интегрированной%20цифровой%20экосистемы%20управления%20МКД%20%28v2%29.md)
- [10/04 — Оценка трудозатрат](../0002%20-%20Аналитика%20и%20оценки/04%20-%20Оценка%20трудозатрат%20-%20МКД.md)
- [10/05 — Готовность решения](../0002%20-%20Аналитика%20и%20оценки/05%20-%20Готовность%20решения%20-%202026-11-27.md)
- Linphone: <https://www.linphone.org> · SDK на GitHub: <https://github.com/BelledonneCommunications/linphone-sdk> · Swift-пакет: <https://github.com/BelledonneCommunications/linphone-sdk-swift-ios> · лицензирование: <https://www.linphone.org/contact/linphone-sdk-license>
