#!/usr/bin/env bash
# Проверка схем общего сервиса прав (0002/09, раздел 3.1): связи и ожидаемые ответы.
# Запускает zed validate (SpiceDB) и fga model test (OpenFGA) в Docker. Код 0 — обе схемы прошли.
set -u
dir="$(cd "$(dirname "$0")" && pwd)"
ZED_IMAGE="${ZED_IMAGE:-authzed/zed:v1.2.1}"
FGA_IMAGE="${FGA_IMAGE:-openfga/cli:v0.9.0}"
rc=0
echo "== SpiceDB: zed validate"
docker run --rm -v "$dir":/w -w /w "$ZED_IMAGE" validate spicedb.test.yaml || rc=1
echo "== OpenFGA: fga model test"
docker run --rm -v "$dir":/w -w /w "$FGA_IMAGE" model test --tests openfga.test.yaml || rc=1
[ $rc -eq 0 ] && echo "Обе схемы прошли." || echo "Есть провалы." >&2
exit $rc
