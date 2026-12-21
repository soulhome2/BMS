#!/usr/bin/env bash
# Проверка рабочего места BMS: всё ли поставлено и настроено. Сам ничего не ставит и не меняет —
# для каждого провала печатает, что сделать (подробно — tools/README.md, «Подготовка рабочего места»).
#
#   tools/setup.sh     код 0 — обязательное на месте; 1 — чего-то не хватает

set -u
bad=0; warn=0
ok()   { printf '  ok    %s\n' "$*"; }
fail() { printf '  НЕТ   %s\n' "$1"; printf '        → %s\n' "$2"; bad=1; }
note() { printf '  ~     %s\n' "$1"; printf '        → %s\n' "$2"; warn=1; }
# ver_ge A B — версия A не меньше B
ver_ge() { [ "$(printf '%s\n%s\n' "$2" "$1" | sort -V | head -n 1)" = "$2" ]; }

echo "Программы:"
if command -v python3 >/dev/null 2>&1; then
  v="$(python3 -c 'import sys; print("%d.%d.%d" % sys.version_info[:3])')"
  ver_ge "$v" 3.8 && ok "python3 $v" || fail "python3 $v, нужна 3.8+" "поставьте python3 3.8 или новее"
else
  fail "python3 не найден" "sudo apt install python3 (или другой способ вашей системы)"
fi

command -v git >/dev/null 2>&1 && ok "$(git --version)" || fail "git не найден" "sudo apt install git"

node_hint="Node 22.22.2 или новее (линия 22) в ~/.local — команды в tools/README.md, «Как поставить без sudo»; с nvm — nvm install в корне репозитория"
if command -v node >/dev/null 2>&1; then
  v="$(node -v | sed 's/^v//')"
  if ver_ge "$v" 22.22.2; then ok "node $v ($(command -v node))"
  elif ver_ge "$v" 22.12.0; then note "node $v: тесты работают, но npm ci предупреждает EBADENGINE (нужна 22.22.2+)" "$node_hint"
  else fail "node $v, нужна 22.22.2+" "$node_hint"
  fi
  command -v npm >/dev/null 2>&1 && ok "npm $(npm -v)" || fail "npm не найден" "$node_hint"
else
  fail "node не найден" "$node_hint"
fi

os_hint="npm install -g --prefix ~/.local @fission-ai/openspec@2.3.0; openspec config set telemetry.enabled false"
if command -v openspec >/dev/null 2>&1; then
  v="$(openspec --version 2>/dev/null | tail -n 1)"
  [ "$v" = "2.3.0" ] && ok "openspec $v" ||
    note "openspec $v, проверено на 2.3.0" "если openspec validate ведёт себя иначе — $os_hint"
else
  fail "openspec не найден (без него tools/check.sh не проходит)" "$os_hint"
fi

case ":$PATH:" in *":$HOME/.local/bin:"*) ;; *)
  [ -d "$HOME/.local/bin" ] &&
    note "~/.local/bin нет в PATH" "перезайдите в систему: ~/.profile добавит его при входе; иначе Claude Code и hook Stop не увидят node и openspec" ;;
esac

command -v google-chrome >/dev/null 2>&1 || [ -n "${CHROME:-}" ] && ok "google-chrome (снимки инструкции)" ||
  note "google-chrome не найден — нужен только для снимков инструкции" "поставьте Chrome или задайте путь переменной CHROME"

echo "Репозиторий:"
if root="$(git -C "$(dirname "$0")" rev-parse --show-toplevel 2>/dev/null)"; then
  ok "git видит репозиторий: $root"
  cd "$root" || exit 1
  crlf="$(git ls-files --eol | awk '$2=="w/crlf"' | wc -l)"
  [ "$crlf" -eq 0 ] && ok "окончания строк в рабочей копии — LF" ||
    fail "файлов с CRLF в рабочей копии: $crlf" "проверьте, что git diff --ignore-cr-at-eol --stat пуст, и выполните git checkout -- ."
  [ -f .gitattributes ] && ok ".gitattributes на месте" || fail ".gitattributes нет" "git checkout -- .gitattributes"
  [ -f CLAUDE.local.md ] && ok "CLAUDE.local.md есть" ||
    note "CLAUDE.local.md нет — агент не знает, где код для сверки" "cp CLAUDE.local.md.example CLAUDE.local.md и впишите пути"
  [ -d prototypes/sip-setup/tests/node_modules/jsdom ] && ok "jsdom для тестов прототипа поставлен" ||
    note "jsdom для тестов прототипа не поставлен" "cd prototypes/sip-setup/tests && npm ci (tools/check.sh сделает это сам)"
else
  dir="$(cd "$(dirname "$0")/.." && pwd)"
  fail "git не открывает репозиторий (на общей папке — «dubious ownership»)" "git config --global --add safe.directory $dir"
fi

echo
if [ $bad -ne 0 ]; then echo "Не хватает обязательного — см. «НЕТ» выше."; exit 1; fi
[ $warn -ne 0 ] && echo "Обязательное на месте; есть замечания «~». Дальше: tools/check.sh --all" ||
  echo "Всё на месте. Дальше: tools/check.sh --all"
exit 0
