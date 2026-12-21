#!/usr/bin/env bash
# Проверки перед «готово» (правило 9 в AGENTS.md).
#
#   tools/check.sh          проверки документов; тесты прототипа — если в prototypes/sip-setup есть изменения
#   tools/check.sh --all    всё, тесты прототипа — всегда
#   tools/check.sh --hook   режим hook Stop для Claude Code (.claude/settings.json): читает JSON со stdin,
#                           молчит, если в рабочем дереве нет изменений; при провале — код 2 и отчёт в stderr
#
# Ещё openspec validate --all --strict; CLI OpenSpec обязателен: без него — провал (tools/README.md, «Подготовка рабочего места»).
#
# Удачный прогон тестов запоминается по содержимому изменённых файлов прототипа
# (.git/bms-check-tests.ok): пока они не менялись, тесты повторно не запускаются (кроме --all).

set -u
mode="${1:-}"
root="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)" || exit 1
cd "$root" || exit 1

stop_active=false
if [ "$mode" = "--hook" ]; then
  input="$(cat)"
  case "$input" in *'"stop_hook_active":true'*|*'"stop_hook_active": true'*) stop_active=true ;; esac
  # нет изменений — проверять нечего
  [ -z "$(git status --porcelain)" ] && exit 0
fi

fail=0
report=""
# ход работы — только при ручном запуске; в режиме hook вывод не нужен
say() { [ "$mode" != "--hook" ] && printf '%s\n' "$*"; return 0; }

say "Проверки документов (tools/refs)…"
for s in refcheck namecheck wikilinks doccheck; do
  out="$(python3 "tools/refs/$s.py" 2>&1)"; rc=$?
  if [ $rc -ne 0 ]; then
    fail=1
    report+="── tools/refs/$s.py: код $rc"$'\n'"$(printf '%s\n' "$out" | grep -v -E '^(OK|KNOWN)\b' | tail -n 30)"$'\n'
  fi
done

# спецификации и изменения OpenSpec; CLI обязателен — без него провал
if command -v openspec >/dev/null 2>&1; then
  say "Проверка OpenSpec (openspec validate --all --strict)…"
  out="$(openspec validate --all --strict --no-interactive 2>&1)"; rc=$?
  if [ $rc -ne 0 ]; then
    fail=1
    report+="── openspec validate --all --strict: код $rc"$'\n'"$(printf '%s\n' "$out" | tail -n 30)"$'\n'
  else
    say "$(printf '%s\n' "$out" | tail -n 1)"
  fi
else
  fail=1
  report+="── openspec не установлен: спецификации не проверены. Поставить: npm install -g --prefix ~/.local @fission-ai/openspec@2.3.0 и перезайти, чтобы ~/.local/bin попал в PATH (tools/README.md, «Подготовка рабочего места»)"$'\n'
fi

proto="prototypes/sip-setup"
stamp="$(git rev-parse --git-path bms-check-tests.ok)"
changed="$(git status --porcelain -- "$proto" | grep -v 'node_modules/')"
run_tests=false
key=""
if [ "$mode" = "--all" ]; then
  run_tests=true
elif [ -n "$changed" ]; then
  key="$(git rev-parse HEAD; git status --porcelain -- "$proto" | sed 's/^...//' | sed 's/^"\(.*\)"$/\1/' |
         while IFS= read -r f; do [ -f "$f" ] && sha1sum "$f" || echo "deleted $f"; done)"
  key="$(printf '%s' "$key" | sha1sum | cut -d' ' -f1)"
  [ "$(cat "$stamp" 2>/dev/null)" != "$key" ] && run_tests=true
fi

if $run_tests; then
  log="$(mktemp)"
  t0=$SECONDS
  (
    cd "$proto/tests" || exit 1
    if [ ! -d node_modules/jsdom ]; then
      say "Ставлю зависимости тестов (npm ci)…"
      npm ci --silent >/dev/null 2>&1 || exit 1
    fi
    say "Тесты прототипа (npm test) — обычно около 3,5 минуты, вывод покажу только при провале…"
    npm test >"$log" 2>&1 && exit 0
    # повтор: на общей папке VMware первый прогон после npm ci может упасть
    say "Первый прогон тестов упал — запускаю ещё раз (ещё около 3,5 минуты)…"
    npm test >"$log" 2>&1
  )
  rc=$?
  out="$(cat "$log")"; rm -f "$log"
  dt=$((SECONDS - t0))
  if [ $rc -ne 0 ]; then
    say "Тесты прототипа не прошли ($((dt / 60)) мин $((dt % 60)) с)."
    fail=1
    report+="── тесты прототипа ($proto/tests, npm test): код $rc"$'\n'"$(printf '%s\n' "$out" | tail -n 40)"$'\n'
  else
    say "Тесты прототипа прошли ($((dt / 60)) мин $((dt % 60)) с): $(printf '%s\n' "$out" | grep -o 'проверок: [0-9]*' | tail -n 1)."
    [ -n "$key" ] && printf '%s\n' "$key" >"$stamp"
  fi
elif [ -n "$changed" ]; then
  say "Тесты прототипа пропущены: изменения в $proto уже проверены (tools/check.sh --all — прогнать заново)."
else
  say "Тесты прототипа пропущены: $proto не менялся (tools/check.sh --all — прогнать всё равно)."
fi

if [ $fail -eq 0 ]; then
  [ "$mode" != "--hook" ] && echo "Все проверки прошли."
  exit 0
fi

if [ "$mode" = "--hook" ]; then
  if $stop_active; then
    # уже был один отказ в этом ответе — не зацикливаемся, сообщаем человеку
    msg="Проверки перед «готово» всё ещё не проходят (tools/check.sh). Подробности: запустите tools/check.sh."
    printf '{"systemMessage": "%s"}\n' "$msg"
    exit 0
  fi
  printf 'Проверки перед «готово» не прошли (правило 9 AGENTS.md). Исправьте и только потом завершайте ответ.\n\n%s' "$report" >&2
  exit 2
fi

printf '%s' "$report" >&2
exit 1
