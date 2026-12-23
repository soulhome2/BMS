---
вид: актуальный
дата: 2026-12-23
---

# Hikvision для пилота в Минске

> **Статус:** 🟡 по документации производителя, на устройстве не проверено · **Дата:** 2026-12-23 · **Предмет:** что умеют устройства СКУД Hikvision MinMoe для трёх функций этапа 1 — вызов с панели на наш SIP-сервер, открытие двери, камера панели — и как облаку до них достучаться
>
> **Краткий вердикт:** документ писали для пилота в доме руководителя в Минске, ЖК «Депо» (ЗАДАЧА, решение 18). Пилот отложен 2026-12-23; Hikvision остаётся третьим производителем этапа 1. Ответ на запрос [0006/10](../../0006%20-%20Запросы%20и%20ответы/10%20-%20Пилот%20в%20Минске%20-%20ЖК%20Депо.md): модель и прошивка в доме не известны, вызова квартиры сейчас нет, мониторы в квартирах есть, но не работают. Там, по словам владельца, терминалы СКУД Hikvision MinMoe «96-й серии»; такой модели у Hikvision нет, точно не известно, что стоит. По документации свежие прошивки терминалов MinMoe умеют стандартный SIP, в списке проверенных серверов — Kamailio, на экране есть вызов квартиры. Дверь открывается командой ISAPI, камера — по RTSP. Неизвестно главное: модель и прошивка в доме, уходит ли номер квартиры на сервер как вызываемый номер, есть ли пароль администратора. Ответы — проверкой на стенде.

---

## Исходники

