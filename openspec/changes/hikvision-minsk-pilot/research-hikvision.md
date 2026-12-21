# Поиск по Hikvision MinMoe — 2026-12-21

Поиск в интернете агентом, для документа 0005/24 (задача 1.2). На устройстве ничего не проверено. «Вывод» — заключение агента, источником не подтверждено.

## 1. Что за устройство

- Модели DS-K1T96x нет. MinMoe — только терминалы распознавания лиц DS-K1T: Value (341/342/343/344), Pro (670/671/673/642), Ultra (680/681/690) — https://www.hikvision.com/content/dam/hikvision/en/brochures-download/product-brochures/Brochure---MinMoe-Face-Recognition-Terminals.pdf
- Вывод: в ЖК «Депо» скорее всего (а) терминал DS-K1T6xx, «96» — путаница цифр, или (б) вызывная панель 9-й серии Ultra DS-KD9633-E6/WBE6 (экран 10", карта, PIN, QR, отпечаток, лицо), её MinMoe не называют — https://www.hikvision.com/sa/products/Video-Intercom-Products/IP-Series/ultra-series/ds-kd9633-e6
- DS-K1T671M — вызывная панель до 500 квартир — https://us-legacy.hikvision.com/sites/default/files/manual/Facial-Recognition-Terminal-Flyer_Digital.pdf
- DS-K1T670: кнопки на экране «Call Room», «Call Center», «Call Specified Room», «Call App», экран набора; физическая кнопка — модуль DS-KAB670 — https://assets.hikvision.com/prd/normal/all/files/202602/releasenote%5CDS-K1T670_Series_MinMoe_Terminal_V4.48.0_build260128_Release_Note.pdf

## 2. SIP

- DS-K1T670 с V4.39.0 build250121: до 3 серверов VoIP, Kamailio в списке проверенных, режим вызова SIP, вызов центра VoIP, автонабор с экрана, видео до ответа, номер квартиры в событии открытия при SIP-вызове (release note K1T670 выше).
- DS-K1T343 с V4.38.0 build250109 — то же — https://assets.hikvision.com/prd/normal/all/files/202602/releasenote%5CDS-K1T343_Series_MinMoe_Terminal_Release_Note_V4.48.0_build260128.pdf
- DS-KD9203: стандартный SIP с V3.5.0, 2 линии, Kamailio в списке, H.264 (есть H.265); Hikvision проверял только регистрацию, вызов, автоответ и P2P — https://assets.hikvision.com/prd/normal/all/files/202509/releasenote%5CDS-KD9203_Door_Station_Release_Note_V3.5.1_build250818.pdf
- DS-KD9633: SIP в спецификации не найден.
- Не подтверждено: номер квартиры в Request-URI; режим DTMF (RFC 2833 или SIP INFO) и код открытия; кодек видео в SIP у K1T.
- Вызывные панели: дверь — «#» или «#1» через SIP INFO, по форуму — https://community.home-assistant.io/t/ds-kd8003-ds-kv8113-ds-kv8213-ds-kv6113-ds-kv8413-and-integration-hikvision-hikconnect-video-intercom-doorbell/238535?page=70

## 3. ISAPI

- K1T670 и K1T671 заявляют ISAPI и ISUP 5.0 — release note K1T670; https://www.alltrade.co.uk/public/product/ds-k1t671m-datasheet-20231227.pdf
- Открыть дверь: `PUT /ISAPI/AccessControl/RemoteControl/door/1`, тело `<RemoteControlDoor><cmd>open</cmd></RemoteControlDoor>`, digest; форум, на DS-K1T341AM был случай «ответ успешный, дверь не открылась» — https://ipcamtalk.com/goto/post?id=993448
- Жилец: `POST /ISAPI/AccessControl/UserInfo/Record`, неофициально — https://github.com/uchkunr/hikvision-best-practices
- События: `GET /ISAPI/Event/notification/alertStream` — https://ipcamtalk.com/goto/post?id=463587; `/ISAPI/Event/notification/httpHosts` (устройство шлёт POST) — https://soporte.syscom.mx/en/articles/12248649-for-developers-configure-alarm-server-on-hikvision-ip-camera-to-receive-alerts-via-http-post-from-isapi
- Не найдены: пути ISAPI для настройки SIP, CardInfo, FaceDataRecord.
- Официальное «ISAPI Person-Based Access Control» — на портале партнёров TPP (OneHikID) — https://tpp.hikvision.com/tpp/OpenCapabilities; неофициальная копия, раздел 4.9 — https://www.scribd.com/document/833701192/ISAPI-Person-Based-Access-Control

## 4. NAT и облако

- ISUP 5.0 включают на устройстве, нужен ключ шифрования — https://enpinfo.hikvision.com/hkwsen/unzip/20230410194813_20373_doc/GUID-486047D9-64D6-4E5E-B816-442AEFEFD8FD.html
- Через ISUP передаются запросы ISAPI (пример Tencent Cloud) — https://www.tencentcloud.com/document/product/1328/85363. Вывод: значит, можно открыть дверь и настроить устройство.
- Живое видео через ISUP — сказано про кодеры, для терминалов не подтверждено.
- SDK ISUP и Device Gateway — через TPP по лицензионному соглашению, условия не найдены. Неофициальная обёртка .NET — https://feed.nuget.org/packages/QuickNV.HikvisionISUPSDK
- В K1T670 есть Hik-Connect Team Cloud Intercom; мешает ли он SIP или ISUP — не подтверждено.
- HikCentral Professional — REST `/artemis/api/acs/v1/door/doControl`, сервер на объекте — https://enpinfo.hikvision.com/hkwsen/unzip/20240201150721_74009_doc

## 5. Видео

- `rtsp://<ip>:554/Streaming/Channels/101` (основной), `102` (дополнительный) — https://pinfo.hikvision.com/hkwsen/unzip/20240521102702_02710_doc/pdf.pdf; в release note K1T670 RTSP есть (IPv4, IPv6).

## 6. Известные трудности

- Вызывные панели Hikvision с Asterisk: регистрация отпадала, пока не выключили qualify; DTMF не срабатывал до смены режима; панель слала BYE через 14 секунд — https://community.freepbx.org/t/dtmf-problem/109981
- Обход сообщества: открывать дверь через ISAPI во время SIP-вызова.
- Отзывов о K1T670/671 с чужим SIP-сервером не найдено.

## Проверить на устройстве

1. Модель и прошивка (наклейка, веб-интерфейс или `GET /ISAPI/System/deviceInfo` — путь не проверен); для SIP — V4.38/V4.39 и новее.
2. Настройки SIP/VoIP; регистрация на нашем Kamailio через NAT: TCP или UDP, keepalive, порты RTP.
3. Вызов квартиры: номер в Request-URI, кодеки видео, видео до ответа.
4. DTMF открытия (RFC 2833 или INFO, «#» или код); событие открытия с номером квартиры.
5. ISAPI: `RemoteControl/door/1`, `/ISAPI/AccessControl/capabilities`, `/ISAPI/Event/notification/httpHosts/capabilities`; добавление жильца, карты, лица.
6. Включены ли ISUP 5.0, Hik-Connect, привязан ли HikCentral; кто из подрядчиков управляет устройствами.
7. RTSP `/Streaming/Channels/101` в VLC.
