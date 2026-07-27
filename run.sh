#!/usr/bin/env bash
# run.sh — quản lý vòng đời app cho local dev (xem docs/DESIGN.md §11).
#
# Native (mặc định): app chạy `npm run dev` trực tiếp trên host, chỉ mượn
# Docker cho Postgres (service `db` trong docker-compose.yml — luôn cần
# Docker, không có bản native tương đương trong repo này).
#
#   run.sh start     — start db (docker compose up -d db) rồi start app
#                       native ở background (nohup), ghi PID + log ra
#                       .run/app.pid và .run/app.log, rồi thoát ngay.
#   run.sh stop      — dừng app native (kill theo PID) VÀ dừng luôn db
#                       (docker compose down).
#   run.sh restart   — stop rồi start.
#   run.sh start-docker — bỏ qua app native, chạy toàn bộ stack (db + app)
#                       trong Docker qua `docker compose up -d` (service
#                       `app` dùng Dockerfile target `dev`, hot-reload qua
#                       volume mount), chạy detached rồi thoát command.
#
# `start` và `start-docker` xung khắc nhau (app native vs app trong
# container cùng bind port 3000) — script tự dừng cái đang chạy trước khi
# chuyển sang cái kia.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

RUN_DIR=".run"
PID_FILE="${RUN_DIR}/app.pid"
LOG_FILE="${RUN_DIR}/app.log"

mkdir -p "${RUN_DIR}"

is_native_running() {
  [[ -f "${PID_FILE}" ]] && kill -0 "$(cat "${PID_FILE}")" 2>/dev/null
}

stop_native() {
  if is_native_running; then
    local pid
    pid="$(cat "${PID_FILE}")"
    echo "==> dừng app native (pid ${pid})"
    kill "${pid}" 2>/dev/null || true
    for _ in $(seq 1 20); do
      kill -0 "${pid}" 2>/dev/null || break
      sleep 0.5
    done
    kill -9 "${pid}" 2>/dev/null || true
  fi
  rm -f "${PID_FILE}"
}

stop_docker_app() {
  if docker compose ps -q app 2>/dev/null | grep -q .; then
    echo "==> dừng app docker"
    docker compose stop app
  fi
}

cmd_start() {
  stop_docker_app

  if is_native_running; then
    echo "==> app native đã chạy (pid $(cat "${PID_FILE}")), bỏ qua"
    return
  fi

  echo "==> start db (docker compose up -d db)"
  docker compose up -d db

  echo "==> start app native (npm run dev), log: ${LOG_FILE}"
  nohup npm run dev > "${LOG_FILE}" 2>&1 &
  echo $! > "${PID_FILE}"
  echo "==> app started, pid $(cat "${PID_FILE}")"
}

cmd_stop() {
  stop_native
  stop_docker_app
  echo "==> dừng db (docker compose down)"
  docker compose down
}

cmd_restart() {
  cmd_stop
  cmd_start
}

cmd_start_docker() {
  stop_native

  echo "==> start toàn bộ stack qua Docker (docker compose up -d)"
  docker compose up -d
  echo "==> đã chạy detached — app tại http://localhost:3000"
}

case "${1:-}" in
  start)        cmd_start ;;
  stop)         cmd_stop ;;
  restart)      cmd_restart ;;
  start-docker) cmd_start_docker ;;
  *)
    echo "Usage: $0 {start|stop|restart|start-docker}" >&2
    exit 1
    ;;
esac