| Что | Где | Версия |
|---|---|---|
| Модельный ряд MinMoe | [брошюра Hikvision](https://www.hikvision.com/content/dam/hikvision/en/brochures-download/product-brochures/Brochure---MinMoe-Face-Recognition-Terminals.pdf) | на 2026-12-21 |
| Терминал DS-K1T670: вызов, SIP, ISAPI, ISUP, RTSP | [release note V4.48.0](https://assets.hikvision.com/prd/normal/all/files/202602/releasenote%5CDS-K1T670_Series_MinMoe_Terminal_V4.48.0_build260128_Release_Note.pdf) | build260128 |
| Терминал DS-K1T343: SIP | [release note V4.48.0](https://assets.hikvision.com/prd/normal/all/files/202602/releasenote%5CDS-K1T343_Series_MinMoe_Terminal_Release_Note_V4.48.0_build260128.pdf) | build260128 |
| Терминал DS-K1T671M как вызывная панель | [флаер Hikvision](https://us-legacy.hikvision.com/sites/default/files/manual/Facial-Recognition-Terminal-Flyer_Digital.pdf), [спецификация](https://www.alltrade.co.uk/public/product/ds-k1t671m-datasheet-20231227.pdf) | 2023 |
| Вызывные панели 9-й серии | [DS-KD9633-E6](https://www.hikvision.com/sa/products/Video-Intercom-Products/IP-Series/ultra-series/ds-kd9633-e6), [release note DS-KD9203 V3.5.1](https://assets.hikvision.com/prd/normal/all/files/202509/releasenote%5CDS-KD9203_Door_Station_Release_Note_V3.5.1_build250818.pdf) | build250818 |
| ISAPI, ISUP | [портал партнёров TPP](https://tpp.hikvision.com/tpp/OpenCapabilities), [настройка ISUP](https://enpinfo.hikvision.com/hkwsen/unzip/20230410194813_20373_doc/GUID-486047D9-64D6-4E5E-B816-442AEFEFD8FD.html), форумы и неофициальные источники — по строкам ниже | на 2026-12-21 |
| Что нужно от панели в этапе 1 | [0001/03](../../0001%20-%20ТЗ%20и%20Концепция/03%20-%20Цель%20и%20этапы.md), этап 1; [20/04](../../0003%20-%20Решения/04%20-%20Вызов%20по%20коду%20помещения.md); [30/03](../../0004%20-%20Сводки%20по%20компонентам/03%20-%20Открытие%20двери%20-%20DTMF%20и%20HTTP-unlock.md) | |

Кода для Hikvision у нас нет ни в одном репозитории для сверки. Всё ниже — по документации и форумам, не по коду и не по устройству. Источник с форума или неофициальный помечен.

---

## 1. Что стоит в доме

Модели «96-й серии» среди MinMoe нет. MinMoe — терминалы распознавания лиц DS-K1T, три линейки ([брошюра](https://www.hikvision.com/content/dam/hikvision/en/brochures-download/product-brochures/Brochure---MinMoe-Face-Recognition-Terminals.pdf)):

| Линейка | Модели |
|---|---|
| Value | DS-K1T341, 342, 343, 344 |
| Pro | DS-K1T670, 671, 673, 642 |
| Ultra | DS-K1T680, 681, 690 |

Похожая по номеру вызывная панель — **DS-KD9633** (9-я серия, Ultra): экран 10", лицо, карта, PIN, QR, отпечаток ([страница](https://www.hikvision.com/sa/products/Video-Intercom-Products/IP-Series/ultra-series/ds-kd9633-e6)); MinMoe её Hikvision не называет. Скорее всего, в доме или терминал DS-K1T6xx, или DS-KD9633 — это наш вывод. Точно скажет наклейка, веб-интерфейс устройства или ответ на 0006/10.

**Терминал СКУД может работать как вызывная панель.** DS-K1T671M — вызывная панель до 500 квартир ([флаер](https://us-legacy.hikvision.com/sites/default/files/manual/Facial-Recognition-Terminal-Flyer_Digital.pdf)). У DS-K1T670 на экране настраиваются кнопки «Call Room», «Call Specified Room», «Call Center», «Call App» и есть экран набора номера; физическая кнопка вызова — во внешнем модуле DS-KAB670 ([release note K1T670](https://assets.hikvision.com/prd/normal/all/files/202602/releasenote%5CDS-K1T670_Series_MinMoe_Terminal_V4.48.0_build260128_Release_Note.pdf)). Если на объекте вызов квартиры выключен или стоит только «Call Center», вызов по коду помещения ([20/04](../../0003%20-%20Решения/04%20-%20Вызов%20по%20коду%20помещения.md)) не заработает без перенастройки.

## 2. Вызов по SIP на наш сервер

| Устройство | Стандартный SIP | Что сказано |
|---|---|---|
| DS-K1T670 | с V4.39.0 build250121 | до 3 серверов VoIP; Kamailio — в списке проверенных; режим вызова SIP, вызов центра VoIP, автонабор с экрана набора, видео до ответа; в событии открытия двери при SIP-вызове передаётся номер квартиры ([release note](https://assets.hikvision.com/prd/normal/all/files/202602/releasenote%5CDS-K1T670_Series_MinMoe_Terminal_V4.48.0_build260128_Release_Note.pdf)) |
| DS-K1T343 | с V4.38.0 build250109 | то же, Kamailio в списке ([release note](https://assets.hikvision.com/prd/normal/all/files/202602/releasenote%5CDS-K1T343_Series_MinMoe_Terminal_Release_Note_V4.48.0_build260128.pdf)) |
| DS-KD9203 | с V3.5.0 | 2 линии SIP; Kamailio в списке; видео H.264, есть H.265; Hikvision проверял только регистрацию, вызов, автоответ и P2P ([release note](https://assets.hikvision.com/prd/normal/all/files/202509/releasenote%5CDS-KD9203_Door_Station_Release_Note_V3.5.1_build250818.pdf)) |
| DS-KD9633 | не найдено | в спецификации протоколы TCP/IP и RTSP, SIP не указан |

Прошивка старше указанной — стандартного SIP, по документации, нет; обновлять прошивку — первый шаг монтажа.

**Не подтверждено:**
- уходит ли набранный номер квартиры на сервер как вызываемый номер (`код@realm`, как требует [20/04](../../0003%20-%20Решения/04%20-%20Вызов%20по%20коду%20помещения.md)). Если нет — запасной путь тот же, что в 20/04 §7: записать в терминал таблицу «квартира → `код@realm`»;
- какой кодек видео идёт в SIP у терминалов K1T;
- как ведёт себя регистрация за NAT дома (UDP или TCP, keepalive).

## 3. Открытие двери

**Вне звонка — ISAPI**, HTTP с digest-авторизацией: `PUT /ISAPI/AccessControl/RemoteControl/door/1`, тело `<RemoteControlDoor><cmd>open</cmd></RemoteControlDoor>`. Источник — форум ([ipcamtalk](https://ipcamtalk.com/goto/post?id=993448)); официальное руководство «ISAPI Person-Based Access Control», раздел 4.9 «Remotely Control Door», — на портале партнёров TPP, нужна учётная запись OneHikID ([TPP](https://tpp.hikvision.com/tpp/OpenCapabilities)). На том же форуме описан случай на DS-K1T341AM: ответ успешный, а дверь не открылась.

**В звонке — DTMF.** У вызывных панелей Hikvision, по форуму, дверь открывают «#» или «#1» через SIP INFO ([форум Home Assistant](https://community.home-assistant.io/t/ds-kd8003-ds-kv8113-ds-kv8213-ds-kv6113-ds-kv8413-and-integration-hikvision-hikconnect-video-intercom-doorbell/238535?page=70)). Для терминалов K1T — не найдено. Наши клиенты шлют DTMF по-разному: iOS — `#`, Android — код из настроек ([30/03](../../0004%20-%20Сводки%20по%20компонентам/03%20-%20Открытие%20двери%20-%20DTMF%20и%20HTTP-unlock.md)). Если DTMF не сработает, сообщество открывает дверь командой ISAPI и во время звонка; для нас это та же команда облака, что вне звонка.

## 4. Настройка из облака, жильцы и события

- **Жилец, карта, лицо:** `POST /ISAPI/AccessControl/UserInfo/Record` — по неофициальному источнику ([GitHub](https://github.com/uchkunr/hikvision-best-practices)); пути для карт и лиц не найдены. На этапе 1 ключи и коды заводит УК в самой панели ([0001/03](../../0001%20-%20ТЗ%20и%20Концепция/03%20-%20Цель%20и%20этапы.md), строка Б18), так что для пилота это не обязательно.
- **Записать SIP-учётку и сервер (Б18):** путь ISAPI не найден. Пока не найден — учётку на пилоте вводит монтажник, и критерий этапа 1 «облако само настроило панель» для Hikvision не выполнен.
- **События** (проход, открытие): поток `GET /ISAPI/Event/notification/alertStream` ([ipcamtalk](https://ipcamtalk.com/goto/post?id=463587)) или устройство само шлёт HTTP POST на наш адрес — `/ISAPI/Event/notification/httpHosts` ([syscom](https://soporte.syscom.mx/en/articles/12248649-for-developers-configure-alarm-server-on-hikvision-ip-camera-to-receive-alerts-via-http-post-from-isapi)). Для журнала (Б12) — позже.

## 5. Связь облака с устройством за NAT

| Вариант | Как | Что известно |
|---|---|---|
| ISUP 5.0 | устройство само подключается к нашему облаку; включается на устройстве, нужен ключ шифрования ([документ](https://enpinfo.hikvision.com/hkwsen/unzip/20230410194813_20373_doc/GUID-486047D9-64D6-4E5E-B816-442AEFEFD8FD.html)) | терминалы K1T670 и K1T671 его заявляют. Через ISUP передаются запросы ISAPI ([пример Tencent Cloud](https://www.tencentcloud.com/document/product/1328/85363)), значит, должны проходить открытие двери и настройка — наш вывод, не подтверждено. Видео через ISUP описано для камер и регистраторов, для терминалов — нет. SDK ISUP и Device Gateway выдают через TPP по лицензионному соглашению, условия не известны |
| Агент облака на объекте | общий путь для всех панелей ([20/06](../../0003%20-%20Решения/06%20-%20Общие%20части%20облака%20для%20сервисов%20-%20образец%20Incident%20Manager.md)) | агент ходит к устройству по ISAPI в сети дома; для Hikvision ничем не отличается от BAS-IP и Beward |
| HikCentral Professional | сервер Hikvision на объекте со своим REST (`/artemis/api/acs/v1/door/doControl`, [документ](https://enpinfo.hikvision.com/hkwsen/unzip/20240201150721_74009_doc)) | не основной путь: чужая система между нами и панелью. Запасной — если HikCentral уже стоит и УК его не отдаст |

В K1T670 есть ещё облачный домофон Hik-Connect (Team Cloud Intercom). Мешает ли он работать по SIP с нашим сервером или по ISUP — не подтверждено.

## 6. Камера

`rtsp://<адрес>:554/Streaming/Channels/101` — основной поток, `102` — дополнительный ([документ Hikvision](https://pinfo.hikvision.com/hkwsen/unzip/20240521102702_02710_doc/pdf.pdf)). В release note K1T670 RTSP есть в таблице сетевых функций. На конкретном терминале — не проверено.

## 7. Известные трудности с чужим SIP-сервером

По форумам о вызывных панелях Hikvision с Asterisk ([FreePBX](https://community.freepbx.org/t/dtmf-problem/109981), ветка Home Assistant выше):
- регистрация отпадала, пока на сервере не выключили qualify;
- DTMF не срабатывал, пока не сменили режим;
- панель сама разрывала вызов (BYE) через 14 секунд.

Отзывов о терминалах K1T670 и K1T671 с чужим SIP-сервером не нашли.

## 8. Что проверить на устройстве

1. Модель и прошивка (наклейка, веб-интерфейс; запрос `GET /ISAPI/System/deviceInfo` — путь не проверен). Для SIP нужна прошивка V4.38 / V4.39 или новее.
2. Есть ли настройки SIP/VoIP; регистрируется ли устройство на нашем Kamailio из сети дома: UDP или TCP, keepalive, порты RTP.
3. Вызов квартиры: номер в вызываемом адресе, кодек видео, видео до ответа.
4. Какой DTMF открывает дверь (RFC 2833 или SIP INFO, «#» или код); приходит ли событие открытия с номером квартиры.
5. ISAPI: `RemoteControl/door/1`, ответы `/ISAPI/AccessControl/capabilities` и `/ISAPI/Event/notification/httpHosts/capabilities`; добавление жильца, карты, лица; есть ли путь записи SIP-учётки.
6. Включены ли ISUP 5.0 и Hik-Connect, привязан ли HikCentral; кто из подрядчиков управляет устройствами.
7. RTSP `/Streaming/Channels/101` открывается в VLC.

## Не проверено

Всё в документе — на устройстве; модель в ЖК «Депо»; условия TPP для документации ISAPI и SDK ISUP.

## Ссылки

- [0001/03 — Цель и этапы](../../0001%20-%20ТЗ%20и%20Концепция/03%20-%20Цель%20и%20этапы.md)
- [20/04 — Вызов по коду помещения](../../0003%20-%20Решения/04%20-%20Вызов%20по%20коду%20помещения.md)
- [30/03 — Открытие двери](../../0004%20-%20Сводки%20по%20компонентам/03%20-%20Открытие%20двери%20-%20DTMF%20и%20HTTP-unlock.md)
- [0006/10 — Пилот в Минске: запрос](../../0006%20-%20Запросы%20и%20ответы/10%20-%20Пилот%20в%20Минске%20-%20ЖК%20Депо.md)
